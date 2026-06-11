import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type { Tables, Enums } from "@/integrations/supabase/types";

type UserRow = Tables<"users">;
type Role = Enums<"user_role">;

export default function UsersAdmin() {
  const { profile, loading } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { toast } = useToast();

  const [users, setUsers] = useState<UserRow[]>([]);
  const [fetching, setFetching] = useState(true);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (loading) return;
    if (profile && profile.role !== "super_admin") {
      navigate("/", { replace: true });
    }
  }, [profile, loading, navigate]);

  const load = async () => {
    setFetching(true);
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
    } else {
      setUsers(data || []);
    }
    setFetching(false);
  };

  useEffect(() => {
    if (profile?.role === "super_admin") {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.role]);

  const handleRoleChange = async (userId: string, newRole: Role) => {
    const { error } = await supabase.rpc("set_user_role", {
      _target_user_id: userId,
      _new_role: newRole,
    });
    if (error) {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
      return;
    }
    setUsers(prev => prev.map(u => (u.id === userId ? { ...u, role: newRole } : u)));
    toast({ title: t("common.success"), description: t("usersAdmin.roleUpdated") });
  };

  if (profile?.role !== "super_admin") return null;

  const filtered = users.filter(u => {
    if (!filter) return true;
    const f = filter.toLowerCase();
    return (
      u.username.toLowerCase().includes(f) ||
      u.nome.toLowerCase().includes(f) ||
      u.cognome.toLowerCase().includes(f)
    );
  });

  return (
    <div className="container py-6 sm:py-8 space-y-6 animate-fade-in px-4 sm:px-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold">{t("usersAdmin.title")}</h1>

      <div className="max-w-sm space-y-1">
        <Label className="text-xs">{t("usersAdmin.search")}</Label>
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t("usersAdmin.searchPlaceholder")}
          className="min-h-[44px]"
        />
      </div>

      {fetching ? (
        <p className="text-muted-foreground">{t("common.loading")}</p>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">{t("usersAdmin.none")}</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((u) => {
            const isSelf = u.id === profile?.id;
            return (
              <Card key={u.id}>
                <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate">
                      {u.nome} {u.cognome}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      @{u.username}
                      {u.is_guest && (
                        <Badge variant="secondary" className="ml-2">{t("auth.guest")}</Badge>
                      )}
                    </p>
                  </div>
                  <div className="shrink-0 w-full sm:w-56">
                    <Select
                      value={u.role}
                      onValueChange={(v) => handleRoleChange(u.id, v as Role)}
                      disabled={isSelf}
                    >
                      <SelectTrigger className="min-h-[44px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="super_admin">{t("usersAdmin.roleSuperAdmin")}</SelectItem>
                        <SelectItem value="sub_admin">{t("usersAdmin.roleSubAdmin")}</SelectItem>
                        <SelectItem value="guest">{t("usersAdmin.roleGuest")}</SelectItem>
                      </SelectContent>
                    </Select>
                    {isSelf && (
                      <p className="text-[10px] text-muted-foreground mt-1">{t("usersAdmin.cannotChangeSelf")}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
