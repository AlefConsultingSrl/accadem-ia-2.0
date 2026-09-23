# Accadem-IA Chat

PROMPT 1: Setup base + Autenticazione

CONTESTO

Questo è il primo di 6 prompt per costruire "Accadem-IA", una webapp per erogare survey conversazionali usando Anthropic Claude API. La piattaforma serve studenti di master per raccogliere dati qualitativi tramite conversazioni guidate.

OUTCOME ATTESI

Database Supabase con 6 tabelle: users, conversations, areas, questions, logical_connections, completed_conversations

Pagina registrazione/login funzionante (primo utente = admin, altri = guest)

Header persistente con navigazione + logout

Layout base con stile estratto da accademialascala.it

SPECIFICHE

Nome e payoff:

Nome: "Accadem-IA" (maiuscole/minuscole/trattini ESATTI)

Payoff sotto il nome nella pagina principale [/]: "Radici nella tradizione, visione nel futuro"

Stile e palette: Estrai manualmente da https://www.accademialascala.it/ e applica:

Palette colori (hex)

Font (Google Fonts)

Elementi grafici e stilistici

Database Supabase:

users

- id (PK, auto)

- username (unique, string)

- password (hashed)

- nome (string)

- cognome (string)

- role (enum: 'admin'/'guest')

- created_at (timestamp)




conversations

- id (PK, auto)

- nome (unique, string)

- status (enum: 'active'/'freezed')

- created_at (timestamp)

- updated_at (timestamp)




areas

- id (PK, auto)

- conversation_id (FK → conversations.id, CASCADE DELETE)

- numero_area (int)

- contenuto_testo (text)

- created_at (timestamp)




questions

- id (PK, auto)

- area_id (FK → areas.id, CASCADE DELETE)

- numero_domanda (int)

- contenuto_testo (text)

- is_freezed (boolean, default false)

- created_at (timestamp)




logical_connections

- id (PK, auto)

- area_id (FK → areas.id, CASCADE DELETE)

- question_from_id (FK → questions.id, CASCADE DELETE)

- question_to_id (FK → questions.id, CASCADE DELETE)

- logic_text (text)

- created_at (timestamp)




completed_conversations

- id (PK, auto)

- conversation_id (FK → conversations.id)

- user_id (FK → users.id)

- full_transcript (JSONB)

- filename (string)

- completed_at (timestamp)

- created_at (timestamp)

CRITICO: Implementa CASCADE DELETE automatico su tutte le FK. Implementa trigger database per ricalcolo automatico di numero_area e numero_domanda dopo eliminazioni (UPDATE sequenziale: se elimino area 2, area 3 diventa area 2).

Registrazione e login:

Campi: username (univoco), nome, cognome, password (minimo 12 caratteri, ripetuta 2 volte)

Primo utente registrato = role 'admin', tutti successivi = role 'guest'

Se username esistente: errore "Username già esistente, scegline un altro"

Password hashed nel database

Header (persistente su tutte le pagine):

Sinistra: nome piattaforma "Accadem-IA"

Centro: navigazione pagine (varia per admin/guest)

Destra: nome/cognome utente + pulsante logout (con modal conferma "Sei sicuro di voler uscire?" Sì/No)

Note UX:

Campi testo stile WhatsApp: espansione verticale min 3 righe, poi scroll verticale

Ogni eliminazione richiede modal conferma generico "Sei sicuro di voler eliminare?" Sì/No

PROSSIMO STEP

Prompt 2 implementerà Dashboard (admin/guest) e pagina Profilo.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://accadem-ia.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/39c615e2-4913-4afe-97f9-db117cc9e6b5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
