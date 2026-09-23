# Accadem-IA — Summary funzionale

**Payoff:** *Radici nella tradizione, visione nel futuro*

Piattaforma web per **survey qualitativi conversazionali** guidati da AI, realizzata da **ALTA** per l’**Accademia del Teatro alla Scala**. Serve a raccogliere dati qualitativi da studenti (es. master) tramite interviste strutturate ma condotte in forma naturale, come una chat.

Non è un LMS: il cuore del prodotto è **progettare un’intervista → distribuirla con un codice → farla condurre da un facilitatore AI → archiviare ed esportare i transcript**.

---

## Cosa fa

Gli amministratori costruiscono conversazioni organizzate in **aree tematiche** e **domande**, con eventuali **collegamenti logici** (ramificazioni condizionali). Gli studenti accedono senza registrazione, inserendo un **codice a 6 caratteri**. Un assistente AI (Claude) conduce l’intervista seguendo la struttura definita, approfondendo i temi in modo conversazionale. Al termine, il transcript viene salvato in archivio e può essere consultato, filtrato ed esportato.

---

## Chi lo usa

| Ruolo | Cosa può fare |
|---|---|
| **Super admin** | Accesso completo: tutte le conversazioni, archivio globale, gestione utenti e ruoli |
| **Sotto admin** | Crea e gestisce solo le proprie conversazioni e ne consulta l’archivio |
| **Ospite / studente** | Entra in automatico come ospite anonimo, sblocca la survey con il codice e svolge l’intervista |

Gli admin accedono da `/admin` con username e password. Gli ospiti non si registrano: all’apertura del sito viene creata una sessione anonima.

---

## Funzionalità principali

### Accesso e identità
- Login riservato agli amministratori
- Sessione ospite automatica, senza form di registrazione
- Profilo admin: modifica username e password
- Interfaccia in **italiano** e **inglese**

### Progettazione delle interviste
- Creazione di una conversazione con nome univoco
- Struttura gerarchica: **aree** → **domande** numerate
- Congelamento di singole domande (escluse da logica e da prompt AI)
- Editor visivo della logica: canvas con nodi e collegamenti condizionali tra domande della stessa area
- Codice di accesso a 6 caratteri generato automaticamente

### Distribuzione e svolgimento
- Dashboard admin: elenco conversazioni, stato (attiva/congelata), copia codice, avvio e modifica
- Dashboard ospite: inserimento codice, sblocco e elenco delle interviste disponibili
- Chat in stile messaggistica con risposte AI in streaming
- L’AI si presenta, menziona il GDPR, conduce l’intervista (una domanda per volta, tono conversazionale) e chiude in modo controllato
- Salvataggio del transcript a fine conversazione
- Salvataggio parziale se l’utente abbandona o chiude la scheda (suffisso `_CUT_`)

### Gestione e risultati
- Attivazione / congelamento / modifica / eliminazione delle conversazioni
- Archivio transcript con filtri per conversazione, nome, cognome e data
- Visualizzazione del dialogo completo
- Export in **TXT** e **PDF**
- Gestione ruoli utenti (solo super admin)

---

## Percorsi d’uso

**Admin — creare e distribuire una survey**  
Definisce aree e domande → disegna i collegamenti logici → copia il codice → lo comunica agli studenti → consulta i transcript in archivio.

**Studente — svolgere l’intervista**  
Apre il sito → inserisce il codice → conversa con l’AI → conferma il salvataggio a fine dialogo.

**Admin — analizzare i risultati**  
Apre l’archivio → filtra → legge il transcript → esporta TXT o PDF.

---

## Cosa fa l’AI

Il facilitatore non è un chatbot generico: il system prompt viene **compilato dinamicamente** dalla struttura della conversazione (aree, domande non congelate, collegamenti logici).

Comportamenti principali:
- Tono professionale e conversazionale, non un questionario a domande secche
- Una domanda per messaggio, con approfondimenti naturali
- Rispetto delle ramificazioni condizionali definite dall’admin
- Limite automatico di interazioni in base al numero di domande
- Chiusura esplicita della conversazione quando i temi sono coperti
- Menzione GDPR in apertura

---

## Concetti chiave

