import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, useBlocker } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { compileSystemPrompt } from "@/utils/systemPromptCompiler";
import { streamChat, type ChatMessage } from "@/lib/chatStream";
import { Button } from "@/components/ui/button";
import { Send } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const END_MARKER = "—FINE CONVERSAZIONE—";

export default function Conversazione() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const { profile, session } = useAuth();
  const { toast } = useToast();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationEnded, setConversationEnded] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [convName, setConvName] = useState("");
  const [dataLoaded, setDataLoaded] = useState(false);

  const [showEndModal, setShowEndModal] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [showAbandonModal, setShowAbandonModal] = useState(false);
  const [showSlowModal, setShowSlowModal] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<(() => void) | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const accessTokenRef = useRef<string | null>(null);

  // Keep refs in sync for use in beforeunload
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { accessTokenRef.current = session?.access_token ?? null; }, [session]);

  const startSlowTimer = () => {
    clearSlowTimer();
    slowTimerRef.current = setTimeout(() => {
      if (!conversationEnded) setShowSlowModal(true);
    }, 20_000);
  };

  const clearSlowTimer = () => {
    if (slowTimerRef.current) {
      clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
    setShowSlowModal(false);
  };

  // --- Silent save for abandoned conversations ---
  const buildCutFilename = (now: Date) => {
    const dateStr = `${String(now.getDate()).padStart(2, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${now.getFullYear()}`;
    const timeStr = `${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
    return `${convName}${profile?.cognome ?? ""}${profile?.nome ?? ""}${dateStr}_CUT_${timeStr}`;
  };

  const saveAbandonedTranscript = () => {
    const msgs = messagesRef.current;
    if (!profile || !conversationId || conversationEnded || msgs.length < 2) return;

    const now = new Date();
    const filename = buildCutFilename(now);
    const transcript = msgs.map((m) => ({ role: m.role, text: m.content }));

    // Fire-and-forget via Supabase client
    supabase.from("completed_conversations").insert({
      conversation_id: conversationId,
      user_id: profile.id,
      full_transcript: transcript,
      filename,
      completed_at: now.toISOString(),
    }).then(() => {});
  };

  const saveAbandonedViaBeacon = () => {
    const msgs = messagesRef.current;
    if (!profile || !conversationId || conversationEnded || msgs.length < 2) return;

    const now = new Date();
    const filename = buildCutFilename(now);
    const transcript = msgs.map((m) => ({ role: m.role, text: m.content }));

    const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/completed_conversations`;
    const body = JSON.stringify({
      conversation_id: conversationId,
      user_id: profile.id,
      full_transcript: transcript,
      filename,
      completed_at: now.toISOString(),
    });

    const blob = new Blob([body], { type: "application/json" });

    // sendBeacon doesn't support custom headers, so we use fetch with keepalive
    const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const token = supabase.auth.session?.()?.access_token;

    fetch(url, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "apikey": anonKey,
        "Authorization": `Bearer ${token || anonKey}`,
        "Prefer": "return=minimal",
      },
      body,
    }).catch(() => {});
  };

  // beforeunload listener
  useEffect(() => {
    const onBeforeUnload = () => {
      saveAbandonedViaBeacon();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    };
  }, [profile, conversationId, conversationEnded, convName]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  useEffect(scrollToBottom, [messages]);

  // Load conversation data
  useEffect(() => {
    if (!conversationId) return;
    (async () => {
      const { data: conv } = await supabase
        .from("conversations")
        .select("nome")
        .eq("id", conversationId)
        .single();

      if (!conv) {
        toast({ title: "Errore", description: "Conversazione non trovata.", variant: "destructive" });
        navigate("/");
        return;
      }
      setConvName(conv.nome);

      try {
        const prompt = await compileSystemPrompt(conversationId);
        setSystemPrompt(prompt);
      } catch (err: any) {
        toast({ title: "Errore", description: err.message || "Errore compilazione prompt.", variant: "destructive" });
        navigate("/");
        return;
      }

      setDataLoaded(true);
    })();
  }, [conversationId]);

  // Auto-start
  const hasAutoStarted = useRef(false);
  useEffect(() => {
    if (!dataLoaded || !systemPrompt || hasAutoStarted.current) return;
    hasAutoStarted.current = true;

    const autoStart = async () => {
      setIsLoading(true);
      startSlowTimer();
      let assistantSoFar = "";
      const controller = new AbortController();
      abortRef.current = controller;

      const triggerMessages: ChatMessage[] = [
        { role: "user", content: "Inizia la conversazione" }
      ];

      let firstChunk = true;
      const upsertFirst = (chunk: string) => {
        if (firstChunk) { clearSlowTimer(); firstChunk = false; }
        assistantSoFar += chunk;
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant") {
            return prev.map((m, i) =>
              i === prev.length - 1 ? { ...m, content: assistantSoFar } : m
            );
          }
          return [...prev, { role: "assistant", content: assistantSoFar }];
        });
      };

      try {
        await streamChat({
          messages: triggerMessages,
          systemPrompt,
          onDelta: upsertFirst,
          onDone: () => {},
          signal: controller.signal,
        });
      } catch (e: any) {
        if (e.name !== "AbortError") {
          toast({
            title: e.message?.includes("troppo tempo") ? "Timeout conversazione" : "Errore",
            description: e.message || "Errore avvio conversazione.",
            variant: "destructive",
          });
        }
      } finally {
        clearSlowTimer();
        setIsLoading(false);
      }
    };

    autoStart();
  }, [dataLoaded, systemPrompt]);

  // Navigation blocker
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !conversationEnded &&
      messages.length > 0 &&
      currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state === "blocked") {
      setShowAbandonModal(true);
      setPendingNavigation(() => () => blocker.proceed());
    }
  }, [blocker.state]);

  // Send message
  const handleSend = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;

    if (!input.trim() || isLoading || conversationEnded) {
      sendingRef.current = false;
      return;
    }

    const userMsg: ChatMessage = { role: "user", content: input.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);
    startSlowTimer();

    const apiMessages: ChatMessage[] = [
      { role: "user", content: "Inizia la conversazione" },
      ...newMessages,
    ];

    let assistantSoFar = "";
    const controller = new AbortController();
    abortRef.current = controller;

    let firstChunk = true;
    const upsertAssistant = (chunk: string) => {
      if (firstChunk) { clearSlowTimer(); firstChunk = false; }
      assistantSoFar += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) =>
            i === prev.length - 1 ? { ...m, content: assistantSoFar } : m
          );
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      await streamChat({
        messages: apiMessages,
        systemPrompt,
        onDelta: upsertAssistant,
        onDone: () => {
          if (assistantSoFar.includes(END_MARKER)) {
            setConversationEnded(true);
            setShowEndModal(true);
          }
        },
        signal: controller.signal,
      });
    } catch (e: any) {
      if (e.name !== "AbortError") {
        toast({
          title: e.message?.includes("troppo tempo") ? "Timeout conversazione" : "Errore",
          description: e.message || "Errore nella comunicazione.",
          variant: "destructive",
        });
      }
    } finally {
      clearSlowTimer();
      sendingRef.current = false;
      setIsLoading(false);
    }
  };

  // Save transcript
  const handleConfirmEnd = async () => {
    if (!profile || !conversationId) return;
    setShowEndModal(false);

    const today = new Date();
    const dateStr = `${String(today.getDate()).padStart(2, "0")}-${String(today.getMonth() + 1).padStart(2, "0")}-${today.getFullYear()}`;
    const baseFilename = `${convName}${profile.cognome}${profile.nome}${dateStr}`;

    const { data: existing } = await supabase
      .from("completed_conversations")
      .select("filename")
      .eq("conversation_id", conversationId)
      .eq("user_id", profile.id)
      .like("filename", `${baseFilename}%`);

    let filename = baseFilename;
    if (existing && existing.length > 0) {
      filename = `${baseFilename}_${existing.length}`;
    }

    const transcript = messages.map((m) => ({
      role: m.role,
      text: m.content,
    }));

    const { error } = await supabase.from("completed_conversations").insert({
      conversation_id: conversationId,
      user_id: profile.id,
      full_transcript: transcript,
      filename,
      completed_at: today.toISOString(),
    });

    if (error) {
      toast({ title: "Errore", description: "Errore nel salvataggio.", variant: "destructive" });
    } else {
      toast({ title: "Successo", description: "Conversazione salvata!" });
      navigate("/");
    }
  };

  const handleRestart = () => {
    setShowEndModal(false);
    setShowRestartConfirm(true);
  };

  const handleConfirmRestart = () => {
    setShowRestartConfirm(false);
    setMessages([]);
    setConversationEnded(false);
    setInput("");
    hasAutoStarted.current = false;
  };

  const handleAbandonConfirm = () => {
    setShowAbandonModal(false);
    saveAbandonedTranscript();
    if (pendingNavigation) pendingNavigation();
  };

  const handleAbandonCancel = () => {
    setShowAbandonModal(false);
    if (blocker.state === "blocked") blocker.reset();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!dataLoaded) {
    return <div className="container py-8 text-muted-foreground px-4">Caricamento conversazione...</div>;
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 sm:px-6 py-2 sm:py-3 border-b border-border bg-card shrink-0">
        <Button variant="outline" size="sm" className="min-h-[44px] sm:min-h-0 text-xs sm:text-sm" onClick={() => {
          if (messages.length > 0 && !conversationEnded) {
            setShowAbandonModal(true);
            setPendingNavigation(() => () => navigate("/"));
          } else {
            navigate("/");
          }
        }}>
          ← <span className="hidden sm:inline ml-1">Dashboard</span>
        </Button>
        <h1 className="font-display text-sm sm:text-lg font-bold truncate mx-2 sm:mx-4 flex-1 text-center">{convName}</h1>
        <div className="w-10 sm:w-20" />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-3">
        {messages.length === 0 && !isLoading && (
          <div className="text-center text-muted-foreground py-12">
            <p className="font-display text-lg">Avvio conversazione...</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[90%] sm:max-w-[75%] rounded-lg px-3 sm:px-4 py-2 text-sm whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground rounded-br-sm"
                  : "bg-muted text-foreground rounded-bl-sm"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex justify-start">
            <div className="bg-muted text-muted-foreground rounded-lg px-4 py-2 text-sm">
              Sto scrivendo...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border bg-card px-3 sm:px-4 py-2 sm:py-3 shrink-0">
        <div className="flex gap-2 items-end max-w-3xl mx-auto">
          <textarea
            className="scala-textarea flex-1"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={conversationEnded ? "Conversazione terminata" : "Scrivi un messaggio..."}
            disabled={conversationEnded || isLoading}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isLoading || conversationEnded}
            size="icon"
            className="shrink-0 h-11 w-11 sm:h-10 sm:w-10"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* End conversation modal */}
      <AlertDialog open={showEndModal} onOpenChange={setShowEndModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conversazione terminata</AlertDialogTitle>
            <AlertDialogDescription>
              Vuoi confermare la conversazione?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={handleRestart} className="min-h-[44px] sm:min-h-0">
              Ricomincio
            </Button>
            <AlertDialogAction onClick={handleConfirmEnd} className="min-h-[44px] sm:min-h-0">
              Confermo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmDialog
        open={showRestartConfirm}
        onOpenChange={setShowRestartConfirm}
        title="Conferma ricomincio"
        message="Scegliendo 'Ricomincio' perderai tutti i dati della conversazione effettuata: vuoi procedere?"
        onConfirm={handleConfirmRestart}
      />

      <ConfirmDialog
        open={showAbandonModal}
        onOpenChange={(open) => {
          if (!open) handleAbandonCancel();
        }}
        title="Abbandona conversazione"
        message="Abbandonando perderai la conversazione in corso. Vuoi procedere?"
        onConfirm={handleAbandonConfirm}
      />

      {/* Slow response informational modal */}
      <AlertDialog open={showSlowModal} onOpenChange={setShowSlowModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Un momento, stiamo elaborando...</AlertDialogTitle>
            <AlertDialogDescription className="whitespace-pre-line">
              Il sistema AI sta impiegando più tempo del solito a causa di rallentamenti temporanei dell'infrastruttura. La conversazione è ancora attiva.
              {"\n\n"}
              Ti chiediamo di tenere aperta questa pagina: la risposta arriverà a breve.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setShowSlowModal(false)} className="min-h-[44px] sm:min-h-0">
              Ho capito
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
