import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { User, Calendar, Activity, FileText } from 'lucide-react';

export interface PatientInfo {
  name: string;
  age: string;
  gender: string;
  symptoms: string;
  medicalHistory: string;
  currentMedications: string;
}

interface PatientInfoFormProps {
  onSubmit: (info: PatientInfo) => void;
  onSkip: () => void;
}

const PatientInfoForm = ({ onSubmit, onSkip }: PatientInfoFormProps) => {
  const [formData, setFormData] = useState<PatientInfo>({
    name: '',
    age: '',
    gender: '',
    symptoms: '',
    medicalHistory: '',
    currentMedications: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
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
            Provide details for personalized treatment recommendations
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="flex items-center gap-2">
              <User className="w-4 h-4" />
              Patient Name
            </Label>
            <Input
              id="name"
              placeholder="John Doe"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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

        <div className="flex gap-3 pt-6">
          <Button type="submit" className="flex-1 gradient-primary border-0 shadow-lg hover:shadow-xl transition-all">
            Continue to Analysis
          </Button>
          <Button type="button" variant="outline" onClick={onSkip} className="border-2">
            Skip (Analysis Only)
          </Button>
        </div>
      </form>
    </Card>
  );
};

export default PatientInfoForm;
