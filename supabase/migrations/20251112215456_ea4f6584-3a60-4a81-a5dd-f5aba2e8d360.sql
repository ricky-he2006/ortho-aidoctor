-- Create profiles table for doctors
CREATE TABLE public.profiles (
  id UUID NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile" 
ON public.profiles 
FOR SELECT 
USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" 
ON public.profiles 
FOR UPDATE 
USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" 
ON public.profiles 
FOR INSERT 
WITH CHECK (auth.uid() = id);

-- Create xray_analyses table
CREATE TABLE public.xray_analyses (
  id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_first_name TEXT NOT NULL,
  patient_initial TEXT NOT NULL,
  patient_age INTEGER,
  patient_gender TEXT,
  image_url TEXT NOT NULL,
  findings JSONB NOT NULL,
  differential_diagnosis JSONB NOT NULL,
  treatment_plan JSONB NOT NULL,
  confidence_score NUMERIC,
  urgency_level TEXT,
  model_agreement TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.xray_analyses ENABLE ROW LEVEL SECURITY;

-- Analyses policies
CREATE POLICY "Doctors can view own analyses" 
ON public.xray_analyses 
FOR SELECT 
USING (auth.uid() = doctor_id);

CREATE POLICY "Doctors can insert own analyses" 
ON public.xray_analyses 
FOR INSERT 
WITH CHECK (auth.uid() = doctor_id);

CREATE POLICY "Doctors can delete own analyses" 
ON public.xray_analyses 
FOR DELETE 
USING (auth.uid() = doctor_id);

-- Trigger function for auto-creating profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (new.id, new.raw_user_meta_data ->> 'full_name');
  RETURN new;
END;
$$;

-- Trigger to create profile on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();