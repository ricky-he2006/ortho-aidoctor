import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Upload, GraduationCap, ArrowLeft, Loader2 } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';

const Training = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [formData, setFormData] = useState({
    bodyPart: '',
    imageData: '',
    findings: '',
    diagnosis: '',
    notes: ''
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      if (!session) {
        navigate('/auth');
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) {
        navigate('/auth');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file',
        description: 'Please upload an image file',
        variant: 'destructive',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const imageData = event.target?.result as string;
      setImagePreview(imageData);
      setFormData(prev => ({ ...prev, imageData }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user) return;

    setIsSubmitting(true);
    try {
      // Parse findings and diagnosis as JSON
      let findingsJson, diagnosisJson;
      try {
        findingsJson = JSON.parse(formData.findings);
        diagnosisJson = JSON.parse(formData.diagnosis);
      } catch {
        toast({
          title: 'Invalid JSON',
          description: 'Please ensure findings and diagnosis are valid JSON format',
          variant: 'destructive',
        });
        setIsSubmitting(false);
        return;
      }

      const { error } = await supabase
        .from('training_data')
        .insert({
          doctor_id: session.user.id,
          body_part: formData.bodyPart,
          image_url: formData.imageData,
          correct_findings: findingsJson,
          correct_diagnosis: diagnosisJson,
          notes: formData.notes
        });

      if (error) throw error;

      toast({
        title: 'Training data saved',
        description: 'Your training example has been saved successfully',
      });

      // Reset form
      setFormData({
        bodyPart: '',
        imageData: '',
        findings: '',
        diagnosis: '',
        notes: ''
      });
      setImagePreview('');
    } catch (error) {
      console.error('Error saving training data:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save training data',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container max-w-4xl mx-auto p-6">
        <div className="mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate('/')}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Analysis
          </Button>
          <div className="flex items-center gap-4">
            <div className="p-3 gradient-primary rounded-xl">
              <GraduationCap className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">Training Mode</h1>
              <p className="text-muted-foreground">
                Input training examples to improve AI agent accuracy
              </p>
            </div>
          </div>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="bodyPart">Body Part / Region *</Label>
              <select
                id="bodyPart"
                className="w-full px-3 py-2 border border-input bg-background rounded-md"
                value={formData.bodyPart}
                onChange={(e) => setFormData({ ...formData, bodyPart: e.target.value })}
                required
              >
                <option value="">Select body part</option>
                <option value="chest">Chest</option>
                <option value="skull">Skull / Head</option>
                <option value="spine">Spine</option>
                <option value="extremities">Extremities (Arms/Legs)</option>
                <option value="abdomen">Abdomen</option>
                <option value="pelvis">Pelvis</option>
                <option value="dental">Dental</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="image">X-Ray Image *</Label>
              <div className="border-2 border-dashed border-input rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                <input
                  type="file"
                  id="image"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                  required
                />
                <label htmlFor="image" className="cursor-pointer">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="max-h-64 mx-auto rounded"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <Upload className="w-12 h-12 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Click to upload X-ray image
                      </p>
                    </div>
                  )}
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="findings">Correct Findings (JSON format) *</Label>
              <Textarea
                id="findings"
                placeholder='[{"name": "Pneumonia", "severity": "moderate", "confidence": 0.95, "description": "..."}]'
                value={formData.findings}
                onChange={(e) => setFormData({ ...formData, findings: e.target.value })}
                rows={6}
                required
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Provide findings in JSON array format with name, severity, confidence, and description
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="diagnosis">Correct Diagnosis (JSON format) *</Label>
              <Textarea
                id="diagnosis"
                placeholder='["Primary diagnosis", "Secondary diagnosis", "Tertiary diagnosis"]'
                value={formData.diagnosis}
                onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                rows={4}
                required
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Provide differential diagnoses as a JSON array
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Additional Notes</Label>
              <Textarea
                id="notes"
                placeholder="Any additional context, edge cases, or teaching points..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
              />
            </div>

            <div className="flex gap-3">
              <Button type="submit" disabled={isSubmitting} className="flex-1">
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Training Example'
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/')}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h3 className="font-semibold mb-2">How Training Mode Works</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Upload X-rays with known diagnoses</li>
            <li>• Provide the correct findings and diagnosis in JSON format</li>
            <li>• These examples help calibrate the AI agents for better accuracy</li>
            <li>• The more examples you provide, the better the agents perform</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Training;
