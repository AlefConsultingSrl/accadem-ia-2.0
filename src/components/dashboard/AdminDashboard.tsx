import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Play, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function AdminDashboard() {
  const navigate = useNavigate();

  const { data: conversations, isLoading } = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("*")
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="container py-8 space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Dashboard</h1>
        <Button onClick={() => navigate("/nuova-conversazione")} className="gap-2">
          <Plus className="h-4 w-4" />
          Crea nuova conversazione
        </Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Caricamento...</p>
      ) : conversations?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Nessuna conversazione presente. Crea la prima!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {conversations?.map((conv) => (
            <Card key={conv.id}>
              <CardContent className="flex items-center justify-between py-4">
                <div className="flex items-center gap-3">
                  <span className="font-medium text-foreground">{conv.nome}</span>
                  <Badge variant={conv.status === "active" ? "default" : "secondary"}>
                    {conv.status === "active" ? "Attiva" : "Congelata"}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => navigate(`/conversazione/${conv.id}`)}
                  >
                    <Play className="h-3 w-3" />
                    Effettua
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => navigate(`/modifica-conversazione/${conv.id}`)}
                  >
                    <Settings className="h-3 w-3" />
                    Gestisci
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
