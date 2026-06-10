// Edge Function: register-guest
// Crea/aggiorna il profilo guest per la sessione anonima corrente,
// derivando un identificativo display dall'IP del visitatore.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Missing Authorization" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Validate JWT and get user from the caller's session (anonymous or not)
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(
        JSON.stringify({ error: "Invalid session" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const user = userData.user;

    // Extract real IP (xff: client, proxy1, proxy2…)
    const xff = req.headers.get("x-forwarded-for") ?? "";
    const ip = (xff.split(",")[0]?.trim()) || req.headers.get("x-real-ip") || "unknown";
    const ipHash = await sha256Hex(ip + ":accadem-ia-salt-v1");
    const shortHash = ipHash.slice(0, 8);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Does a profile already exist for this auth user?
    const { data: existing } = await admin
      .from("users")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (existing) {
      // Update ip_hash if changed
      if (existing.ip_hash !== ipHash) {
        await admin
          .from("users")
          .update({ ip_hash: ipHash })
          .eq("id", user.id);
      }
      return new Response(
        JSON.stringify({ profile: { ...existing, ip_hash: ipHash } }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Create/update the guest profile idempotently. The username includes the
    // auth user id so two visitors behind the same IP cannot collide.
    const userSuffix = user.id.replaceAll("-", "").slice(0, 12);
    const username = `guest-${shortHash}-${userSuffix}`;
    const guestProfile = {
      id: user.id,
      username,
      nome: "Ospite",
      cognome: shortHash,
      role: "guest",
      is_guest: true,
      ip_hash: ipHash,
    };

    const { data: created, error: insertErr } = await admin
      .from("users")
      .upsert(guestProfile, { onConflict: "id" })
      .select()
      .single();

    if (insertErr) {
      if (insertErr.code === "23505") {
        const fallbackUsername = `guest-${shortHash}-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
        const { data: fallback, error: fallbackErr } = await admin
          .from("users")
          .upsert({ ...guestProfile, username: fallbackUsername }, { onConflict: "id" })
          .select()
          .single();

        if (!fallbackErr) {
          return new Response(
            JSON.stringify({ profile: fallback }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
      }

      return new Response(
        JSON.stringify({ error: insertErr.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ profile: created }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: (e as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
