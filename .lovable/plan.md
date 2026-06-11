## Obiettivo

Introdurre due livelli di amministrazione, una gestione utenti riservata ai super admin, e un sistema di accesso alle conversazioni tramite codice univoco per gli ospiti.

## 1. Ruoli utente

Aggiungere un nuovo valore all'enum `user_role`:

- `super_admin` — corrisponde agli admin attuali (pieni poteri, tutte le conversazioni e tutti i transcript).
- `sub_admin` — stessi diritti operativi di un super admin (crea/modifica conversazioni, vede transcript), ma **limitato alle sole conversazioni che ha creato** e ai relativi `completed_conversations`.
- `guest` — invariato.

Migrazione: rinominare i record `admin` esistenti in `super_admin`. Aggiungere alla tabella `conversations` la colonna `created_by uuid` (FK → `users.id`) per tracciare l'autore.

Funzioni helper (security definer):
- `is_super_admin(_user_id)` 
- `is_admin_any(_user_id)` (vero per super o sub)

Le policy RLS attuali basate su `is_admin()` vanno aggiornate:
- `conversations`: super admin → ALL; sub admin → ALL solo se `created_by = auth.uid()`; guest → SELECT solo della conversazione corrente sbloccata (vedi punto 4, gestita lato app — la SELECT resta aperta agli authenticated come oggi perché il codice è il gate UI).
- `areas`, `questions`, `logical_connections`: super admin ALL; sub admin ALL solo sulle entità appartenenti a conversazioni `created_by = auth.uid()`.
- `completed_conversations`: super admin tutto; sub admin SELECT solo dove `conversation_id` appartiene a una sua conversazione; guest invariato.
- `users`: solo i super admin possono UPDATE del `role` di altri utenti (policy dedicata + funzione `set_user_role` security definer per cambiare ruolo in sicurezza).

## 2. Codice conversazione

Aggiungere a `conversations` la colonna `access_code text unique not null` generata a creazione (es. 6 caratteri alfanumerici maiuscoli). 

- Visibile/modificabile solo da chi può gestire la conversazione (super admin sempre, sub admin se proprio).
- Mostrato nella pagina di gestione conversazione (`ModificaConversazione`) con pulsante "copia".

## 3. Dashboard ospite

Riscrivere `GuestDashboard`:

- Stato vuoto: campo input "Inserisci il codice della conversazione" + pulsante "Sblocca".
- Alla submit: query `conversations` per `access_code = codice` (case-insensitive). Se trovata e `status='active'`, salvare l'id in `sessionStorage` (`unlockedConversations: string[]`) e mostrare la card della conversazione con bottone "Inizia".
- Lista delle conversazioni sbloccate persiste nella sessione del browser; campo per aggiungerne altre resta sempre visibile.
- Nessun elenco predefinito di conversazioni.

## 4. Dashboard admin

`AdminDashboard`:
- Super admin: vede tutte le conversazioni (come oggi) + nuova voce di menu "Utenti".
- Sub admin: vede solo le conversazioni dove `created_by = auth.uid()`.
- Ogni card mostra anche il codice di accesso con pulsante "copia".

## 5. Pagina Utenti (super admin)

Nuova route `/utenti` + voce nell'`AppHeader` visibile solo se `profile.role === 'super_admin'`.

Pagina con tabella di tutti gli utenti (nome, cognome, username, role, is_guest). Per ogni riga un `Select` con opzioni `super_admin`, `sub_admin`, `guest` che chiama la funzione RPC `set_user_role(target_user_id, new_role)`. Non si può cambiare il proprio ruolo.

## 6. Creazione conversazione

In `NuovaConversazione`: al submit impostare `created_by = auth.uid()` e generare il `access_code` lato DB (default `gen_random_uuid()` troncato o trigger). Mostrare il codice generato in toast.

## Dettagli tecnici

- Migration: enum value `super_admin`, update dati esistenti, colonne `created_by` e `access_code`, trigger di generazione codice, nuove funzioni helper, policy aggiornate, RPC `set_user_role`.
- Frontend: aggiornare `AuthContext`/check ruolo (`isSuperAdmin`, `isSubAdmin`, `isAdminAny`), `AppHeader`, `AdminDashboard`, `GuestDashboard`, `Index`, `ModificaConversazione`, `NuovaConversazione`, nuova pagina `UsersAdmin`, route in `App.tsx`, traduzioni IT/EN.
- I18n: aggiungere chiavi per "Utenti", "Codice conversazione", "Sblocca", "Codice non valido", etichette ruoli.

## Note di sicurezza

- Il codice di accesso è un gate UI: la SELECT su `conversations`/`areas`/`questions` resta consentita agli authenticated (necessario per far funzionare la chat dell'ospite). Se in futuro serve renderlo segreto, andrà spostato dietro una edge function.
- `set_user_role` rifiuta chiamate se l'utente non è super admin o se sta tentando di modificare sé stesso.
