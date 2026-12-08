import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { studioOrigin } from "@/lib/studio-handoff";
import PoweredByAlta from "@/components/PoweredByAlta";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Auth() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { profile, loading } = useAuth();
  const studio = studioOrigin(import.meta.env.VITE_ALTA_STUDIO_URL);

  useEffect(() => {
    if (!loading && profile && !profile.is_guest) navigate("/", { replace: true });
  }, [loading, profile, navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t("auth.loginTitle")}</CardTitle>
          <CardDescription>{t("auth.loginDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            className="w-full min-h-[44px]"
            disabled={!studio}
            onClick={() => {
              if (studio) window.location.assign(studio);
            }}
          >
            ALTA Studio
          </Button>
        </CardContent>
      </Card>
      <PoweredByAlta variant="dark" />
    </div>
  );
}
