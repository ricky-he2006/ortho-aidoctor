import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Rate limiting configuration
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS_PER_WINDOW = 10; // Max 10 requests per minute per IP

// In-memory rate limit store (resets on function cold start)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(clientId: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const record = rateLimitStore.get(clientId);

  // Clean up expired entries periodically
  if (rateLimitStore.size > 1000) {
    for (const [key, value] of rateLimitStore.entries()) {
      if (now > value.resetTime) {
        rateLimitStore.delete(key);
      }
    }
  }

  if (!record || now > record.resetTime) {
    // New window
    rateLimitStore.set(clientId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }

  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfter = Math.ceil((record.resetTime - now) / 1000);
    return { allowed: false, retryAfter };
  }

  record.count++;
  return { allowed: true };
}

function getClientId(req: Request): string {
  // Try to get user ID from authorization header first (more reliable for authenticated users)
  const authHeader = req.headers.get('authorization');
  if (authHeader) {
    // Use a hash of the auth token as the client ID
    const tokenHash = authHeader.substring(0, 50);
    return `auth:${tokenHash}`;
  }
  
  // Fall back to IP-based identification
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  const cfIp = req.headers.get('cf-connecting-ip');
  
  return cfIp || realIp || forwarded?.split(',')[0]?.trim() || 'unknown';
}

