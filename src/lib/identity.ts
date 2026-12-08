export type AppRole = "super_admin" | "sub_admin" | "user" | "guest";

export type AppProfile = {
  id: string;
  nome: string;
  cognome: string;
  email: string | null;
  role: AppRole;
  is_guest: boolean;
};

export const guestStorageKey = "accadem-guest-id";

export function completionOwner(profile: AppProfile): { user_id: string | null; guest_session_id: string | null } {
  if (profile.is_guest) return { user_id: null, guest_session_id: profile.id };
  return { user_id: profile.id, guest_session_id: null };
}
