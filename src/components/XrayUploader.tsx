import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Upload, Loader2, Image as ImageIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import type { AnalysisResult } from '@/pages/Index';
import type { PatientInfo } from './PatientInfoForm';

interface XrayUploaderProps {
  patientInfo: PatientInfo | null;
  onAnalysisComplete: (result: AnalysisResult, imageData: string) => void;
}

const XrayUploader = ({ patientInfo, onAnalysisComplete }: XrayUploaderProps) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const { toast } = useToast();

  const handleFile = async (file: File) => {
    console.log('File selected:', file.name, file.type, file.size);
    
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload an image file (JPG, PNG, etc.)',
        variant: 'destructive',
      });
      return;
    }

    setIsAnalyzing(true);
    console.log('Starting analysis...');

    try {
      // Convert image to base64
      const reader = new FileReader();
      reader.onload = async (e) => {
        const imageData = e.target?.result as string;
        console.log('Image loaded, size:', imageData.length, 'bytes');

        try {
          toast({
            title: 'Analyzing X-ray',
            description: 'AI is analyzing the image...',
          });

          console.log('Calling edge function...');
          const { data, error } = await supabase.functions.invoke('analyze-xray', {
            body: { imageData, patientInfo },
          });

          console.log('Edge function response:', { data, error });

          if (error) {
            console.error('Edge function error:', error);
            throw error;
          }

          toast({
            title: 'Analysis complete',
            description: `Detected: ${data.body_region}`,
          });

          onAnalysisComplete(data, imageData);
        } catch (error) {
          console.error('Analysis error:', error);
          toast({
            title: 'Analysis failed',
            description: error instanceof Error ? error.message : 'Unknown error occurred',
            variant: 'destructive',
          });
        } finally {
          setIsAnalyzing(false);
        }
      };

      reader.onerror = () => {
        console.error('FileReader error');
        toast({
          title: 'Error reading file',
          description: 'Could not read the image file',
          variant: 'destructive',
        });
        setIsAnalyzing(false);
      };

      console.log('Reading file as data URL...');
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('File reading error:', error);
      toast({
        title: 'Error',
        description: 'Failed to read image file',
        variant: 'destructive',
      });
      setIsAnalyzing(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  return (
    <Card className={`p-10 border-2 border-dashed glass-effect shadow-xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 duration-700 ${
      dragActive ? 'border-primary shadow-2xl scale-105' : 'border-border/50'
    }`}>
      <form
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onSubmit={(e) => e.preventDefault()}
      >
        <input
          type="file"
          id="xray-upload"
          className="hidden"
          accept="image/*"
          onChange={handleChange}
          disabled={isAnalyzing}
        />

        <label
          htmlFor="xray-upload"
          className="flex flex-col items-center justify-center cursor-pointer"
        >
          <div className={`p-8 rounded-2xl mb-6 transition-all duration-500 ${
            isAnalyzing 
              ? 'gradient-primary shadow-lg animate-glow' 
              : 'bg-gradient-to-br from-primary/10 to-accent/10 hover:from-primary/20 hover:to-accent/20'
          }`}>
            {isAnalyzing ? (
              <Loader2 className="w-20 h-20 text-white animate-spin" />
            ) : (
              <ImageIcon className="w-20 h-20 text-primary" />
            )}
          </div>

          <h3 className="text-3xl font-bold text-foreground mb-3">
            {isAnalyzing ? 'Analyzing X-ray...' : 'Upload X-ray Image'}
          </h3>

          <p className="text-muted-foreground text-center mb-8 max-w-lg text-lg">
            {isAnalyzing
              ? 'AI is examining the image and detecting abnormalities'
              : 'Drag and drop or click to upload an X-ray image for AI analysis'}
          </p>

          {!isAnalyzing && (
            <Button type="button" size="lg" className="gap-2 gradient-primary border-0 shadow-lg hover:shadow-xl transition-all px-8 py-6 text-lg">
              <Upload className="w-6 h-6" />
              Select Image
            </Button>
          )}

          {isAnalyzing && (
            <div className="w-full max-w-md mt-6">
              <div className="h-3 bg-secondary rounded-full overflow-hidden shadow-inner">
                <div className="h-full gradient-primary animate-pulse transition-all duration-1000" 
                     style={{ width: '75%' }} />
              </div>
              <p className="text-sm text-muted-foreground text-center mt-3">
                Processing... Please wait
              </p>
            </div>
          )}
        </label>
      </form>
    </Card>
  );
};

export default XrayUploader;
