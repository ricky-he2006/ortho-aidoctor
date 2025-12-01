-- Add body_part column to xray_analyses table
ALTER TABLE public.xray_analyses 
ADD COLUMN IF NOT EXISTS body_part TEXT;

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_xray_analyses_body_part ON public.xray_analyses(body_part);