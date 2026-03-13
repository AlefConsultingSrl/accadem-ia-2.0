import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function Profile() {
  const { profile, user } = useAuth();
  const { toast } = useToast();

  const [username, setUsername] = useState(profile?.username ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const usernameChanged = username !== profile?.username;
  const hasPasswordChange = newPassword.length > 0;

  const handleCancel = () => {
    setUsername(profile?.username ?? "");
    setNewPassword("");
    setConfirmPassword("");
  };

  const handleSubmitClick = () => {
    // Validations
    if (hasPasswordChange) {
      if (newPassword.length < 12) {
        toast({ title: "Errore", description: "La password deve avere almeno 12 caratteri.", variant: "destructive" });
        return;
      }
      if (newPassword !== confirmPassword) {
        toast({ title: "Errore", description: "Le password non coincidono.", variant: "destructive" });
        return;
      }
    }

    if (!username.trim()) {
      toast({ title: "Errore", description: "Lo username non può essere vuoto.", variant: "destructive" });
      return;
    }

    setShowConfirm(true);
  };

  const handleConfirm = async () => {
    setShowConfirm(false);
    setLoading(true);

    try {
      // Update username if changed
      if (usernameChanged) {
        // Check uniqueness
        const { data: existing } = await supabase
          .from("users")
          .select("id")
          .eq("username", username)
          .neq("id", user!.id)
          .maybeSingle();

        if (existing) {
          toast({ title: "Errore", description: "Username già esistente, scegline un altro.", variant: "destructive" });
          setLoading(false);
          return;
        }

        const { error } = await supabase
          .from("users")
          .update({ username })
          .eq("id", user!.id);

        if (error) throw error;

        // Update auth email to match
        await supabase.auth.updateUser({ email: `${username}@accademia.local` });
      }

      // Update password if provided
      if (hasPasswordChange) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw error;
      }

      toast({ title: "Successo", description: "Profilo aggiornato correttamente." });
      setNewPassword("");
      setConfirmPassword("");

      // Reload profile
      window.location.reload();
    } catch (error: any) {
      toast({ title: "Errore", description: error.message || "Errore nell'aggiornamento.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="container py-8 max-w-lg animate-fade-in">
      <h1 className="font-display text-3xl font-bold mb-6">Profilo</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">I tuoi dati</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Non-editable fields */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input value={profile.nome} disabled />
            </div>
            <div className="space-y-2">
              <Label>Cognome</Label>
              <Input value={profile.cognome} disabled />
            </div>
          </div>

          {/* Username */}
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value.trim())}
            />
          </div>

          {/* Password change */}
          <div className="space-y-2">
            <Label htmlFor="newPassword">Nuova Password</Label>
            <Input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimo 12 caratteri (lascia vuoto per non cambiare)"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Ripeti Nuova Password</Label>
            <Input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ripeti la nuova password"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button onClick={handleSubmitClick} disabled={loading}>
              {loading ? "Salvataggio..." : "Conferma"}
            </Button>
            <Button variant="outline" onClick={handleCancel} disabled={loading}>
              Annulla
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation dialog */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma modifiche</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              {usernameChanged && (
                <span className="block text-destructive font-medium">
                  ⚠️ Attenzione: cambiando username dovrai usarlo per il prossimo accesso.
                </span>
              )}
              <span className="block">Sei sicuro di voler salvare le modifiche?</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm}>Sì</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
