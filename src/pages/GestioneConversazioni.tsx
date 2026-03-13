import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Edit, Trash2, Snowflake, Zap } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { Tables } from "@/integrations/supabase/types";

type Conversation = Tables<"conversations">;

export default function GestioneConversazioni() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterNome, setFilterNome] = useState("");

  // Confirm dialog
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState<() => void>(() => {});

  const showConfirm = (msg: string, action: () => void) => {
    setConfirmMessage(msg);
    setConfirmAction(() => action);
    setConfirmOpen(true);
  };

  const loadData = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("conversations")
      .select("*")
      .order("nome");
    if (error) {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    } else {
      setConversations(data || []);
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const filtered = useMemo(() => {
    if (!filterNome) return conversations;
    return conversations.filter(c => c.nome.toLowerCase().includes(filterNome.toLowerCase()));
  }, [conversations, filterNome]);

  const handleDelete = (conv: Conversation) => {
    showConfirm(
      `Sei sicuro di voler eliminare la conversazione "${conv.nome}"? Aree, domande e collegamenti logici verranno eliminati. Le conversazioni effettuate in archivio NON saranno eliminate.`,
      async () => {
        const { error } = await supabase.from("conversations").delete().eq("id", conv.id);
        if (error) {
          toast({ title: "Errore", description: error.message, variant: "destructive" });
        } else {
          setConversations(prev => prev.filter(c => c.id !== conv.id));
          toast({ title: "Eliminata", description: "Conversazione eliminata." });
        }
      }
    );
  };

  const handleToggleFreeze = async (conv: Conversation) => {
    const newStatus = conv.status === "active" ? "freezed" : "active";
    const { error } = await supabase
      .from("conversations")
      .update({ status: newStatus })
      .eq("id", conv.id);
    if (error) {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    } else {
      setConversations(prev => prev.map(c => c.id === conv.id ? { ...c, status: newStatus } : c));
      toast({
        title: newStatus === "freezed" ? "Congelata" : "Attivata",
        description: `Conversazione ${newStatus === "freezed" ? "congelata" : "attivata"}.`,
      });
    }
  };

  const handleEdit = (conv: Conversation) => {
    // Navigate to edit flow: setup temi with preloaded data
    navigate(`/modifica-conversazione/${conv.id}`);
  };

  return (
    <div className="container py-8 space-y-6 animate-fade-in">
      <h1 className="font-display text-3xl font-bold">Gestione conversazioni</h1>

      {/* Filter */}
      <div className="max-w-sm space-y-1">
        <Label className="text-xs">Cerca conversazione</Label>
        <Input value={filterNome} onChange={e => setFilterNome(e.target.value)} placeholder="Filtra per nome..." />
      </div>

      {/* List */}
      {loading ? (
        <p className="text-muted-foreground">Caricamento...</p>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Nessuna conversazione trovata.</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(conv => (
            <Card key={conv.id} className={conv.status === "freezed" ? "opacity-60" : ""}>
              <CardContent className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-medium text-foreground truncate">{conv.nome}</span>
                  <Badge variant={conv.status === "active" ? "default" : "secondary"}>
                    {conv.status === "active" ? "Attiva" : "Congelata"}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-4">
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => handleEdit(conv)}>
                    <Edit className="h-3 w-3" /> Modifica
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => handleToggleFreeze(conv)}
                  >
                    {conv.status === "active" ? (
                      <><Snowflake className="h-3 w-3" /> Freeze</>
                    ) : (
                      <><Zap className="h-3 w-3" /> Attiva</>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1 text-destructive hover:text-destructive"
                    onClick={() => handleDelete(conv)}
                  >
                    <Trash2 className="h-3 w-3" /> Elimina
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        message={confirmMessage}
        onConfirm={() => { confirmAction(); setConfirmOpen(false); }}
      />
    </div>
  );
}
