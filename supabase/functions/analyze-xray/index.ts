import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

    console.log('Starting X-ray analysis...', patientInfo ? 'with patient info' : 'without patient info');

    // Build patient context for AI
    const patientContext = patientInfo ? `

PATIENT INFORMATION:
- Name: ${patientInfo.name}
- Age: ${patientInfo.age} years old
- Gender: ${patientInfo.gender}
- Current Symptoms: ${patientInfo.symptoms || 'Not provided'}
- Medical History: ${patientInfo.medicalHistory || 'Not provided'}
- Current Medications: ${patientInfo.currentMedications || 'Not provided'}

Please provide a personalized treatment plan considering this patient's specific situation.` : '';

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          {
            role: 'system',
            content: `You are an expert radiologist AI assistant analyzing X-ray images. Your task is to:
1. Identify the body region shown in the X-ray
2. Detect any pathologies or abnormalities
3. Assess severity and urgency
4. Provide differential diagnoses
5. ${patientInfo ? 'Generate a personalized treatment plan based on patient information' : 'Provide general treatment recommendations'}

Return a structured JSON response with this exact format:
{
  "body_region": "string (e.g., 'Chest', 'Hand', 'Spine')",
  "region_confidence": number (0-1),
  "model_version": "Gemini-2.5-Pro-Medical-v1.0",
  "findings": [
    {
      "name": "string (pathology name)",
      "confidence": number (0-1),
      "severity": "critical|moderate|mild|none",
      "region": {"x": number, "y": number, "w": number, "h": number},
      "description": "string (detailed clinical description)"
    }
  ],
  "differentials": ["string array of 3-5 differential diagnoses"],
  "urgency": "critical|moderate|low",
  "auroc": number (0-1, estimated model accuracy),
  "treatment_plan": {
    "immediate_actions": ["string array of immediate steps"],
    "recommended_tests": ["string array of additional tests"],
    "medication_suggestions": ["string array of medication recommendations"],
    "lifestyle_recommendations": ["string array of lifestyle changes"],
    "follow_up": "string describing follow-up schedule",
    "specialist_referral": "string describing if specialist referral needed"
  }
}

Important:
- Be precise and medically accurate
- Consider all visible abnormalities
- Provide confidence scores
- Include anatomical locations
- Use proper medical terminology
- For treatment plans, provide specific actionable recommendations
- Consider patient age, symptoms, and medical history if provided${patientContext}`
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
        tools: [
          {
            type: 'function',
            function: {
              name: 'xray_analysis',
              description: 'Complete X-ray analysis with findings',
              parameters: {
                type: 'object',
                properties: {
                  body_region: { type: 'string' },
                  region_confidence: { type: 'number' },
                  model_version: { type: 'string' },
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
        ],
        tool_choice: { type: 'function', function: { name: 'xray_analysis' } }
      }),
    });

    if (response.status === 429) {
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (response.status === 402) {
      return new Response(
        JSON.stringify({ error: 'Payment required. Please add credits to your account.' }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    console.log('AI response received');

    const toolCall = data.choices[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      throw new Error('No tool call in response');
    }

    const analysis = JSON.parse(toolCall.function.arguments);
    analysis.timestamp = new Date().toISOString();

    console.log('Analysis complete:', analysis.body_region);

    return new Response(
      JSON.stringify(analysis),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in analyze-xray function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
