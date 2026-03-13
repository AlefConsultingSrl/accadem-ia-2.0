import { supabase } from '@/integrations/supabase/client';

// Template system_prompt con placeholder (verrà sostituito dopo con quello definitivo)
const SYSTEM_PROMPT_TEMPLATE = `
PLACEHOLDER TEMPORANEO - QUESTO VERRÀ SOSTITUITO CON IL SYSTEM PROMPT DEFINITIVO

Temi della conversazione:
{temi_json}

Logica condizionale:
{logica_json}

Numero massimo di interazioni: {max_interazioni}

REGOLE:
- Conduci la conversazione in modo naturale e conversazionale.
- Segui i temi e le domande fornite, adattando il flusso alle risposte.
- Rispetta la logica condizionale tra domande.
- Non superare {max_interazioni} scambi totali.
- Per concludere, scrivi ESATTAMENTE "—FINE CONVERSAZIONE—" come ultima parte del messaggio finale.
- Rispondi SEMPRE in italiano.
`;

export async function compileSystemPrompt(conversationId: string): Promise<string> {
  // 1. FETCH AREE
  const { data: areas, error: areasError } = await supabase
    .from('areas')
    .select('id, numero_area, contenuto_testo')
    .eq('conversation_id', conversationId)
    .order('numero_area');

  if (areasError) throw new Error(`Errore fetch aree: ${areasError.message}`);
  if (!areas || areas.length === 0) throw new Error('Nessuna area trovata per questa conversazione');

  // 2. COSTRUISCI TEMI_JSON (aree + domande NON freezate)
  const temiData = [];

  for (const area of areas) {
    const { data: questions, error: questionsError } = await supabase
      .from('questions')
      .select('numero_domanda, contenuto_testo')
      .eq('area_id', area.id)
      .eq('is_freezed', false)
      .order('numero_domanda');

    if (questionsError) throw new Error(`Errore fetch domande area ${area.numero_area}: ${questionsError.message}`);

    temiData.push({
      area_numero: `${area.numero_area}.0`,
      area_contenuto: area.contenuto_testo,
      domande: (questions || []).map(q => ({
        numero: `${area.numero_area}.${q.numero_domanda}`,
        testo: q.contenuto_testo
      }))
    });
  }

  // 3. FETCH LOGICAL_CONNECTIONS (solo tra domande NON freezate)
  const areaIds = areas.map(a => a.id);

  const { data: connections, error: connectionsError } = await supabase
    .from('logical_connections')
    .select(`
      logic_text,
      question_from_id,
      question_to_id,
      area_id
    `)
    .in('area_id', areaIds.length > 0 ? areaIds : ['__none__']);

  if (connectionsError) throw new Error(`Errore fetch connessioni logiche: ${connectionsError.message}`);

  // Fetch all question details to resolve labels and filter freezed
  const allQuestionIds = new Set<string>();
  for (const conn of connections || []) {
    allQuestionIds.add(conn.question_from_id);
    allQuestionIds.add(conn.question_to_id);
  }

  const questionMap = new Map<string, { numero_domanda: number; is_freezed: boolean; area_numero: number }>();

  if (allQuestionIds.size > 0) {
    const { data: questionsData } = await supabase
      .from('questions')
      .select('id, numero_domanda, is_freezed, area_id')
      .in('id', Array.from(allQuestionIds));

    const areaMap = new Map(areas.map(a => [a.id, a.numero_area]));

    for (const q of questionsData || []) {
      questionMap.set(q.id, {
        numero_domanda: q.numero_domanda,
        is_freezed: q.is_freezed ?? false,
        area_numero: areaMap.get(q.area_id) ?? 0
      });
    }
  }

  // Filter and map connections
  const logicaData = (connections || [])
    .filter(conn => {
      const from = questionMap.get(conn.question_from_id);
      const to = questionMap.get(conn.question_to_id);
      return from && to && !from.is_freezed && !to.is_freezed;
    })
    .map(conn => {
      const from = questionMap.get(conn.question_from_id)!;
      const to = questionMap.get(conn.question_to_id)!;
      return {
        da_domanda: `${from.area_numero}.${from.numero_domanda}`,
        a_domanda: `${to.area_numero}.${to.numero_domanda}`,
        condizione: conn.logic_text
      };
    });

  // 4. CALCOLA MAX_INTERAZIONI
  const totale_domande = temiData.reduce((sum, area) => sum + area.domande.length, 0);
  const max_interazioni = Math.min(30, Math.max(10, totale_domande * 2));

  // 5. COMPILA TEMPLATE
  const systemPromptCompilato = SYSTEM_PROMPT_TEMPLATE
    .replace('{temi_json}', JSON.stringify(temiData, null, 2))
    .replace('{logica_json}', JSON.stringify(logicaData, null, 2))
    .replace(/{max_interazioni}/g, max_interazioni.toString());

  return systemPromptCompilato;
}
