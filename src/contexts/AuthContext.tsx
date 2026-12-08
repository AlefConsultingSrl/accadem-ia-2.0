import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { guestStorageKey, type AppProfile, type AppRole } from "@/lib/identity";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: AppProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function platformRole(value: string): AppRole {
  if (value === "super_admin" || value === "sub_admin" || value === "user") return value;
  return "user";
}

async function loadPlatformProfile(userId: string): Promise<AppProfile | null> {
  const { data } = await supabase
    .schema("platform")
    .from("profiles")
    .select("id, email, first_name, last_name, role")
    .eq("id", userId)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    email: data.email,
    nome: data.first_name ?? "",
    cognome: data.last_name ?? "",
    role: platformRole(data.role),
    is_guest: false,
  };
}

async function ensureGuest(): Promise<AppProfile | null> {
  const stored = localStorage.getItem(guestStorageKey);
  const { data, error } = await supabase.functions.invoke<{ guest?: { id: string; ip_hash: string | null } }>(
    "accadem-register-guest",
    { body: { guestId: stored } },
  );
  if (error || !data?.guest?.id) return null;
  localStorage.setItem(guestStorageKey, data.guest.id);
  const shortHash = String(data.guest.ip_hash ?? "").slice(0, 8);
  return {
    id: data.guest.id,
    email: null,
    nome: "Ospite",
    cognome: shortHash,
    role: "guest",
    is_guest: true,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AppProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const apply = async (next: Session | null) => {
      if (!active) return;
      setSession(next);
      setUser(next?.user ?? null);
      if (next?.user) {
        const platformProfile = await loadPlatformProfile(next.user.id);
        if (!active) return;
        setProfile(platformProfile);
        return;
      }
      const guest = await ensureGuest();
      if (!active) return;
      setProfile(guest);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      void apply(next);
    });

    void supabase.auth.getSession().then(async ({ data }) => {
      await apply(data.session);
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem(guestStorageKey);
    const guest = await ensureGuest();
    setUser(null);
    setSession(null);
    setProfile(guest);
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
