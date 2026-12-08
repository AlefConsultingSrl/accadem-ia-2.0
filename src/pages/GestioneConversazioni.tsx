import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Edit, Trash2, Snowflake, Zap, Copy } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { Tables } from "@/integrations/supabase/types";

type Conversation = Tables<"conversations">;

export default function GestioneConversazioni() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const { profile } = useAuth();
  const isSuperAdmin = profile?.role === "super_admin";
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterNome, setFilterNome] = useState("");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState<() => void>(() => {});

  const showConfirm = (msg: string, action: () => void) => {
    setConfirmMessage(msg);
    setConfirmAction(() => action);
    setConfirmOpen(true);
  };

  const loadData = async () => {
    setLoading(true);
    let query = supabase.from("conversations").select("*").order("nome");
    if (!isSuperAdmin && profile?.id) {
      query = query.eq("created_by", profile.id);
    }
    const { data, error } = await query;
    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
    } else {
      setConversations(data || []);
    }
    setLoading(false);
  };

  useEffect(() => { if (profile) loadData(); /* eslint-disable-next-line */ }, [profile?.id, isSuperAdmin]);

  const filtered = useMemo(() => {
    if (!filterNome) return conversations;
    return conversations.filter(c => c.nome.toLowerCase().includes(filterNome.toLowerCase()));
  }, [conversations, filterNome]);

  const handleDelete = (conv: Conversation) => {
    showConfirm(
      t("manage.confirmDelete", { name: conv.nome }),
      async () => {
        const { error } = await supabase.from("conversations").delete().eq("id", conv.id);
        if (error) {
          toast({ title: t("common.error"), description: error.message, variant: "destructive" });
        } else {
          setConversations(prev => prev.filter(c => c.id !== conv.id));
          toast({ title: t("manage.deleted"), description: t("manage.deletedDesc") });
        }
      }
    );
  };

  const handleToggleFreeze = async (conv: Conversation) => {
    const newStatus = conv.status === "active" ? "freezed" : "active";
    const { error } = await supabase
      .from("conversations")
      .update({ status: newStatus })
      .eq("id", conv.id);
    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
    } else {
      setConversations(prev => prev.map(c => c.id === conv.id ? { ...c, status: newStatus } : c));
      toast({
        title: newStatus === "freezed" ? t("manage.frozen") : t("manage.activated"),
        description: newStatus === "freezed" ? t("manage.frozenDesc") : t("manage.activatedDesc"),
      });
    }
  };

  const handleEdit = (conv: Conversation) => {
    navigate(`/modifica-conversazione/${conv.id}`);
  };

  return (
    <div className="container py-6 sm:py-8 space-y-6 animate-fade-in px-4 sm:px-6">
      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{t("manage.title")}</h1>

      <div className="max-w-sm space-y-1">
        <Label className="text-xs">{t("manage.search")}</Label>
        <Input value={filterNome} onChange={e => setFilterNome(e.target.value)} placeholder={t("manage.searchPlaceholder")} className="min-h-[44px]" />
      </div>

      {loading ? (
        <p className="text-muted-foreground">{t("common.loading")}</p>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">{t("manage.none")}</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(conv => (
            <Card key={conv.id} className={conv.status === "freezed" ? "opacity-60" : ""}>
              <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3 min-w-0 flex-wrap">
                  <span className="font-medium text-foreground truncate">{conv.nome}</span>
                  <Badge variant={conv.status === "active" ? "default" : "secondary"} className="shrink-0">
                    {conv.status === "active" ? t("dashboard.active") : t("dashboard.freezed")}
                  </Badge>
                  <button
                    type="button"
                    onClick={async () => {
                      try { await navigator.clipboard.writeText(conv.access_code); toast({ title: t("common.success"), description: t("dashboard.codeCopied") }); } catch {}
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-muted/40 hover:bg-muted text-xs font-mono tracking-widest"
                    title={t("dashboard.copyCode")}
                  >
                    {conv.access_code}
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" className="gap-1 min-h-[44px] sm:min-h-0" onClick={() => handleEdit(conv)}>
                    <Edit className="h-3 w-3" /> {t("common.edit")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1 min-h-[44px] sm:min-h-0"
                    onClick={() => handleToggleFreeze(conv)}
                  >
                    {conv.status === "active" ? (
                      <><Snowflake className="h-3 w-3" /> {t("manage.freeze")}</>
                    ) : (
                      <><Zap className="h-3 w-3" /> {t("manage.activate")}</>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1 text-destructive hover:text-destructive min-h-[44px] sm:min-h-0"
                    onClick={() => handleDelete(conv)}
                  >
                    <Trash2 className="h-3 w-3" /> {t("common.delete")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        message={confirmMessage}
        onConfirm={() => { confirmAction(); setConfirmOpen(false); }}
      />
    </div>
  );
}
