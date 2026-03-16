import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import PoweredByAlta from "@/components/PoweredByAlta";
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
   return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-secondary px-4 py-8">
      <Card className="w-full max-w-md bg-card border-border animate-fade-in">
        <CardHeader className="text-center space-y-2">
...
        </CardContent>
      </Card>

      <PoweredByAlta variant="dark" />
    </div>
  );
}
