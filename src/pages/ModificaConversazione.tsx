import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Snowflake, ArrowLeft, ArrowRight } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";

interface LocalQuestion {
  localId: string;
  dbId?: string;
  contenuto_testo: string;
  is_freezed: boolean;
}

interface LocalArea {
  localId: string;
  dbId?: string;
  contenuto_testo: string;
  questions: LocalQuestion[];
}

function generateId() {
  return crypto.randomUUID();
}

export default function ModificaConversazione() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [nome, setNome] = useState("");
  const [originalNome, setOriginalNome] = useState("");
  const [areas, setAreas] = useState<LocalArea[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState<() => void>(() => {});

  const showConfirm = (message: string, action: () => void) => {
    setConfirmMessage(message);
    setConfirmAction(() => action);
    setConfirmOpen(true);
  };

  useEffect(() => {
    if (!conversationId) return;
    (async () => {
      const { data: conv } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", conversationId)
        .single();

      if (!conv) {
        toast({ title: t("common.error"), description: t("editConv.notFound"), variant: "destructive" });
        navigate("/gestione");
        return;
      }

      setNome(conv.nome);
      setOriginalNome(conv.nome);

      const { data: areasData } = await supabase
        .from("areas")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("numero_area");

      const localAreas: LocalArea[] = [];
      for (const area of areasData || []) {
        const { data: questions } = await supabase
          .from("questions")
          .select("*")
          .eq("area_id", area.id)
          .order("numero_domanda");

        localAreas.push({
          localId: generateId(),
          dbId: area.id,
          contenuto_testo: area.contenuto_testo,
          questions: (questions || []).map(q => ({
            localId: generateId(),
            dbId: q.id,
            contenuto_testo: q.contenuto_testo,
            is_freezed: q.is_freezed || false,
          })),
        });
      }

      setAreas(localAreas.length > 0 ? localAreas : [{ localId: generateId(), contenuto_testo: "", questions: [] }]);
      setLoading(false);
    })();
  }, [conversationId]);

  const updateAreaText = (idx: number, text: string) =>
    setAreas(prev => prev.map((a, i) => i === idx ? { ...a, contenuto_testo: text } : a));

  const addArea = () =>
    setAreas(prev => [...prev, { localId: generateId(), contenuto_testo: "", questions: [] }]);

  const deleteArea = (idx: number) =>
    showConfirm(t("newConv.confirmDeleteArea"), () =>
      setAreas(prev => prev.filter((_, i) => i !== idx)));

  const addQuestion = (areaIdx: number) =>
    setAreas(prev => prev.map((a, i) =>
      i === areaIdx ? { ...a, questions: [...a.questions, { localId: generateId(), contenuto_testo: "", is_freezed: false }] } : a));

  const updateQuestionText = (areaIdx: number, qIdx: number, text: string) =>
    setAreas(prev => prev.map((a, i) =>
      i === areaIdx ? { ...a, questions: a.questions.map((q, j) => j === qIdx ? { ...q, contenuto_testo: text } : q) } : a));

  const deleteQuestion = (areaIdx: number, qIdx: number) =>
    showConfirm(t("newConv.confirmDeleteQuestion"), () =>
      setAreas(prev => prev.map((a, i) =>
        i === areaIdx ? { ...a, questions: a.questions.filter((_, j) => j !== qIdx) } : a)));

  const toggleFreeze = (areaIdx: number, qIdx: number) =>
    setAreas(prev => prev.map((a, i) =>
      i === areaIdx ? { ...a, questions: a.questions.map((q, j) => j === qIdx ? { ...q, is_freezed: !q.is_freezed } : q) } : a));

  const validate = (): boolean => {
    if (!nome.trim()) {
      toast({ title: t("common.error"), description: t("newConv.errNameRequired"), variant: "destructive" });
      return false;
    }
    for (let i = 0; i < areas.length; i++) {
      if (!areas[i].contenuto_testo.trim()) {
        toast({ title: t("common.error"), description: t("newConv.errAreaEmpty", { n: i + 1 }), variant: "destructive" });
        return false;
      }
      for (let j = 0; j < areas[i].questions.length; j++) {
        if (!areas[i].questions[j].contenuto_testo.trim()) {
          toast({ title: t("common.error"), description: t("newConv.errQuestionEmpty", { a: i + 1, q: j + 1 }), variant: "destructive" });
          return false;
        }
      }
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate() || !conversationId) return;
    setSaving(true);

    try {
      if (nome.trim() !== originalNome) {
        const { data: existing } = await supabase
          .from("conversations")
          .select("id")
          .eq("nome", nome.trim())
          .neq("id", conversationId)
          .maybeSingle();
        if (existing) {
          toast({ title: t("common.error"), description: t("newConv.errNameExists"), variant: "destructive" });
          setSaving(false);
          return;
        }
      }

      await supabase.from("conversations").update({ nome: nome.trim() }).eq("id", conversationId);
      await supabase.from("areas").delete().eq("conversation_id", conversationId);

      for (let i = 0; i < areas.length; i++) {
        const { data: areaData, error: areaError } = await supabase
          .from("areas")
          .insert({
            conversation_id: conversationId,
            numero_area: i + 1,
            contenuto_testo: areas[i].contenuto_testo.trim(),
          })
          .select()
          .single();

        if (areaError || !areaData) throw areaError;

        if (areas[i].questions.length > 0) {
          const questionsToInsert = areas[i].questions.map((q, j) => ({
            area_id: areaData.id,
            numero_domanda: j + 1,
            contenuto_testo: q.contenuto_testo.trim(),
            is_freezed: q.is_freezed,
          }));

          const { error: qError } = await supabase.from("questions").insert(questionsToInsert);
          if (qError) throw qError;
        }
      }

      toast({ title: t("common.success"), description: t("editConv.updateSuccess") });
      navigate(`/modifica-logica/${conversationId}`);
    } catch (error: any) {
      toast({ title: t("common.error"), description: error?.message || t("newConv.errSave"), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="container py-8 text-muted-foreground px-4">{t("common.loading")}</div>;
  }

  return (
    <div className="container py-6 sm:py-8 max-w-3xl animate-fade-in px-4 sm:px-6">
      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-6">{t("editConv.title")}</h1>

      <div className="mb-6 space-y-2">
        <Label htmlFor="conv-nome" className="text-base font-semibold">{t("newConv.convName")}</Label>
        <Input id="conv-nome" value={nome} onChange={(e) => setNome(e.target.value)} className="text-base min-h-[44px]" />
      </div>

      <div className="space-y-6">
        {areas.map((area, areaIdx) => {
          const areaNum = areaIdx + 1;
          const areaEmpty = area.contenuto_testo.length > 0 && area.contenuto_testo.trim() === "";
          return (
            <div key={area.localId} className="border border-border rounded-lg p-3 sm:p-4 space-y-4 bg-card">
              <div className="flex items-start gap-2 sm:gap-3">
                <span className="text-sm font-mono font-semibold text-primary mt-2 shrink-0">[{areaNum}.0]</span>
                <div className="flex-1 space-y-1">
                  <Label className="text-sm font-semibold">{t("newConv.area")}</Label>
                  <textarea
                    className={`scala-textarea ${areaEmpty ? "border-destructive" : ""}`}
                    value={area.contenuto_testo}
                    onChange={(e) => updateAreaText(areaIdx, e.target.value)}
                    placeholder={t("newConv.areaPlaceholder")}
                  />
                </div>
                <div className="flex flex-col gap-1 mt-6">
                  <Button variant="outline" size="icon" className="h-10 w-10 sm:h-8 sm:w-8" onClick={() => addQuestion(areaIdx)} title={t("newConv.addQuestion")}>
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-10 w-10 sm:h-8 sm:w-8 text-destructive hover:text-destructive" onClick={() => deleteArea(areaIdx)} title={t("newConv.deleteArea")} disabled={areas.length <= 1}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              {area.questions.map((q, qIdx) => {
                const qEmpty = q.contenuto_testo.length > 0 && q.contenuto_testo.trim() === "";
                return (
                  <div key={q.localId} className="flex items-start gap-2 sm:gap-3 ml-2 sm:ml-8">
                    <span className="text-sm font-mono font-semibold text-muted-foreground mt-2 shrink-0">[{areaNum}.{qIdx + 1}]</span>
                    <div className="flex-1 space-y-1">
                      <Label className="text-xs text-muted-foreground">{t("newConv.question")}</Label>
                      <textarea
                        className={`scala-textarea ${q.is_freezed ? "opacity-50" : ""} ${qEmpty ? "border-destructive" : ""}`}
                        value={q.contenuto_testo}
                        onChange={(e) => updateQuestionText(areaIdx, qIdx, e.target.value)}
                        placeholder={t("newConv.questionPlaceholder")}
                      />
                    </div>
                    <div className="flex flex-col gap-1 mt-6">
                      <Button variant="outline" size="icon" className={`h-10 w-10 sm:h-8 sm:w-8 ${q.is_freezed ? "bg-accent text-accent-foreground" : ""}`} onClick={() => toggleFreeze(areaIdx, qIdx)} title={q.is_freezed ? t("newConv.unfreeze") : t("newConv.freeze")}>
                        <Snowflake className="h-3 w-3" />
                      </Button>
                      <Button variant="outline" size="icon" className="h-10 w-10 sm:h-8 sm:w-8 text-destructive hover:text-destructive" onClick={() => deleteQuestion(areaIdx, qIdx)} title={t("newConv.deleteQuestion")}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}

              {area.contenuto_testo.trim().length > 0 && (
                <div className="ml-2 sm:ml-8">
                  <Button variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1 min-h-[44px] sm:min-h-0" onClick={() => addQuestion(areaIdx)}>
                    <Plus className="h-3 w-3" /> {t("newConv.addQuestion")}
                  </Button>
                </div>
              )}
            </div>
          );
        })}

        {areas.length > 0 && areas[areas.length - 1].contenuto_testo.trim().length > 0 && (
          <Button variant="outline" className="w-full gap-2 min-h-[44px]" onClick={addArea}>
            <Plus className="h-4 w-4" /> {t("newConv.addArea")}
          </Button>
        )}
      </div>

      <div className="flex justify-between mt-8 pt-6 border-t border-border">
        <Button variant="outline" onClick={() => showConfirm(t("editConv.confirmBack"), () => navigate("/gestione"))} className="gap-2 min-h-[44px]">
          <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">{t("common.back")}</span>
        </Button>
        <Button onClick={handleSave} disabled={saving} className="gap-2 min-h-[44px]">
          {saving ? t("common.saving") : <><span className="hidden sm:inline">{t("newConv.proceed")}</span><span className="sm:hidden">{t("newConv.proceedShort")}</span></>}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      <ConfirmDialog open={confirmOpen} onOpenChange={setConfirmOpen} message={confirmMessage} onConfirm={() => { confirmAction(); setConfirmOpen(false); }} />
    </div>
  );
}
