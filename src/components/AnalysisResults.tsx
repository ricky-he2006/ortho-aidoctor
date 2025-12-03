import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AlertCircle, Activity, Target, TrendingUp, Pill, Stethoscope, Heart, RotateCcw, GraduationCap } from 'lucide-react';
import type { AnalysisResult } from '@/pages/Index';
import type { PatientInfo } from './PatientInfoForm';
import { TrainingDataSubmission } from './TrainingDataSubmission';

interface AnalysisResultsProps {
  result: AnalysisResult;
  imageUrl: string;
  patientInfo: PatientInfo | null;
  onStartOver: () => void;
}

const AnalysisResults = ({ result, imageUrl, patientInfo, onStartOver }: AnalysisResultsProps) => {
  const [showTrainingForm, setShowTrainingForm] = useState(false);

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'critical':
        return 'bg-medical-red text-white';
      case 'moderate':
        return 'bg-medical-orange text-white';
      case 'low':
        return 'bg-medical-green text-white';
      default:
        return 'bg-muted';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'text-medical-red';
      case 'moderate':
        return 'text-medical-orange';
      case 'mild':
        return 'text-medical-teal';
      case 'none':
        return 'text-medical-green';
      default:
        return 'text-muted-foreground';
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
      {/* Header Card */}
      <Card className="p-8 glass-effect border-2 border-primary/20 shadow-xl">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 gradient-primary rounded-xl shadow-md">
            <Activity className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Analysis Complete
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="outline" className="text-base px-4 py-2 border-2 border-primary/30 bg-primary/5">
            {result.body_region}
          </Badge>
          <Badge className={`${getUrgencyColor(result.urgency)} text-base px-4 py-2 shadow-md`}>
            {result.urgency.toUpperCase()} Priority
          </Badge>
          <div className="px-4 py-2 rounded-lg bg-muted/50">
            <span className="text-sm font-medium text-foreground">
              Confidence: {(result.region_confidence * 100).toFixed(1)}%
            </span>
          </div>
        </div>
      </Card>

      {/* X-ray Image with Interactive Findings */}
      <Card className="p-6 glass-effect border-2 border-border/50 shadow-lg">
        <h3 className="text-xl font-bold mb-5 flex items-center gap-3">
          <div className="p-2 gradient-primary rounded-lg">
            <Target className="w-5 h-5 text-white" />
          </div>
          X-ray Image with Findings
          <Badge variant="outline" className="ml-auto">
            Hover over markers for details
          </Badge>
        </h3>
        <div className="relative rounded-xl overflow-hidden bg-black/5 shadow-md border-2 border-border/30">
          <img
            src={imageUrl}
            alt="X-ray"
            className="w-full h-auto"
          />
          
          {/* Finding markers overlay */}
          <TooltipProvider>
            {result.findings
              .filter((finding) => finding.confidence >= 0.85)
              .map((finding, index) => (
              <Tooltip key={index} delayDuration={0}>
                <TooltipTrigger asChild>
                  <div
                    className="absolute cursor-pointer animate-pulse hover:animate-none transition-all"
                    style={{
                      left: `${finding.region.x * 100}%`,
                      top: `${finding.region.y * 100}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    <div className={`w-8 h-8 rounded-full border-4 ${
                      finding.severity === 'critical' ? 'border-medical-red bg-medical-red/30' :
                      finding.severity === 'moderate' ? 'border-medical-orange bg-medical-orange/30' :
                      finding.severity === 'mild' ? 'border-medical-teal bg-medical-teal/30' :
                      'border-medical-green bg-medical-green/30'
                    } flex items-center justify-center shadow-lg`}>
                      <span className="text-white font-bold text-xs">{index + 1}</span>
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="right" className="max-w-xs p-4 bg-popover border-2 border-border">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm">{finding.name}</h4>
                      <Badge variant="outline" className={`${getSeverityColor(finding.severity)} text-xs`}>
                        {finding.severity}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {finding.description}
                    </p>
                    <div className="pt-2 border-t border-border">
                      <span className="text-xs font-medium">
                        Confidence: {(finding.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </TooltipContent>
              </Tooltip>
            ))}
          </TooltipProvider>
        </div>
      </Card>

      {/* Findings List */}
      <Card className="p-6 glass-effect border-2 border-border/50 shadow-lg">
        <h3 className="text-xl font-bold mb-5 flex items-center gap-3">
          <div className="p-2 gradient-primary rounded-lg">
            <AlertCircle className="w-5 h-5 text-white" />
          </div>
          Clinical Findings ({result.findings.length})
        </h3>
        <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
          {result.findings.map((finding, index) => (
            <div
              key={index}
              className="p-5 rounded-xl border-2 border-border/50 bg-gradient-to-br from-background to-muted/20 hover:shadow-lg transition-all duration-300"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full gradient-primary flex items-center justify-center text-white text-xs font-bold">
                    {index + 1}
                  </span>
                  <h4 className="font-bold text-foreground text-lg">{finding.name}</h4>
                </div>
                <Badge
                  variant="outline"
                  className={`${getSeverityColor(finding.severity)} px-3 py-1 font-semibold border-2`}
                >
                  {finding.severity}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground mb-3 leading-relaxed">
                {finding.description}
              </p>
              <div className="flex items-center gap-4 text-xs font-medium">
                <span className="px-3 py-1 rounded-full bg-primary/10 text-primary">
                  Confidence: {(finding.confidence * 100).toFixed(1)}%
                </span>
                <span className="px-3 py-1 rounded-full bg-muted">
                  Region: {(finding.region.x * 100).toFixed(0)}%, {(finding.region.y * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          ))}
          {result.findings.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success/10 flex items-center justify-center">
                <Activity className="w-8 h-8 text-success" />
              </div>
              <p className="text-lg font-medium">No significant abnormalities detected</p>
            </div>
          )}
        </div>
      </Card>

      {/* Differential Diagnoses */}
      <Card className="p-6 glass-effect border-2 border-border/50 shadow-lg">
        <h3 className="text-xl font-bold mb-5 flex items-center gap-3">
          <div className="p-2 gradient-primary rounded-lg">
            <TrendingUp className="w-5 h-5 text-white" />
          </div>
          Differential Diagnoses
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {result.differentials.map((differential, index) => (
            <div
              key={index}
              className="p-4 rounded-xl border-2 border-border/50 bg-gradient-to-br from-background to-muted/20 hover:shadow-md transition-all duration-300"
            >
              <div className="flex items-start gap-2">
                <span className="flex-shrink-0 w-6 h-6 rounded-full gradient-primary flex items-center justify-center text-white text-xs font-bold">
                  {index + 1}
                </span>
                <span className="text-sm font-medium leading-relaxed">{differential}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Treatment Plan */}
      {result.treatment_plan && (
        <Card className="p-8 glass-effect border-2 border-primary/30 shadow-xl">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-2xl font-bold flex items-center gap-3">
              <div className="p-3 gradient-primary rounded-xl shadow-md">
                <Stethoscope className="w-6 h-6 text-white" />
              </div>
              Recommended Treatment Plan
            </h3>
            {patientInfo && (
              <Badge variant="outline" className="px-4 py-2 text-sm border-2 border-primary/40 bg-primary/10">
                Personalized for {patientInfo.firstName} {patientInfo.initial}.
              </Badge>
            )}
          </div>

          <div className="space-y-6">
            {/* Immediate Actions */}
            {result.treatment_plan.immediate_actions.length > 0 && (
              <div>
                <h4 className="font-semibold text-medical-red mb-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  Immediate Actions Required
                </h4>
                <ul className="space-y-2">
                  {result.treatment_plan.immediate_actions.map((action, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <span className="text-medical-red mt-1">•</span>
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recommended Tests */}
            {result.treatment_plan.recommended_tests.length > 0 && (
              <div>
                <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Activity className="w-4 h-4" />
                  Additional Tests Recommended
                </h4>
                <ul className="space-y-2">
                  {result.treatment_plan.recommended_tests.map((test, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <span className="text-primary mt-1">•</span>
                      <span>{test}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Medication Suggestions */}
            {result.treatment_plan.medication_suggestions.length > 0 && (
              <div>
                <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Pill className="w-4 h-4" />
                  Medication Considerations
                </h4>
                <ul className="space-y-2">
                  {result.treatment_plan.medication_suggestions.map((med, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <span className="text-primary mt-1">•</span>
                      <span>{med}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Lifestyle Recommendations */}
            {result.treatment_plan.lifestyle_recommendations.length > 0 && (
              <div>
                <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Heart className="w-4 h-4" />
                  Lifestyle Recommendations
                </h4>
                <ul className="space-y-2">
                  {result.treatment_plan.lifestyle_recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <span className="text-medical-green mt-1">•</span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Follow-up */}
            <div className="pt-4 border-t border-border">
              <h4 className="font-semibold text-foreground mb-2">Follow-up Schedule</h4>
              <p className="text-sm text-muted-foreground">{result.treatment_plan.follow_up}</p>
            </div>

            {/* Specialist Referral */}
            <div className="pt-2">
              <h4 className="font-semibold text-foreground mb-2">Specialist Consultation</h4>
              <p className="text-sm text-muted-foreground">{result.treatment_plan.specialist_referral}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Training Data Submission */}
      {showTrainingForm ? (
        <TrainingDataSubmission
          result={result}
          imageUrl={imageUrl}
          patientInfo={patientInfo}
          onClose={() => setShowTrainingForm(false)}
        />
      ) : (
        <Card className="p-6 glass-effect border-2 border-accent/20 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 gradient-primary rounded-lg">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground">Improve the AI</h4>
                <p className="text-sm text-muted-foreground">
                  Submit your revised diagnosis as training data
                </p>
              </div>
            </div>
            <Button
              onClick={() => setShowTrainingForm(true)}
              variant="outline"
              className="gap-2 border-2 border-accent/40 hover:bg-accent/10"
            >
              <GraduationCap className="w-4 h-4" />
              Submit Training Data
            </Button>
          </div>
        </Card>
      )}

      {/* Actions */}
      <div className="flex justify-center pt-4">
        <Button 
          onClick={onStartOver} 
          variant="outline" 
          size="lg" 
          className="gap-3 px-8 py-6 text-lg border-2 hover:border-primary hover:bg-primary/5 transition-all"
        >
          <RotateCcw className="w-5 h-5" />
          Analyze Another X-ray
        </Button>
      </div>

      {/* Disclaimer */}
      <Card className="p-6 bg-gradient-to-r from-warning/10 to-warning/5 border-2 border-warning/30 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-warning/20 rounded-lg mt-0.5">
            <AlertCircle className="w-5 h-5 text-warning" />
          </div>
          <div>
            <p className="font-bold text-foreground mb-2">Medical Disclaimer</p>
            <p className="text-sm text-foreground/80 leading-relaxed">
              This AI analysis and treatment recommendations are for educational and research purposes only. 
              They should not be used as a substitute for professional medical advice, diagnosis, or treatment. 
              Always consult with qualified healthcare professionals before making any medical decisions.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default AnalysisResults;
