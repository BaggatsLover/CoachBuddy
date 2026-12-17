/* The Coach Buddy: tema chiaro/scuro e lingua (IT/EN).
   Si carica nel <head>, prima di tutto il resto, così tema e lingua sono già giusti al primo disegno.
   L'app è scritta in italiano: in inglese questo file traduce i testi man mano che compaiono nella pagina
   (testo, placeholder, aria-label, title, alt). Si salta tutto ciò che sta dentro un elemento translate="no",
   cioè i contenuti scritti dalle persone (commenti, note). */
(function () {
  var root = document.documentElement;
  var get = function (k) { try { return localStorage.getItem(k) } catch (e) { return null } };
  var set = function (k, v) { try { localStorage.setItem(k, v) } catch (e) {} };

  /* ---------- tema ---------- */
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  var saved = get('cb.theme');
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  var isDark = function () { return root.dataset.theme ? root.dataset.theme === 'dark' : !!(mq && mq.matches) };
  function paintTheme() {
    var b = document.getElementById('theme');
    if (b) b.setAttribute('aria-pressed', String(isDark()));
  }
  function toggleTheme() {
    var next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next; set('cb.theme', next); paintTheme();
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', paintTheme);

  /* ---------- lingua ---------- */
  var lang = get('cb.lang') === 'en' ? 'en' : 'it';
  root.lang = lang;
  function setLang(l) { if (l === lang) return; set('cb.lang', l); location.reload() }

  var D = {
    /* intestazione e ingresso */
    "Chi sta usando l'app": "Who is using the app",
    "Giocatore": "Player",
    "Presenze": "Attendance",
    "Esci": "Log out",
    "Sezioni": "Sections",
    "Allenamento": "Training",
    "Il mio feedback": "My feedback",
    "Storico": "History",
    "Squadra": "Team",
    "Lingua": "Language",
    "Tema scuro": "Dark theme",
    "Accesso staff": "Staff access",
    "Solo per i coach. Le valutazioni dei coach sono cifrate con questa password: i giocatori non possono leggerle.": "Coaches only. Coach ratings are encrypted with this password: players can't read them.",
    "Chi sei": "Who are you",
    "Il tuo nome": "Your name",
    "Ripeti la password": "Repeat the password",
    "Ricorda su questo telefono": "Remember on this phone",
    "Entra": "Sign in",
    "Annulla": "Cancel",
    "Entra in Coach Buddy": "Sign in to Coach Buddy",
    "Inserisci il codice personale che ti ha mandato il coach. Serve una volta sola su questo telefono.": "Enter the personal code your coach sent you. You only need it once on this phone.",
    "Codice personale": "Personal code",
    "Il tuo nome e cognome": "Your full name",
    "Ho un codice": "I have a code",
    "Primo avvio": "First launch",
    "Nessuno è ancora entrato nell'app. Se sei il coach, scrivi il tuo nome: diventi il primo coach e potrai creare i codici per tutta la squadra.": "Nobody has signed in to the app yet. If you're the coach, type your name: you'll become the first coach and can create codes for the whole team.",
    "Attiva come coach": "Activate as coach",
    "L'app è già stata attivata: chiedi al coach il tuo codice personale.": "The app has already been activated: ask your coach for your personal code.",
    "Codice non valido o già usato. Chiedi al coach un codice nuovo.": "Invalid or already used code. Ask your coach for a new one.",
    "Non è andata: controlla la connessione e riprova.": "That didn't work: check your connection and try again.",
    "Il codice ha 8 caratteri, per esempio ABCD-1234.": "The code has 8 characters, for example ABCD-1234.",
    "Non riesco a caricare l'app: ricarica la pagina.": "Can't load the app: reload the page.",
    "L'accesso all'app non è ancora attivo. Avvisa il coach.": "Access to the app isn't active yet. Let your coach know.",
    "Non riesco a collegarmi: controlla la connessione e ricarica la pagina.": "Can't connect: check your connection and reload the page.",
    "I dati non arrivano ancora: controlla la connessione.": "Data isn't arriving yet: check your connection.",
    "I dati non sono raggiungibili: controlla la connessione e ricarica la pagina.": "The data can't be reached: check your connection and reload the page.",

    /* area staff */
    "Solo i coach possono entrare nell'area staff.": "Only coaches can enter the staff area.",
    "Sto ancora caricando i dati, riprova tra un attimo.": "Still loading the data, try again in a moment.",
    "Attiva l'area staff": "Activate the staff area",
    "Scegli la password che condividerai con gli altri coach. Cifra le valutazioni dei coach: se la perdi, quelle note non si recuperano.": "Choose the password you'll share with the other coaches. It encrypts coach ratings: if you lose it, those notes can't be recovered.",
    "Attiva e entra": "Activate and sign in",
    "Altro (scrivi il nome)": "Other (type the name)",
    "Scrivi il tuo nome.": "Type your name.",
    "Inserisci la password.": "Enter the password.",
    "Password errata.": "Wrong password.",
    "Usa almeno 6 caratteri.": "Use at least 6 characters.",
    "Le due password non coincidono.": "The two passwords don't match.",
    "Solo chi ha creato l'app può attivare l'area staff.": "Only the person who created the app can activate the staff area.",
    "Rientra nell'area staff.": "Sign in to the staff area again.",

    /* errori generici */
    "Giocatore rimosso": "Removed player",
    "Il server ha rifiutato il salvataggio: ricarica la pagina e riprova.": "The server rejected the save: reload the page and try again.",
    "Dati non raggiungibili: controlla la connessione.": "Data can't be reached: check your connection.",
    "Non hai i permessi per questa azione.": "You don't have permission for this action.",
    "Dati troppo grandi: accorcia il testo o togli qualche esercizio.": "Data too large: shorten the text or remove some drills.",
    "Salvataggio non riuscito, riprova.": "Save failed, try again.",
    "Troppe richieste, riprova tra poco.": "Too many requests, try again shortly.",

    /* feedback */
    "Com'è andato l'allenamento?": "How did training go?",
    "Trenta secondi: tocca i numeri e, se vuoi, lascia un commento a voce o scritto.": "Thirty seconds: tap the numbers and, if you like, leave a spoken or written comment.",
    "La tua prestazione per area": "Your performance by area",
    "Il tuo commento": "Your comment",
    "Cosa ti è piaciuto, cosa non hai capito, come ti sentivi…": "What you liked, what you didn't understand, how you felt…",
    "Detta il commento": "Dictate the comment",
    "Il tuo commento lo leggono solo lo staff e tu. Sul telefono puoi anche usare il microfono della tastiera.": "Only the staff and you can read your comment. On your phone you can also use the keyboard microphone.",
    "Invia feedback": "Send feedback",
    "Valuta un giocatore": "Rate a player",
    "Valuta la prestazione di un giocatore": "Rate a player's performance",
    "Una valutazione rapida su un singolo giocatore in una sessione, con nota vocale facoltativa.": "A quick rating of one player in one session, with an optional voice note.",
    "Prestazione per area": "Performance by area",
    "Nota del coach": "Coach's note",
    "Prestazione complessiva": "Overall performance",
    "Scarsa": "Poor",
    "Eccellente": "Excellent",
    "Ha applicato i concetti spiegati": "Applied the concepts explained",
    "Per niente": "Not at all",
    "Sempre": "Always",
    "Com'è andata per te": "How did it go for you",
    "Male": "Badly",
    "Benissimo": "Great",
    "Difficoltà degli esercizi": "Drill difficulty",
    "Troppo facili": "Too easy",
    "Troppo difficili": "Too hard",
    "Hai capito i concetti spiegati?": "Did you understand the concepts explained?",
    "Tutto chiaro": "All clear",
    "Da migliorare": "Needs work",
    "Ottima": "Excellent",
    "Non fatto": "Not done",
    "Hai già inviato questo feedback: puoi modificarlo.": "You've already sent this feedback: you can edit it.",
    "Nessun allenamento ancora": "No training yet",
    "Scegli il nome…": "Choose the name…",
    "Scegli il tuo nome…": "Choose your name…",
    "Tutta la squadra": "Whole team",
    "Scegli un allenamento.": "Choose a training.",
    "Scegli il giocatore.": "Choose the player.",
    "Scegli il tuo nome.": "Choose your name.",
    "Rispondi ad almeno una domanda o lascia un commento.": "Answer at least one question or leave a comment.",
    "Valutazione salvata (cifrata, visibile solo allo staff).": "Rating saved (encrypted, visible to staff only).",
    "Grazie! Feedback salvato.": "Thanks! Feedback saved.",

    /* fasi e aree */
    "Riscaldamento fisico": "Physical warm-up",
    "Parte atletica": "Conditioning",
    "Riscaldamento con stecca": "Stick warm-up",
    "Attacco": "Attack",
    "Difesa": "Defense",
    "Centrocampo": "Midfield",
    "Partitella": "Scrimmage",
    "Condizione atletica": "Fitness",
    "Skills (stecca)": "Skills (stick)",

    /* allenamento */
    "Nuovo allenamento": "New training",
    "Racconta a voce cosa avete fatto: Coach Buddy lo trasforma in una lista di esercizi da controllare e salvare nello storico.": "Say out loud what you did: Coach Buddy turns it into a list of drills to check and save to the history.",
    "Data": "Date",
    "Durata (min)": "Duration (min)",
    "Focus dell'allenamento": "Training focus",
    "Es. Uscite difensive e transizioni": "E.g. Defensive slides and transitions",
    "Racconta l'allenamento": "Describe the training",
    "Es. 10 minuti di riscaldamento con corsa e mobilità, 15 di atletica con scatti e cambi di direzione, poi passaggi a coppie con la stecca…": "E.g. 10 minutes of warm-up with running and mobility, 15 of conditioning with sprints and changes of direction, then partner passing with the stick…",
    "Detta l'allenamento": "Dictate the training",
    "Oppure una foto o un file degli esercizi": "Or a photo or file of the drills",
    "Scatta o carica": "Take or upload",
    "Un foglio scritto a mano, la lavagnetta o uno screenshot delle note del telefono, fino a 4 immagini. Puoi unirli al racconto a voce.": "A handwritten sheet, the whiteboard or a screenshot of your phone notes, up to 4 images. You can combine them with the spoken description.",
    "Trasforma in esercizi": "Turn into drills",
    "Esercizi": "Drills",
    "Aggiungi a mano:": "Add manually:",
    "Salva allenamento": "Save training",
    "Nuovo vuoto": "New blank",
    "Fase": "Phase",
    "Esercizio": "Drill",
    "Minuti": "Minutes",
    "Rimuovi esercizio": "Remove drill",
    "Note (facoltative)": "Notes (optional)",
    "Note": "Notes",
    "Nessun esercizio: dettalo sopra o aggiungilo con i bottoni qui sotto.": "No drills: dictate them above or add them with the buttons below.",
    "Massimo 4 immagini per allenamento.": "Maximum 4 images per training.",
    "Pronto: premi “Trasforma in esercizi”.": "Ready: press “Turn into drills”.",
    "Racconta l'allenamento oppure aggiungi una foto degli esercizi.": "Describe the training or add a photo of the drills.",
    "L'AI non è disponibile qui: aggiungi gli esercizi a mano.": "AI isn't available here: add the drills manually.",
    "Qui l'AI non può leggere le immagini: racconta l'allenamento a voce o scritto.": "Here the AI can't read images: describe the training by voice or in writing.",
    "Sto leggendo gli appunti…": "Reading the notes…",
    "Sto leggendo il racconto…": "Reading the description…",
    "Non sono riuscito a strutturarlo: riprova o aggiungi a mano.": "Couldn't structure it: try again or add the drills manually.",
    "Indica la data.": "Enter the date.",
    "Aggiungi almeno un esercizio.": "Add at least one drill.",
    "Salvato. Ora i giocatori possono lasciare il feedback.": "Saved. Players can now leave feedback.",
    "AI non disponibile": "AI not available",

    /* dashboard */
    "Periodo": "Period",
    "Ultimi 30 giorni": "Last 30 days",
    "Ultimi 90 giorni": "Last 90 days",
    "Tutta la stagione": "Whole season",
    "ultimi 30 giorni": "last 30 days",
    "ultimi 90 giorni": "last 90 days",
    "tutta la stagione": "whole season",
    "Fonte delle valutazioni": "Source of ratings",
    "Autovalutazioni giocatori": "Player self-assessments",
    "Valutazioni del coach": "Coach ratings",
    "Il campo, zona per zona": "The field, zone by zone",
    "Media dei voti 1–5 per zona. Rosso: da lavorare · giallo: nella media · verde: punto di forza.": "Average 1–5 rating per zone. Red: needs work · yellow: average · green: strength.",
    "Corpo, stecca e testa": "Body, stick and mind",
    "Andamento per allenamento": "Trend by training",
    "Comprensione": "Understanding",
    "Difficoltà": "Difficulty",
    "Voto generale": "Overall rating",
    "Generale": "Overall",
    "Andamento di comprensione, difficoltà e voto generale per allenamento": "Trend of understanding, difficulty and overall rating by training",
    "Come usate il tempo": "How you use the time",
    "Cosa dicono i commenti": "What the comments say",
    "Genera sintesi per lo staff": "Generate staff summary",
    "Ultimi commenti": "Latest comments",
    "Segnalazioni fisiche": "Physical issues",
    "Commenti che citano dolori, fastidi o infortuni.": "Comments mentioning pain, discomfort or injuries.",
    "Il mio andamento": "My progress",
    "Scegli il tuo nome per vedere i tuoi numeri.": "Choose your name to see your numbers.",
    "Ancora nessun feedback in questo periodo": "No feedback in this period yet",
    "valutazioni del coach": "coach ratings",
    "autovalutazioni dei giocatori": "player self-assessments",
    "allenamenti": "trainings",
    "valutazioni": "ratings",
    "feedback ricevuti": "feedback received",
    "tasso di risposta": "response rate",
    "sentiment medio (−100/+100)": "average sentiment (−100/+100)",
    "difficoltà media (3 = giusta)": "average difficulty (3 = right)",
    "comprensione media /5": "average understanding /5",
    "Skills con la stecca": "Stick skills",
    "Comprensione dei concetti": "Understanding of concepts",
    "zona giusta": "right zone",
    "giusta": "right",
    "Nessun esercizio con minuti in questo periodo.": "No drills with minutes in this period.",
    "I temi compaiono quando arrivano i primi commenti.": "Themes appear when the first comments arrive.",
    "Nessun commento in questo periodo.": "No comments in this period.",
    "Nessuna segnalazione. Ottimo.": "No issues reported. Great.",
    "nostra porta ← → porta avversaria": "our goal ← → opponents' goal",
    "Nessun allenamento in questo periodo": "No training in this period",
    "L'AI non è disponibile in questa vista.": "AI isn't available in this view.",
    "Servono almeno alcuni feedback.": "Some feedback is needed first.",
    "Sto scrivendo la sintesi…": "Writing the summary…",
    "Sintesi non riuscita, riprova.": "Summary failed, try again.",

    /* storico */
    "Storico allenamenti": "Training history",
    "Ogni sessione con i suoi esercizi, i voti medi e i commenti della squadra. Tocca per aprire.": "Every session with its drills, average ratings and team comments. Tap to open.",
    "Nessun allenamento salvato. Il coach può aggiungerne uno da “Allenamento”.": "No training saved yet. The coach can add one from “Training”.",
    "Nessun commento per questa sessione.": "No comments for this session.",
    "Modifica esercizi": "Edit drills",
    "Elimina": "Delete",
    "Lascia il tuo feedback": "Leave your feedback",
    "Confermi? Cancella anche i feedback": "Confirm? This also deletes the feedback",

    /* squadra */
    "La squadra": "The team",
    "Chi fa parte della squadra. Ognuno entra nell'app con il proprio codice personale e vede solo i propri dati; i coach vedono tutto.": "Who is on the team. Everyone signs in with their own personal code and sees only their own data; coaches see everything.",
    "Aggiungi alla squadra": "Add to the team",
    "Nome": "Name",
    "Nome e cognome": "Full name",
    "Tipo": "Type",
    "Scegli…": "Choose…",
    "Coach e giocatore": "Coach and player",
    "Solo coach": "Coach only",
    "giocatore": "player",
    "coach e giocatore": "coach and player",
    "solo coach": "coach only",
    "Numero di maglia": "Jersey number",
    "Ruolo": "Position",
    "In valutazione": "Under evaluation",
    "Portiere": "Goalie",
    "Ruoli facoltativi": "Optional roles",
    "Responsabile assenze": "Attendance manager",
    "Tesoriere": "Treasurer",
    "Mandalo solo a questa persona. Funziona una volta sola: chi lo usa entra con il suo nome. Il codice non verrà più mostrato.": "Send it only to this person. It works once: whoever uses it signs in under their name. The code won't be shown again.",
    "Condividi messaggio": "Share message",
    "Copia messaggio": "Copy message",
    "Fatto": "Done",
    "I coach della squadra: vedono i dati di tutti. Per aggiungerne uno, inseriscilo qui sopra come “Coach” e mandagli il suo codice.": "The team's coaches: they see everyone's data. To add one, enter them above as “Coach” and send them their code.",
    "Elimina i dati di esempio": "Delete the sample data",
    "Il responsabile assenze può segnare presenze e assenze; il tesoriere le può solo leggere. Entrambi entrano nella sezione Presenze con la sua password.": "The attendance manager can mark attendance and absences; the treasurer can only read them. Both open the Attendance section with its password.",
    "Questi ruoli li assegna solo l'admin dell'app.": "Only the app admin assigns these roles.",
    "Entrato": "Signed in",
    "Codice inviato": "Code sent",
    "Nessun codice": "No code",
    "N.": "No.",
    "Accesso": "Access",
    "(tu)": "(you)",
    "Resp. assenze": "Attendance mgr",
    "Codice per un altro mio telefono": "Code for another phone of mine",
    "Nuovo codice": "New code",
    "Crea codice": "Create code",
    "Modifica": "Edit",
    "Rimuovi": "Remove",
    "La squadra è vuota: aggiungi il primo giocatore.": "The team is empty: add the first player.",
    "gioca": "plays",
    "Nessun coach in squadra.": "No coaches on the team.",
    "Messaggio copiato: incollalo su WhatsApp.": "Message copied: paste it into WhatsApp.",
    "Copia non riuscita: scrivi il codice a mano.": "Copy failed: write the code by hand.",
    "Salva modifiche": "Save changes",
    "Scrivi il nome.": "Type the name.",
    "Indica il tipo: giocatore, coach e giocatore, o solo coach.": "Choose the type: player, coach and player, or coach only.",
    "Il numero di maglia va da 0 a 99.": "The jersey number goes from 0 to 99.",
    "Modifiche salvate: ora è coach e vede i dati di tutti.": "Changes saved: they're now a coach and see everyone's data.",
    "Modifiche salvate: ora è giocatore e vede solo i suoi dati.": "Changes saved: they're now a player and see only their own data.",
    "Modifiche salvate.": "Changes saved.",
    "Confermi? Il suo telefono verrà scollegato": "Confirm? Their phone will be disconnected",
    "Codice non creato: riprova.": "Code not created: try again.",
    "Confermi?": "Confirm?",
    "Confermi? Restano solo i tuoi dati": "Confirm? Only your data will remain",
    "Pulizia in corso…": "Cleaning up…",
    "Dati di esempio eliminati.": "Sample data deleted.",

    /* presenze */
    "Tocca un allenamento per segnalare che non ci sarai, oppure per revocare una segnalazione (fino al giorno stesso). Se non segnali nulla, risulti presente. Il riepilogo delle tue presenze è nella Dashboard.": "Tap a training to report that you won't be there, or to withdraw a report (up to the same day). If you report nothing, you count as present. Your attendance summary is in the Dashboard.",
    "Assenza segnalata": "Absence reported",
    "Nessun allenamento o annullato": "No training or cancelled",
    "Con assenze": "With absences",
    "Motivo (facoltativo)": "Reason (optional)",
    "Es. lavoro, febbre, trasferta": "E.g. work, fever, away trip",
    "Segnala assenza": "Report absence",
    "Annulla segnalazione": "Withdraw report",
    "Le tue prossime assenze": "Your upcoming absences",
    "Registro presenze": "Attendance register",
    "Sezione riservata a coach, responsabile assenze, tesoriere e admin. Inserisci la password della sezione: su questo telefono resta aperta per 30 giorni.": "Section for coaches, the attendance manager, the treasurer and the admin. Enter the section password: it stays open on this phone for 30 days.",
    "Apri la sezione": "Open the section",
    "Chiudi la sezione": "Close the section",
    "Mese precedente": "Previous month",
    "Mese successivo": "Next month",
    "‹ Prima": "‹ Previous",
    "Dopo ›": "Next ›",
    "Annullato": "Cancelled",
    "Allenamento annullato.": "Training cancelled.",
    "Nessun allenamento in questo giorno.": "No training on this day.",
    "Giorno passato: le assenze si segnalano solo per oggi o per i prossimi allenamenti.": "Past day: absences can only be reported for today or upcoming trainings.",
    "Allenamento in programma. Se non puoi esserci, segnalalo qui.": "Training scheduled. If you can't make it, report it here.",
    "Nessuna assenza segnalata: per ora risulti presente a tutti gli allenamenti.": "No absences reported: for now you count as present at every training.",
    "Assenza segnalata. Grazie per aver avvisato!": "Absence reported. Thanks for letting us know!",
    "Non sono riuscito a salvarla: si può segnalare solo per oggi o per un allenamento futuro.": "Couldn't save it: you can only report for today or a future training.",
    "Segnalazione annullata: risulti di nuovo presente.": "Report withdrawn: you count as present again.",
    "Non sono riuscito ad annullarla.": "Couldn't withdraw it.",
    "Puoi segnare presenze e assenze e cambiare il calendario.": "You can mark attendance and absences and change the calendar.",
    "Sola lettura.": "Read only.",
    "sola lettura": "read only",
    "Annulla questo allenamento": "Cancel this training",
    "Ripristina l'allenamento": "Restore the training",
    "Aggiungi un allenamento extra": "Add an extra training",
    "Togli l'allenamento extra": "Remove the extra training",
    "Allenamento in programma": "Training scheduled",
    "Stato": "Status",
    "Dettaglio": "Details",
    "Assente": "Absent",
    "Presente": "Present",
    "Segna presente": "Mark present",
    "Segna assente": "Mark absent",
    "+ Multa": "+ Fine",
    "Nessun giocatore in squadra in questa data.": "No players on the team on this date.",
    "Confermi? Non conterà per le presenze": "Confirm? It won't count for attendance",
    "Modifica non riuscita: riapri la sezione e riprova.": "Change failed: reopen the section and try again.",
    "Troppi tentativi: riprova tra 15 minuti.": "Too many attempts: try again in 15 minutes.",
    "Non riesco ad aprire la sezione: riprova.": "Can't open the section: try again.",
    "presenze agli allenamenti": "training attendance",
    "Nessun allenamento nel periodo.": "No training in the period.",
    "Le mie presenze": "My attendance",
    "Per vedere le presenze della squadra tocca": "To see the team's attendance tap",
    "in alto e inserisci la password della sezione.": "at the top and enter the section password.",
    "Presenze della squadra": "Team attendance",
    "Più assenze nel periodo": "Most absences in the period",

    /* multe */
    "Regolamento multe": "Fines rules",
    "Chiudi": "Close",
    "Le mie multe": "My fines",
    "Storico multe": "Fines history",
    "Multe": "Fines",
    "Pagata": "Paid",
    "Da pagare": "Unpaid",
    "Importo (€)": "Amount (€)",
    "Causale (facoltativa)": "Reason (optional)",
    "Es. assenza non comunicata": "E.g. unannounced absence",
    "Es. ritardo non comunicato": "E.g. unannounced lateness",
    "Salva multa": "Save fine",
    "Scrivi un importo valido, per esempio 2,00.": "Enter a valid amount, for example 2.00.",
    "Multa non salvata: riapri la sezione e riprova.": "Fine not saved: reopen the section and try again.",
    "Non sono riuscito a eliminarla.": "Couldn't delete it.",
    "Modifica non riuscita.": "Change failed.",
    "Nessuna multa registrata.": "No fines recorded.",
    "Importo": "Amount",
    "Causale": "Reason",
    "Hai pagato tutte le multe. Grazie!": "You've paid all your fines. Thanks!",
    "Nessuna multa. Continua così!": "No fines. Keep it up!",
    "Annulla: non l'ho ancora pagata": "Undo: I haven't paid it yet",
    "Ho pagato": "I paid",
    "Segnata come pagata: il tesoriere lo vedrà.": "Marked as paid: the treasurer will see it.",
    "Segnata di nuovo come da pagare.": "Marked as unpaid again.",
    "Non sono riuscito a salvare: riprova.": "Couldn't save: try again.",
    "Nessuna multa nel periodo": "No fines in the period",
    "tutto pagato": "all paid",
    "Carico il regolamento…": "Loading the rules…",
    "Non riesco a caricare il regolamento: riprova.": "Can't load the rules: try again.",
    "Regolamento multe di squadra (italiano)": "Team fines rules (Italian)"
  };

  var T = function (s) { var v = core(s); return v == null ? s : v };
  var P = [
    [/^(\d+) min pianificati$/, '$1 min planned'],
    [/^(\d+) min oltre la durata$/, '$1 min over the duration'],
    [/^(\d+) min liberi su (\d+)$/, '$1 of $2 min free'],
    [/^(\d+) voti$/, function (m) { return m[1] + (m[1] === '1' ? ' rating' : ' ratings') }],
    [/^(\d+) allenamenti$/, '$1 trainings'],
    [/^(.+): punto di forza \((.+)\)\. (.+): da lavorare \((.+)\)$/, function (m) { return T(m[1]) + ': strength (' + m[2] + '). ' + T(m[3]) + ': needs work (' + m[4] + ')' }],
    [/^Il quadro di (.+)$/, function (m) { return 'Overview of ' + (m[1] === 'la squadra' ? 'the team' : m[1]) }],
    [/^(\d+) esercizi riconosciuti: controllali e salva\.$/, '$1 drills recognised: check them and save.'],
    [/^Modifica allenamento del (.+)$/, 'Edit training of $1'],
    [/^Modifica: (.*)$/, 'Edit: $1'],
    [/^Codice personale di (.+) \((.+)\)$/, function (m) { return 'Personal code for ' + m[1] + ' (' + T(m[2]) + ')' }],
    [/^(.+) aggiunto alla squadra\.$/, '$1 added to the team.'],
    [/^(.+) aggiunto, ma il codice non è stato creato: usa “Crea codice” nella tabella\.$/, '$1 added, but the code was not created: use “Create code” in the table.'],
    [/^(\d+) assent[ei]$/, '$1 absent'],
    [/^(\d+)\/(\d+) presenti$/, '$1/$2 present'],
    [/^Hai segnalato che non ci sarai(: .*)?\.$/, "You reported that you won't be there$1."],
    [/^Il responsabile ti ha segnato assente(: .*)?\.$/, 'The attendance manager marked you absent$1.'],
    [/^Presenti (\d+) su (\d+)$/, 'Present $1 of $2'],
    [/^assenti (\d+)$/, 'absent $1'],
    [/^Segnalata dal giocatore(: .*)?$/, 'Reported by the player$1'],
    [/^Segnata dal responsabile(: .*)?$/, 'Marked by the attendance manager$1'],
    [/^Presenze di (.+)$/, 'Attendance of $1'],
    [/^(\d+)% di presenza$/, '$1% attendance'],
    [/^(\d+) assenz[ae]$/, function (m) { return m[1] + (m[1] === '1' ? ' absence' : ' absences') }],
    [/^(\d+) ass\.$/, '$1 abs.'],
    [/^(\d+) mult[ae] nel periodo \((.+)\)$/, function (m) { return m[1] + (m[1] === '1' ? ' fine' : ' fines') + ' in the period (' + m[2] + ')' }],
    [/^(\d+) mult[ae]$/, function (m) { return m[1] + (m[1] === '1' ? ' fine' : ' fines') }],
    [/^da pagare in tutto: (.+)$/, 'total unpaid: $1'],
    [/^totale (.+)$/, 'total $1'],
    [/^pagato (.+)$/, 'paid $1'],
    [/^da pagare (.+)$/, 'unpaid $1'],
    [/^il (\d{1,2} \S+)$/, 'on $1'],
    [/^Multa di (.+) registrata per (.+)\.$/, 'Fine of $1 recorded for $2.'],
    [/^Da pagare: (.+)\. Quando hai pagato, tocca “Ho pagato”\.$/, 'Unpaid: $1. Once you have paid, tap “I paid”.'],
    [/^Non riesco a leggere i dati \((.+)\)\.$/, "Can't read the data ($1)."],
    [/^Foto esercizi (\d+)$/, 'Drill photo $1'],
    [/^Togli foto (\d+)$/, 'Remove photo $1'],
    [/^Campo da lacrosse con voto medio per zona: (.*)$/, function (m) { return 'Lacrosse field with the average rating per zone: ' + m[1].replace('Difesa', 'Defense').replace('Centrocampo', 'Midfield').replace('Attacco', 'Attack') }],
    // pulsanti 1–5 ("Difesa: 3") e pillole con media ("Difficoltà 3.2")
    [/^(.+): (\d)$/, function (m) { var v = core(m[1]); return v == null ? null : v + ': ' + m[2] }],
    [/^(.+) (\d+[.,]\d|—)$/, function (m) { var v = core(m[1]); return v == null ? null : v + ' ' + m[2] }]
  ];
  function core(k) {
    if (Object.prototype.hasOwnProperty.call(D, k)) return D[k];
    for (var i = 0; i < P.length; i++) {
      var m = k.match(P[i][0]);
      if (!m) continue;
      var r = typeof P[i][1] === 'string' ? k.replace(P[i][0], P[i][1]) : P[i][1](m);
      if (r != null) return r;
    }
    return null;
  }
  // frasi composte con " · ": si traduce ogni pezzo
  function key(k) {
    var v = core(k);
    if (v != null) return v;
    if (k.indexOf('·') < 0) return null;
    var parts = k.split(/(\s*·\s*)/), changed = false;
    for (var i = 0; i < parts.length; i += 2) {
      if (!parts[i]) continue;
      var x = core(parts[i]);
      if (x != null && x !== parts[i]) { parts[i] = x; changed = true }
    }
    return changed ? parts.join('') : null;
  }
  function t(s) {
    if (lang !== 'en' || s == null) return s;
    s = String(s);
    var m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!m[2]) return s;
    var v = key(m[2]);
    return v == null ? s : m[1] + v + m[3];
  }

  window.cbI18n = { lang: lang, locale: lang === 'en' ? 'en-GB' : 'it-IT', t: t, setLang: setLang };

  /* ---------- controlli nella barra blu ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('theme'), s = document.getElementById('lang');
    if (b) b.addEventListener('click', toggleTheme);
    if (s) { s.value = lang; s.addEventListener('change', function () { setLang(s.value) }) }
    paintTheme();
    if (lang === 'en') walk(document.body);
  });

  if (lang !== 'en') return;

  /* ---------- traduzione della pagina ---------- */
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var skipTag = { SCRIPT: 1, STYLE: 1 };
  // il testo dentro una textarea è ciò che la persona scrive: non si tocca (il placeholder sì)
  var blocked = function (el) { return !el || (el.closest && el.closest('script,style,[translate="no"]')) };
  var blockedText = function (el) { return !el || (el.closest && el.closest('script,style,textarea,[translate="no"]')) };
  function doText(n) { var v = t(n.data); if (v !== n.data) n.data = v }
  function doEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (el.hasAttribute(a)) { var o = el.getAttribute(a), v = t(o); if (v !== o) el.setAttribute(a, v) }
    }
  }
  function walk(rootNode) {
    if (!rootNode) return;
    if (rootNode.nodeType === 3) { if (!blockedText(rootNode.parentElement)) doText(rootNode); return }
    if (rootNode.nodeType !== 1 || blocked(rootNode)) return;
    doEl(rootNode);
    var w = document.createTreeWalker(rootNode, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
        if (skipTag[n.tagName] || n.getAttribute('translate') === 'no') return NodeFilter.FILTER_REJECT;
        if (n.tagName === 'TEXTAREA') { doEl(n); return NodeFilter.FILTER_REJECT }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n) }
  }
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]) }
      else if (m.type === 'characterData') { if (!blockedText(m.target.parentElement)) doText(m.target) }
      else if (!blocked(m.target)) doEl(m.target);
    }
  }).observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
})();
