import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { MessageSquare } from "lucide-react";

export default function GuestDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: conversations, isLoading } = useQuery({
    queryKey: ["conversations-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("*")
        .eq("status", "active")
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="container py-6 sm:py-8 space-y-6 animate-fade-in px-4 sm:px-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold">{t("dashboard.title")}</h1>

      {isLoading ? (
        <p className="text-muted-foreground">{t("common.loading")}</p>
      ) : conversations?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {t("dashboard.noneGuest")}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {conversations?.map((conv) => (
            <Card
              key={conv.id}
              className="cursor-pointer hover:border-primary transition-colors"
              onClick={() => navigate(`/conversazione/${conv.id}`)}
            >
              <CardContent className="flex items-center gap-3 py-4 min-h-[56px]">
                <MessageSquare className="h-4 w-4 text-primary shrink-0" />
                <span className="font-medium text-foreground">{conv.nome}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
