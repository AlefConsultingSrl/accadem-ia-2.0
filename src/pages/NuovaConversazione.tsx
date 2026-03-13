import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Snowflake, ArrowLeft, ArrowRight } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";

interface LocalQuestion {
  localId: string;
  contenuto_testo: string;
  is_freezed: boolean;
}

interface LocalArea {
  localId: string;
  contenuto_testo: string;
  questions: LocalQuestion[];
}

function generateId() {
  return crypto.randomUUID();
}

export default function NuovaConversazione() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [nome, setNome] = useState("");
  const [areas, setAreas] = useState<LocalArea[]>([
    { localId: generateId(), contenuto_testo: "", questions: [] },
  ]);
  const [saving, setSaving] = useState(false);

  // Confirm dialog state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState<() => void>(() => {});

  const showConfirm = (message: string, action: () => void) => {
    setConfirmMessage(message);
    setConfirmAction(() => action);
    setConfirmOpen(true);
  };

  // Check if there's unsaved data
  const hasData = nome.trim().length > 0 || areas.some(a => a.contenuto_testo.trim().length > 0 || a.questions.length > 0);

  const handleBack = () => {
    if (hasData) {
      showConfirm("Hai dati non salvati. Sei sicuro di voler tornare indietro?", () => navigate("/"));
    } else {
      navigate("/");
    }
  };

  // Area operations
  const updateAreaText = (areaIdx: number, text: string) => {
    setAreas(prev => prev.map((a, i) => i === areaIdx ? { ...a, contenuto_testo: text } : a));
  };

  const addArea = () => {
    setAreas(prev => [...prev, { localId: generateId(), contenuto_testo: "", questions: [] }]);
  };

  const deleteArea = (areaIdx: number) => {
    showConfirm("Sei sicuro di voler eliminare questa area e tutte le domande associate?", () => {
      setAreas(prev => prev.filter((_, i) => i !== areaIdx));
    });
  };

  // Question operations
  const addQuestion = (areaIdx: number) => {
    setAreas(prev => prev.map((a, i) =>
      i === areaIdx
        ? { ...a, questions: [...a.questions, { localId: generateId(), contenuto_testo: "", is_freezed: false }] }
        : a
    ));
  };

  const updateQuestionText = (areaIdx: number, qIdx: number, text: string) => {
    setAreas(prev => prev.map((a, i) =>
      i === areaIdx
        ? { ...a, questions: a.questions.map((q, j) => j === qIdx ? { ...q, contenuto_testo: text } : q) }
        : a
    ));
  };

  const deleteQuestion = (areaIdx: number, qIdx: number) => {
    showConfirm("Sei sicuro di voler eliminare questa domanda?", () => {
      setAreas(prev => prev.map((a, i) =>
        i === areaIdx
          ? { ...a, questions: a.questions.filter((_, j) => j !== qIdx) }
          : a
      ));
    });
  };

  const toggleFreeze = (areaIdx: number, qIdx: number) => {
    setAreas(prev => prev.map((a, i) =>
      i === areaIdx
        ? { ...a, questions: a.questions.map((q, j) => j === qIdx ? { ...q, is_freezed: !q.is_freezed } : q) }
        : a
    ));
  };

  // Validation
  const validate = (): boolean => {
    if (!nome.trim()) {
      toast({ title: "Errore", description: "Inserisci un nome per la conversazione.", variant: "destructive" });
      return false;
    }
    if (areas.length === 0) {
      toast({ title: "Errore", description: "Inserisci almeno un'area.", variant: "destructive" });
      return false;
    }
    for (let i = 0; i < areas.length; i++) {
      if (!areas[i].contenuto_testo.trim()) {
        toast({ title: "Errore", description: `L'area ${i + 1} non può essere vuota.`, variant: "destructive" });
        return false;
      }
      for (let j = 0; j < areas[i].questions.length; j++) {
        if (!areas[i].questions[j].contenuto_testo.trim()) {
          toast({ title: "Errore", description: `La domanda [${i + 1}.${j + 1}] non può essere vuota.`, variant: "destructive" });
          return false;
        }
      }
    }
    return true;
  };

  // Save and proceed
  const handleConfirmAndProceed = async () => {
    if (!validate()) return;
    setSaving(true);

    try {
      // Check unique conversation name
      const { data: existing } = await supabase
        .from("conversations")
        .select("id")
        .eq("nome", nome.trim())
        .maybeSingle();

      if (existing) {
        toast({ title: "Errore", description: "Esiste già una conversazione con questo nome.", variant: "destructive" });
        setSaving(false);
        return;
      }

      // Create conversation
      const { data: conv, error: convError } = await supabase
        .from("conversations")
        .insert({ nome: nome.trim() })
        .select()
        .single();

      if (convError || !conv) throw convError;

      // Create areas and questions
      for (let i = 0; i < areas.length; i++) {
        const { data: areaData, error: areaError } = await supabase
          .from("areas")
          .insert({
            conversation_id: conv.id,
            numero_area: i + 1,
            contenuto_testo: areas[i].contenuto_testo.trim(),
          })
          .select()
          .single();

        if (areaError || !areaData) throw areaError;

        // Insert questions for this area
        if (areas[i].questions.length > 0) {
          const questionsToInsert = areas[i].questions.map((q, j) => ({
            area_id: areaData.id,
            numero_domanda: j + 1,
            contenuto_testo: q.contenuto_testo.trim(),
            is_freezed: q.is_freezed,
          }));

          const { error: qError } = await supabase
            .from("questions")
            .insert(questionsToInsert);

          if (qError) throw qError;
        }
      }

      toast({ title: "Successo", description: "Conversazione creata con successo!" });
      // Navigate to logic page (Prompt 4) — for now go to dashboard
      navigate(`/logica/${conv.id}`);
    } catch (error: any) {
      toast({ title: "Errore", description: error?.message || "Errore nel salvataggio.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container py-8 max-w-3xl animate-fade-in">
      <h1 className="font-display text-3xl font-bold mb-6">Setup temi</h1>

      {/* Conversation name */}
      <div className="mb-6 space-y-2">
        <Label htmlFor="conv-nome" className="text-base font-semibold">Nome conversazione</Label>
        <Input
          id="conv-nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Inserisci il nome della conversazione"
          className="text-base"
        />
      </div>

      {/* Areas */}
      <div className="space-y-6">
        {areas.map((area, areaIdx) => {
          const areaNum = areaIdx + 1;
          const areaEmpty = area.contenuto_testo.length > 0 && area.contenuto_testo.trim() === "";

          return (
            <div key={area.localId} className="border border-border rounded-lg p-4 space-y-4 bg-card">
              {/* Area header */}
              <div className="flex items-start gap-3">
                <span className="text-sm font-mono font-semibold text-primary mt-2 shrink-0">
                  [{areaNum}.0]
                </span>
                <div className="flex-1 space-y-1">
                  <Label className="text-sm font-semibold">Area</Label>
                  <textarea
                    className={`scala-textarea ${areaEmpty ? "border-destructive" : ""}`}
                    value={area.contenuto_testo}
                    onChange={(e) => updateAreaText(areaIdx, e.target.value)}
                    placeholder="Descrivi il tema dell'area..."
                  />
                </div>
                <div className="flex flex-col gap-1 mt-6">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => addQuestion(areaIdx)}
                    title="Aggiungi domanda"
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => deleteArea(areaIdx)}
                    title="Elimina area"
                    disabled={areas.length <= 1}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              {/* Questions for this area */}
              {area.questions.map((q, qIdx) => {
                const qEmpty = q.contenuto_testo.length > 0 && q.contenuto_testo.trim() === "";
                return (
                  <div key={q.localId} className="flex items-start gap-3 ml-8">
                    <span className="text-sm font-mono font-semibold text-muted-foreground mt-2 shrink-0">
                      [{areaNum}.{qIdx + 1}]
                    </span>
                    <div className="flex-1 space-y-1">
                      <Label className="text-xs text-muted-foreground">Domanda</Label>
                      <textarea
                        className={`scala-textarea ${q.is_freezed ? "opacity-50" : ""} ${qEmpty ? "border-destructive" : ""}`}
                        value={q.contenuto_testo}
                        onChange={(e) => updateQuestionText(areaIdx, qIdx, e.target.value)}
                        placeholder="Scrivi la domanda..."
                      />
                    </div>
                    <div className="flex flex-col gap-1 mt-6">
                      <Button
                        variant="outline"
                        size="icon"
                        className={`h-8 w-8 ${q.is_freezed ? "bg-accent text-accent-foreground" : ""}`}
                        onClick={() => toggleFreeze(areaIdx, qIdx)}
                        title={q.is_freezed ? "Sblocca" : "Congela"}
                      >
                        <Snowflake className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => deleteQuestion(areaIdx, qIdx)}
                        title="Elimina domanda"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}

              {/* Add question hint (appears when area has text) */}
              {area.contenuto_testo.trim().length > 0 && (
                <div className="ml-8">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground gap-1"
                    onClick={() => addQuestion(areaIdx)}
                  >
                    <Plus className="h-3 w-3" />
                    Aggiungi domanda
                  </Button>
                </div>
              )}
            </div>
          );
        })}

        {/* Add new area (appears when last area has text) */}
        {areas.length > 0 && areas[areas.length - 1].contenuto_testo.trim().length > 0 && (
          <Button variant="outline" className="w-full gap-2" onClick={addArea}>
            <Plus className="h-4 w-4" />
            Aggiungi area
          </Button>
        )}
      </div>

      {/* Bottom navigation */}
      <div className="flex justify-between mt-8 pt-6 border-t border-border">
        <Button variant="outline" onClick={handleBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Indietro
        </Button>
        <Button onClick={handleConfirmAndProceed} disabled={saving} className="gap-2">
          {saving ? "Salvataggio..." : "Conferma e procedi"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        message={confirmMessage}
        onConfirm={() => { confirmAction(); setConfirmOpen(false); }}
      />
    </div>
  );
}
