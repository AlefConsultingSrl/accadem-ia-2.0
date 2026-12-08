import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function Profile() {
  const { profile, user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [nome, setNome] = useState(profile?.nome ?? "");
  const [cognome, setCognome] = useState(profile?.cognome ?? "");
  const [loading, setLoading] = useState(false);

  if (!profile || profile.is_guest || !user) return null;

  const handleSave = async () => {
    setLoading(true);
    const { error } = await supabase
      .schema("platform")
      .from("profiles")
      .update({ first_name: nome.trim(), last_name: cognome.trim() })
      .eq("id", user.id);
    setLoading(false);
    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: t("common.success"), description: t("profile.updateSuccess") });
    window.location.reload();
  };

  return (
    <div className="container py-6 sm:py-8 max-w-lg animate-fade-in px-4 sm:px-6">
      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-6">{t("profile.title")}</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("profile.yourData")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="nome">{t("auth.nome")}</Label>
              <Input id="nome" value={nome} onChange={(event) => setNome(event.target.value)} className="min-h-[44px]" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cognome">{t("auth.cognome")}</Label>
              <Input id="cognome" value={cognome} onChange={(event) => setCognome(event.target.value)} className="min-h-[44px]" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("auth.email")}</Label>
            <Input value={profile.email ?? ""} disabled className="min-h-[44px]" />
          </div>
          <Button onClick={handleSave} disabled={loading} className="min-h-[44px]">
            {loading ? t("common.saving") : t("common.confirm")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
