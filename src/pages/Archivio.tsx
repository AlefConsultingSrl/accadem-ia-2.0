import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Eye, Trash2, CalendarIcon, X } from "lucide-react";
import { format } from "date-fns";
import { it as itLocale, enUS as enLocale } from "date-fns/locale";
import { cn } from "@/lib/utils";
import ConfirmDialog from "@/components/ConfirmDialog";
import TranscriptModal from "@/components/archivio/TranscriptModal";

interface CompletedRow {
  id: string;
  conversation_id: string | null;
  user_id: string | null;
  guest_session_id: string | null;
  full_transcript: any;
  filename: string | null;
  completed_at: string | null;
  user_nome: string;
  user_cognome: string;
  conversation_nome: string | null;
}

export default function Archivio() {
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language?.startsWith("en") ? enLocale : itLocale;

  const [rows, setRows] = useState<CompletedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<{ id: string; nome: string }[]>([]);

  const [filterConv, setFilterConv] = useState<string>("__all__");
  const [filterNome, setFilterNome] = useState("");
  const [filterCognome, setFilterCognome] = useState("");
  const [filterDate, setFilterDate] = useState<Date | undefined>(undefined);

  const [viewRow, setViewRow] = useState<CompletedRow | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);

    const { data: completed, error } = await supabase
      .from("completed_conversations")
      .select("*")
      .order("completed_at", { ascending: false });

    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    const userIds = [...new Set((completed || []).map(c => c.user_id).filter((id): id is string => Boolean(id)))];
    const convIds = [...new Set((completed || []).filter(c => c.conversation_id).map(c => c.conversation_id!))];

    const [usersRes, convsRes] = await Promise.all([
      userIds.length > 0
        ? supabase.rpc("participant_names", { _ids: userIds })
        : Promise.resolve({ data: [] as { id: string; nome: string; cognome: string }[] }),
      convIds.length > 0
        ? supabase.from("conversations").select("id, nome").in("id", convIds)
        : Promise.resolve({ data: [] }),
    ]);

    const usersMap = new Map((usersRes.data || []).map(u => [u.id, u]));
    const convsMap = new Map((convsRes.data || []).map(c => [c.id, c]));

    const enriched: CompletedRow[] = (completed || []).map(c => {
      const user = c.user_id ? usersMap.get(c.user_id) : undefined;
      const conv = c.conversation_id ? convsMap.get(c.conversation_id) : null;
      return {
        ...c,
        user_nome: c.guest_session_id ? t("auth.guest") : user?.nome || "—",
        user_cognome: c.guest_session_id ? "" : user?.cognome || "—",
        conversation_nome: conv?.nome || null,
      };
    });

    setRows(enriched);

    const { data: allConvs } = await supabase.from("conversations").select("id, nome").order("nome");
    setConversations(allConvs || []);

    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const filtered = useMemo(() => {
    return rows.filter(r => {
      if (filterConv !== "__all__" && r.conversation_id !== filterConv) return false;
      if (filterNome && !r.user_nome.toLowerCase().includes(filterNome.toLowerCase())) return false;
      if (filterCognome && !r.user_cognome.toLowerCase().includes(filterCognome.toLowerCase())) return false;
      if (filterDate) {
        if (!r.completed_at) return false;
        const rowDate = new Date(r.completed_at).toDateString();
        if (rowDate !== filterDate.toDateString()) return false;
      }
      return true;
    });
  }, [rows, filterConv, filterNome, filterCognome, filterDate]);

  const handleDelete = (id: string) => {
    setDeleteId(id);
    setConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setConfirmOpen(false);
    const { error } = await supabase.from("completed_conversations").delete().eq("id", deleteId);
    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
    } else {
      setRows(prev => prev.filter(r => r.id !== deleteId));
      toast({ title: t("archive.deleted"), description: t("archive.deletedDesc") });
    }
    setDeleteId(null);
  };

  return (
    <div className="container py-6 sm:py-8 space-y-6 animate-fade-in px-4 sm:px-6">
      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{t("archive.title")}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">{t("archive.filterConv")}</Label>
          <Select value={filterConv} onValueChange={setFilterConv}>
            <SelectTrigger className="min-h-[44px]"><SelectValue placeholder={t("archive.filterAll")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{t("archive.filterAll")}</SelectItem>
              {conversations.map(c => (
                <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t("archive.filterNome")}</Label>
          <Input value={filterNome} onChange={e => setFilterNome(e.target.value)} placeholder={t("archive.filterNomePlaceholder")} className="min-h-[44px]" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t("archive.filterCognome")}</Label>
          <Input value={filterCognome} onChange={e => setFilterCognome(e.target.value)} placeholder={t("archive.filterCognomePlaceholder")} className="min-h-[44px]" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t("archive.filterDate")}</Label>
          <div className="flex gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("flex-1 justify-start text-left font-normal min-h-[44px]", !filterDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {filterDate ? format(filterDate, "dd/MM/yyyy") : t("archive.selectDate")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={filterDate} onSelect={setFilterDate} initialFocus className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>
            {filterDate && (
              <Button variant="ghost" size="icon" onClick={() => setFilterDate(undefined)} className="shrink-0 min-h-[44px] min-w-[44px]">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-muted-foreground">{t("common.loading")}</p>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">{t("archive.none")}</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(row => (
            <Card key={row.id}>
              <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground truncate">{row.filename || "—"}</p>
                  <p className="text-sm text-muted-foreground">
                    {row.user_nome} {row.user_cognome}
                    {row.completed_at && ` · ${format(new Date(row.completed_at), "dd/MM/yyyy HH:mm", { locale: dateLocale })}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" className="gap-1 min-h-[44px] sm:min-h-0" onClick={() => setViewRow(row)}>
                    <Eye className="h-3 w-3" /> {t("common.view")}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1 text-destructive hover:text-destructive min-h-[44px] sm:min-h-0" onClick={() => handleDelete(row.id)}>
                    <Trash2 className="h-3 w-3" /> {t("common.delete")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {viewRow && (
        <TranscriptModal
          open={!!viewRow}
          onOpenChange={(open) => { if (!open) setViewRow(null); }}
          transcript={viewRow.full_transcript}
          filename={viewRow.filename || "conversazione"}
        />
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        message={t("archive.confirmDelete")}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