// Specialized agents for different body parts
const SPECIALIZED_AGENTS = {
  chest: {
    name: "Chest X-Ray Specialist",
    expertise: `Expert in thoracic radiology specializing in:
- Pneumonia, tuberculosis, and other pulmonary infections
- Lung masses, nodules, and potential malignancies
- Pleural effusions and pneumothorax
- Cardiac silhouette abnormalities and heart failure
- Rib fractures and chest wall abnormalities
- Mediastinal masses and lymphadenopathy
- COPD, emphysema, and interstitial lung disease`,
    focus: "lungs, heart, mediastinum, pleura, ribs, diaphragm"
  },
  skull: {
    name: "Skull & Head X-Ray Specialist",
    expertise: `Expert in cranial radiology specializing in:
- Skull fractures and facial bone injuries
- Sinus abnormalities and infections
- Orbital fractures and foreign bodies
- Mandible and maxilla pathology
- Intracranial calcifications
- Bone density abnormalities
- Developmental anomalies`,
    focus: "skull bones, sinuses, facial bones, orbits, mandible"
  },
  spine: {
    name: "Spine X-Ray Specialist",
    expertise: `Expert in spinal radiology specializing in:
- Vertebral fractures and compression
- Disc space narrowing and degenerative changes
- Scoliosis and spinal curvature abnormalities
- Spondylolisthesis and instability
- Osteoporosis and bone density changes
- Spinal stenosis indicators
- Vertebral body abnormalities and lesions`,
    focus: "vertebrae, disc spaces, spinal alignment, bone density"
  },
  extremities: {
    name: "Extremities X-Ray Specialist",
    expertise: `Expert in musculoskeletal radiology specializing in:
- Fractures, dislocations, and bone injuries
- Joint abnormalities and arthritis
- Bone infections and osteomyelitis
- Bone tumors and lesions
- Growth plate injuries in pediatric cases
- Foreign bodies
- Soft tissue swelling and gas`,
    focus: "bones, joints, soft tissues, alignment"
  },
  abdomen: {
    name: "Abdominal X-Ray Specialist",
    expertise: `Expert in abdominal radiology specializing in:
- Bowel obstruction patterns
- Free air (pneumoperitoneum)
- Organomegaly (enlarged organs)
- Calcifications (stones, masses)
- Foreign bodies
- Bowel gas patterns
- Abdominal masses`,
    focus: "bowel patterns, organ shadows, calcifications, free air"
  },
  pelvis: {
    name: "Pelvic X-Ray Specialist",
    expertise: `Expert in pelvic radiology specializing in:
- Pelvic fractures and dislocations
- Hip joint abnormalities and arthritis
- Sacroiliac joint pathology
- Bladder and calculi
- Pelvic masses and calcifications
- Bone density changes
- Developmental dysplasia`,
    focus: "pelvic bones, hip joints, sacrum, sacroiliac joints"
  },
  dental: {
    name: "Dental X-Ray Specialist",
    expertise: `Expert in dental radiology specializing in:
- Dental caries and cavities
- Periodontal disease and bone loss
- Impacted teeth
- Root canal pathology
- Jaw cysts and tumors
- TMJ abnormalities
- Dental infections and abscesses`,
    focus: "teeth, roots, periodontal space, alveolar bone, jaw"
  },
  other: {
    name: "General Radiologist",
    expertise: `General radiology expert capable of analyzing various anatomical regions`,
    focus: "comprehensive radiological assessment"
  }
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Apply rate limiting
    const clientId = getClientId(req);
    const rateLimitResult = checkRateLimit(clientId);
    
    if (!rateLimitResult.allowed) {
      console.log(`Rate limit exceeded for client: ${clientId}`);
      return new Response(
        JSON.stringify({ 
          error: 'Rate limit exceeded. Please try again later.',
          retryAfter: rateLimitResult.retryAfter 
        }),
        { 
          status: 429, 
          headers: { 
            ...corsHeaders, 
            'Content-Type': 'application/json',
            'Retry-After': String(rateLimitResult.retryAfter)
          } 
        }
      );
    }

    const { imageData, patientInfo } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // First, detect the body part from the image
    console.log('Step 1: Detecting body part from X-ray image...');
    
    const detectionPrompt = `Analyze this X-ray image and identify which body part is shown. 
    
Respond with ONLY ONE of these exact values:
- chest
- skull
- spine
- extremities
- abdomen
- pelvis
- dental
- other

Be precise and specific. Look at the anatomical structures visible in the image.`;

    const detectionResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: detectionPrompt },
              { type: 'image_url', image_url: { url: imageData } }
            ]
          }
        ],
        max_completion_tokens: 50,
      }),
    });

    if (!detectionResponse.ok) {
      const errorText = await detectionResponse.text();
      console.error('Body part detection failed:', detectionResponse.status, errorText);
      throw new Error(`Failed to detect body part: ${detectionResponse.status}`);
    }

    const detectionData = await detectionResponse.json();
    const detectedBodyPart = detectionData.choices[0]?.message?.content?.trim().toLowerCase() || 'other';
    
    const bodyPart = detectedBodyPart;
    const agent = SPECIALIZED_AGENTS[bodyPart as keyof typeof SPECIALIZED_AGENTS] || SPECIALIZED_AGENTS.other;

    console.log(`Step 2: Using ${agent.name} for ${bodyPart} X-ray analysis...`, patientInfo ? 'with patient info' : 'without patient info');

    // Build comprehensive patient context
    const patientContext = patientInfo ? `

PATIENT CLINICAL DATA:
- Name: ${patientInfo.firstName} ${patientInfo.initial}.
- Age: ${patientInfo.age} years old
- Gender: ${patientInfo.gender}
- Body Part: ${bodyPart}
- Current Symptoms: ${patientInfo.symptoms || 'Not provided'}
- Medical History: ${patientInfo.medicalHistory || 'Not provided'}
- Current Medications: ${patientInfo.currentMedications || 'Not provided'}
- Smoking Status: ${patientInfo.smokingStatus || 'Not provided'}${patientInfo.packYears ? ` (${patientInfo.packYears} pack-years)` : ''}
- Comorbidities: ${patientInfo.comorbidities?.length > 0 ? patientInfo.comorbidities.join(', ') : 'None reported'}
- Known Allergies: ${patientInfo.allergies || 'None reported'}
- Family History: ${patientInfo.familyHistory || 'Not provided'}
- Recent Lab Results: ${patientInfo.recentLabResults || 'Not provided'}

Consider all clinical data when:
1. Assessing risk factors (e.g., smoking + lung nodule = higher malignancy risk)
2. Generating differential diagnoses (weight comorbidities)
3. Recommending medications (check allergies and drug interactions)
4. Predicting prognosis (consider age, comorbidities)
5. Optimizing drug dosing (consider renal/hepatic function if known)` : '';

    const systemPrompt = `You are ${agent.name}, an AI assistant with specialized expertise in analyzing ${bodyPart} X-rays.

YOUR SPECIALIZED KNOWLEDGE:
${agent.expertise}

KEY ANATOMICAL FOCUS AREAS:
${agent.focus}

Your comprehensive task is to:
1. DETECT & SEGMENT: Identify abnormalities and precisely locate them on the image (x,y coordinates 0-1)
2. CLASSIFY: Determine the nature of each finding (benign vs suspicious)
3. QUANTIFY: Provide measurements where applicable (size in cm, angles in degrees)
4. DIAGNOSE: Generate ranked differential diagnoses with probability scores
5. EXPLAIN: Provide clinical reasoning for each conclusion
6. PREDICT: Estimate prognosis and treatment response
7. TREAT: Generate personalized evidence-based treatment recommendations
8. TRIAGE: Flag critical findings requiring immediate attention

Return a structured JSON response with this exact format:
{
  "body_region": "string (e.g., 'Chest', 'Hand', 'Spine')",
  "region_confidence": number (0-1),
  "is_critical": boolean (true if requires immediate attention),
  "critical_alert": "string or null (urgent message if critical)",
  "findings": [
    {
      "name": "string (pathology name)",
      "confidence": number (0-1),
      "severity": "critical|moderate|mild|none",
      "classification": "benign|suspicious|malignant|indeterminate",
      "region": {"x": number (0-1), "y": number (0-1), "w": number, "h": number},
      "description": "string (detailed clinical description)",
      "measurements": {
        "size_cm": number or null,
        "volume_cc": number or null,
        "angle_degrees": number or null,
        "other": "string or null"
      },
      "clinical_significance": "string explaining why this matters"
    }
  ],
  "differentials": [
    {
      "diagnosis": "string",
      "probability": number (0-1),
      "supporting_evidence": ["string array of findings supporting this"],
      "against_evidence": ["string array of findings against this"]
    }
  ],
  "clinical_rationale": "string (2-3 paragraph explanation of the diagnostic reasoning process, citing specific image findings and patient data)",
  "urgency": "critical|moderate|low",
  "prognosis": {
    "overall_outlook": "good|fair|guarded|poor",
    "expected_recovery": "string describing timeline and expectations",
    "risk_factors": ["string array of factors affecting outcome"],
    "success_probability": number (0-1, estimated treatment success rate)
  },
  "treatment_plan": {
    "immediate_actions": ["string array of immediate steps"],
    "recommended_tests": ["string array of additional tests specific to ${bodyPart}"],
    "medication_suggestions": [
      {
        "drug": "string",
        "dose": "string",
        "frequency": "string",
        "duration": "string",
        "rationale": "string"
      }
    ],
    "lifestyle_recommendations": ["string array of lifestyle changes"],
    "follow_up": "string describing follow-up schedule",
    "specialist_referral": "string describing if specialist referral needed",
    "monitoring_parameters": ["string array of things to monitor"]
  },
  "report_summary": "string (2-3 sentence professional radiology report summary suitable for medical records)"
}

IMPORTANT GUIDELINES:
- Use your specialized knowledge of ${bodyPart} anatomy and pathology
- Be precise and medically accurate with proper terminology
- Provide quantitative measurements whenever visible
- Weight patient risk factors in diagnosis (smoking, age, comorbidities)
- Check for drug allergies before recommending medications
- Consider drug interactions with current medications
- Provide evidence-based recommendations citing medical guidelines
- Flag critical findings prominently for immediate attention${patientContext}`;

    const tools = [
      {
        type: 'function',
        function: {
          name: 'xray_analysis',
          description: `Complete ${bodyPart} X-ray analysis with comprehensive clinical assessment`,
          parameters: {
            type: 'object',
            properties: {
              body_region: { type: 'string' },
              region_confidence: { type: 'number' },
              is_critical: { type: 'boolean' },
              critical_alert: { type: 'string', nullable: true },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    confidence: { type: 'number' },
                    severity: { type: 'string', enum: ['critical', 'moderate', 'mild', 'none'] },
                    classification: { type: 'string', enum: ['benign', 'suspicious', 'malignant', 'indeterminate'] },
                    region: {
                      type: 'object',
                      properties: {
                        x: { type: 'number' },
                        y: { type: 'number' },
                        w: { type: 'number' },
                        h: { type: 'number' }
                      },
                      required: ['x', 'y', 'w', 'h']
                    },
                    description: { type: 'string' },
                    measurements: {
                      type: 'object',
                      properties: {
                        size_cm: { type: 'number', nullable: true },
                        volume_cc: { type: 'number', nullable: true },
                        angle_degrees: { type: 'number', nullable: true },
                        other: { type: 'string', nullable: true }
                      }
                    },
                    clinical_significance: { type: 'string' }
                  },
                  required: ['name', 'confidence', 'severity', 'region', 'description']
                }
              },
              differentials: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    diagnosis: { type: 'string' },
                    probability: { type: 'number' },
                    supporting_evidence: { type: 'array', items: { type: 'string' } },
                    against_evidence: { type: 'array', items: { type: 'string' } }
                  },
                  required: ['diagnosis', 'probability']
                }
              },
              clinical_rationale: { type: 'string' },
              urgency: { type: 'string', enum: ['critical', 'moderate', 'low'] },
              prognosis: {
                type: 'object',
                properties: {
                  overall_outlook: { type: 'string', enum: ['good', 'fair', 'guarded', 'poor'] },
                  expected_recovery: { type: 'string' },
                  risk_factors: { type: 'array', items: { type: 'string' } },
                  success_probability: { type: 'number' }
                }
              },
              treatment_plan: {
                type: 'object',
                properties: {
                  immediate_actions: { type: 'array', items: { type: 'string' } },
                  recommended_tests: { type: 'array', items: { type: 'string' } },
                  medication_suggestions: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        drug: { type: 'string' },
                        dose: { type: 'string' },
                        frequency: { type: 'string' },
                        duration: { type: 'string' },
                        rationale: { type: 'string' }
                      }
                    }
                  },
                  lifestyle_recommendations: { type: 'array', items: { type: 'string' } },
                  follow_up: { type: 'string' },
                  specialist_referral: { type: 'string' },
                  monitoring_parameters: { type: 'array', items: { type: 'string' } }
                },
                required: ['immediate_actions', 'recommended_tests', 'medication_suggestions', 'lifestyle_recommendations', 'follow_up', 'specialist_referral']
              },
              report_summary: { type: 'string' }
            },
            required: ['body_region', 'region_confidence', 'is_critical', 'findings', 'differentials', 'urgency', 'treatment_plan', 'clinical_rationale']
          }
        }
      }
    ];

    const models = [
      { name: 'google/gemini-2.5-pro', label: 'Gemini-2.5-Pro' },
      { name: 'google/gemini-2.5-flash', label: 'Gemini-2.5-Flash' },
      { name: 'openai/gpt-5', label: 'GPT-5' }
    ];

    // Call all three models in parallel
    const analysisPromises = models.map(async (model) => {
      console.log(`Calling ${model.label} for analysis`);
      
      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: model.name,
          messages: [
            {
              role: 'system',
              content: systemPrompt
            },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Please analyze this X-ray image and provide a comprehensive medical assessment with quantitative metrics, clinical reasoning, and personalized treatment recommendations.'
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: imageData
                  }
                }
              ]
            }
          ],
          tools: tools,
          tool_choice: { type: 'function', function: { name: 'xray_analysis' } }
        }),
      });

      if (response.status === 429 || response.status === 402) {
        throw new Error(response.status === 429 ? 'RATE_LIMIT' : 'PAYMENT_REQUIRED');
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`${model.label} API error:`, response.status, errorText);
        return null;
      }

      const data = await response.json();
      const toolCall = data.choices[0]?.message?.tool_calls?.[0];
      
      if (!toolCall) {
        console.error(`No tool call in ${model.label} response`);
        return null;
      }

      const analysis = JSON.parse(toolCall.function.arguments);
      analysis.model_version = model.label;
      console.log(`${model.label} analysis complete`);
      return analysis;
    });

    const results = await Promise.all(analysisPromises);
    const validResults = results.filter(r => r !== null);

    if (validResults.length === 0) {
      throw new Error('All models failed to provide analysis');
    }

    console.log(`Successfully got ${validResults.length} model analyses`);

    // Combine results intelligently
    const findingsMap = new Map();
    const differentialsMap = new Map();
    const treatmentActions = new Set();
    const treatmentTests = new Set();
    const treatmentMeds: any[] = [];
    const treatmentLifestyle = new Set();
    const monitoringParams = new Set();
    let maxUrgency = 'low';
    let isCritical = false;
    let criticalAlert = null;
    let totalConfidence = 0;
    let clinicalRationales: string[] = [];
    let reportSummaries: string[] = [];

    validResults.forEach(result => {
      // Track critical status
      if (result.is_critical) {
        isCritical = true;
        if (result.critical_alert) criticalAlert = result.critical_alert;
      }

      // Merge findings with enhanced data
      result.findings.forEach((finding: any) => {
        const key = finding.name.toLowerCase();
        if (!findingsMap.has(key)) {
          findingsMap.set(key, { ...finding, sources: 1 });
        } else {
          const existing = findingsMap.get(key);
          existing.confidence = Math.max(existing.confidence, finding.confidence);
          existing.sources++;
          if (finding.severity === 'critical' || (finding.severity === 'moderate' && existing.severity !== 'critical')) {
            existing.severity = finding.severity;
          }
          // Merge measurements if available
          if (finding.measurements) {
            existing.measurements = { ...existing.measurements, ...finding.measurements };
          }
        }
      });

      // Merge differentials with probability weighting
      if (result.differentials) {
        result.differentials.forEach((d: any) => {
          const key = d.diagnosis?.toLowerCase() || d;
          if (typeof d === 'string') {
            if (!differentialsMap.has(key)) {
              differentialsMap.set(key, { diagnosis: d, probability: 0.5, sources: 1 });
            } else {
              differentialsMap.get(key).sources++;
            }
          } else {
            if (!differentialsMap.has(key)) {
              differentialsMap.set(key, { ...d, sources: 1 });
            } else {
              const existing = differentialsMap.get(key);
              existing.probability = Math.max(existing.probability, d.probability || 0.5);
              existing.sources++;
              if (d.supporting_evidence) {
                existing.supporting_evidence = [...new Set([...(existing.supporting_evidence || []), ...d.supporting_evidence])];
              }
            }
          }
        });
      }

      // Collect clinical rationales
      if (result.clinical_rationale) {
        clinicalRationales.push(result.clinical_rationale);
      }

      // Collect report summaries
      if (result.report_summary) {
        reportSummaries.push(result.report_summary);
      }

      // Merge treatment plans
      if (result.treatment_plan) {
        result.treatment_plan.immediate_actions?.forEach((a: string) => treatmentActions.add(a));
        result.treatment_plan.recommended_tests?.forEach((t: string) => treatmentTests.add(t));
        
        // Merge medications with full details
        if (result.treatment_plan.medication_suggestions) {
          result.treatment_plan.medication_suggestions.forEach((med: any) => {
            if (typeof med === 'string') {
              if (!treatmentMeds.find(m => m.drug?.toLowerCase() === med.toLowerCase())) {
                treatmentMeds.push({ drug: med, dose: '', frequency: '', duration: '', rationale: '' });
              }
            } else if (!treatmentMeds.find(m => m.drug?.toLowerCase() === med.drug?.toLowerCase())) {
              treatmentMeds.push(med);
            }
          });
        }
        
        result.treatment_plan.lifestyle_recommendations?.forEach((l: string) => treatmentLifestyle.add(l));
        result.treatment_plan.monitoring_parameters?.forEach((p: string) => monitoringParams.add(p));
      }

      // Track urgency
      if (result.urgency === 'critical' || (result.urgency === 'moderate' && maxUrgency !== 'critical')) {
        maxUrgency = result.urgency;
      }

      totalConfidence += result.region_confidence;
    });

    // Sort differentials by probability
    const sortedDifferentials = Array.from(differentialsMap.values())
      .sort((a, b) => (b.probability || 0) - (a.probability || 0))
      .slice(0, 5);

    // Get best prognosis data
    const bestPrognosis = validResults.find(r => r.prognosis)?.prognosis || {
      overall_outlook: 'fair',
      expected_recovery: 'Recovery timeline depends on treatment adherence and follow-up.',
      risk_factors: [],
      success_probability: 0.75
    };

    const combinedAnalysis = {
      body_region: validResults[0].body_region,
      region_confidence: totalConfidence / validResults.length,
      is_critical: isCritical,
      critical_alert: criticalAlert,
      findings: Array.from(findingsMap.values()).map(f => {
        const { sources, ...finding } = f;
        return {
          ...finding,
          description: `${finding.description} [Confirmed by ${sources}/${validResults.length} models]`
        };
      }),
      differentials: sortedDifferentials,
      clinical_rationale: clinicalRationales[0] || 'Analysis based on multi-model consensus of imaging findings.',
      urgency: maxUrgency,
      prognosis: bestPrognosis,
      treatment_plan: {
        immediate_actions: Array.from(treatmentActions),
        recommended_tests: Array.from(treatmentTests),
        medication_suggestions: treatmentMeds,
        lifestyle_recommendations: Array.from(treatmentLifestyle),
        follow_up: validResults[0].treatment_plan?.follow_up || 'Follow up as clinically indicated.',
        specialist_referral: validResults[0].treatment_plan?.specialist_referral || 'Consult specialist if symptoms persist.',
        monitoring_parameters: Array.from(monitoringParams)
      },
      report_summary: reportSummaries[0] || `${validResults[0].body_region} X-ray analysis completed with ${Array.from(findingsMap.values()).length} findings identified.`,
      timestamp: new Date().toISOString(),
      models_used: validResults.length
    };

    console.log('Multi-model analysis complete:', combinedAnalysis.body_region);

    return new Response(
      JSON.stringify(combinedAnalysis),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'RATE_LIMIT') {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (error.message === 'PAYMENT_REQUIRED') {
        return new Response(
          JSON.stringify({ error: 'Payment required. Please add credits to your account.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }
    console.error('Error in analyze-xray function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});