import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { format } from "date-fns";

interface HistoryItem {
  id: string;
  patient_first_name: string;
  patient_initial: string;
  patient_age?: number;
  created_at: string;
}

interface HistorySidebarProps {
  onSelectAnalysis: (id: string) => void;
  selectedId?: string;
}

export const HistorySidebar = ({ onSelectAnalysis, selectedId }: HistorySidebarProps) => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();

    const channel = supabase
      .channel('xray_analyses_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'xray_analyses'
        },
        () => {
          loadHistory();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('xray_analyses')
        .select('id, patient_first_name, patient_initial, patient_age, created_at')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setHistory(data || []);
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="w-64 border-r bg-muted/30 p-4 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="w-64 border-r bg-muted/30 flex flex-col">
      <div className="p-4 border-b">
        <h2 className="font-semibold text-lg">Analysis History</h2>
        <p className="text-sm text-muted-foreground">{history.length} records</p>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-2">
          {history.map((item) => (
            <Card
              key={item.id}
              className={`p-3 cursor-pointer hover:bg-accent transition-colors ${
                selectedId === item.id ? 'bg-accent border-primary' : ''
              }`}
              onClick={() => onSelectAnalysis(item.id)}
            >
              <div className="font-medium text-sm">
                {item.patient_first_name} {item.patient_initial}.
              </div>
              {item.patient_age && (
                <div className="text-xs text-muted-foreground">Age: {item.patient_age}</div>
              )}
              <div className="text-xs text-muted-foreground mt-1">
                {format(new Date(item.created_at), 'MMM d, yyyy h:mm a')}
              </div>
            </Card>
          ))}
          {history.length === 0 && (
            <div className="text-center text-muted-foreground text-sm py-8">
              No analyses yet
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};
