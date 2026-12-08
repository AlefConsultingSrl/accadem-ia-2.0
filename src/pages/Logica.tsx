import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Check } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import LogicCanvas from "@/components/logic/LogicCanvas";
import LogicTextModal from "@/components/logic/LogicTextModal";
import type { AreaWithQuestions, LocalConnection } from "@/components/logic/types";

export default function Logica() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [areas, setAreas] = useState<AreaWithQuestions[]>([]);
  const [connections, setConnections] = useState<LocalConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalText, setModalText] = useState("");
  const [editingConnection, setEditingConnection] = useState<LocalConnection | null>(null);
  const [pendingConnection, setPendingConnection] = useState<{ fromId: string; toId: string; areaId: string } | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState<() => void>(() => {});

  const showConfirm = (msg: string, action: () => void) => {
    setConfirmMessage(msg);
    setConfirmAction(() => action);
    setConfirmOpen(true);
  };

  useEffect(() => {
    if (!conversationId) return;
    (async () => {
      const { data: areasData, error: aErr } = await supabase
        .from("areas")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("numero_area");

      if (aErr) { toast({ title: t("common.error"), description: aErr.message, variant: "destructive" }); return; }

      const areasWithQuestions: AreaWithQuestions[] = [];
      for (const area of areasData || []) {
        const { data: questions } = await supabase
          .from("questions")
          .select("*")
          .eq("area_id", area.id)
          .eq("is_freezed", false)
          .order("numero_domanda");
        areasWithQuestions.push({ ...area, questions: questions || [] });
      }
      setAreas(areasWithQuestions);

      const { data: conns } = await supabase
        .from("logical_connections")
        .select("*")
        .in("area_id", (areasData || []).map(a => a.id));

      if (conns) {
        setConnections(conns.map(c => ({
          id: c.id,
          area_id: c.area_id,
          question_from_id: c.question_from_id,
          question_to_id: c.question_to_id,
          logic_text: c.logic_text,
          isNew: false,
        })));
      }

      setLoading(false);
    })();
  }, [conversationId]);

  const handleCreateConnection = (fromId: string, toId: string, areaId: string) => {
    const exists = connections.some(c =>
      c.question_from_id === fromId && c.question_to_id === toId
    );
    if (exists) {
      toast({ title: t("common.error"), description: t("logic.errExists"), variant: "destructive" });
      return;
    }
    setPendingConnection({ fromId, toId, areaId });
    setModalText("");
    setEditingConnection(null);
    setModalOpen(true);
  };

  const handleEditConnection = (conn: LocalConnection) => {
    setEditingConnection(conn);
    setModalText(conn.logic_text);
    setPendingConnection(null);
    setModalOpen(true);
  };

  const handleDeleteConnection = (connId: string) => {
    showConfirm(t("logic.confirmDelete"), () => {
      setConnections(prev => prev.filter(c => c.id !== connId));
    });
  };

  const handleModalConfirm = () => {
    if (!modalText.trim()) {
      if (editingConnection) {
        setConnections(prev => prev.filter(c => c.id !== editingConnection.id));
      }
      setModalOpen(false);
      return;
    }

    if (editingConnection) {
      setConnections(prev => prev.map(c =>
        c.id === editingConnection.id ? { ...c, logic_text: modalText.trim() } : c
      ));
    } else if (pendingConnection) {
      setConnections(prev => [...prev, {
        id: crypto.randomUUID(),
        area_id: pendingConnection.areaId,
        question_from_id: pendingConnection.fromId,
        question_to_id: pendingConnection.toId,
        logic_text: modalText.trim(),
        isNew: true,
      }]);
    }
    setModalOpen(false);
  };

  const handleModalCancel = () => {
    setModalOpen(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const areaIds = areas.map(a => a.id);
      if (areaIds.length > 0) {
        await supabase.from("logical_connections").delete().in("area_id", areaIds);
      }

      if (connections.length > 0) {
        const toInsert = connections.map(c => ({
          area_id: c.area_id,
          question_from_id: c.question_from_id,
          question_to_id: c.question_to_id,
          logic_text: c.logic_text,
        }));
        const { error } = await supabase.from("logical_connections").insert(toInsert);
        if (error) throw error;
      }

      toast({ title: t("common.success"), description: t("logic.saveSuccess") });
      navigate("/");
    } catch (error: any) {
      toast({ title: t("common.error"), description: error?.message || t("newConv.errSave"), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    showConfirm(t("logic.confirmBack"), () => {
      navigate(`/nuova-conversazione`);
    });
  };

  if (loading) {
    return <div className="container py-8 text-muted-foreground px-4">{t("common.loading")}</div>;
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between px-3 sm:px-6 py-2 sm:py-3 border-b border-border bg-card shrink-0">
        <Button variant="outline" onClick={handleBack} className="gap-1 sm:gap-2 min-h-[44px] sm:min-h-0" size="sm">
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">{t("common.back")}</span>
        </Button>
        <h1 className="text-base sm:text-xl font-semibold tracking-tight truncate mx-2">{t("logic.title")}</h1>
        <Button onClick={handleSave} disabled={saving} className="gap-1 sm:gap-2 min-h-[44px] sm:min-h-0" size="sm">
          <Check className="h-4 w-4" />
          <span className="hidden sm:inline">{saving ? t("common.saving") : t("logic.save")}</span>
          <span className="sm:hidden">{saving ? t("logic.savingShort") : t("logic.saveShort")}</span>
        </Button>
      </div>

      <div className="flex-1 overflow-hidden">
        <LogicCanvas
          areas={areas}
          connections={connections}
          onCreateConnection={handleCreateConnection}
          onEditConnection={handleEditConnection}
          onDeleteConnection={handleDeleteConnection}
        />
      </div>

      <LogicTextModal
        open={modalOpen}
        text={modalText}
        onTextChange={setModalText}
        onConfirm={handleModalConfirm}
        onCancel={handleModalCancel}
        isEditing={!!editingConnection}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        message={confirmMessage}
        onConfirm={() => { confirmAction(); setConfirmOpen(false); }}
      />
    </div>
  );
}
