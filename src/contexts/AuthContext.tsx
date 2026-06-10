import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";
import type { Tables } from "@/integrations/supabase/types";

type UserProfile = Tables<"users">;

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function registerGuest(): Promise<UserProfile | null> {
  try {
    const { data, error } = await supabase.functions.invoke("register-guest", {
      body: {},
    });
    if (error) {
      console.error("register-guest error", error);
      return null;
    }
    return (data as { profile: UserProfile })?.profile ?? null;
  } catch (e) {
    console.error("register-guest invoke failed", e);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const profileFetchRef = useRef<{ userId: string; promise: Promise<UserProfile | null> } | null>(null);

  const fetchProfile = async (userId: string) => {
    if (profileFetchRef.current?.userId === userId) {
      return profileFetchRef.current.promise;
    }

    const promise = (async () => {
      const { data } = await supabase
        .from("users")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (data) {
        setProfile(data);
        return data;
      }
      // No profile yet → likely an anonymous session needing guest registration
      const created = await registerGuest();
      if (created) setProfile(created);
      return created;
    })().finally(() => {
      if (profileFetchRef.current?.userId === userId) {
        profileFetchRef.current = null;
      }
    });

    profileFetchRef.current = { userId, promise };
    return promise;
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        if (newSession?.user) {
          setTimeout(() => fetchProfile(newSession.user.id), 0);
        } else {
          setProfile(null);
        }
      }
    );

    (async () => {
      const { data: { session: existing } } = await supabase.auth.getSession();
      if (existing) {
        setSession(existing);
        setUser(existing.user);
        const existingProfile = await fetchProfile(existing.user.id);
        if (!existingProfile) {
          await supabase.auth.signOut();
          const { data: retryData } = await supabase.auth.signInAnonymously();
          if (retryData.session && retryData.user) {
            setSession(retryData.session);
            setUser(retryData.user);
            await fetchProfile(retryData.user.id);
          }
        }
      } else {
        // Auto sign-in as anonymous guest
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) {
          console.error("Anonymous sign-in failed", error);
        } else if (data.session) {
          setSession(data.session);
          setUser(data.user);
          const guestProfile = await fetchProfile(data.user!.id);
          if (!guestProfile) {
            await supabase.auth.signOut();
            const { data: retryData } = await supabase.auth.signInAnonymously();
            if (retryData.session && retryData.user) {
              setSession(retryData.session);
              setUser(retryData.user);
              await fetchProfile(retryData.user.id);
            }
          }
        }
      }
      setLoading(false);
    })();

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    // Immediately re-create anonymous session so site remains usable
    const { data } = await supabase.auth.signInAnonymously();
    if (data?.session) {
      setSession(data.session);
      setUser(data.user);
      await fetchProfile(data.user!.id);
    }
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
