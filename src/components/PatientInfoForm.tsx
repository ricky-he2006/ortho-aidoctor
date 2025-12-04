import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { User, Calendar, Activity, FileText, Upload, Loader2, Cigarette, HeartPulse, FlaskConical } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface PatientInfo {
  firstName: string;
  initial: string;
  age: string;
  gender: string;
  bodyPart?: string;
  symptoms: string;
  medicalHistory: string;
  currentMedications: string;
  // New fields for enhanced clinical integration
  smokingStatus: 'never' | 'former' | 'current' | '';
  packYears?: string;
  comorbidities: string[];
  recentLabResults: string;
  allergies: string;
  familyHistory: string;
}

interface PatientInfoFormProps {
  onSubmit: (info: PatientInfo) => void;
}

const COMORBIDITY_OPTIONS = [
  'Diabetes',
  'Hypertension',
  'COPD',
  'Asthma',
  'Heart Disease',
  'Cancer',
  'Kidney Disease',
  'Liver Disease',
  'Obesity',
  'Immunocompromised',
];

const PatientInfoForm = ({ onSubmit }: PatientInfoFormProps) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [formData, setFormData] = useState<PatientInfo>({
    firstName: '',
    initial: '',
    age: '',
    gender: '',
    symptoms: '',
    medicalHistory: '',
    currentMedications: '',
    smokingStatus: '',
    packYears: '',
    comorbidities: [],
    recentLabResults: '',
    allergies: '',
    familyHistory: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  const handleComorbidityToggle = (comorbidity: string) => {
    setFormData(prev => ({
      ...prev,
      comorbidities: prev.comorbidities.includes(comorbidity)
        ? prev.comorbidities.filter(c => c !== comorbidity)
        : [...prev.comorbidities, comorbidity]
    }));
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.type !== 'application/pdf') {
      toast({
        title: "Invalid file",
        description: "Please upload a PDF document",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const text = event.target?.result as string;
          
          const { data, error } = await supabase.functions.invoke('extract-patient-info', {
            body: { text }
          });

          if (error) throw error;

          if (data?.patientInfo) {
            const nameParts = (data.patientInfo.name || '').split(' ');
            const firstName = nameParts[0] || '';
            const initial = nameParts.length > 1 ? nameParts[nameParts.length - 1].charAt(0).toUpperCase() : '';
            
            setFormData(prev => ({
              ...prev,
              firstName,
              initial,
              age: data.patientInfo.age?.toString() || '',
              gender: data.patientInfo.gender || '',
              symptoms: data.patientInfo.symptoms || '',
              medicalHistory: data.patientInfo.medicalHistory || '',
              currentMedications: data.patientInfo.currentMedications || '',
            }));
            toast({
              title: "Document processed",
              description: "Patient information extracted successfully. Please review and edit as needed.",
            });
          }
        } catch (error) {
          console.error('Error processing PDF:', error);
          toast({
            title: "Processing failed",
            description: "Could not extract patient information from PDF",
            variant: "destructive",
          });
        } finally {
          setIsProcessing(false);
        }
      };
      reader.readAsText(file);
    } catch (error) {
      console.error('Error reading file:', error);
      toast({
        title: "Error",
        description: "Failed to read PDF file",
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  return (
    <Card className="p-8 glass-effect border-2 border-primary/20 shadow-xl animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center gap-4 mb-8">
        <div className="p-3 gradient-primary rounded-xl shadow-md">
          <User className="w-7 h-7 text-white" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-foreground">Patient Information</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Complete clinical data enables personalized AI diagnosis and treatment
          </p>
        </div>
      </div>

      {/* PDF Upload Option */}
      <div className="mb-6 p-4 border-2 border-dashed border-primary/30 rounded-lg bg-primary/5 hover:border-primary/50 transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={handlePdfUpload}
          className="hidden"
          disabled={isProcessing}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessing}
          className="w-full border-2"
        >
          {isProcessing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing PDF...
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              Upload PDF to Auto-Fill
            </>
          )}
        </Button>
        <p className="text-xs text-muted-foreground text-center mt-2">
          Upload a medical document PDF to automatically extract patient information
        </p>
      </div>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">
            Or enter manually
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName" className="flex items-center gap-2">
              <User className="w-4 h-4" />
              First Name *
            </Label>
            <Input
              id="firstName"
              placeholder="John"
              value={formData.firstName}
              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="initial" className="flex items-center gap-2">
              <User className="w-4 h-4" />
              Last Initial *
            </Label>
            <Input
              id="initial"
              placeholder="D"
              maxLength={1}
              value={formData.initial}
              onChange={(e) => setFormData({ ...formData, initial: e.target.value.toUpperCase() })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="age" className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Age
            </Label>
            <Input
              id="age"
              type="number"
              placeholder="35"
              value={formData.age}
              onChange={(e) => setFormData({ ...formData, age: e.target.value })}
              required
              min="0"
              max="120"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="gender" className="flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Gender
          </Label>
          <select
            id="gender"
            className="w-full px-3 py-2 border border-input bg-background rounded-md"
            value={formData.gender}
            onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
            required
          >
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </div>

        {/* Smoking Status */}
        <div className="p-4 rounded-lg border-2 border-border/50 bg-muted/20">
          <Label className="flex items-center gap-2 mb-3">
            <Cigarette className="w-4 h-4" />
            Smoking Status
          </Label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(['never', 'former', 'current'] as const).map((status) => (
              <Button
                key={status}
                type="button"
                variant={formData.smokingStatus === status ? 'default' : 'outline'}
                className="capitalize"
                onClick={() => setFormData({ ...formData, smokingStatus: status })}
              >
                {status}
              </Button>
            ))}
          </div>
          {(formData.smokingStatus === 'current' || formData.smokingStatus === 'former') && (
            <div className="mt-3">
              <Label htmlFor="packYears" className="text-sm">Pack Years (packs/day × years)</Label>
              <Input
                id="packYears"
                type="number"
                placeholder="e.g., 20"
                value={formData.packYears}
                onChange={(e) => setFormData({ ...formData, packYears: e.target.value })}
                className="mt-1"
              />
            </div>
          )}
        </div>

        {/* Comorbidities */}
        <div className="p-4 rounded-lg border-2 border-border/50 bg-muted/20">
          <Label className="flex items-center gap-2 mb-3">
            <HeartPulse className="w-4 h-4" />
            Comorbidities (Select all that apply)
          </Label>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {COMORBIDITY_OPTIONS.map((comorbidity) => (
              <div key={comorbidity} className="flex items-center space-x-2">
                <Checkbox
                  id={comorbidity}
                  checked={formData.comorbidities.includes(comorbidity)}
                  onCheckedChange={() => handleComorbidityToggle(comorbidity)}
                />
                <Label htmlFor={comorbidity} className="text-sm cursor-pointer">
                  {comorbidity}
                </Label>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="symptoms" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Current Symptoms
          </Label>
          <Textarea
            id="symptoms"
            placeholder="Describe current symptoms (e.g., chest pain, difficulty breathing, cough...)"
            value={formData.symptoms}
            onChange={(e) => setFormData({ ...formData, symptoms: e.target.value })}
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="medicalHistory" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Medical History
          </Label>
          <Textarea
            id="medicalHistory"
            placeholder="Any relevant medical history (e.g., previous surgeries, chronic conditions...)"
            value={formData.medicalHistory}
            onChange={(e) => setFormData({ ...formData, medicalHistory: e.target.value })}
            rows={3}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="currentMedications" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Current Medications
            </Label>
            <Textarea
              id="currentMedications"
              placeholder="List current medications (e.g., aspirin 100mg daily...)"
              value={formData.currentMedications}
              onChange={(e) => setFormData({ ...formData, currentMedications: e.target.value })}
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="allergies" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Known Allergies
            </Label>
            <Textarea
              id="allergies"
              placeholder="Drug or other allergies (e.g., Penicillin, contrast dye...)"
              value={formData.allergies}
              onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
              rows={2}
            />
          </div>
        </div>

        {/* Lab Results */}
        <div className="p-4 rounded-lg border-2 border-border/50 bg-muted/20">
          <Label htmlFor="recentLabResults" className="flex items-center gap-2 mb-2">
            <FlaskConical className="w-4 h-4" />
            Recent Lab Results (if available)
          </Label>
          <Textarea
            id="recentLabResults"
            placeholder="Paste relevant lab values (e.g., WBC: 12,000, CRP: 45, D-dimer: elevated...)"
            value={formData.recentLabResults}
            onChange={(e) => setFormData({ ...formData, recentLabResults: e.target.value })}
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="familyHistory" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Family History
          </Label>
          <Textarea
            id="familyHistory"
            placeholder="Relevant family medical history (e.g., lung cancer in father, heart disease...)"
            value={formData.familyHistory}
            onChange={(e) => setFormData({ ...formData, familyHistory: e.target.value })}
            rows={2}
          />
        </div>

        <Button type="submit" className="w-full gradient-primary border-0 shadow-lg hover:shadow-xl transition-all">
          Continue to Analysis
        </Button>
      </form>
    </Card>
  );
};

export default PatientInfoForm;