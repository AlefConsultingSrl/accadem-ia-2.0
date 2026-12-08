import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getDefaultSecretKey } from "../_shared/keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!supabaseUrl) throw new Error("SUPABASE_URL non configurata");

    const body = await req.json().catch(() => ({})) as { guestId?: string };
    const admin = createClient(supabaseUrl, getDefaultSecretKey(), {
      db: { schema: "accadem" },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (body.guestId) {
      const { data: existing } = await admin
        .from("guest_sessions")
        .select("id, ip_hash, is_guest")
        .eq("id", body.guestId)
        .maybeSingle();
      if (existing) {
        return new Response(JSON.stringify({ guest: existing }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const xff = req.headers.get("x-forwarded-for") ?? "";
    const ip = xff.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const ipHash = await sha256Hex(`${ip}:accadem-ia-salt-v1`);

    const { data: created, error } = await admin
      .from("guest_sessions")
      .insert({ ip_hash: ipHash, is_guest: true })
      .select("id, ip_hash, is_guest")
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ guest: created }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Errore" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
