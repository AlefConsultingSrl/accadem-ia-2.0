export function getDefaultPublishableKey(): string {
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (!raw) throw new Error("SUPABASE_PUBLISHABLE_KEYS non configurata");
  const key = (JSON.parse(raw) as Record<string, string>).default;
  if (!key) throw new Error('Chiave publishable "default" assente');
  return key;
}

export function getDefaultSecretKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!raw) throw new Error("SUPABASE_SECRET_KEYS non configurata");
  const key = (JSON.parse(raw) as Record<string, string>).default;
  if (!key) throw new Error('Chiave secret "default" assente');
  return key;
}
