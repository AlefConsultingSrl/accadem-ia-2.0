const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/accadem-conversation-chat`;

const INACTIVITY_TIMEOUT_MS = 45_000; // 45s: if no chunk arrives, stream is considered dead

export type ChatMessage = { role: "user" | "assistant"; content: string };

export async function streamChat({
  messages,
  systemPrompt,
  onDelta,
  onDone,
  signal,
}: {
  messages: ChatMessage[];
  systemPrompt: string;
  onDelta: (text: string) => void;
  onDone: () => void;
  signal?: AbortSignal;
}) {
  const resp = await fetch(CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ messages, systemPrompt }),
    signal,
  });

  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body.error || `Errore ${resp.status}`);
  }

  if (!resp.body) throw new Error("No response body");

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let textBuffer = "";
  let streamDone = false;

  const processLine = (line: string) => {
    if (line.endsWith("\r")) line = line.slice(0, -1);
    if (line.startsWith(":") || line.trim() === "") return;
    if (!line.startsWith("data: ")) return;

    const jsonStr = line.slice(6).trim();
    if (jsonStr === "[DONE]") return;

    try {
      const parsed = JSON.parse(jsonStr);

      // Anthropic streaming format: content_block_delta events
      if (parsed.type === "content_block_delta" && parsed.delta?.text) {
        onDelta(parsed.delta.text);
        return;
      }

      // OpenAI-compatible format fallback
      const content = parsed.choices?.[0]?.delta?.content as string | undefined;
      if (content) onDelta(content);
    } catch {
      // Incomplete JSON, put back
      textBuffer = line + "\n" + textBuffer;
    }
  };

  while (!streamDone) {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const { done, value } = await Promise.race([
        reader.read(),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(
            () => reject(new Error("La risposta sta impiegando troppo tempo. Riprova o riformula la domanda.")),
            INACTIVITY_TIMEOUT_MS
          );
        }),
      ]);
      clearTimeout(timeoutId);

      if (done) break;
      textBuffer += decoder.decode(value, { stream: true });

      let newlineIndex: number;
      while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
        const line = textBuffer.slice(0, newlineIndex);
        textBuffer = textBuffer.slice(newlineIndex + 1);

        if (line.trim() === "event: message_stop") {
          streamDone = true;
          break;
        }

        processLine(line);
      }
    } catch (err) {
      clearTimeout(timeoutId);
      reader.cancel().catch(() => {});
      throw err;
    }
  }

  // Final flush
  if (textBuffer.trim()) {
    for (const raw of textBuffer.split("\n")) {
      if (!raw || !raw.trim()) continue;
      processLine(raw);
    }
  }

  onDone();
}
