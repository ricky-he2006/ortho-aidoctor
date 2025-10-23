import { useState } from 'react';
import XrayUploader from '@/components/XrayUploader';
import AnalysisResults from '@/components/AnalysisResults';
import PatientInfoForm, { PatientInfo } from '@/components/PatientInfoForm';
import { Activity } from 'lucide-react';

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

const Index = () => {
  const [step, setStep] = useState<'info' | 'upload' | 'results'>('info');
  const [patientInfo, setPatientInfo] = useState<PatientInfo | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const handlePatientInfoSubmit = (info: PatientInfo) => {
    setPatientInfo(info);
    setStep('upload');
  };

  const handleSkipPatientInfo = () => {
    setPatientInfo(null);
    setStep('upload');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary to-background">
      {/* Header */}
      <header className="border-b border-border/40 glass-effect sticky top-0 z-50 shadow-md">
        <div className="container mx-auto px-4 py-5">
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
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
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
              onAnalysisComplete={(result, image) => {
                setAnalysisResult(result);
                setSelectedImage(image);
                setStep('results');
              }}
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
  );
};

export default Index;