- **Conversazione** — template di survey (attiva o congelata), con codice di accesso
- **Area** — sezione tematica con istruzioni metodologiche
- **Domanda** — punto da coprire all’interno di un’area
- **Collegamento logico** — condizione che collega due domande della stessa area
- **Transcript** — storico messaggi utente/assistente, salvato a fine (o in caso di interruzione)

---

## Tecnologie e scelte architetturali

### Stack principale

| Layer | Tecnologia | Ruolo |
|---|---|---|
| Frontend | Vite, React 18, TypeScript | SPA client-side |
| Routing | React Router | Route protette e layout comune |
| UI | Tailwind CSS, Shadcn/Radix UI | Interfaccia chat, canvas logica, dashboard |
| Dati client | TanStack React Query | Fetch e cache delle conversazioni |
| Backend / dati | Supabase (PostgreSQL, Auth, RLS, Edge Functions) | Persistenza, identità, API server-side |
| AI | Anthropic Claude Sonnet 4.5 | Facilitatore conversazionale |
| i18n | i18next (IT / EN) | Interfaccia bilingue |
| Export | jsPDF | Download transcript in PDF |
| Hosting | Lovable | Deploy dell’app |

### Architettura a grandi linee

L’app è una **SPA** che parla con Supabase. Il browser non chiama Anthropic direttamente: la chat passa da una **Edge Function** che tiene la API key sul server e inoltra lo stream SSE al client.

```
Admin / Ospite
      │
      ▼
  React SPA (Vite)
      │
      ├── Auth + dati ────────► Supabase (PostgreSQL + RLS)
      │
      └── Chat stream ────────► Edge Function conversation-chat
                                      │
                                      ▼
                               Anthropic Claude
```

### Scelte architetturali rilevanti

- **Backend-as-a-Service.** Nessun server applicativo custom: autenticazione, database e funzioni AI sono su Supabase. Riduce superficie operativa e centralizza sicurezza e persistenza.
- **Sicurezza a livello dati (RLS).** I permessi non stanno solo nella UI. Policy PostgreSQL distinguono super admin, sub admin e guest (`is_admin`, `is_super_admin`, `can_manage_conversation`). Il sub admin vede solo le conversazioni che ha creato.
- **Due modelli di identità.** Admin con username/password (email sintetica `@accademia.local`). Ospiti con sessione anonima automatica e provisioning profilo via Edge Function `register-guest` (hash IP + user id). Nessuna registrazione per gli studenti.
- **Prompt compilato dal dominio, non hardcoded.** Aree, domande (escluse quelle congelate) e collegamenti logici vengono letti dal DB e iniettati nel system prompt. L’AI segue il disegno di ricerca, non un copione fisso.
- **Proxy AI + streaming.** `conversation-chat` fa da proxy verso Claude. Il client (`chatStream`) consuma SSE, con timeout di inattività e gestione rate limit. La chiave Anthropic non è esposta al browser.
- **Isolamento e conservazione dei risultati.** Eliminare una conversazione cancella in cascade aree, domande e collegamenti, ma l’archivio transcript resta (`ON DELETE SET NULL` su `conversation_id`).
- **Numerazione automatica.** Trigger DB ricalcolano `numero_area` e `numero_domanda` dopo le eliminazioni, così la struttura resta coerente senza logica extra nel frontend.
- **Resilienza della sessione di chat.** Marker di fine conversazione, blocker di navigazione, salvataggio parziale `_CUT_` e `keepalive` in chiusura tab riducono la perdita di dati qualitativi.
- **i18n e branding.** IT default / EN opzionale; identità visiva allineata ad Accademia La Scala, footer ALTA.

### Schema dati (6 tabelle core)

1. **users** — profilo collegato ad Auth; ruolo, flag guest, hash IP
2. **conversations** — template survey, stato, codice accesso, autore
3. **areas** — sezioni tematiche (delete a cascata)
4. **questions** — domande per area, con flag di congelamento
5. **logical_connections** — rami condizionali intra-area
6. **completed_conversations** — transcript JSONB, filename, timestamp

---

## In sintesi

Accadem-IA permette di **erogare interviste qualitative su scala**, con un disegno di ricerca controllato dall’admin e una conduzione naturale da parte dell’AI. Gli studenti partecipano in modo semplice (solo un codice), i ricercatori ottengono transcript strutturati pronti per l’analisi.
