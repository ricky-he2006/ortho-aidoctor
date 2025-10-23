import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Activity, Target, TrendingUp } from 'lucide-react';
import type { AnalysisResult } from '@/pages/Index';

interface AnalysisResultsProps {
  result: AnalysisResult;
  imageUrl: string;
}

const AnalysisResults = ({ result, imageUrl }: AnalysisResultsProps) => {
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
    <div className="space-y-6">
      {/* Header Card */}
      <Card className="p-6 bg-card/80 backdrop-blur-sm border-2">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Activity className="w-6 h-6 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">
                Analysis Complete
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <Badge variant="outline" className="text-sm px-3 py-1">
                {result.body_region}
              </Badge>
              <Badge className={getUrgencyColor(result.urgency)}>
                {result.urgency.toUpperCase()} Priority
              </Badge>
              <span className="text-sm text-muted-foreground">
                Confidence: {(result.region_confidence * 100).toFixed(1)}%
              </span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Model</p>
            <p className="font-semibold text-foreground">{result.model_version}</p>
            <p className="text-xs text-muted-foreground mt-1">
              AUROC: {(result.auroc * 100).toFixed(1)}%
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* X-ray Image */}
        <Card className="p-6 bg-card/80 backdrop-blur-sm">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" />
            X-ray Image
          </h3>
          <div className="relative rounded-lg overflow-hidden bg-black/5">
            <img
              src={imageUrl}
              alt="X-ray"
              className="w-full h-auto"
            />
          </div>
        </Card>

        {/* Findings */}
        <Card className="p-6 bg-card/80 backdrop-blur-sm">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-primary" />
            Clinical Findings ({result.findings.length})
          </h3>
          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
            {result.findings.map((finding, index) => (
              <div
                key={index}
                className="p-4 rounded-lg border border-border bg-background/50"
              >
                <div className="flex items-start justify-between mb-2">
                  <h4 className="font-semibold text-foreground">{finding.name}</h4>
                  <Badge
                    variant="outline"
                    className={getSeverityColor(finding.severity)}
                  >
                    {finding.severity}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  {finding.description}
                </p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>Confidence: {(finding.confidence * 100).toFixed(1)}%</span>
                  <span>
                    Region: {(finding.region.x * 100).toFixed(0)}%,{' '}
                    {(finding.region.y * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            ))}
            {result.findings.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <p>No significant abnormalities detected</p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Differential Diagnoses */}
      <Card className="p-6 bg-card/80 backdrop-blur-sm">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary" />
          Differential Diagnoses
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {result.differentials.map((differential, index) => (
            <div
              key={index}
              className="p-3 rounded-lg border border-border bg-background/50 text-sm"
            >
              <span className="font-medium text-primary mr-2">{index + 1}.</span>
              {differential}
            </div>
          ))}
        </div>
      </Card>

      {/* Disclaimer */}
      <Card className="p-4 bg-warning/10 border-warning/20">
        <p className="text-sm text-foreground flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-warning" />
          <span>
            <strong>Medical Disclaimer:</strong> This AI analysis is for
            educational and research purposes only. It should not be used as a
            substitute for professional medical advice, diagnosis, or treatment.
            Always consult with qualified healthcare professionals.
          </span>
        </p>
      </Card>
    </div>
  );
};

export default AnalysisResults;
