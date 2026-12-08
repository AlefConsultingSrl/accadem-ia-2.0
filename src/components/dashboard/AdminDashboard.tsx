import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Play, Settings, Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { profile } = useAuth();
  const { toast } = useToast();

  const isSuperAdmin = profile?.role === "super_admin";

  const { data: conversations, isLoading } = useQuery({
    queryKey: ["conversations", profile?.id, isSuperAdmin],
    queryFn: async () => {
      let query = supabase.from("conversations").select("*").order("nome");
      if (!isSuperAdmin && profile?.id) {
        query = query.eq("created_by", profile.id);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast({ title: t("common.success"), description: t("dashboard.codeCopied") });
    } catch {
      // ignore
    }
  };

  return (
    <div className="container py-6 sm:py-8 space-y-6 animate-fade-in px-4 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{t("dashboard.title")}</h1>
        <Button onClick={() => navigate("/nuova-conversazione")} className="gap-2 min-h-[44px]">
          <Plus className="h-4 w-4" />
          {t("dashboard.createNew")}
        </Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">{t("common.loading")}</p>
      ) : conversations?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {t("dashboard.noneAdmin")}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {conversations?.map((conv) => (
            <Card key={conv.id}>
              <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4">
                <div className="flex items-center gap-3 min-w-0 flex-wrap">
                  <span className="font-medium text-foreground truncate">{conv.nome}</span>
                  <Badge variant={conv.status === "active" ? "default" : "secondary"} className="shrink-0">
                    {conv.status === "active" ? t("dashboard.active") : t("dashboard.freezed")}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => copyCode(conv.access_code)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-muted/40 hover:bg-muted text-xs font-mono tracking-widest"
                    title={t("dashboard.copyCode")}
                  >
                    {conv.access_code}
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1 min-h-[44px] sm:min-h-0"
                    onClick={() => navigate(`/conversazione/${conv.id}`)}
                  >
                    <Play className="h-3 w-3" />
                    {t("dashboard.doIt")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1 min-h-[44px] sm:min-h-0"
                    onClick={() => navigate(`/modifica-conversazione/${conv.id}`)}
                  >
                    <Settings className="h-3 w-3" />
                    {t("dashboard.manage")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
