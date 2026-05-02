import { useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();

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
    if (hasPasswordChange) {
      if (newPassword.length < 12) {
        toast({ title: t("common.error"), description: t("profile.errPwdShort"), variant: "destructive" });
        return;
      }
      if (newPassword !== confirmPassword) {
        toast({ title: t("common.error"), description: t("profile.errMismatch"), variant: "destructive" });
        return;
      }
    }

    if (!username.trim()) {
      toast({ title: t("common.error"), description: t("profile.errUsernameEmpty"), variant: "destructive" });
      return;
    }

    setShowConfirm(true);
  };

  const handleConfirm = async () => {
    setShowConfirm(false);
    setLoading(true);

    try {
      if (usernameChanged) {
        const { data: existing } = await supabase
          .from("users")
          .select("id")
          .eq("username", username)
          .neq("id", user!.id)
          .maybeSingle();

        if (existing) {
          toast({ title: t("common.error"), description: t("profile.errUsernameTaken"), variant: "destructive" });
          setLoading(false);
          return;
        }

        const { error } = await supabase
          .from("users")
          .update({ username })
          .eq("id", user!.id);

        if (error) throw error;

        await supabase.auth.updateUser({ email: `${username}@accademia.local` });
      }

      if (hasPasswordChange) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw error;
      }

      toast({ title: t("common.success"), description: t("profile.updateSuccess") });
      setNewPassword("");
      setConfirmPassword("");

      window.location.reload();
    } catch (error: any) {
      toast({ title: t("common.error"), description: error.message || t("profile.errUpdate"), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="container py-6 sm:py-8 max-w-lg animate-fade-in px-4 sm:px-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold mb-6">{t("profile.title")}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("profile.yourData")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>{t("auth.nome")}</Label>
              <Input value={profile.nome} disabled className="min-h-[44px]" />
            </div>
            <div className="space-y-2">
              <Label>{t("auth.cognome")}</Label>
              <Input value={profile.cognome} disabled className="min-h-[44px]" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="username">{t("auth.username")}</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value.trim())}
              className="min-h-[44px]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword">{t("profile.newPassword")}</Label>
            <Input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t("profile.newPasswordPlaceholder")}
              className="min-h-[44px]"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">{t("profile.confirmPassword")}</Label>
            <Input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t("profile.confirmPasswordPlaceholder")}
              className="min-h-[44px]"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button onClick={handleSubmitClick} disabled={loading} className="min-h-[44px]">
              {loading ? t("common.saving") : t("common.confirm")}
            </Button>
            <Button variant="outline" onClick={handleCancel} disabled={loading} className="min-h-[44px]">
              {t("common.cancel")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("profile.confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              {usernameChanged && (
                <span className="block text-destructive font-medium">
                  {t("profile.confirmUsernameWarn")}
                </span>
              )}
              <span className="block">{t("profile.confirmMessage")}</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.no")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm}>{t("common.yes")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
