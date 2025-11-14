import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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
    
    // Use detected body part or fallback to 'other'
    const bodyPart = detectedBodyPart;
    const agent = SPECIALIZED_AGENTS[bodyPart as keyof typeof SPECIALIZED_AGENTS] || SPECIALIZED_AGENTS.other;

    console.log(`Step 2: Using ${agent.name} for ${bodyPart} X-ray analysis...`, patientInfo ? 'with patient info' : 'without patient info');

    // Build patient context for AI
    const patientContext = patientInfo ? `

PATIENT INFORMATION:
- Name: ${patientInfo.firstName} ${patientInfo.initial}.
- Age: ${patientInfo.age} years old
- Gender: ${patientInfo.gender}
- Body Part: ${bodyPart}
- Current Symptoms: ${patientInfo.symptoms || 'Not provided'}
- Medical History: ${patientInfo.medicalHistory || 'Not provided'}
- Current Medications: ${patientInfo.currentMedications || 'Not provided'}

Please provide a personalized treatment plan considering this patient's specific situation.` : '';

    const systemPrompt = `You are ${agent.name}, an AI assistant with specialized expertise in analyzing ${bodyPart} X-rays.

YOUR SPECIALIZED KNOWLEDGE:
${agent.expertise}

KEY ANATOMICAL FOCUS AREAS:
${agent.focus}

Your task is to:
1. Identify the body region shown in the X-ray (should be ${bodyPart})
2. Detect any pathologies or abnormalities specific to this region
3. Assess severity and urgency
4. Provide differential diagnoses relevant to ${bodyPart} pathology
5. ${patientInfo ? 'Generate a personalized treatment plan based on patient information' : 'Provide general treatment recommendations'}

Return a structured JSON response with this exact format:
{
  "body_region": "string (e.g., 'Chest', 'Hand', 'Spine')",
  "region_confidence": number (0-1),
  "model_version": "string",
  "specialist_agent": "${agent.name}",
  "findings": [
    {
      "name": "string (pathology name)",
      "confidence": number (0-1),
      "severity": "critical|moderate|mild|none",
      "region": {"x": number, "y": number, "w": number, "h": number},
      "description": "string (detailed clinical description)"
    }
  ],
  "differentials": ["string array of 3-5 differential diagnoses specific to ${bodyPart}"],
  "urgency": "critical|moderate|low",
  "auroc": number (0-1, estimated model accuracy),
  "treatment_plan": {
    "immediate_actions": ["string array of immediate steps"],
    "recommended_tests": ["string array of additional tests specific to ${bodyPart}"],
    "medication_suggestions": ["string array of medication recommendations"],
    "lifestyle_recommendations": ["string array of lifestyle changes"],
    "follow_up": "string describing follow-up schedule",
    "specialist_referral": "string describing if specialist referral needed"
  }
}

Important:
- Use your specialized knowledge of ${bodyPart} anatomy and pathology
- Be precise and medically accurate
- Consider all visible abnormalities specific to this region
- Provide confidence scores
- Include anatomical locations
- Use proper medical terminology
- For treatment plans, provide specific actionable recommendations
- Consider patient age, symptoms, and medical history if provided${patientContext}`;

    const tools = [
      {
        type: 'function',
        function: {
          name: 'xray_analysis',
          description: `Complete ${bodyPart} X-ray analysis with findings`,
          parameters: {
            type: 'object',
            properties: {
              body_region: { type: 'string' },
              region_confidence: { type: 'number' },
              model_version: { type: 'string' },
              specialist_agent: { type: 'string' },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    confidence: { type: 'number' },
                    severity: { type: 'string', enum: ['critical', 'moderate', 'mild', 'none'] },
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
                    description: { type: 'string' }
                  },
                  required: ['name', 'confidence', 'severity', 'region', 'description']
                }
              },
              differentials: {
                type: 'array',
                items: { type: 'string' }
              },
              urgency: { type: 'string', enum: ['critical', 'moderate', 'low'] },
              auroc: { type: 'number' },
              treatment_plan: {
                type: 'object',
                properties: {
                  immediate_actions: { type: 'array', items: { type: 'string' } },
                  recommended_tests: { type: 'array', items: { type: 'string' } },
                  medication_suggestions: { type: 'array', items: { type: 'string' } },
                  lifestyle_recommendations: { type: 'array', items: { type: 'string' } },
                  follow_up: { type: 'string' },
                  specialist_referral: { type: 'string' }
                },
                required: ['immediate_actions', 'recommended_tests', 'medication_suggestions', 'lifestyle_recommendations', 'follow_up', 'specialist_referral']
              }
            },
            required: ['body_region', 'region_confidence', 'model_version', 'findings', 'differentials', 'urgency', 'auroc', 'treatment_plan']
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
                  text: 'Please analyze this X-ray image and provide a comprehensive medical assessment.'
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
    const differentialsSet = new Set();
    const treatmentActions = new Set();
    const treatmentTests = new Set();
    const treatmentMeds = new Set();
    const treatmentLifestyle = new Set();
    let maxUrgency = 'low';
    let totalConfidence = 0;
    let totalAuroc = 0;

    validResults.forEach(result => {
      // Merge findings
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
        }
      });

      // Merge differentials
      result.differentials.forEach((d: string) => differentialsSet.add(d));

      // Merge treatment plans
      result.treatment_plan.immediate_actions.forEach((a: string) => treatmentActions.add(a));
      result.treatment_plan.recommended_tests.forEach((t: string) => treatmentTests.add(t));
      result.treatment_plan.medication_suggestions.forEach((m: string) => treatmentMeds.add(m));
      result.treatment_plan.lifestyle_recommendations.forEach((l: string) => treatmentLifestyle.add(l));

      // Track urgency
      if (result.urgency === 'critical' || (result.urgency === 'moderate' && maxUrgency !== 'critical')) {
        maxUrgency = result.urgency;
      }

      totalConfidence += result.region_confidence;
      totalAuroc += result.auroc;
    });

    const combinedAnalysis = {
      body_region: validResults[0].body_region,
      region_confidence: totalConfidence / validResults.length,
      model_version: `Multi-Model-Consensus (${validResults.map(r => r.model_version).join(', ')})`,
      specialist_agent: agent.name,
      findings: Array.from(findingsMap.values()).map(f => {
        const { sources, ...finding } = f;
        return {
          ...finding,
          description: `${finding.description} [Confirmed by ${sources}/${validResults.length} models]`
        };
      }),
      differentials: Array.from(differentialsSet),
      urgency: maxUrgency,
      auroc: totalAuroc / validResults.length,
      treatment_plan: {
        immediate_actions: Array.from(treatmentActions),
        recommended_tests: Array.from(treatmentTests),
        medication_suggestions: Array.from(treatmentMeds),
        lifestyle_recommendations: Array.from(treatmentLifestyle),
        follow_up: validResults[0].treatment_plan.follow_up,
        specialist_referral: validResults[0].treatment_plan.specialist_referral
      },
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
