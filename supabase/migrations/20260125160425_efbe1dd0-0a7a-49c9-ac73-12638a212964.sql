-- Add UPDATE policy for xray_analyses table
CREATE POLICY "Doctors can update own analyses" 
ON public.xray_analyses 
FOR UPDATE 
USING (auth.uid() = doctor_id)
WITH CHECK (auth.uid() = doctor_id);