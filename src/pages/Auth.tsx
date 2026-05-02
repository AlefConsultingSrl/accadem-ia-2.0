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
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [username, setUsername] = useState("");
  const [nome, setNome] = useState("");
  const [cognome, setCognome] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const email = `${username}@accademia.local`;
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      toast({ title: t("common.error"), description: t("auth.errInvalid"), variant: "destructive" });
    } else {
      navigate("/");
    }
    setLoading(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (password !== passwordConfirm) {
      toast({ title: t("common.error"), description: t("auth.errMismatch"), variant: "destructive" });
      setLoading(false);
      return;
    }

    if (password.length < 12) {
      toast({ title: t("common.error"), description: t("auth.errPwdShort"), variant: "destructive" });
      setLoading(false);
      return;
    }

    const { data: existingUser } = await supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existingUser) {
      toast({ title: t("common.error"), description: t("auth.errUsernameTaken"), variant: "destructive" });
      setLoading(false);
      return;
    }

    const email = `${username}@accademia.local`;
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError || !authData.user) {
      toast({ title: t("common.error"), description: authError?.message || t("auth.errRegister"), variant: "destructive" });
      setLoading(false);
      return;
    }

    const { error: profileError } = await supabase.from("users").insert({
      id: authData.user.id,
      username,
      nome,
      cognome,
    });

    if (profileError) {
      toast({ title: t("common.error"), description: t("auth.errProfile"), variant: "destructive" });
      setLoading(false);
      return;
    }

    toast({ title: t("auth.regSuccess"), description: t("auth.regSuccessDesc") });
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
          <CardTitle className="text-xl pt-4">
            {isLogin ? t("auth.login") : t("auth.register")}
          </CardTitle>
          <CardDescription>
            {isLogin ? t("auth.loginDesc") : t("auth.registerDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={isLogin ? handleLogin : handleRegister} className="space-y-4">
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

            {!isLogin && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="nome">{t("auth.nome")}</Label>
                  <Input
                    id="nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                    placeholder={t("auth.nomePlaceholder")}
                    className="min-h-[44px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cognome">{t("auth.cognome")}</Label>
                  <Input
                    id="cognome"
                    value={cognome}
                    onChange={(e) => setCognome(e.target.value)}
                    required
                    placeholder={t("auth.cognomePlaceholder")}
                    className="min-h-[44px]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="password">{t("auth.password")}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder={isLogin ? t("auth.passwordPlaceholder") : t("auth.passwordRegPlaceholder")}
                autoComplete={isLogin ? "current-password" : "new-password"}
                className="min-h-[44px]"
              />
            </div>

            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="passwordConfirm">{t("auth.passwordConfirm")}</Label>
                <Input
                  id="passwordConfirm"
                  type="password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  required
                  placeholder={t("auth.passwordConfirmPlaceholder")}
                  autoComplete="new-password"
                  className="min-h-[44px]"
                />
              </div>
            )}

            <Button type="submit" className="w-full min-h-[44px]" disabled={loading}>
              {loading ? t("auth.loadingBtn") : isLogin ? t("auth.login") : t("auth.register")}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm text-primary hover:underline py-2"
            >
              {isLogin ? t("auth.toRegister") : t("auth.toLogin")}
            </button>
          </div>
        </CardContent>
      </Card>

      <PoweredByAlta variant="dark" />
    </div>
  );
}
