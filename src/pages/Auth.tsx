import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import PoweredByAlta from "@/components/PoweredByAlta";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const email = `${username}@accademia.local`;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      toast({ title: t("common.error"), description: t("auth.errInvalid"), variant: "destructive" });
      setLoading(false);
      return;
    }

    // Verify the user is actually an admin; otherwise reject
    const { data: profile } = await supabase
      .from("users")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profile?.role !== "super_admin" && profile?.role !== "sub_admin") {
      await supabase.auth.signOut();
      toast({
        title: t("common.error"),
        description: t("auth.errAdminOnly"),
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    navigate("/");
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-secondary px-4 py-8">
      <div className="w-full max-w-md flex justify-end mb-2">
        <LanguageSwitcher compact />
      </div>
      <Card className="w-full max-w-md bg-card border-border animate-fade-in">
        <CardHeader className="text-center space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary">Accadem-IA</h1>
          <p className="text-sm text-muted-foreground italic font-display">
            {t("brand.payoff")}
          </p>
          <CardTitle className="text-xl pt-4">{t("auth.adminLogin")}</CardTitle>
          <CardDescription>{t("auth.adminLoginDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">{t("auth.username")}</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.trim())}
                required
                placeholder={t("auth.usernamePlaceholder")}
                autoComplete="username"
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t("auth.password")}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder={t("auth.passwordPlaceholder")}
                autoComplete="current-password"
                className="min-h-[44px]"
              />
            </div>

            <Button type="submit" className="w-full min-h-[44px]" disabled={loading}>
              {loading ? t("auth.loadingBtn") : t("auth.login")}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => navigate("/")}
            >
              {t("auth.backToSite")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <PoweredByAlta variant="dark" />
    </div>
  );
}
