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

### Privacy
- Le **valutazioni dei coach** sono cifrate nel browser con la password dello staff prima di essere salvate.
- I **commenti dei giocatori** sono cifrati con la chiave pubblica dello staff: li leggono solo i coach.
  Il giocatore ritrova il proprio commento solo sul telefono da cui l'ha scritto.
- I nomi della rosa, gli allenamenti e i voti numerici invece sono leggibili da chiunque abbia il link dell'app.
- La chiave Anthropic **non** è mai nel sito né in questo repository.

## Primo avvio

1. Apri l'app, tocca **Coach** e scegli la password dello staff (almeno 6 caratteri).
   Fallo subito: il primo che attiva l'area staff sceglie la password.
2. Da **Squadra** aggiungi i giocatori.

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
