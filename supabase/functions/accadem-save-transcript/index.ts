import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getDefaultPublishableKey, getDefaultSecretKey } from "../_shared/keys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type TranscriptBody = {
  conversationId?: string;
  guestSessionId?: string;
  filename?: string;
  transcript?: unknown;
  completedAt?: string;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!supabaseUrl) throw new Error("SUPABASE_URL non configurata");

    const body = await req.json() as TranscriptBody;
    if (!body.conversationId || !body.filename || !Array.isArray(body.transcript)) {
      return new Response(JSON.stringify({ error: "Dati transcript incompleti" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, getDefaultPublishableKey(), {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData } = await userClient.auth.getUser();
    const userId = userData.user?.id ?? null;

    const admin = createClient(supabaseUrl, getDefaultSecretKey(), {
      db: { schema: "accadem" },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let guestSessionId: string | null = null;
    if (!userId) {
      if (!body.guestSessionId) {
        return new Response(JSON.stringify({ error: "Sessione ospite mancante" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: guest } = await admin
        .from("guest_sessions")
        .select("id")
        .eq("id", body.guestSessionId)
        .maybeSingle();
      if (!guest) {
        return new Response(JSON.stringify({ error: "Sessione ospite non valida" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      guestSessionId = guest.id;
    }

    const { data: saved, error } = await admin.from("completed_conversations").insert({
      conversation_id: body.conversationId,
      user_id: userId,
      guest_session_id: guestSessionId,
      full_transcript: body.transcript,
      filename: body.filename,
      completed_at: body.completedAt ?? new Date().toISOString(),
    }).select("id").single();

    if (error || !saved) {
      return new Response(JSON.stringify({ error: error?.message ?? "Salvataggio non riuscito" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const platform = createClient(supabaseUrl, getDefaultSecretKey(), {
      db: { schema: "platform" },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: publishError } = await platform.rpc("save_accadem_transcript", {
      completed_id: saved.id,
    });
    if (publishError) {
      return new Response(JSON.stringify({ error: publishError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Errore" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
