import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Session } from '@supabase/supabase-js';
import { Json } from '@/integrations/supabase/types';
import XrayUploader from '@/components/XrayUploader';
import AnalysisResults from '@/components/AnalysisResults';
import PatientInfoForm, { PatientInfo } from '@/components/PatientInfoForm';
import { HistorySidebar } from '@/components/HistorySidebar';
import { Activity, LogOut, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

export interface Finding {
  name: string;
  confidence: number;
  severity: 'critical' | 'moderate' | 'mild' | 'none';
  region: { x: number; y: number; w: number; h: number };
  description: string;
}

export interface TreatmentPlan {
  immediate_actions: string[];
  recommended_tests: string[];
  medication_suggestions: string[];
  lifestyle_recommendations: string[];
  follow_up: string;
  specialist_referral: string;
}

export interface AnalysisResult {
  body_region: string;
  region_confidence: number;
  model_version: string;
  timestamp: string;
  findings: Finding[];
  differentials: string[];
  urgency: 'critical' | 'moderate' | 'low';
  auroc: number;
  treatment_plan?: TreatmentPlan;
}

const IndexProtected = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<'info' | 'upload' | 'results'>('info');
  const [patientInfo, setPatientInfo] = useState<PatientInfo | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | undefined>();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (!session) {
        navigate('/auth');
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (!session) {
        navigate('/auth');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/auth');
  };

  const handlePatientInfoSubmit = (info: PatientInfo) => {
    setPatientInfo(info);
    setStep('upload');
  };

  const handleSkipPatientInfo = () => {
    setPatientInfo(null);
    setStep('upload');
  };

  const saveAnalysisToDatabase = async (result: AnalysisResult, imageUrl: string, patientData: PatientInfo | null) => {
    if (!session?.user?.id || !patientData) return;

    try {
      const { error } = await supabase.from('xray_analyses').insert({
        doctor_id: session.user.id,
        patient_first_name: patientData.firstName,
        patient_initial: patientData.initial,
        patient_age: patientData.age ? parseInt(patientData.age) : null,
        patient_gender: patientData.gender,
        image_url: imageUrl,
        findings: result.findings as unknown as Json,
        differential_diagnosis: result.differentials as unknown as Json,
        treatment_plan: (result.treatment_plan || {}) as unknown as Json,
        confidence_score: result.region_confidence,
        urgency_level: result.urgency,
        model_agreement: result.model_version,
      });

      if (error) throw error;

      toast({
        title: "Analysis saved",
        description: "The analysis has been saved to your history.",
      });
    } catch (error) {
      console.error('Error saving analysis:', error);
      toast({
        variant: "destructive",
        title: "Failed to save",
        description: "Could not save analysis to database.",
      });
    }
  };

  const handleAnalysisComplete = async (result: AnalysisResult, image: string) => {
    setAnalysisResult(result);
    setSelectedImage(image);
    setStep('results');
    
    if (patientInfo) {
      await saveAnalysisToDatabase(result, image, patientInfo);
    }
  };

  const loadAnalysisFromHistory = async (id: string) => {
    try {
      const { data, error } = await supabase
        .from('xray_analyses')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;

      setSelectedAnalysisId(id);
      setPatientInfo({
        firstName: data.patient_first_name,
        initial: data.patient_initial,
        age: data.patient_age?.toString() || '',
        gender: data.patient_gender || '',
        bodyPart: '',
        symptoms: '',
        medicalHistory: '',
        currentMedications: '',
      });

      setAnalysisResult({
        body_region: 'Loaded from history',
        region_confidence: data.confidence_score || 0,
        model_version: data.model_agreement || 'Unknown',
        timestamp: data.created_at,
        findings: data.findings as unknown as Finding[],
        differentials: data.differential_diagnosis as unknown as string[],
        urgency: data.urgency_level as 'critical' | 'moderate' | 'low',
        auroc: 0.95,
        treatment_plan: data.treatment_plan as unknown as TreatmentPlan,
      });

      setSelectedImage(data.image_url);
      setStep('results');
    } catch (error) {
      console.error('Error loading analysis:', error);
      toast({
        variant: "destructive",
        title: "Failed to load",
        description: "Could not load analysis from history.",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary to-background flex">
      <HistorySidebar onSelectAnalysis={loadAnalysisFromHistory} selectedId={selectedAnalysisId} />
      
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="border-b border-border/40 glass-effect sticky top-0 z-50 shadow-md">
          <div className="container mx-auto px-4 py-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 gradient-primary rounded-xl shadow-lg animate-glow">
                  <Activity className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                    AI X-Ray Analyzer
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Advanced medical imaging analysis powered by AI
                  </p>
                </div>
              </div>
              <Button variant="outline" onClick={handleSignOut} className="gap-2">
                <LogOut className="w-4 h-4" />
                Sign Out
              </Button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="container mx-auto px-4 py-8 flex-1">
          <div className="max-w-7xl mx-auto">
            {step === 'info' && (
              <PatientInfoForm
                onSubmit={handlePatientInfoSubmit}
                onSkip={handleSkipPatientInfo}
              />
            )}

            {step === 'upload' && (
              <XrayUploader
                patientInfo={patientInfo}
                onAnalysisComplete={handleAnalysisComplete}
              />
            )}

            {step === 'results' && analysisResult && selectedImage && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
                <AnalysisResults
                  result={analysisResult}
                  imageUrl={selectedImage}
                  patientInfo={patientInfo}
                  onStartOver={() => {
                    setStep('info');
                    setAnalysisResult(null);
                    setSelectedImage(null);
                    setPatientInfo(null);
                    setSelectedAnalysisId(undefined);
                  }}
                />
              </div>
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="mt-20 border-t border-border/40 glass-effect py-8">
          <div className="container mx-auto px-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse"></div>
              <p className="text-sm font-medium text-foreground">
                Powered by Lovable AI
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              For research and educational purposes only • Not a substitute for professional medical advice
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default IndexProtected;
