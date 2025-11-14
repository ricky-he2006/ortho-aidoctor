import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Settings as SettingsIcon, ArrowLeft, Loader2 } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';

const Settings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<'production' | 'training'>('production');

  useEffect(() => {
    loadUserPreferences();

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

  const loadUserPreferences = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setSession(session);
    
    if (!session) {
      navigate('/auth');
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_preferences')
        .select('mode')
        .eq('user_id', session.user.id)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
        throw error;
      }

      if (data) {
        setMode(data.mode as 'production' | 'training');
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!session?.user) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('user_preferences')
        .upsert({
          user_id: session.user.id,
          mode
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      toast({
        title: 'Settings saved',
        description: 'Your preferences have been updated',
      });

      navigate('/');
    } catch (error) {
      console.error('Error saving preferences:', error);
      toast({
        title: 'Error',
        description: 'Failed to save settings',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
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
      <div className="container max-w-3xl mx-auto p-6">
        <div className="mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate('/')}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div className="flex items-center gap-4">
            <div className="p-3 gradient-primary rounded-xl">
              <SettingsIcon className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">Settings</h1>
              <p className="text-muted-foreground">
                Configure your application preferences
              </p>
            </div>
          </div>
        </div>

        <Card className="p-6">
          <div className="space-y-6">
            <div className="space-y-4">
              <Label className="text-lg font-semibold">Application Mode</Label>
              
              <div className="space-y-3">
                <Card
                  className={`p-4 cursor-pointer transition-all ${
                    mode === 'production'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                  onClick={() => setMode('production')}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="mode"
                      checked={mode === 'production'}
                      onChange={() => setMode('production')}
                      className="mt-1"
                    />
                    <div>
                      <h3 className="font-semibold mb-1">Production Mode</h3>
                      <p className="text-sm text-muted-foreground">
                        Full-featured analysis with specialized AI agents. All features are pre-configured and ready to use for real patient diagnoses.
                      </p>
                    </div>
                  </div>
                </Card>

                <Card
                  className={`p-4 cursor-pointer transition-all ${
                    mode === 'training'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                  onClick={() => setMode('training')}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="mode"
                      checked={mode === 'training'}
                      onChange={() => setMode('training')}
                      className="mt-1"
                    />
                    <div>
                      <h3 className="font-semibold mb-1">Training Mode</h3>
                      <p className="text-sm text-muted-foreground">
                        Input training examples to improve AI accuracy. Upload X-rays with known diagnoses to help calibrate the specialized agents.
                      </p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            <div className="pt-4 border-t">
              <div className="flex gap-3">
                <Button onClick={handleSave} disabled={saving} className="flex-1">
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Settings'
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigate('/')}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h3 className="font-semibold mb-2">About Modes</h3>
          <ul className="text-sm text-muted-foreground space-y-2">
            <li>
              <strong>Production Mode:</strong> Use this for actual patient diagnoses. All AI agents are fully configured with specialized knowledge for different body parts.
            </li>
            <li>
              <strong>Training Mode:</strong> Use this to provide training examples that help improve the AI agents' accuracy over time.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Settings;
