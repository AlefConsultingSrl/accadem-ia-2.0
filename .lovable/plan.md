
# Piano: Accesso guest automatico e login admin riservato a `/admin`

## Obiettivo
- Chi apre il sito non vede più alcuna schermata di login.
- Ogni visitatore è automaticamente un utente **guest** identificato dal proprio IP.
- La schermata di login resta disponibile **solo** su `/admin` (per accedere come amministratore).
- Rimuovere completamente la possibilità di registrare un nuovo account.

## Punti che richiedono una tua decisione prima di procedere

Prima di implementare devo chiarire 3 cose che hanno un impatto importante sul comportamento dell'app — perché toccano per forza il backend (non è possibile fare tutto solo lato UI, dato che oggi le tabelle richiedono un utente autenticato tramite RLS).

### 1. Come identifichiamo davvero il "guest"
L'IP del visitatore **non è accessibile lato browser** (JavaScript non può leggerlo). Per ottenerlo serve una Edge Function che lo legga dagli header della richiesta. Inoltre l'IP **non è un identificativo affidabile**:
- più persone dietro la stessa rete (uffici, scuole, Wi-Fi pubblico, operatori mobili con NAT) condividono lo stesso IP → verrebbero viste come lo stesso utente;
- lo stesso utente che cambia rete (casa → 4G → ufficio) verrebbe visto come 3 utenti diversi.

Proposta tecnica consigliata:
- Creo una **sessione anonima automatica** (sign-in anonimo lato auth) al primo caricamento, così l'utente ha comunque un `auth.uid()` valido e l'RLS continua a funzionare senza riscrivere le policy.
- Una Edge Function `register-guest` legge l'IP reale dall'header, lo hasha (SHA-256) e lo salva sul profilo `users` come `ip_hash` + lo usa per generare uno `username` deterministico tipo `guest-<8charhash>`.
- Se un nuovo visitatore arriva con un IP già visto → riusa lo stesso profilo guest (collega la nuova sessione anonima al profilo esistente). Così l'IP funziona davvero come "ID utente" come hai chiesto.

### 2. Cosa succede se due persone condividono l'IP
Con la logica sopra **vedrebbero lo stesso archivio di conversazioni completate**. Va bene? Alternativa: ID = IP + fingerprint browser, così sono separati ma cambiando browser/dispositivo cambia anche l'identità.

### 3. Rotta admin
- `/admin` → mostra il form di login attuale (senza il toggle "registrati").
- Login riuscito ma utente **non admin** → logout immediato + messaggio "Accesso riservato".
- L'header non mostra più "Registrati" da nessuna parte.

## Modifiche previste (una sola implementazione, niente step intermedi)

### Backend (minimo indispensabile)
1. **Migrazione DB**:
   - Aggiungo colonna `ip_hash text` (nullable, unique) e `is_guest boolean default false` su `public.users`.
   - Aggiorno la policy di INSERT su `users` per permettere l'auto-creazione del profilo guest da parte di un utente anonimo autenticato.
2. **Edge Function `register-guest`** (pubblica, no JWT richiesto):
   - Legge IP da `x-forwarded-for`.
   - Hasha l'IP.
   - Se esiste già un `users.ip_hash` uguale → restituisce quel profilo (l'utente anonimo corrente verrà "agganciato" aggiornando `users.id` alla nuova sessione anonima — oppure manteniamo un mapping). **Dimmi se preferisci una sessione anonima nuova ogni volta o riuso effettivo del profilo.**
   - Altrimenti crea il profilo guest con `role='guest'`, `username='guest-<hash8>'`, `nome='Ospite'`, `cognome='<hash8>'`.
3. **Auth settings**: abilito sign-in anonimo (oggi disabilitato per policy di progetto — serve la tua conferma esplicita, perché va contro la regola di default "no anonymous sign-ups").

### Frontend
1. `AuthContext`: al mount, se non c'è sessione → `signInAnonymously()` + chiamata a `register-guest`.
2. `ProtectedRoute`: non reindirizza più a `/auth`; aspetta solo che la sessione (anche anonima) sia pronta.
3. Nuova rotta `/admin` → mostra `Auth.tsx`.
4. `Auth.tsx`: rimosso completamente il toggle/registrazione e tutti i campi `nome/cognome/passwordConfirm`. Solo username + password.
5. Dopo login su `/admin`: se `profile.role !== 'admin'` → signOut + toast "Accesso riservato agli amministratori".
6. Rimuovo la vecchia rotta `/auth` (o la faccio redirect a `/admin`).
7. `AppHeader`: per i guest mostra "Ospite (guest-xxxx)" invece di nome/cognome; nasconde il pulsante logout (non ha senso per un anonimo).

### File toccati (stima)
- `supabase/functions/register-guest/index.ts` (nuovo)
- 1 migrazione SQL
- `src/App.tsx` (rotte)
- `src/contexts/AuthContext.tsx` (anonymous sign-in + register-guest)
- `src/components/ProtectedRoute.tsx`
- `src/pages/Auth.tsx` (rimozione registrazione + check admin)
- `src/components/AppHeader.tsx` (etichetta guest, no logout per anonimi)

---

## Mi servono le tue risposte prima di procedere

1. **Confermi che possiamo modificare il backend** (migrazione DB + nuova Edge Function + abilitazione sign-in anonimo)? Non è tecnicamente possibile fare ciò che chiedi restando solo sul frontend.
2. **Due visitatori con lo stesso IP = stesso utente**, oppure preferisci IP + fingerprint browser?
3. **`/auth` esistente**: lo elimino o lo lascio come alias di `/admin`?
