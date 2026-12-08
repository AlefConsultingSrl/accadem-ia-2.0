import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, KeyRound, X } from "lucide-react";

interface UnlockedConv {
  id: string;
  nome: string;
  status: "active" | "freezed";
}

const STORAGE_KEY = "unlockedConversations";

function loadUnlocked(): UnlockedConv[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUnlocked(items: UnlockedConv[]) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export default function GuestDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { toast } = useToast();

  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [unlocked, setUnlocked] = useState<UnlockedConv[]>([]);

  useEffect(() => {
    setUnlocked(loadUnlocked());
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setSubmitting(true);

    const { data, error } = await supabase
      .from("conversations")
      .select("id, nome, status, access_code")
      .ilike("access_code", trimmed)
      .maybeSingle();

    setSubmitting(false);

    if (error || !data) {
      toast({ title: t("common.error"), description: t("guestDash.errInvalidCode"), variant: "destructive" });
      return;
    }
    if (data.status !== "active") {
      toast({ title: t("common.error"), description: t("guestDash.errInactive"), variant: "destructive" });
      return;
    }

    const next: UnlockedConv = { id: data.id, nome: data.nome, status: data.status };
    const exists = unlocked.some(u => u.id === next.id);
    const updated = exists ? unlocked : [...unlocked, next];
    setUnlocked(updated);
    saveUnlocked(updated);
    setCode("");
    if (!exists) {
      toast({ title: t("common.success"), description: t("guestDash.unlockedDesc", { name: data.nome }) });
    }
  };

  const removeUnlocked = (id: string) => {
    const updated = unlocked.filter(u => u.id !== id);
    setUnlocked(updated);
    saveUnlocked(updated);
  };

  return (
    <div className="container py-6 sm:py-8 space-y-6 animate-fade-in px-4 sm:px-6 max-w-2xl">
      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{t("dashboard.title")}</h1>

      <Card>
        <CardContent className="py-5 space-y-3">
          <Label htmlFor="access-code" className="text-sm font-semibold flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            {t("guestDash.codeLabel")}
          </Label>
          <form onSubmit={handleUnlock} className="flex flex-col sm:flex-row gap-2">
            <Input
              id="access-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={t("guestDash.codePlaceholder")}
              className="min-h-[44px] uppercase tracking-widest font-mono"
              maxLength={12}
              autoComplete="off"
            />
            <Button type="submit" disabled={submitting || !code.trim()} className="min-h-[44px]">
              {submitting ? t("common.loading") : t("guestDash.unlock")}
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">{t("guestDash.codeHint")}</p>
        </CardContent>
      </Card>

      {unlocked.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            {t("guestDash.yourConversations")}
          </h2>
          {unlocked.map((conv) => (
            <Card
              key={conv.id}
              className="cursor-pointer hover:border-primary transition-colors"
              onClick={() => navigate(`/conversazione/${conv.id}`)}
            >
              <CardContent className="flex items-center justify-between gap-3 py-4 min-h-[56px]">
                <div className="flex items-center gap-3 min-w-0">
                  <MessageSquare className="h-4 w-4 text-primary shrink-0" />
                  <span className="font-medium text-foreground truncate">{conv.nome}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 min-h-[44px] min-w-[44px]"
                  onClick={(e) => { e.stopPropagation(); removeUnlocked(conv.id); }}
                  title={t("guestDash.remove")}
                >
                  <X className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
