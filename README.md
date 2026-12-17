# The Coach Buddy

App di squadra per il lacrosse (Lacrosse Milano Baggataway): il coach registra gli
esercizi di ogni allenamento e i giocatori lasciano a fine sessione un questionario
rapido o un commento. La dashboard mostra un campo da lacrosse colorato per zona,
l'andamento di difficoltà e comprensione, il sentiment dei commenti e le segnalazioni fisiche.

## Com'è fatta

| Parte | Dove | A cosa serve |
|---|---|---|
| `index.html` | sito (GitHub Pages) | l'app vera e propria |
| `backend.js` | sito | collega l'app a Supabase, alla funzione AI e alla dettatura del browser |
| `supabase/migrations/` | Supabase | la tabella `docs` dove stanno giocatori, allenamenti e feedback |
| `supabase/functions/ai/` | Supabase Edge Functions | chiama Claude con la chiave Anthropic tenuta sul server |

Non serve nessuna installazione: è HTML e JavaScript puro.

### Chi vede cosa
Ognuno entra con un **codice personale** creato dal coach (8 caratteri, si usa una volta sola).
Il telefono resta collegato a quella persona; il database decide cosa mostrare:

| | Giocatore | Coach |
|---|---|---|
| Allenamenti ed esercizi | sì | sì |
| La propria scheda e i propri voti | sì | sì |
| Nomi, voti e feedback degli altri | no | sì |

- Quando si aggiunge una persona bisogna sceglierne il tipo: **Giocatore**, **Coach e giocatore** o **Solo coach**.
  I coach (anche quelli che giocano) vedono i dati di tutti; chi gioca ha numero di maglia, ruolo e lascia i feedback.
- Ruoli: In valutazione, Attacco, Centrocampo, Difesa, Portiere. Con **Modifica** il coach aggiorna una scheda.
- **Nuovo codice** scollega il telefono che quella persona usava prima (utile se cambia telefono).
- Le **valutazioni dei coach** sono in più cifrate con la password dello staff.
- I **commenti dei giocatori** sono cifrati con la chiave pubblica dello staff: li leggono solo i coach.
  Il giocatore ritrova il proprio commento solo sul telefono da cui l'ha scritto.
- La chiave Anthropic **non** è mai nel sito né in questo repository, e la funzione AI risponde solo a chi è entrato con un codice.

### Presenze
- Gli allenamenti sono il **martedì e il venerdì**; chi può scrivere nella sezione Presenze può annullare un giorno o aggiungerne uno extra.
- Ognuno risulta **presente**, salvo assenza segnalata da lui o segnata dal responsabile. Nel tab **Presenze** (vista giocatore, accanto a Storico) il giocatore può solo segnalare o revocare la propria assenza, per oggi o giorni futuri, con motivo facoltativo.
- Le presenze contano dal giorno in cui la persona è stata inserita in squadra.
- In dashboard il widget **Presenze** segue il filtro del periodo.
- Il **Registro presenze** (calendario con presenti e assenti per allenamento) si apre dal pulsante **Presenze** in alto, accanto a Giocatore/Coach: mostra solo il registro. Lo vedono coach, responsabile assenze, tesoriere e admin,
  dopo la password della sezione (resta aperta 30 giorni sul telefono). Scrivono solo **responsabile assenze** e **admin**.
- I ruoli facoltativi *Responsabile assenze* e *Tesoriere* si assegnano in Squadra e solo l'admin può cambiarli.
- La password non è nel codice: nel database c'è solo la sua impronta (tabella `app_secrets`). Per cambiarla, dall'editor SQL di Supabase:
  `update public.app_secrets set hash = extensions.crypt('NUOVA', extensions.gen_salt('bf', 10)) where name = 'presenze';`

### Multe
- Nel tab **Presenze** ogni giocatore apre il **Regolamento multe** (italiano o inglese), vede le sue multe e segna **Ho pagato** (può annullare).
- Il **responsabile assenze** e l'admin, nel Registro presenze, aggiungono una multa (importo in euro e causale facoltativa)
  accanto a un'assenza o a un giocatore presente (es. ritardo); possono eliminarla o riportarla a "da pagare".
- Lo **Storico multe** (con totali pagati e da pagare) lo vedono tesoriere, responsabile e admin; il tesoriere in sola lettura. I coach no.
- Nella dashboard il giocatore vede le multe del periodo e il totale ancora da pagare.
- Le immagini del regolamento stanno nello spazio privato `regolamento` di Supabase Storage (`regole_it.png`, `regole_en.png`):
  le vede solo chi è entrato nell'app. Non sono nel repository. Per aggiornarle basta caricare un file con lo stesso nome
  dal pannello Supabase (Storage → regolamento).

### Aggiornamenti dell'app
Quando cambia `backend.js`, aggiornare il numero di versione nel suo collegamento in `index.html`
(`backend.js?v=...`), così i telefoni non usano una copia vecchia.

## Primo avvio

1. In Supabase deve essere attivo l'accesso anonimo:
   **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
2. Il primo che apre l'app vede **Primo avvio**: scrive il proprio nome e diventa il primo coach.
3. Tocca **Coach** ed entra con la password dello staff (o sceglila, se è la prima volta).
4. Da **Squadra** aggiunge giocatori e coach: per ognuno compare il codice da mandare.

## Attivare l'intelligenza artificiale

Senza chiave l'app funziona lo stesso: gli esercizi si inseriscono a mano e i commenti
vengono analizzati con un metodo semplice per parole chiave.

Per attivare l'AI (esercizi dal racconto o dalle foto, sintesi per lo staff, analisi dei commenti):

1. Crea una chiave API su [platform.claude.com](https://platform.claude.com) (servizio a pagamento).
   Conviene impostare subito un limite di spesa mensile nella console.
2. In Supabase apri **Edge Functions → Secrets** e aggiungi `ANTHROPIC_API_KEY` con la chiave.
3. Ricarica l'app: i pulsanti AI compaiono da soli.

La funzione `ai` accetta chiamate solo dal sito su `baggatslover.github.io` e da `localhost`.
Se pubblichi l'app su un altro indirizzo, aggiungilo in `ALLOWED_ORIGINS` in
`supabase/functions/ai/index.ts` e ripubblica la funzione.

## Provare in locale

```bash
python3 -m http.server 8000
```

poi apri http://localhost:8000.
