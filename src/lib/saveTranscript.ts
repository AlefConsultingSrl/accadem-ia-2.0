import type { AppProfile } from "@/lib/identity";

type TranscriptEntry = { role: string; text: string };

export async function saveTranscript(input: {
  profile: AppProfile;
  accessToken: string | null;
  conversationId: string;
  filename: string;
  transcript: TranscriptEntry[];
  completedAt: string;
}): Promise<string | null> {
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/accadem-save-transcript`,
    {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: publishableKey,
        Authorization: `Bearer ${input.accessToken || publishableKey}`,
      },
      body: JSON.stringify({
        conversationId: input.conversationId,
        guestSessionId: input.profile.is_guest ? input.profile.id : null,
        filename: input.filename,
        transcript: input.transcript,
        completedAt: input.completedAt,
      }),
    },
  );

  if (response.ok) return null;
  const body = await response.json().catch(() => ({})) as { error?: string };
  return body.error || `Errore ${response.status}`;
}
