import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { GraduationCap, Save, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import type { AnalysisResult, Finding } from '@/pages/IndexProtected';

interface TrainingDataSubmissionProps {
  result: AnalysisResult;
  imageUrl: string;
  patientInfo: any;
  onClose: () => void;
}

export const TrainingDataSubmission = ({ 
  result, 
  imageUrl, 
  patientInfo,
  onClose 
}: TrainingDataSubmissionProps) => {
  const [findings, setFindings] = useState(JSON.stringify(result.findings, null, 2));
  const [diagnosis, setDiagnosis] = useState(JSON.stringify(result.differentials, null, 2));
  const [treatmentPlan, setTreatmentPlan] = useState(
    JSON.stringify(result.treatment_plan || {}, null, 2)
  );
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    setSaving(true);
    
    try {
      // Parse the JSON inputs
      const parsedFindings = JSON.parse(findings);
      const parsedDiagnosis = JSON.parse(diagnosis);
      const parsedTreatmentPlan = JSON.parse(treatmentPlan);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No authenticated user');

      // Save to training_data table
      const { error } = await supabase.from('training_data').insert({
        doctor_id: user.id,
        body_part: result.body_region,
        image_url: imageUrl,
        correct_findings: parsedFindings,
        correct_diagnosis: parsedDiagnosis,
        notes: notes || `Treatment plan: ${JSON.stringify(parsedTreatmentPlan)}`,
      });

      if (error) throw error;

      toast({
        title: "Training data saved",
        description: "Your revised analysis will help improve the AI model.",
      });

      onClose();
    } catch (error: any) {
      console.error('Error saving training data:', error);
      toast({
        variant: "destructive",
        title: "Failed to save",
        description: error.message || "Could not save training data. Please check your JSON formatting.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-8 glass-effect border-2 border-accent/30 shadow-xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 gradient-primary rounded-xl shadow-md">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold">Submit Training Data</h3>
            <p className="text-sm text-muted-foreground">
              Review and revise the AI's analysis to improve future predictions
            </p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="w-5 h-5" />
        </Button>
      </div>

      <div className="space-y-6">
        <div className="p-4 bg-muted/50 rounded-lg border border-border">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline" className="text-xs">Patient</Badge>
            <span className="text-sm font-medium">
              {patientInfo?.firstName} {patientInfo?.initial}. • Age {patientInfo?.age}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">Body Region</Badge>
            <span className="text-sm font-medium">{result.body_region}</span>
          </div>
        </div>

        <div>
          <Label htmlFor="findings" className="text-base font-semibold mb-2 block">
            Revised Findings (JSON)
          </Label>
          <Textarea
            id="findings"
            value={findings}
            onChange={(e) => setFindings(e.target.value)}
            rows={8}
            className="font-mono text-xs"
            placeholder="Edit the findings JSON..."
          />
        </div>

        <div>
          <Label htmlFor="diagnosis" className="text-base font-semibold mb-2 block">
            Revised Differential Diagnoses (JSON)
          </Label>
          <Textarea
            id="diagnosis"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            rows={6}
            className="font-mono text-xs"
            placeholder="Edit the diagnoses JSON..."
          />
        </div>

        <div>
          <Label htmlFor="treatment" className="text-base font-semibold mb-2 block">
            Revised Treatment Plan (JSON)
          </Label>
          <Textarea
            id="treatment"
            value={treatmentPlan}
            onChange={(e) => setTreatmentPlan(e.target.value)}
            rows={8}
            className="font-mono text-xs"
            placeholder="Edit the treatment plan JSON..."
          />
        </div>

        <div>
          <Label htmlFor="notes" className="text-base font-semibold mb-2 block">
            Additional Notes (Optional)
          </Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder="Add any additional observations, corrections, or context..."
          />
        </div>

        <div className="flex gap-3 pt-4">
          <Button
            onClick={handleSubmit}
            disabled={saving}
            className="flex-1 gap-2"
            size="lg"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Training Data'}
          </Button>
          <Button
            onClick={onClose}
            variant="outline"
            disabled={saving}
            size="lg"
          >
            Cancel
          </Button>
        </div>
      </div>
    </Card>
  );
};
