import type { AreaWithQuestions } from "@/components/logic/types";
import type { Tables } from "@/integrations/supabase/types";

type LogicalConnection = Tables<"logical_connections">;

export function buildSystemPrompt(
  areas: AreaWithQuestions[],
  logicalConnections: LogicalConnection[]
): string {
  // Build areas list
  const areeLista = areas
    .map(
      (a) =>
        `Area [${a.numero_area}.0]: ${a.contenuto_testo}`
    )
    .join("\n");

  // Build questions list
  const domandeLista = areas
    .flatMap((a) =>
      a.questions
        .filter((q) => !q.is_freezed)
        .map(
          (q) =>
            `Domanda [${a.numero_area}.${q.numero_domanda}]: ${q.contenuto_testo}`
        )
    )
    .join("\n");

  // Build logical branches
  const ramiLogici = logicalConnections
    .map((lc) => {
      // Find question labels
      let fromLabel = lc.question_from_id;
      let toLabel = lc.question_to_id;
      for (const a of areas) {
        for (const q of a.questions) {
          if (q.id === lc.question_from_id) fromLabel = `[${a.numero_area}.${q.numero_domanda}]`;
          if (q.id === lc.question_to_id) toLabel = `[${a.numero_area}.${q.numero_domanda}]`;
        }
      }
      return `${fromLabel} → ${toLabel}: ${lc.logic_text}`;
    })
    .join("\n");

  return `Sei un intervistatore esperto che conduce una conversazione strutturata per raccogliere dati qualitativi.

ISTRUZIONI:
- Conduci la conversazione in modo naturale e conversazionale, come un'intervista semi-strutturata.
- Segui le aree tematiche e le domande fornite, ma adatta il flusso in base alle risposte dell'utente.
- Non fare tutte le domande meccanicamente: usa le risposte per approfondire e collegare i temi.
- Quando hai coperto tutte le aree e domande rilevanti, concludi la conversazione.
- Per concludere, scrivi ESATTAMENTE la stringa "—FINE CONVERSAZIONE—" come ultima parte del tuo messaggio finale.
- Rispondi SEMPRE in italiano.

AREE TEMATICHE:
${areeLista}

DOMANDE:
${domandeLista}

RAMI LOGICI (collegamenti tra domande):
${ramiLogici || "Nessun ramo logico definito."}

REGOLE:
1. Inizia presentandoti brevemente e spiegando lo scopo della conversazione.
2. Procedi area per area, usando le domande come guida.
3. Segui i rami logici quando le risposte dell'utente li attivano.
4. Sii empatico, professionale e incoraggiante.
5. Quando hai esplorato tutte le aree, fai un breve riepilogo e concludi con "—FINE CONVERSAZIONE—".`;
}
