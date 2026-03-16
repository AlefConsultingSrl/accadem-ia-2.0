import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import altaLogoWhite from "@/assets/alta-logo-white.png";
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
      toast({ title: "Errore", description: "Credenziali non valide.", variant: "destructive" });
    } else {
      navigate("/");
    }
    setLoading(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (password !== passwordConfirm) {
      toast({ title: "Errore", description: "Le password non coincidono.", variant: "destructive" });
      setLoading(false);
      return;
    }

    if (password.length < 12) {
      toast({ title: "Errore", description: "La password deve avere almeno 12 caratteri.", variant: "destructive" });
      setLoading(false);
      return;
    }

    const { data: existingUser } = await supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existingUser) {
      toast({ title: "Errore", description: "Username già esistente, scegline un altro.", variant: "destructive" });
      setLoading(false);
      return;
    }

    const email = `${username}@accademia.local`;
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError || !authData.user) {
      toast({ title: "Errore", description: authError?.message || "Errore nella registrazione.", variant: "destructive" });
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
      toast({ title: "Errore", description: "Errore nella creazione del profilo.", variant: "destructive" });
      setLoading(false);
      return;
    }

    toast({ title: "Registrazione completata", description: "Benvenuto in Accadem-IA!" });
    navigate("/");
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary px-4">
      <Card className="w-full max-w-md bg-card border-border animate-fade-in">
        <CardHeader className="text-center space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary">Accadem-IA</h1>
          <p className="text-sm text-muted-foreground italic font-display">
            Radici nella tradizione, visione nel futuro
          </p>
          <CardTitle className="text-xl pt-4">
            {isLogin ? "Accedi" : "Registrati"}
          </CardTitle>
          <CardDescription>
            {isLogin
              ? "Inserisci le tue credenziali per accedere"
              : "Crea il tuo account per iniziare"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={isLogin ? handleLogin : handleRegister} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.trim())}
                required
                placeholder="Il tuo username"
                autoComplete="username"
                className="min-h-[44px]"
              />
            </div>

            {!isLogin && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="nome">Nome</Label>
                  <Input
                    id="nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                    placeholder="Nome"
                    className="min-h-[44px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cognome">Cognome</Label>
                  <Input
                    id="cognome"
                    value={cognome}
                    onChange={(e) => setCognome(e.target.value)}
                    required
                    placeholder="Cognome"
                    className="min-h-[44px]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder={isLogin ? "La tua password" : "Minimo 12 caratteri"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                className="min-h-[44px]"
              />
            </div>

            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="passwordConfirm">Ripeti Password</Label>
                <Input
                  id="passwordConfirm"
                  type="password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  required
                  placeholder="Ripeti la password"
                  autoComplete="new-password"
                  className="min-h-[44px]"
                />
              </div>
            )}

            <Button type="submit" className="w-full min-h-[44px]" disabled={loading}>
              {loading ? "Caricamento..." : isLogin ? "Accedi" : "Registrati"}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm text-primary hover:underline py-2"
            >
              {isLogin ? "Non hai un account? Registrati" : "Hai già un account? Accedi"}
            </button>
          </div>
        </CardContent>
      </Card>

      <div className="mt-6 flex items-center justify-center gap-1.5 opacity-60">
        <span className="text-xs text-secondary-foreground">Powered by</span>
        <a href="https://altasystem.it/" target="_blank" rel="noopener noreferrer">
          <img src={altaLogoWhite} alt="Alta System" className="h-4" />
        </a>
      </div>
    </div>
  );
}
