## Obiettivo
Aggiungere supporto multilingua IT/EN a livello UI/UX, con switch lingua persistente. Zero modifiche a database, edge function, system prompt, o logica AI. La conversazione AI resta in italiano (gestita dal backend).

## Approccio Tecnico

**Libreria**: `react-i18next` + `i18next` + `i18next-browser-languagedetector`
- Standard de-facto, leggera, ben supportata
- Persistenza automatica scelta lingua in `localStorage` (chiave `i18nextLng`)
- Rilevamento automatico lingua browser al primo accesso (fallback IT)

**Struttura file traduzioni**:
```
src/i18n/
  config.ts              # Inizializzazione i18next
  locales/
    it.json              # Traduzioni italiane (lingua sorgente)
    en.json              # Traduzioni inglesi
```

JSON organizzato per namespace logici:
```
{
  "common": { "save": "Salva", "cancel": "Annulla", ... },
  "auth": { "login": "Accedi", ... },
  "dashboard": { ... },
  "conversation": { ... },
  "archive": { ... },
  "logic": { ... },
  "profile": { ... },
  "toasts": { "error": "Errore", "success": "Successo", ... }
}
```

## Switch Lingua

**Posizione**: nell'`AppHeader.tsx`, a sinistra del nome utente (desktop) e dentro lo `Sheet` mobile (in alto, sotto il titolo).

**Design**: piccolo toggle con bandiere/codici `IT | EN` (dimensione 44x44 mobile per tap target). Stato attivo evidenziato in primary color (Crimson Red).

**Comportamento**:
- Click → `i18n.changeLanguage('en' | 'it')` → re-render istantaneo + persistenza localStorage
- Disponibile anche nella pagina `/auth` (in alto a destra del Card login)

## Aree da Tradurre (UI only)

1. **AppHeader**: voci nav (Dashboard, Nuova conversazione, Gestione, Archivio, Profilo), tooltip logout, dialog conferma logout
2. **Auth.tsx**: titoli, label form, placeholder, bottoni, messaggi errore toast, payoff "Radici nella tradizione..."
3. **Dashboard (Admin/Guest)**: titoli, bottoni, badge "Attiva/Congelata", messaggi vuoti
4. **NuovaConversazione**: form labels, placeholder, bottoni, validazioni
5. **Logica + LogicCanvas + LogicTextModal**: istruzioni canvas, bottoni, modali, tooltip
6. **Conversazione**: placeholder input, modal abbandono ("Abbandonando perderai..."), modal ricomincio, modal rallentamento AI, toast errori/timeout, bottoni
7. **Archivio + TranscriptModal**: filtri, header tabella, bottoni download/elimina, messaggi vuoti
8. **GestioneConversazioni / ModificaConversazione / ModificaLogica**: tutto il testo UI
9. **Profile**: label, bottoni, toast
10. **NotFound**: messaggi 404
11. **ConfirmDialog**: bottoni default
12. **PoweredByAlta**: "Powered by" (resta uguale, è branding)

## Cosa NON Tradurre (esplicitamente escluso)

- **System prompt** (`src/lib/systemPrompt.ts`, `src/utils/systemPromptCompiler.ts`) — INTOCCATO
- **Edge function** `conversation-chat` — INTOCCATA
- **Database content**: nomi conversazioni, testi logica, transcript, profili utente — sono dati utente
- **Risposte AI**: l'AI risponde sempre in italiano (regola backend)
- **Suffisso `_CUT`** filename archivio — convenzione tecnica
- **"Accadem-IA"** — nome brand
- **Email tecniche** `@accademia.local`

## Dettagli Tecnici

**File nuovi** (4):
- `src/i18n/config.ts` — setup i18next
- `src/i18n/locales/it.json` — ~250 chiavi
- `src/i18n/locales/en.json` — ~250 chiavi tradotte
- `src/components/LanguageSwitcher.tsx` — componente toggle IT/EN riusabile

**File modificati** (~22):
- `src/main.tsx` — import `./i18n/config`
- Tutti i 22 file `.tsx` elencati sopra: sostituzione stringhe hardcoded con `t('namespace.key')` via hook `useTranslation()`

**Dipendenze nuove** (3):
- `i18next`
- `react-i18next`
- `i18next-browser-languagedetector`

**Lingua di default**: italiano (fallback). Detection browser attivata: utenti con browser EN vedono inglese al primo accesso.

**Tipo HTML lang**: aggiornamento dinamico `<html lang="...">` via `useEffect` in `App.tsx` quando cambia lingua (accessibilità/SEO).

## Garanzie

- Zero modifiche a: `supabase/`, `src/integrations/`, `src/lib/systemPrompt.ts`, `src/utils/systemPromptCompiler.ts`, `src/lib/chatStream.ts`
- Zero modifiche schema DB / RLS / edge functions
- L'AI continua a rispondere in italiano (per design, da memoria progetto)
- Implementazione completa in **una singola sessione**, senza step intermedi: install dipendenze + creazione config + 2 JSON completi + LanguageSwitcher + refactor di tutti i 22 file in un colpo solo

## Risultato Finale

Utente vede toggle `IT | EN` in header (e in pagina login). Click → tutta l'UI cambia lingua istantaneamente. Scelta ricordata tra sessioni. Conversazioni con AI restano in italiano come da specifiche progetto.