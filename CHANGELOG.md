# Changelog

Ogni consegna riporta qui il numero di versione e le modifiche incluse.
Per verificare quale versione è davvero online: guarda in fondo alla
pagina di login, oppure confronta questo file con quello nel repository al
commit che Vercel mostra come "Production".

**Due linee di versione, indipendenti** (per non confondere le due
situazioni):

- **Cloud** — la piattaforma SaaS servita da Vercel. Numerazione `0.x`
  (allineata a `version` in `package.json` e a `APP_VERSION`). Ultima
  release cloud: **0.258.9**. (I numeri 0.102–0.104 non sono stati riusati
  per il cloud: erano già comparsi su build portable consegnate, così
  nessun numero è mai condiviso tra le due linee.)
- **Portable** — l'edizione stand-alone da chiavetta USB. Contatore
  proprio (`Portable X.Y.Z`, mostrato con l'etichetta "Portable" nella
  barra di stato), che avanza solo per il lavoro portable e **non** tocca
  il numero cloud. Le voci qui sotto che nel passato erano numerate
  0.102–0.104 appartengono in realtà a questa linea e sono state
  ri-etichettate di conseguenza.

Versionamento libero (non segue semver in senso stretto): il primo numero
sale per cambi strutturali importanti, il secondo per funzionalità nuove,
il terzo per correzioni.

---

## 0.260.6 — 2026-12-26

UN AMBIENTE DI PROVA ANCHE PER LA FASE REDIGENTE.

- **Con `PORTABLE_SEED_REDIGENTE_DEMO=1` il bootstrap portable carica lo spazio redigente di prova.** Un’azienda fittizia («Officina Meccanica Esempio Demo S.r.l.»), un bilancio XBRL su due anni, visura e questionario, test pratico, 56 risposte della Check List Ministeriale, piano aziendale, quattro documenti di corredo e la proposta ai creditori con l’inquadramento compilato. Il seed è idempotente: il secondo caricamento non duplica nulla.
- **Dalla pagina di ingresso redigente compare «Carica l’ambiente di prova».** L’azione è riservata all’Admin di Spazio o al Superadmin e si attiva solo con `PORTABLE=1` o in Preview con `AMBIENTE_PROVA_REDIGENTE=1` e il Postgres dedicato. In produzione il pulsante non compare.
- **`npm run demo` avvia anche la fase redigente.** Stampa l’indirizzo dello spazio `REDIGENTE-LOCALE-2026-001` e l’accesso `admin.redigente / redigente1234`; lo spazio si apre già pieno e porta fino alla relazione.
- **Test:** creazione una volta sola, secondo caricamento senza duplicati, rifiuto senza `PORTABLE=1`, documenti di prova senza nomi o importi reali.

## 0.258.15 — 2026-12-24

IL NUOVO REPORT DELLA VERIFICA AZIENDA, SCHEMATICO E STAMPABILE.

- **Nuova pagina report** `/spazio/[codice]/verifica-azienda/[aziendaId]/report`: riprende i
  passi della pagina «Verifica azienda» in più pagine A4 e si stampa con «Stampa / PDF» del
  browser («Salva come PDF»). La vecchia rotta `/spazio/[codice]/aziende/[aziendaId]/report`
  rimanda alla nuova.
- **Conclusioni generate dall'AI.** `generaConclusioniReportAction` legge i testi e i numeri
  della fotografia e chiama il client AI; se l'AI non risponde, resta un testo deterministico
  dai dati.
- **Allegati scelti dall'operatore.** Caselle per accludere alla stampa l'analisi di
  inquadramento integrale, la checklist documentale, le note «Come si legge» e il questionario
  per direttrici. Tutte partono spente.
- **Passo 7 della scheda «Verifica azienda»** aggiornato: link diretto al nuovo report e testo
  nuovo (stampa schematica, conclusioni AI, allegati a scelta).

Verificato: type-check, lint, test, build.

## 0.258.14 — 2026-12-18 _(ramo `sviluppo/punto-8`, non ancora in produzione)_

UNA SOLA LETTURA DEI PDF, E VIA LA COLONNA CHE NON SERVE.

- **Lo scaricamento dei PDF era scritto due volte.** La lettura del decreto e «Proponi dal
  decreto» avevano due copie degli stessi controlli (20MB, PDF valido, otto file). Ora c'è un
  modulo solo, `src/lib/file/documentiPdf.ts`: `scaricaDocumentiPdf` restituisce i file letti e
  gli errori. La lettura si ferma al primo errore; la proposta usa i file letti.
- **`testoRisposta` e `jsonDaTesto` passano in `src/lib/ai/risposta.ts`**, accanto al client AI.
- **La colonna `documento_id` di `esito_procedura` non era usata.** Tolta dalla `CREATE TABLE`;
  un `DROP COLUMN IF EXISTS` la toglie anche dalle tabelle già create.
- **La presenza dei documenti si chiede al database.** «Proponi dal decreto» leggeva il JSON dei
  documenti solo per sapere se ce n'era almeno uno: ora è una `EXISTS`. Il comportamento non
  cambia.

Verificato: type-check, lint, test, build.

## 0.258.13 — 2026-12-10 _(ramo `sviluppo/punto-8`, non ancora in produzione)_

L'ESITO DELLA PROCEDURA DIVENTA UN DATO.

- **Tabelle `esito_procedura` e `esito_procedura_storico`** (`assicuraTabellaEsitoProcedura`):
  una riga per scenario con `esito` (`OMOLOGATA | RIGETTATA | IN_CORSO | ALTRO`), data del
  provvedimento, tribunale, documento, il passo da cui l'esito si legge, le note, chi ha
  registrato e quando. Ogni modifica scrive una riga nello storico: chi, quando, da cosa a cosa.
  La prima registrazione non entra nella storia, perché non ha un «da».
- **`src/lib/esiti/lettura.ts`** (+ test): legge il testo del decreto e propone l'esito con il
  passo che lo afferma. Senza una frase che lo dice, non propone nulla: non si deduce l'esito dal
  nome del file né da una somiglianza. «Omologa il piano e rigetta le opposizioni» resta
  un'omologazione; «rigetta il ricorso» è un rigetto. Il salvataggio è sempre una conferma umana.
- **`src/lib/esiti/conteggi.ts`** (+ test): casi per esito e per anno nello spazio, con i casi
  senza data contati e dichiarati. Nessuna percentuale: il tasso di omologa è del punto 17.
- **Riquadro «Esito della procedura»** nel fascicolo dello scenario (sezione «Documenti e
  Relazione»): esito, data, tribunale e documento modificabili, il passo citato, l'autore e la
  data della registrazione, la storia delle modifiche e i conteggi dello spazio. Con i documenti
  del provvedimento ancora nel fascicolo c'è «Proponi dal decreto»: la proposta arriva alla
  pagina e diventa un dato solo con la conferma.
- Quattro controlli verdi: `type-check`, `lint`, `test`, `build`.

## 0.258.11 — 2026-12-09 _(ramo sviluppo/punto-3, non ancora in produzione)_

LA CHECKLIST DOCUMENTALE DEL REDIGENTE.

- **29 documenti in 7 sezioni.** Anagrafica e soci, situazione contabile, indebitamento,
  patrimonio e garanzie, contenzioso e protesti, personale e fisco, proposta e piano: ogni voce
  ha un codice, dice a che cosa serve e se è obbligatoria o eventuale. Il percorso ente aveva già
  le sue richieste (`posizionePratica/richieste.ts`, ente → azienda): questa è l'altra lista, i
  documenti che chi redige la proposta si fa dare dal debitore.
- **Le voci sono una bozza da correggere.** I 29 titoli e le frasi «serve a» sono scritti per dare
  al committente qualcosa di concreto; i riferimenti normativi non sono inventati e il campo
  `riferimento` resta vuoto finché non arrivano dal dossier o dal committente.
- **Lo stato è dell'azienda, non dello scenario**: `checklist_documentale` ha una riga per
  (azienda, documento) con `MANCANTE | RICEVUTO | NON_PERTINENTE`, la nota e il collegamento
  facoltativo al file di origine. «Non pertinente» chiede il motivo: la voce esce dal conto delle
  attese ma resta visibile con la sua spiegazione.
- **La pagina** sta nel percorso Redigente, accanto ai documenti di corredo. Mostra la percentuale
  (ricevuti sulle voci attese), le 7 sezioni e il pulsante che compone la richiesta al debitore:
  solo i documenti obbligatori mancanti, divisi per sezione. Il testo si copia, non si invia.

## 0.258.9 — 2026-12-07 _(in produzione dal 2026-12-07, merge `500c74a`)_

IL VERBALE DELL'INCONTRO.

- **Nuovo documento di corredo: `VERBALE`.** L'incontro con i creditori non aveva un atto che
  lo registrasse (c'erano asseverazione, convocazione e memoria). È un documento **eventuale**
  (`sempre: false`), con titolo e sottotitolo che dicono cosa contiene: presenti, posizioni
  espresse, accordi raggiunti, punti aperti. Nessuno schema nuovo: `documenti_corredo.tipo` è
  già `TEXT`, quindi la card, il salvataggio manuale, la stampa/PDF e il DOCX funzionano come per
  gli altri documenti di corredo.
- **La voce del prompt** chiede i punti dell'incontro: data e luogo, presenti con la loro
  qualità, creditori rappresentati, punti trattati, posizioni espresse, accordi raggiunti, punti
  aperti, rinvio. Con una regola esplicita: ciò che non è stato detto non si inventa — si scrive
  «non risulta», e dove manca un dato puntuale resta un segnaposto fra parentesi quadre. Il
  verbale registra, non argomenta sulla convenienza della proposta.
- **I prompt escono dall'azione server.** Stavano dentro `src/app/actions/documentiCorredo.ts`,
  che è un file `'use server'` e può esportare solo funzioni async: il testo del prompt, che è
  comportamento, non si poteva leggere da un test. Ora stanno in
  `src/lib/documentiCorredo/prompt.ts` e l'azione li importa; il testo dei tre documenti
  esistenti è rimasto identico.
- **Test nuovi:** i metadati (verbale eventuale, ordine della procedura, un tipo per volta) e i
  prompt (una voce propria per ogni tipo, gli otto punti del verbale, il divieto di riempire i
  vuoti).

Verificato: type-check, lint, test, build.

## 0.258.8 — 2026-12-07 _(ramo `sviluppo/sessione-1`, non ancora in produzione)_

ANCHE LA BASE DISTRIBUIBILE STA SULLO STESSO PERIMETRO.

- **La base distribuibile confrontava il totale di tutti con la cassa del solo ente.** «Totale del
  riparto e base distribuibile» sommava le offerte di ogni creditore della proposta e le metteva
  accanto a `min(cassa, debiti ammessi)`, dove la cassa è il realizzo netto del solo credito
  dell'ente: lo stesso perimetro misto corretto nella capienza alla `0.258.7`, un livello più su.
  Un creditore terzo che offre molto faceva «non quadrare» un riparto che l'ente paga dentro le
  proprie possibilità. Ora il totale del riparto e i debiti ammessi della base si contano sulle
  righe segnate come credito dell'ente (`rilevante_per_ente`).
- **Senza righe dell'ente la base non si calcola.** Se nessuna riga è segnata, la verifica è «non
  verificabile» e dice perché: confrontare le offerte dei terzi con il realizzo del credito
  dell'ente sarebbe di nuovo mettere insieme due popolazioni. Non è zero, ed è la stessa regola
  della capienza.
- **Una classe senza offerte dell'ente rende lo scarto strutturale.** Se una classe ha un realizzo
  attribuito dagli scenari e nessuna offerta dell'ente, quel realizzo entra nella cassa senza
  nulla da confrontargli: la differenza non è un errore del riparto. La base diventa «non
  verificabile» e nomina la classe, come fa già la capienza.
- **Il perimetro allargato resta solo dove si confrontano percentuali.** L'ordine dei ranghi
  continua a leggere tutte le righe: lì non si sommano importi ma si confrontano aliquote, e un
  terzo con la stessa percentuale non sposta nulla.
- **Dati esposti:** `totaleOffertoEnte` e `totaleDovutoEnte` accanto a `totaleOfferto` e
  `totaleDovuto`, così il riquadro può dire di quale perimetro parla ogni cifra.

Verificato: type-check, lint, test, build.

## 0.258.7 — 2026-12-07 _(ramo `sviluppo/sessione-1`, non ancora in produzione)_

LA CAPIENZA SI MISURA SULLO STESSO PERIMETRO.

- **Il realizzo degli scenari è del solo ente, le offerte erano di tutti.** «Capienza per classe»
  sommava l'offerta di ogni creditore della proposta e la confrontava con il realizzo che
  `ScenariPerClasse` attribuisce alla classe, che nasce dalla certificazione dei debiti dell'ente:
  due popolazioni diverse, e una classe poteva risultare «non capiente» solo perché vi comparivano
  creditori che nello scenario non hanno risorse. Ora le offerte si contano sulle sole righe
  segnate come credito dell'ente (`rilevante_per_ente`, lo stesso predicato che circoscrive la
  proposta all'ente destinatario).
- **Se nessuna riga è segnata**, la verifica è «non verificabile» e lo dice: senza quel perimetro
  non c'è nulla da confrontare, e uno zero non sarebbe una risposta.
- **Una classe rimasta senza offerte dell'ente non passa per somma zero.** Con il filtro, una
  classe può restare con il realizzo degli scenari e senza alcuna offerta dell'ente: zero è ciò
  che l'ente offre, non ciò che può incassare, e dichiararla capiente sarebbe una verifica mai
  fatta. La riga diventa «non verificabile» e nomina quelle classi; uno sforamento vero, se c'è,
  resta comunque «non superata».
- **Il resto resta com'era:** l'ordine dei ranghi parlava della proposta intera e non si confronta
  con le risorse degli scenari; il totale del riparto è stato portato sullo stesso perimetro
  nella `0.258.8`.

Verificato: type-check, lint, test, build.

## 0.258.6 — 2026-12-07 _(ramo `sviluppo/sessione-1`, non ancora in produzione)_

QUATTRO RIGHE, E OGNI RIGA UNA COSA SUA.

- **Due verifiche della quadratura del riparto erano di troppo.** «Somma delle offerte e cassa
  disponibile» e «Totale del riparto e base distribuibile» confrontavano lo stesso numero con lo
  stesso numero finché il soddisfacimento è parziale: la base è il minore fra cassa e debiti
  ammessi, quindi con la cassa sotto il dovuto le due righe coincidevano. Resta la base
  distribuibile, che dice anche di più: quando la cassa copre tutto, l'atteso è il dovuto e la
  riga lo dichiara a parole.
- **«Spese di procedura coperte» era quasi tautologica.** Le spese non sono un dato che arriva da
  fuori: sono il lordo meno il netto delle quote, e il netto lo calcolano gli scenari dai parametri
  dell'ente. La riga rifaceva quel conto e poteva fallire solo su un dato interno incoerente. Il
  loro effetto resta nel documento: la cassa è già al netto delle spese, ed è quella che la base
  distribuibile confronta.
- **Quattro righe, quattro cose diverse:** capienza per classe, rispetto del rango, totale del
  riparto contro la base distribuibile e, in fondo, la tolleranza dichiarata come sintesi. Test
  aggiornati e tabella del DOCX dietro: il suo testo nasce dalle verifiche, quindi cambia in un
  posto solo.

Verificato: type-check, lint, test, build.

## 0.258.5 — 2026-12-06 _(ramo `sviluppo/sessione-1`, non ancora in produzione)_

IL RIPARTO SI CONTROLLA PRIMA DI FIRMARLO.

- **Sei verifiche, tre esiti.** `src/lib/proposta/quadraturaRiparto.ts` (+ test) confronta la
  somma delle offerte con la cassa disponibile, la capienza di ogni classe con il realizzo che le
  è attribuito, le spese di procedura con il realizzo lordo, la percentuale delle classi inferiori
  con quella delle superiori, il totale del riparto con la base distribuibile e, in fondo, la
  tolleranza dichiarata. Ogni verifica è `SUPERATA`, `NON_SUPERATA` o `NON_VERIFICABILE`: un dato
  che manca non è una verifica superata.
- **La cassa non è un campo nuovo.** È il realizzo netto che gli scenari già calcolano per classe
  (`ScenariPerClasse.liquidazione`): il lordo meno le spese. Se il realizzo non è calcolabile, la
  verifica lo dichiara invece di usare zero.
- **La base distribuibile, non il totale dei debiti.** Con un soddisfacimento parziale le offerte
  non possono coincidere con i debiti ammessi: la base è il minore fra la cassa e il totale
  ammesso, e il riparto deve pareggiare quello.
- **Il riquadro** compare nella pagina del confronto scenari e in testa alla relazione, con la
  riga che non torna e di quanto, e la legenda dei colori. Nel DOCX della relazione la tabella
  delle sei verifiche viaggia in fondo al documento.

Verificato: type-check, lint, test, build.

## 0.258.1 — 2026-12-06 _(ramo `sviluppo/sessione-1`, non ancora in produzione)_

SCARICARE UN DOCUMENTO È UNA LETTURA.

- **La guardia di `scaricaCorredoDocx` chiedeva `SCRITTURA`.** Chi poteva leggere la pagina del
  documento — e quindi il testo che il pulsante «Scarica DOCX» consegna — si vedeva rifiutare il
  download di quello stesso testo: due permessi per un gesto solo, e vinceva il più stretto. Ora
  la guardia è `richiediAccessoScenario(nomeSchema, scenarioId)`, la stessa di
  `ottieniDocumentiCorredo`, che quel testo lo dà alla pagina: il livello implicito è `LETTURA`.
- **Scrivere resta un'altra cosa.** `generaDocumentoCorredoAction` e `salvaDocumentoCorredoAction`
  continuano a chiedere `SCRITTURA` sul modulo Proposta. `scaricaRelazioneDocx` era già in sola
  lettura e non cambia.

Verificato: type-check, lint, test, build.

## 0.258.0 — 2026-12-04 _(ramo `sviluppo/sessione-1`, non ancora in produzione)_

- **La relazione e i documenti di corredo escono in DOCX.** Il motore della 0.257.20 era nel
  repository ma scollegato: nessun pulsante produceva un Word. `src/lib/documenti/daTesto.ts`
  porta un testo con titoli `#`/`##`, paragrafi, elenchi `-` e tabelle `|` a `ModelloDocumento`.
  Le righe vuote consecutive restano un blocco solo; una riga che non è tabella resta un
  paragrafo, e una tabella con una riga di celle diverse si chiude lì senza perdere la riga. Il
  primo `#` diventa il titolo del documento, non un blocco: non compare due volte.
- `src/app/actions/documentiDocx.ts`: `scaricaRelazioneDocx` e `scaricaCorredoDocx` leggono il
  testo **già salvato** (`relazione_generazioni`, `documenti_corredo`) e restituiscono
  `{ success, nomeFile, base64 }`. Nessuna chiamata all'AI: un download non costa e non cambia il
  testo letto. La guardia è `richiediAccessoScenario` sul modulo Relazione o Proposta; i corredo
  restano solo del percorso Redigente.
- Pulsante «Scarica DOCX» nella relazione e in ogni documento di corredo. Il file porta in testa
  azienda e data e, in fondo, le variabili rimaste senza valore come `[chiave]`: un buco resta
  visibile anche nel documento.

## 0.257.20 — 2026-12-04 _(ramo `sviluppo/sessione-1`, non ancora in produzione)_

- **Documenti: il modello e il DOCX.** Il documento non è più solo un testo da
  stampare: `src/lib/documenti/modello.ts` lo definisce come sequenza di blocchi
  tipizzati (titolo, sottotitolo, paragrafo, elenco, tabella, salto) con variabili
  `{{chiave}}`. `risolviModello` sostituisce i valori e **restituisce le variabili
  mancanti**, che restano visibili nel documento come `[chiave]`: un buco si vede, non
  si riempie e non sparisce. Un valore vuoto o non finito è un buco. Una tabella con un
  numero di celle diverso dalle intestazioni è un errore dichiarato, con l'indice della
  riga.
- `src/lib/documenti/zip.ts` scrive l'archivio ZIP con `node:zlib` (CRC32 e deflate
  grezzo): nessuna dipendenza nuova. `src/lib/documenti/docx.ts` genera il DOCX —
  documento, stili, A4 con margini di 2 cm, tabelle con intestazione ripetuta,
  metadati — in modo **deterministico**: lo stesso modello dà gli stessi byte, così
  l'impronta del file è verificabile.
- Prove: 15 test nuovi (risoluzione, buchi dichiarati, tabelle, round-trip
  dell'archivio, escape XML, determinismo, metadati). Non è ancora collegato
  all'interfaccia: la consegna successiva porta il pulsante «Scarica DOCX» e i modelli
  per spazio.

## 0.257.19 — 2026-12-04

LA DOCUMENTAZIONE DICE LA VERSIONE VERA.

Quattro documenti si contraddicevano da soli: l’intestazione del CHANGELOG ferma a una release
vecchia, `CLAUDE.md` con un valore di `tipo_spazio` che il codice non usa, la ricostruzione
dell’architettura ferma alla 0.133.3 e il catalogo del revisore che dava il fascicolo di evidenza
per non costruito mentre è in uso. Sono i primi documenti che un valutatore apre: un numero
sbagliato lì fa dubitare di tutto il resto.

- **`CHANGELOG.md`**: l’intestazione dichiara l’ultima release cloud (0.257.19), non più 0.256.28.
- **`CLAUDE.md`**: `tipo_spazio` vale `ENTE | NON_ENTE` (default `NON_ENTE`), non `ENTE | RED`;
  il percorso `REDIGENTE` è la declinazione di `NON_ENTE`, non un valore memorizzato.
- **`docs/ARCHITETTURA-E-GESTIONE.md`**: riferimento alla 0.257.19 e verifica al 4 dicembre 2026;
  i conteggi tornano (256 file di test, oltre 350 funzioni server action in 88 file); le due
  incoerenze chiuse con questa consegna sono segnate come risolte, non lasciate aperte.
- **`src/lib/revisore/catalogo.ts`**: il fascicolo di evidenza esiste — impronte SHA-256, stati,
  riconciliazione usata da REV-010 — e i quattro controlli che chiedono la provenienza riga per
  riga restano non verificati perché non tutte le righe portano il documento d’origine, non
  perché il fascicolo manchi. Il motivo mostrato a schermo ora dice questo.
- **`src/lib/fascicolo/evidenza.ts`**: il commento non promette più l’impronta «nelle prossime
  tappe»: si registra al caricamento, e le righe importate prima lo dichiarano.

Verificato: type-check, lint, test, build.

## 0.257.18 — 2026-12-04

IL FUOCO VA SUL PRIMO COMANDO, NON SUL PANNELLO.

Con l’hook condiviso la finestra si apriva col fuoco sul pannello: il titolo si leggeva, ma nelle
avvisi e conferme Invio non confermava più e nella conferma di eliminazione degli scenari il campo del
nome non si prendeva più il fuoco. Chi usa la tastiera doveva tabulare ogni volta fino al comando.

- **`useFinestraModale`** restituisce `primoComando`, un riferimento da mettere sul comando che si usa
  per primo: all’apertura il fuoco va lì invece che sul pannello. Il titolo continua a leggersi,
  perché il fuoco entra nel dialogo che ha `aria-labelledby` sull’intestazione — è questo che fa
  annunciare il nome della finestra; fermare il fuoco sul pannello lo faceva leggere, ma a quel prezzo.
  Se il comando è spento (disabilitato) il fuoco non ci si ferma: la finestra se ne accorge e torna
  sul pannello, senza lasciarlo sullo sfondo.
- **Avvisi e conferme** (`FinestreApp`): il fuoco va sul pulsante che risponde — «Conferma» o «Ok» —
  così Invio conferma di nuovo. Esc resta «Annulla».
- **Eliminazione scenario** (`ScenariManager`): il fuoco va sul campo in cui si scrive il nome, che è
  la condizione per poter eliminare.
- **Motivo dell’archiviazione** (`VerificaSaluteAzienda`): il fuoco va sul campo del motivo, che è ciò
  che la finestra chiede.
- **Esportazione bloccata** (`RevisioneTesto`): il fuoco va su «Vai ai rilievi», la strada che la
  finestra indica.
- **Acquisizione demo** (`DemoUploadProvider`): il fuoco va su «Avvia acquisizione demo», che è il
  gesto della schermata; senza documenti da avviare resta sul pannello.
- Le finestre che sono solo da leggere — la nota di spiegazione, la legenda dei pesi, le soglie, la
  check list demo, la mappatura delle sezioni e delle voci — restano col fuoco sul pannello: lì il
  primo gesto è leggere, e il comando arriva dopo. Lo stesso per le scelte sul piano, dove la prima
  cosa da fare è guardare le caselle, non premerle.

Verificato: type-check, lint, test, build.

## 0.257.17 — 2026-12-04

ANCHE LE ULTIME TRE FINESTRE PASSANO DALL’HOOK.

Restavano la schermata di acquisizione demo, le finestre di avviso e conferma dell’applicativo e
l’overlay delle scelte sul piano: ognuna gestiva da sé fuoco, scorrimento, Esc e titolo.

- **`DemoUploadProvider`**: fuoco nel pannello all’apertura e ritorno al campo che ha aperto la
  schermata, pagina ferma, Tab trattenuto, titolo legato con `aria-labelledby` al posto della
  `aria-label`. Esc chiude, ma non mentre i documenti si preparano — lo stesso divieto della X e del
  clic sullo sfondo.
- **`FinestreApp`** (avvisi e conferme al posto di `alert`/`confirm`): via il gestore di Esc sul
  contenitore, che funzionava solo col fuoco già dentro; ora il comportamento è quello condiviso e il
  titolo è collegato al dialogo.
- **`SimulazioneRiceventeScenario`** (scelte sul piano prima della valutazione): fuoco dentro, pagina
  ferma, Tab trattenuto, titolo collegato; Esc equivale ad «Annulla».
- Nelle conferme il pulsante non si prende più il fuoco da solo: la lettura parte dal titolo e il
  comando si raggiunge con Tab.

Verificato: type-check, lint, test, build.

## 0.257.16 — 2026-12-04

NON RESTA UNA SECONDA IMPLEMENTAZIONE DI FINESTRA.

L’hook creato in 0.257.15 era usato dai riquadri con la copia più recente; tre ne avevano ancora una
propria — o nessuna, e si aprivano sopra la pagina come semplici strati.

- **La finestra demo della check list dei prodotti** (`VerificaSaluteAzienda`) passa dall’hook: fuoco
  nel pannello, pagina ferma, Tab trattenuto, titolo legato con `aria-labelledby` al posto di una
  `aria-label` scritta a mano. Non ha una via d’uscita — si chiude rispondendo alle domande — quindi
  Esc resta senza effetto, come prima.
- **La conferma di eliminazione di `ScenariManager`** è ora un dialogo con titolo collegato, fuoco che
  entra e torna al cestino da cui si è partiti; Esc equivale ad «Annulla». Il campo del nome non si
  prende più il fuoco da solo: la lettura parte dal titolo, come nelle altre finestre.
- **La legenda «Come funziona» di `ChecklistPesiManager`** è un dialogo con titolo collegato, fuoco che
  entra e torna al pulsante, pagina che non scorre sotto, Esc che chiude.

Verificato: type-check, lint, test, build.

## 0.257.15 — 2026-12-03

IL COMPORTAMENTO DELLE FINESTRE STA IN UN POSTO SOLO.

Fuoco che entra e torna, pagina che non scorre, titolo legato al dialogo, Tab trattenuto: stava
riscritto dentro ogni riquadro, e ogni correzione ne lasciava indietro qualcuno.

- **Nuovo `useFinestraModale`** (`src/components/spazio/useFinestraModale.ts`): prende `attiva`,
  `onChiudi` e il comando a cui tornare, e restituisce il rif del pannello e l’id del titolo.
- **Lo usano `NotaSpiegazione`** (che lo aveva in proprio), **`MappaturaSezioniVera`**,
  **`MateriaVociVera`**, le finestre **soglie** e **archiviazione** del triage in
  `VerificaSaluteAzienda` e **`RevisioneTesto`** (l’avviso di esportazione bloccata, che ora ha
  anche il titolo collegato). Esc chiude; dove un salvataggio è in corso, Esc non interrompe.
- **Test dedicato** (`useFinestraModale.test.tsx`): fuoco all’apertura e ritorno alla chiusura,
  scorrimento bloccato e ripristinato, Esc, Tab e Shift+Tab in cerchio, Tab che riporta dentro il
  fuoco finito sullo sfondo.

Verificato: type-check, lint, test (256 file, 2421 test), build.

## 0.257.14 — 2026-12-03

LE CAUTELE TORNANO SULLA CARTA DELLA VERIFICA AZIENDALE, E IL RIQUADRO TRATTIENE IL TAB.

Il pulsante «Stampa» della scheda stampa la pagina: con la prosa dietro l’icona, le note di metodo e le
cautele sparivano anche dal foglio, perché il riquadro è `print:hidden`. A schermo la pagina resta
solo output; sulla carta il testo torna per esteso.

- **`NotaSpiegazione` ha `suCarta`**: l’icona resta a schermo, e in stampa compare il testo — titolo e
  paragrafo — nello stesso punto, con `hidden print:block`.
- **La verifica aziendale lo usa su tutte le note**: come si legge la verifica, asse della contabile,
  indici, tre scenari, nota integrativa, base degli scenari, report, validità del documento.
- **La fotografia complessiva** non tiene più la sua copia a mano: passa la stessa proprietà al
  componente (avvertenze di lettura e validità della fotografia).
- **Il riquadro blocca il fuoco**: con Tab e Shift+Tab si gira fra i suoi comandi e si torna al primo o
  all’ultimo; se il fuoco è finito sullo sfondo, il Tab lo riporta dentro. Esc, la X e il clic sullo
  sfondo continuano a chiudere e a restituire il fuoco al pulsante di partenza.

## 0.257.13 — 2026-12-03

IL RIQUADRO DELLE SPIEGAZIONI SI COMPORTA COME UNA FINESTRA.

Si apriva sopra la pagina come un semplice strato: chi usava la tastiera restava a tabulare dietro lo
sfondo, la pagina continuava a scorrere sotto il testo e il lettore di schermo annunciava un dialogo
senza nome.

- **Il fuoco entra nel pannello** all’apertura, così la lettura parte dal titolo e dal testo.
- **Alla chiusura torna al pulsante** da cui si è partiti — con Esc, con la X o col clic sullo sfondo.
- **La pagina sotto non scorre** finché il riquadro è aperto; lo scorrimento torna com’era alla chiusura.
- **Il titolo è collegato al riquadro** con `aria-labelledby` (id stabile con `useId`), al posto di una
  etichetta duplicata.

Il progetto non aveva un comportamento di finestra condiviso da riusare (`FinestreApp` gestisce solo
avvisi e conferme): il comportamento sta nel componente, con il suo test (`NotaSpiegazione.test.tsx`).

Verificato: type-check, lint, test, build.

## 0.257.12 — 2026-12-03

LA STESSA REGOLA SU TUTTE LE SCHEDE: SOTTO L’OUTPUT SOLO L’OUTPUT.

Il report contabile aveva già le spiegazioni dietro un’icona; le altre schede continuavano a
srotolare paragrafi di metodo sotto i numeri. Ora usano lo stesso componente (`NotaSpiegazione`) e
la pagina resta quello che la procedura produce.

- **Esito della verifica contabile**: la descrizione delle cinque dimensioni e la regola che le
  tiene separate dall’esito stanno dietro l’icona; i determinanti, le lacune e i grafici restano.
- **Semaforo dell’attenzione**: il caveat («priorità, non probabilità di insolvenza») dietro
  l’icona, in tutte le schede che lo usano.
- **Fotografia complessiva**: le avvertenze di lettura dietro l’icona a schermo e, per intero, sulla
  carta — è il documento che si rilascia. Sintesi, incroci e lacune restano visibili.
- **Verifica azienda**: asse della contabile, indici, lettura dei tre scenari, nota integrativa,
  base degli scenari, report e validità del documento dietro l’icona. Colonne, indici, scenari,
  importi e confronto restano.
- **Verifica amministrativa (triage)**: introduzione, documento richiesto, conferma dell’anagrafica,
  data di verifica, ripresa di una verifica, doppio conteggio della certificazione dei debiti, check list,
  report per unità operativa e «E adesso?» dietro l’icona.
- **Screening**: che cos’è la relazione, che cosa succede rigenerando e le generazioni precedenti
  dietro l’icona.
- **Inquadramento della proposta**: perimetro, intenzioni di voto e riscontro sui creditori pubblici
  dietro l’icona; i valori calcolati e il riscontro numerico restano.
- **Esito della proposta e pagina dell’esito amministrativo**: introduzione, esiti non equiparabili e
  segnalazioni spiegati dall’icona; sulla stampa il caveat resta.

Verificato: type-check, lint, test, build.

## 0.257.11 — 2026-12-03

LE SPIEGAZIONI ESCONO DAL DOCUMENTO E DIVENTANO ALLEGATI.

Il report e il report contabile portavano la prosa del metodo sotto ogni tabella: chi li apriva per i
numeri doveva attraversarla ogni volta, e chi li controllava doveva cercarla in mezzo ai dati. Ora il
documento dice solo come si legge («Come si legge: allegato A») e i testi stanno in allegati con una
lettera, che si scelgono al momento dell’emissione.

- **Allegati con codice A, B, C…** composti dalle note delle sezioni
  (`src/lib/reportAzienda/allegati.ts`). Il questionario, che è già un allegato di lavoro, non ne
  genera un secondo.
- **Si scelgono al lancio**: nuova casella «Allegati — come si leggono i dati», spenta di default.
  Accesa, la stampa li accoda dopo un salto pagina; spenta, resta il rimando in fondo con
  - **La scheda del report li elenca** e li apre in un riquadro (`NotaSpiegazione`), senza stamparli:
    la prosa non occupa più lo scorrimento della pagina.
- **Anche il report contabile**: introduzioni, note delle tabelle e domande per la spiegazione sono
  negli allegati A–C, consultabili dall’icona accanto al titolo e accludibili con «Allegati in
  stampa». Le note integrative spiegano che cosa sono in un riquadro.
- **Le avvertenze e le regole del documento** (come si compone il report, che cosa entra sempre, il
  limite dei calcoli) passano dietro un’icona: non sono output della procedura e non devono occupare
  la pagina.

Verificato: type-check, lint, test, build.

## 0.257.10 — 2026-12-02

IL RIPRISTINO PUÒ LEGGERE DIRETTAMENTE LA COPIA CONSERVATA.

Finora la copia conservata sul server si poteva solo scaricare: ripristinarla voleva dire portare
il file sul PC e ricaricarlo — proprio il passaggio che quella copia esiste per non dover fare il
giorno in cui quel PC non c'è più.

- **Pulsante «Ripristina» accanto a Scarica ed Elimina** nell'elenco delle copie conservate. Apre
  lo stesso riquadro di conferma delle copie di sicurezza, con la stessa frase
  (`RIPRISTINA QUESTA COPIA`).
- **Nessun percorso nuovo sul server**: `ripristinaDaCopiaAction` accetta anche i riferimenti
  `backup-archivio/…`; prova a vuoto, blocco, copia dello stato corrente, transazione e verifica
  delle righe restano gli stessi passi.
- **La copia NON viene consumata**: resta nello storage fino alla rotazione (7 copie, 30 giorni) o
  finché non la si elimina. È la via di ritorno, non un tentativo unico.
- **Le forme ammesse vivono in un posto solo** (`src/lib/backup/depositi.ts`, senza import):
  `sicurezza.ts` e `archivio.ts` le importano e ri-esportano i nomi di prima, mentre
  `recuperaContenuto` sceglie il deposito dalla forma del riferimento.
- **`apriCopiaArchivio`** legge la copia intera e la decifra con la chiave del server. Se la chiave
  è cambiata risponde con il messaggio che dice come recuperarla, invece di consegnare un contenuto
  vuoto.
- **L'elenco si rilegge dopo il ripristino**, e se la copia scelta viene eliminata la selezione si
  azzera: niente conferma puntata a un file che non c'è più.

Verificato: type-check, lint, test, build.

## 0.257.9 — 2026-12-02

IL BACKUP PUÒ RESTARE SUL SERVER, CIFRATO E CON UNA ROTAZIONE.

Finora il backup del pannello esisteva solo nella cartella «Download» di chi lo aveva chiesto. Nel
cloud il filesystem del server è effimero, quindi quella era l'unica copia: perdendo il PC (guasto,
furto, ripulitura) non restava niente da cui ricostruire la piattaforma.

- **Una casella nel riquadro del backup** («Conserva una copia anche sul server»), accesa di
  default, deposita lo stesso file nello storage privato. Un solo backup, due destinazioni.
- **Cifrato a riposo con la chiave del server** (`CHIAVE_SERVER`, oppure quella derivata dalle
  credenziali già presenti). A differenza della copia che precede un ripristino, qui non si ripiega
  sul chiaro: se una chiave non c'è, il deposito fallisce e lo dice, mentre il download resta
  valido.
- **Rotazione** in `src/lib/backup/archivio.ts`: restano le 7 copie più recenti e niente più vecchio
  di 30 giorni. Avviene al deposito, quando una copia nuova rende vecchia la precedente.
- **Elenco, download ed eliminazione** nel pannello (`/api/backup-archivio`,
  `/api/backup-archivio/copie`), Superadmin come le altre rotte. Il download NON consuma la copia:
  è l'opposto della copia di sicurezza, che si elimina appena consegnata.
- **La decifratura a blocchi è una sola**: `apriFlussoDeposito` in `sicurezza.ts` è ora condivisa
  fra le due cartelle, così il file non entra mai intero in memoria.

Verificato: type-check, lint, test, build.

## 0.257.8 — 2026-12-01

RIPRISTINARE UN SOLO SPAZIO SI PUÒ FARE ANCHE DA UNA COPIA DI SICUREZZA.

Il pannello sapeva ripristinare un solo spazio da un file caricato, e il database intero da una
copia depositata dallo storage. Il ripristino di uno spazio da una copia mancava solo all'ingresso:
il server accettava già `copia:<riferimento>`, perché `recuperaContenuto` è lo stesso per entrambe
le operazioni (0.257.0).

- **La sorgente si sceglie nel riquadro «Ripristino di un Solo Spazio»**: «Da un file caricato»
  oppure «Da una copia di sicurezza», con l'elenco delle copie presenti (nome, istante, peso).
- **La prova viene prima, e la fa il server**: «1. Verifica la copia» esegue l'intero ripristino
  dentro una transazione e la annulla, come per il file. Gli spazi del menu sono quelli letti
  DENTRO la copia, mai una lista del browser; senza prova il pulsante resta spento.
- **La copia non viene consumata**: resta nello storage fino alla scadenza, perché è la via di
  ritorno di qualcos'altro.
- **La frase di conferma è la stessa** (`RIPRISTINA LO SPAZIO`): il gesto è lo stesso, cambia solo
  da dove arriva il testo.
- **Se la copia scelta viene eliminata o scaricata**, la prova e lo spazio selezionato si azzerano:
  meglio ripartire dalla verifica che restare agganciati a un file che non c'è più.
- **I prefissi del protocollo hanno un modulo proprio** (`src/lib/backup/riferimenti.ts`): il
  pannello è un Client Component e non può importare `fileRipristino`, che porta con sé lo storage
  e `node:crypto`. Una definizione sola, due lettori; `fileRipristino` li ri-esporta, così chi già
  li importava da lì non cambia una riga.

Verificato: type-check, lint, 248 file di test, build.

## 0.257.7 — 2026-12-01

L'AVVIO DA ZERO NON RINOMINA PIÙ LA TABELLA CHE HA APPENA CREATO.

La prova da zero della 0.257.6 ha mostrato che il seed demo dell'ente si fermava con

    relation "tenant_ricevente_locale_2026_001.debiti_ente" does not exist

**Che cosa succedeva.** Il provisioning di uno spazio nuovo crea `debiti_ente` e vi aggiunge
`scenario_id`; poi il seed demo richiama `assicuraTabellaDebitiEnte`. Quella funzione riconosceva la
vecchia tabella per scenario dalla presenza di `scenario_id` — un segnale che non vale più da
quando la Situazione Debitoria è tornata nello scenario (0.109.58), perché la colonna la mette lì lo
stesso provisioning. Alla seconda chiamata, quindi, una tabella nata da pochi istanti sembrava
vecchia: veniva rinominata in `debiti_ente_per_scenario_legacy`, e la `CREATE TABLE IF NOT EXISTS`
che doveva ricrearla non ripartiva, perché quel DDL risultava già eseguito in quel processo. La
copia delle righe leggeva così un `debiti_ente` che non c'era più e l'avvio si fermava a metà.

- **Il segnale è la forma, non una colonna a caso** (`src/lib/migrazioni/debitiEnteLegacy.ts`): la
  tabella vecchia ha `scenario_id` e NON ha `azienda_id` (l'azienda si ricavava dallo scenario);
  quella di oggi `azienda_id` ce l'ha dal primo CREATE. Resta la guardia sull'archivio già presente,
  che era servita nella 0.109.62.
- **Le righe si copiano solo se l'archivio esiste davvero**: appena rinominato o già presente da una
  migrazione precedente. Prima la condizione era `vecchiaHaScenarioId`, vera anche su uno schema
  nuovo — dove l'archivio non c'è — e l'`INSERT … SELECT` leggeva una tabella inesistente.
- **Dopo la rinomina si dimentica la garanzia DDL dello schema**, così la ricreazione della tabella
  avviene davvero anche quando quel `CREATE` era già passato in quel processo.

Provato su PGlite in `src/db/provision.debitiEnte.test.ts`: chiamata due volte su uno spazio nuovo,
la tabella resta `debiti_ente` con `azienda_id` e `scenario_id`, senza archivio; su una tabella
davvero per scenario la rinomina avviene, le righe passano alla nuova con l'azienda presa dallo
scenario, e la riesecuzione non duplica nulla.

## 0.257.6 — 2026-12-01

L'AZZERAMENTO SVUOTA DAVVERO TUTTE LE TABELLE GLOBALI.

L'azzeramento del pannello elencava a mano le tabelle globali da svuotare. Quella lista si era
fermata alle tabelle di allora e non conosceva quelle nate dopo: `uso_ai`, `tentativi_accesso`,
`mfa_credenziali`, `mfa_challenge`, `impostazioni_segreti`, `ripristini_registro`,
`ripristino_blocco` e `backup_frammenti`. Un azzeramento fatto per consegnare un ambiente pulito
lasciava quindi in piedi le credenziali MFA, i tentativi di accesso e — la peggiore — i frammenti
di backup rimasti, che contengono hash delle password, segreti TOTP e sessioni.

- **Le tabelle si leggono dal catalogo** (`src/lib/backup/azzeramento.ts`): si svuotano tutte
  quelle presenti in `public` in quel momento. Una tabella aggiunta in futuro viene svuotata senza
  che nessuno debba ricordarsi di aggiornare un elenco — la stessa lezione del conteggio delle
  righe attese (0.257.5), che ora nasce dal file e non da una lista scritta a mano.
- **Le strutture restano**: `TRUNCATE` svuota, non elimina, quindi l'applicazione continua a usare
  le stesse tabelle subito dopo. Le sequenze ripartono da 1 (`RESTART IDENTITY`).
- **Le mappature XBRL si ripopolano** nella stessa operazione, come prima.

Conseguenza da conoscere: dopo l'azzeramento vanno reinserite le chiavi dei servizi esterni, che
prima sopravvivevano. È il senso di «ambiente pulito», ed è scritto anche nel pannello.

Provato su PGlite in `src/lib/backup/azzeramento.test.ts`: una tabella che nessun elenco
conosceva viene svuotata come le altre, e gli schemi `tenant_*` spariscono.

## 0.257.5 — 2026-12-01

TRE SEMPLIFICAZIONI DEL RIPRISTINO: UN CONTEGGIO, UNA LETTURA, UN MODULO.

Le tre cose vengono dalla revisione della 0.257.0 e hanno tutte la stessa forma: lo stesso lavoro
fatto in due posti, che nel tempo diverge.

- **Un solo conteggio delle righe attese.** `righeAtteseNelBackup` conta gli INSERT e mette a zero
  ogni `CREATE TABLE`: le tabelle VUOTE ora fanno parte del confronto. Da lì una tabella persa non
  si confonde più con una tabella vuota — `contaRighe` non la trova e il confronto la segnala con
  `-1` — e il numero di tabelle è semplicemente la lunghezza della mappa. È sparito il confronto
  separato «N tabelle dichiarate / N trovate» (`contaTabelle` in `orchestrazione.ts`), che era lo
  stesso controllo fatto peggio: due tabelle in meno e una in più davano il totale giusto.
- **Una sola preparazione del file.** `preparaFile` decifra, valida, e ricava intestazione, avvisi,
  spazi e righe attese una volta sola; la prova a vuoto e l'esecuzione vera ricevono lo stesso
  oggetto. Prima il ripristino completo chiamava `preparaScript` due volte sullo stesso contenuto,
  con due decifrature AES-GCM complete per un file cifrato — e due occasioni di leggere due file
  diversi.
- **I pezzi comuni in `src/lib/backup/fileRipristino.ts`.** Lettura del file (frammenti, copia di
  sicurezza, contenuto diretto), eliminazione dei frammenti, preparazione, copia dello stato prima
  del ripristino: prima erano duplicati fra `ripristinaDatabase.ts` e `ripristinaSpazio.ts`, che
  copiavano anche i prefissi `frammenti:` e `copia:`. Il ritaglio di uno spazio non porta più una
  propria mappa di righe attese: le conta `eseguiRitaglio` dallo script che esegue, e restituisce
  anche il totale delle righe.

---

## 0.257.4 — 2026-12-01

UNA CHIAVE AI BUONA NON VIENE PIÙ RIFIUTATA PERCHÉ IL CONTO È SENZA CREDITO.

La prova della chiave, prima di salvarla, classificava la risposta del fornitore e fermava il
salvataggio per ogni esito diverso da «ok» e da «non raggiungibile». Fra quegli esiti ci sono il
credito esaurito e il limite di richieste (429): due risposte che parlano del conto, non della
chiave. Il risultato era il peggiore possibile: chi incollava una chiave perfettamente valida si
sentiva dire «La chiave non è stata accettata dal fornitore», la rigenerava (o rinunciava alle
funzioni AI) e restava senza capire che il problema era altrove — mentre il credito non si risolve
cambiando chiave.

- **La domanda è una sola: la chiave è valida?** Il verdetto ora vive in `verdettoChiaveAi`
  (`src/lib/serviziEsterni/crediti.ts`), con i suoi test: solo un rifiuto della credenziale (401, 403) impedisce il salvataggio. Credito esaurito, limite raggiunto e fornitore muto salvano la
  chiave con un'**avvertenza**, come già succedeva quando il server non era raggiungibile: la chiave
  resta buona, è il conto che va sistemato.
- **Il pannello distingue tre toni.** `ok` (verde), `avvertenza` (giallo), `errore` (rosso). Prima
  qualsiasi avvertenza su un salvataggio riuscito veniva colorata come un errore, perché il tono
  era dedotto dalla sola presenza del testo.
- **Il testo sotto il campo lo dice prima.** «Un conto senza credito o un limite raggiunto non
  impediscono il salvataggio — la chiave è buona, manca il conto ».

---

## 0.257.3 — 2026-12-01

QUANDO LA RISPOSTA NON ARRIVA, IL PANNELLO DICE «ESITO IGNOTO» INVECE DI «DATABASE NON INTEGRO».

Un ripristino ha due esiti possibili — eseguito, non eseguito — ma un terzo stato reale: **non
sappiamo**. È quello in cui si finisce quando la richiesta non riceve risposta: la funzione può non
essere mai stata invocata, oppure aver finito il lavoro e aver perso solo il viaggio di ritorno. Il
pannello, in quel caso, scriveva «Il database NON è integro» con dentro il testo grezzo
dell'eccezione (`String(e)`, cioè spesso solo «Failed to fetch»): un'affermazione mai verificata,
nel momento in cui si ha più bisogno di sapere cosa è successo.

- **Terzo stato, `databaseIntatto: null`.** Le azioni continuano a dire `true` (non toccato) o
  `false` (toccato) quando lo sanno; il `null` significa «la risposta non è arrivata». Il riquadro
  mostra un'intestazione «Esito ignoto» e un messaggio che dice ciò che il codice garantisce — la
  transazione unica non lascia stati intermedi, quindi il database è quello di prima oppure quello
  del file — e dove guardare: registro dei ripristini e copie di sicurezza. L'eccezione grezza resta
  nella console, non a schermo.
- **La prova a vuoto resta «intatta»**, ed è un fatto: si annulla sempre con ROLLBACK, anche quando
  la risposta si perde. Cambia solo il testo: il file non risulta verificato.
- **La copia di sicurezza mostrata si azzera a inizio operazione.** Prima restava a schermo quella
  del ripristino precedente, con il suo riferimento e il suo eventuale errore: sembrava appartenere
  all'operazione appena avviata.
- **L'errore del download automatico si vede anche dopo un ripristino di spazio.** Il riquadro della
  copia esisteva solo dentro l'esito del ripristino completo, ma anche il ripristino di uno spazio
  produce una copia: se il download falliva, la copia restava sul server senza che nessuno lo
  sapesse. Ora è lo stesso riquadro nei due posti, con il pulsante per riprovare.
- **Avvisi di versione e righe incoerenti nella scheda dello spazio.** Il riquadro del ripristino di
  uno spazio mostrava solo i problemi: gli avvisi sul file (versione più vecchia o più recente,
  tabelle mancanti) e le tabelle con un numero di righe diverso da quello dichiarato non comparivano
  da nessuna parte, perché l'altro riquadro — quello del ripristino completo — resta vuoto.

---

## 0.257.2 — 2026-12-01

DUE DIFETTI DEL RIPRISTINO DI UN SOLO SPAZIO: IL REGISTRO CHE RADDOPPIAVA E IL BLOCCO CHE MANCAVA.

Il registro dei ripristini si legge **prima** del COMMIT e si riscrive **dopo**, ed è giusto così per il
ripristino completo: la tabella è stata cancellata insieme a `public`, e l'unico modo di conservarne la
storia è rimetterla dentro. Il ripristino di un solo spazio però non cancella `public` — cambia solo lo
schema dell'ente — e usava la stessa strada: leggeva le voci già presenti e le reinseriva tutte. Ogni
ripristino di spazio, quindi, duplicava la storia che trovava, e il registro diventava presto
illeggibile proprio nelle ore in cui serve.

- **Una voce sola, aggiunta.** Il ripristino di uno spazio scrive soltanto la propria voce
  (`aggiungiVoceRegistro`), lasciando le altre dove sono. Il tetto delle 50 voci resta: oltre quello
  si eliminano le più vecchie, così la tabella non cresce all'infinito. Il ripristino completo
  continua a riscrivere la storia, perché per lui è l'unica possibilità.
- **Il ripristino di spazio prende il blocco unico.** Prima ne era esente, con la motivazione che non
  cancella le sessioni né `public`: ma i due si contendono gli **schemi**, e un ripristino completo
  avviato mentre uno spazio veniva ricreato — o il contrario — lasciava un database che nessuno dei
  due stati descriveva. Ora la seconda operazione riceve la stessa spiegazione del ripristino
  completo: chi sta lavorando, da quando, e quanto attendere. Il blocco si prende prima della prova a
  vuoto, che cancella gli schemi dentro la sua transazione.

---

## 0.257.1 — 2026-12-01

IL DOWNLOAD DELLA COPIA DI SICUREZZA NON PASSA PIÙ DALLA MEMORIA TUTTA INSIEME.

La cifratura a riposo (0.257.0) aveva un prezzo che non si vedeva finché la copia era piccola: per
consegnare un `.sql` leggibile la rotta decifrava il file **intero in RAM**, tenendo insieme il
base64 (un terzo in più), i byte cifrati e il testo in chiaro. La copia è lo stato completo del
database, quindi il caso grande non è un'eccezione: è la produzione. E il momento in cui il file
serve è quello in cui il processo rischia di morire per memoria — cioè si perderebbe l'unica via di
ritorno proprio quando la si sta usando.

- **Decifratura a blocchi.** La rotta non carica più il file: legge l'intestazione, decodifica il
  base64 a pezzi (la coda incompleta si completa col pezzo dopo, non si decodifica a metà) e
  decifra a blocchi e consegna man mano (`decodificaBase64`, `trasformazioneDecifra`,
  `apriFlussoCopiaSicurezza`). La memoria resta piatta qualunque sia la dimensione della copia.
- **La chiave si verifica PRIMA di consegnare un byte.** AES-GCM controlla il tag alla fine del
  flusso: consegnando subito, una chiave sbagliata avrebbe prodotto un `.sql` troncato con l'aria
  di essere completo. Per questo `apriFlussoCopiaSicurezza` fa una prima passata che decifra e
  **butta** l'uscita: se la chiave è quella sbagliata si risponde 409 con il messaggio di prima,
  invece di un file rotto. Costa una seconda lettura dallo storage, che è il prezzo giusto.
- **Il messaggio dice che cosa fare**, e distingue i due casi: _chiave diversa_ — rimettere la
  password del Superadmin o la stringa di connessione com'erano al deposito, oppure impostare
  `CHIAVE_SERVER` con la chiave di allora, e riscaricare entro le 24 ore; _nessuna chiave_ —
  impostare `CHIAVE_SERVER`; _copia danneggiata_ — usare il backup completo del pannello, che è in
  chiaro. Il download non è più «l'unica via di ritorno senza spiegazione».
- **La copia si elimina a trasferimento finito**, non appena la risposta è costruita: prima con un
  file consegnato a blocchi la cancellazione sarebbe arrivata mentre il file veniva ancora letto.
  Un download interrotto (rete, scheda chiusa) lascia la copia nello storage, così si può riprovare
  entro la scadenza.
- **Ripristino diretto da una copia**: invariato, e continua a leggere il testo intero — lì il
  contenuto serve per intero alle funzioni di lettura del backup, e il file è già stato scaricato
  una volta dall'utente.

## 0.257.0 — 2026-12-01

IL PANNELLO DI RIPRISTINO GUARDA PRIMA DI CANCELLARE — E DUE RIPRISTINI NON POSSONO PIÙ
INCROCIARSI.

Tutte le idee emerse dall'analisi del pannello, insieme. Le prime tre erano quelle che
contavano davvero: un ripristino che non si accorge di perdere righe, un ripristino da una
versione più vecchia che spegne le funzioni nuove senza dirlo, e la copia di sicurezza che
stava in chiaro nello storage.

- **La copia di sicurezza è cifrata a riposo.** Prima era in chiaro di proposito, per non
  chiedere una seconda passphrase in emergenza. La passphrase giusta non è una seconda password
  da ricordare: è una chiave che il server ha già (`src/lib/chiaveServer.ts`, da `CHIAVE_SERVER`
  oppure derivata da `SUPERADMIN_PASSWORD`/`DATABASE_URL`). Il file nello storage è cifrato, il
  download lo decifra mentre consegna, quindi chi scarica riceve lo stesso `.sql` di prima.
  Se la chiave del server cambia, le copie già depositate non si aprono più: vivono 24 ore, ed è
  il motivo per cui questo compromesso è accettabile.
- **Il ripristino conta le RIGHE, non solo le tabelle.** Il controllo diceva «N tabelle
  dichiarate, N ripristinate»: un file che perde metà delle righe di una tabella passava. Adesso
  dentro la transazione, prima del COMMIT, i `count(*)` si confrontano tabella per tabella con gli
  INSERT scritti nel file; una differenza annulla tutto. La scheda dice quali tabelle non
  tornavano e di quanto.
- **La versione del file si confronta con quella installata.** Un backup di tre consegne fa non
  contiene le tabelle aggiunte dopo, e fino a ieri lo si scopriva giorni dopo, da una pagina che
  si apriva vuota. Ora l'avviso arriva PRIMA della conferma, e distingue il backup più vecchio,
  quello più recente e quello che non dichiara la versione.
- **Un ripristino alla volta.** Due ripristini simultanei — due finestre, due Superadmin, un
  secondo clic mentre il primo è in corso — si sarebbero cancellati il database a vicenda. Un
  blocco in `public.ripristino_blocco` (atomico, con scadenza a un'ora per le operazioni uccise
  dal tetto di durata) fa sì che il secondo riceva la spiegazione di chi sta lavorando. È la
  condizione che non si era mai potuta provare: da soli non si verifica.
  Il blocco è provato nei test (`src/lib/backup/blocco.test.ts`, comprese due richieste
  simultanee), ma una prova su due processi veri richiede due client e due finestre: la
  procedura è — due sessioni Superadmin in due browser, il ripristino avviato su entrambe nello
  stesso momento; una procede, l'altra deve rispondere «Un altro ripristino è in corso … da
  <chi> dalle <ora>» senza toccare il database. Su questa macchina non l'ho potuta eseguire:
  non c'è un PostgreSQL locale con cui farlo.
- **Chi altro è collegato si sa prima.** Prima di confermare, il pannello dice quanti utenti
  hanno una sessione attiva e perderanno l'accesso, e invita a operare in una finestra di
  manutenzione.
- **Ripristino diretto da una copia di sicurezza.** Prima, per tornare alla copia di un ripristino
  sbagliato, bisognava scaricarla e ricaricarla — e il download la elimina, quindi il percorso
  aveva un solo tentativo. Ora la copia è la sorgente, non viene consumata, e resta la via di
  ritorno fino alla scadenza. Ha la sua frase di conferma come il file.
- **Ripristino di UN SOLO spazio.** Per un ente con i dati rovinati, il ripristino completo
  riporta indietro anche tutti gli altri. Si può ora ricreare il solo schema dello spazio scelto
  (`tenant_…`), con gli stessi passi — prova a vuoto, copia di sicurezza, transazione unica,
  verifica delle righe — e senza buttare fuori chi sta lavorando. Gli spazi proposti sono quelli
  letti DENTRO il file, e il nome dello schema deve corrispondere a uno spazio esistente.
  È il solo pezzo nuovo che tocca il database, e adesso è provato su un database vero:
  `src/lib/backup/ritaglio.suDatabase.test.ts` genera un backup con due spazi, ritaglia quello di
  uno solo e lo esegue in un PGlite VUOTO, poi confronta tabelle e righe con l'originale (valori
  con a capo, punto e virgola e apice compresi), verifica che l'altro spazio resti quello di oggi
  e che un file a cui manca una riga venga fermato dal confronto, con il `ROLLBACK` che tiene.
  L'esecuzione del ritaglio è stata spostata in `src/lib/backup/ritaglio.ts` proprio per questo:
  il test esegue la stessa funzione della Server Action, non una copia.
- **Anteprima del file prima della prova.** Versione, data, schemi, tabelle, righe e l'avviso di
  troncamento arrivano leggendo solo l'intestazione e la coda: si sa che cosa si sta per caricare
  prima di caricarlo. Un file cifrato lo dice, invece di far finta di averlo letto.
- **Registro dei ripristini che sopravvive al ripristino.** Chi, quando, da quale file, con quante
  tabelle e righe, con quale copia di sicurezza. Le righe si leggono PRIMA del COMMIT e si
  riscrivono DOPO, come per le sessioni: la cancellazione di `public` portava via anche la storia
  di chi l'aveva fatta.
- **Le copie dicono quanto occupano e quando spariscono**, con il totale dello storage: prima
  l'unico modo di saperlo era scaricarle.
- **Il dump non rimanda più a «Railway»**: il servizio che quel testo nominava non c'entra con
  questa piattaforma, e per il backup di sicurezza c'è la sezione qui sotto.

## LA CHIAVE DELLE FUNZIONI AI SI SCRIVE DAL PANNELLO, CIFRATA NEL DATABASE

- **Pannello Servizi a pagamento → Chiave delle funzioni AI.** Si incolla la chiave, si salva, si
  può rimuovere. Vive in `public.impostazioni_segreti` cifrata con la chiave del server: in chiaro
  non esiste su nessun supporto e non torna mai al browser, che vede solo le ultime quattro cifre
  e da dove viene (pannello o variabile d'ambiente).
- **Prima di salvare, la chiave si prova** sul fornitore: una chiave revocata non viene accettata,
  e il messaggio dice perché (chiave non valida, credito esaurito, limite). Se il server non
  raggiunge il fornitore la chiave si salva lo stesso, con un avvertimento.
- **Tutte le funzioni AI la usano a ogni chiamata**, non all'avvio del processo: è il motivo per cui
  sedici file smettono di leggere `ANTHROPIC_API_KEY` all'import e chiamano `clientAi()`. La
  variabile d'ambiente resta come ripiego, quindi un'installazione già configurata (cloud con i
  secret, portable con `apikey.txt`) continua a funzionare senza toccare niente.
- **Predisposizione per i fornitori futuri.** La riga ha una colonna `provider` e il registro
  `src/lib/ai/providers.ts` dice come si chiama ciascun fornitore, dove si prende la chiave e quale
  variabile lo accende: un secondo fornitore — o uno diverso per una sola funzione — è una voce in
  quel registro e una riga in tabella, non una ricerca in tutto `src/app/actions`.

## 0.256.72 — 2026-11-30

LE COPIE DI SICUREZZA NON SI PERDONO PIÙ INSIEME ALLA RISPOSTA CHE LE HA CREATE.

- **Il pannello Parametri elenca le copie presenti nello storage**, con scarica ed elimina per
  ciascuna. Il riferimento a una copia nasce nella risposta del ripristino e vive nella pagina che
  l'ha eseguito: se quella risposta si perde — pagina chiusa, funzione spenta dal tetto di durata,
  browser riavviato — il file resta nello storage con dentro hash delle password, segreti TOTP e
  sessioni, e nessuno può più nominarlo. L'elenco lo rende di nuovo raggiungibile.
- **La guardia è `rifiutaSeNonAutorizzato('SUPERADMIN')`**: elenco ed eliminazione passano da
  `/api/backup-sicurezza/copie`. Il download resta sulla rotta `/api/backup-sicurezza`, che non ha
  sessione di proposito: deve funzionare proprio quando un ripristino ha sostituito le sessioni.
- **Scaricare elimina, come prima.** La copia sparisce appena il flusso è arrivato in fondo e
  l'elenco si rilegge da solo: quello che arriva sul PC è l'unica copia. L'eliminazione senza
  scaricare chiede conferma, perché toglie l'unica via di ritorno di quel ripristino.
- **Si eliminano solo copie nostre.** Il riferimento deve avere la forma che generiamo noi
  (`backup-sicurezza/<uuid>-<nome>.sql`), altrimenti viene rifiutato: il pannello non deve poter
  cancellare altro nello storage.

## 0.256.71 — 2026-11-30

CHI RIPRISTINA NON RESTA FUORI DAL DATABASE CHE HA APPENA RIPRISTINATO.

- **La sessione dell'operatore torna al suo posto.** La tabella `sessioni` è una di quelle
  sostituite dal file di backup: se il backup è di ieri, la riga della sessione con cui si sta
  lavorando non c'è più e il cookie nel browser non corrisponde a niente. Ora il server legge la
  riga PRIMA del ripristino e la rimette dopo il COMMIT, con lo stesso token e la stessa
  scadenza. La riga basta a sé — porta dentro ruolo, spazio, identità e scadenza — e il
  Superadmin, l'unico che può ripristinare, non esiste nemmeno nella tabella degli utenti: le
  sue credenziali stanno nelle variabili d'ambiente.
- **Nessun rientro a metà lavoro.** Un database appena sostituito è il momento in cui si deve
  poter controllare che sia a posto; essere rimandati al login proprio lì è il momento peggiore.
  Se l'inserimento non riesce — tabella riscritta dal file, backup molto vecchio — il ripristino
  non viene annullato, perché è già compiuto: la verifica finale dice all'utente che deve
  rientrare.
- **Il messaggio in pagina dice cosa è successo**, non cosa avrebbe potuto succedere: «sessione
  rimessa nel database» oppure «non è stata ripristinata — occorre rientrare».

## 0.256.70 — 2026-11-30

I FRAMMENTI DEL FILE DI RIPRISTINO NON RESTANO PIÙ IN TABELLA QUANDO QUALCOSA VA STORTO.

- **Pulizia anche nel percorso di errore.** I frammenti si eliminavano solo dopo il COMMIT,
  cioè solo se il ripristino riusciva. Ogni altra strada — prova fallita, transazione
  annullata, verifica delle tabelle non superata, errore di connessione — lasciava in
  `backup_frammenti` una copia INTERA del database, con hash delle password, segreti TOTP e
  sessioni. Ora una prova fallita elimina subito i propri frammenti, e il ripristino li
  elimina in ogni uscita tramite un `finally`: compiuto, annullato o interrotto.
- **Una scadenza per ciò che non si può intercettare.** Una funzione spenta dal tetto di durata
  non esegue nessun `finally`, e una pagina chiusa a metà caricamento non manda niente. Resta la
  scadenza: un caricamento non portato a termine sparisce da solo dopo un'ora. La pulizia girava
  soltanto al primo frammento di un caricamento nuovo; ora precede anche la ricomposizione, così
  un residuo non aspetta che qualcuno ricarichi un file.
- **Un'ora, non ventiquattro.** I frammenti servono soltanto fra l'invio e la ricomposizione,
  cioè minuti. Il margine di un giorno ha senso per la copia del backup di sicurezza, che è una
  via di ritorno da scaricare con calma; non per una copia di lavoro del database.
- **Il log dell'errore inutile sparisce.** Dopo un ripristino riuscito la tabella di appoggio è
  stata cancellata dal backup insieme al resto dello schema `public`: eliminare i frammenti
  trovava «relation does not exist» e lo scriveva nei log. Ora la tabella assente è letta per
  quello che è — niente da eliminare — mentre un errore vero continua a finire nei log.

## 0.256.69 — 2026-11-30

RILETTURA DELLA CONSEGNA DEL BACKUP DI SICUREZZA: MENO CODICE, STESSO COMPORTAMENTO.

- **Pulizia più semplice.** Le copie scadute si elencano con una sola chiamata allo storage. Il
  tetto di cinque pagine difendeva da un caso che non esiste — le copie sono una per ripristino,
  non un archivio — e la seconda pagina non arrivava mai in locale, dove `list` non pagina. Se le
  copie fossero più di cento, la pulizia successiva riparte dopo aver tolto le prime e arriva
  anche alle altre.
- **Controlli non più ripetuti.** Il riferimento si valida una volta, dove si apre: non si ripete
  prima di eliminare la copia, e non si cerca più «..» in una forma che non può contenere
  separatori. La validazione resta: è ciò che impedisce alla rotta di consegnare un file
  qualsiasi dello storage privato al posto del backup.
- **Il pulsante «Riprova il download» resta**, contro l'ipotesi di toglierlo. Copre un caso
  stretto ma reale — il download che si ferma per un errore dello storage mentre la copia è
  ancora là — ed è l'unico consumatore del margine di 24 ore: senza il pulsante quel margine non
  servirebbe a nessuno.
- **Un solo scaricamento, invece di tre copie dello stesso blocco.** Dump, backup e backup di
  sicurezza costruivano l'elemento di scaricamento con le stesse quattro righe ripetute, che
  revocavano l'indirizzo temporaneo subito dopo il click — una corsa con l'avvio del salvataggio
  che su un file grande può lasciare il browser senza niente. Ora la funzione è una
  (`scaricaBlob`) e la revoca è differita di trenta secondi.
- **Riferimento mancante.** La lettura del corpo della rotta in un'espressione sola: corpo
  assente, corpo non JSON e corpo senza `rif` finiscono tutti nello stesso 400 di prima.

## 0.256.68 — 2026-11-30

LE COPIE DEL BACKUP DI SICUREZZA NON SCARICATE SI CANCELLANO DA SOLE.

- **Che cosa restava.** Il backup di sicurezza di un ripristino viene depositato nello storage
  privato e cancellato appena il download arriva in fondo. Se il download si interrompeva o la
  pagina veniva chiusa, la copia restava lì per sempre: un file con dentro hash delle password,
  segreti TOTP e sessioni, senza scadenza e senza nessuno che se ne ricordasse.
- **Che cosa succede adesso.** Prima di scrivere una copia nuova si fa pulizia: le copie più
  vecchie di **24 ore** vengono eliminate. La pulizia vive dove nasce il file
  (`salvaBackupSicurezza`), quindi non serve un lavoro pianificato a parte e non può essere
  dimenticata: ogni ripristino la esegue. Ventiquattro ore sono il compromesso fra due esigenze —
  chi ha appena ripristinato deve poter riprovare il download, e un file con le credenziali non
  deve restare in giro per settimane.
- **Non blocca il ripristino.** Se lo storage non risponde, si scrive nei log e si procede: il
  backup che si sta generando in quel momento conta più della pulizia. `blobStore` ha imparato a
  elencare i file (`list`), che è la parte che mancava; in locale l'elenco si fa sul disco, nel
  cloud sullo storage.
- Il criterio di scadenza sta in una funzione pura (`copieScadute`) con i suoi test: è l'unica
  cosa che decide se un file con credenziali sparisce.

## 0.256.67 — 2026-11-30

IL MESSAGGIO DOPO IL RIPRISTINO DICE IL VERO SULLA SESSIONE, PERCHÉ LA CONTROLLA.

- **Che cosa diceva.** «La sessione corrente non è più valida — occorre rientrare» era una
  supposizione scritta dentro il messaggio, non una verifica. Il ripristino sostituisce la
  tabella `sessioni` con quella contenuta nel backup: se il backup è di pochi minuti prima, la
  sessione di chi opera c'è ancora e si continua a lavorare — provato: dopo il ripristino la
  rotta del dump rispondeva 200 con lo stesso cookie — mentre con un backup vecchio la sessione
  non esiste più e il login serve davvero.
- **La rotta non può chiedere la sessione.** Verificando il messaggio è emerso il rovescio della
  medaglia della 0.256.66: se il backup ripristinato è vecchio, dopo il ripristino la sessione
  non c'è più (è quella del backup), e la rotta del backup di sicurezza — protetta dalla
  sessione — rispondeva 401 proprio nel caso in cui il file conta di più, lasciando la copia
  bloccata nello storage. Al posto della sessione c'è ora un riferimento monouso: un UUID di
  128 bit nel nome del file, che vive solo nella memoria del browser che ha eseguito il
  ripristino, viaggia nel corpo della richiesta (non nella query string, che finisce nei log) e
  vale una volta sola, perché la copia è eliminata appena il flusso è arrivato in fondo.
- **Che cosa dice adesso.** Dopo il COMMIT il server cerca il token della sessione corrente nella
  tabella appena ripristinata e riporta l'esito (`sessioneValida`) insieme al resto del
  risultato. La pagina scrive «si può continuare a lavorare» oppure «occorre rientrare» in base a
  quella lettura, non a un'ipotesi. Se la verifica non è possibile — tabella assente in un backup
  vecchio, o lettura fallita — vale il caso prudente: occorre rientrare.

## 0.256.66 — 2026-11-30

IL BACKUP DI SICUREZZA DEL RIPRISTINO NON TORNA PIÙ NELLA RISPOSTA: SCENDE DALLA ROTTA.

- **Che cosa succedeva.** Prima di cancellare qualunque cosa, il ripristino salva lo stato
  corrente e lo restituiva dentro il valore di ritorno della Server Action, perché l'interfaccia
  lo scaricasse subito. È lo stato INTERO del database: più grande del backup che sta per
  sostituirlo, quindi sempre oltre i 4,5 MB che la piattaforma di hosting concede ai corpi di
  risposta. Su un database vero il ripristino andava a termine e con lui andava perduta l'unica
  via di ritorno — a schermo, ancora una volta, «An unexpected response was received from the
  server».
- **Che cosa succede adesso.** Il ripristino genera il backup chiamando direttamente
  `generaBackupCompleto()`, dentro il server, come prima: l'ordine resta quello che rende
  reversibile un errore — prima il salvataggio, poi la cancellazione, e senza salvataggio non si
  cancella nulla. Il contenuto però non torna nella risposta: viene depositato in uno storage
  privato (Vercel Blob, o la cartella dei blob nel portable e nell'edizione server) con un token
  casuale nel nome, e scende da `GET /api/backup-sicurezza` in streaming, con guardia
  Superadmin. La copia è eliminata appena il flusso arriva in fondo.
- **Se il download si interrompe** la copia resta sul server e la pagina lo dice, con un
  pulsante «Riprova il download»: il riferimento vive nello stato del componente, e finché la
  pagina è aperta la via di ritorno è recuperabile. Chiusa la pagina senza scaricarlo, il file
  resta nello storage privato finché non lo si elimina da lì.
- **La Server Action del backup sparisce.** `generaBackupCompletoAction` non aveva altri
  chiamanti — era rimasta solo per il ripristino. Toglierla significa che nel progetto non
  esiste più alcun endpoint che restituisca un backup intero nel corpo di una risposta. Il tipo
  dell'esito mostrato in pagina (`EsitoBackupInPagina`) vive ora in `src/lib/backup/formato.ts`,
  che è un modulo puro.
- **Stessa via delle altre due.** Le tre consegne del pannello — backup completo, dump dati,
  backup di sicurezza — passano ora tutte da una rotta che risponde in streaming.

## 0.256.65 — 2026-11-30

ANCHE IL DUMP DEI DATI ESCE DALLA SERVER ACTION: ROTTA IN STREAMING, STESSO TETTO EVITATO.

- **Che cosa restava indietro.** «Scarica dump dati» restituiva ancora l'intero SQL dentro il
  valore di ritorno di una Server Action: lo stesso difetto della 0.256.64. Su un database
  vero sarebbe finito allo stesso modo — la piattaforma di hosting rifiuta i corpi di
  risposta oltre 4,5 MB, la funzione lavora e la risposta viene scartata senza traccia nei
  log, e a schermo resta soltanto «An unexpected response was received from the server». Il
  dump contiene i soli INSERT di tutti gli schemi: cresce con i **dati**, non con lo schema,
  quindi la soglia la supera presto.
- **La rotta.** `POST /api/dump-dati`, guardia Superadmin come la rotta del backup, risposta
  in streaming, nome del file in `Content-Disposition` e conteggi (tabelle, righe, byte,
  nome file) nell'intestazione `X-Dump-Esito`. La vecchia `generaDumpDatiAction` è stata
  **rimossa**, non svuotata come quella del backup: non aveva altri chiamanti, e lasciarla lì
  avrebbe tenuto aperto un endpoint che restituisce il dump intero nel corpo della risposta.
- **Il generatore** sta in `src/lib/backup/dumpDati.ts`, fuori da 'use server'. L'SQL prodotto
  è lo stesso di prima, riga per riga: è cambiata solo la via per consegnarlo.
- **L'esito si legge in pagina.** I `toast` di questa schermata non si vedono: nel progetto non è
  montato alcun `<Toaster />`. Un dump rifiutato (sessione scaduta, errore del database) non
  avrebbe quindi detto nulla, e il pulsante sarebbe sembrato inerte — esattamente il guasto che
  questa consegna doveva chiudere. L'esito, conteggi del file oppure errore, compare ora sotto il
  pulsante, come già fa il backup.
- **Lo streaming diventa uno solo.** `src/lib/flussoTesto.ts` costruisce il flusso usato da
  entrambe le rotte, e taglia il testo senza spezzare le coppie di surrogati UTF-16: separate,
  sarebbero diventate caratteri di sostituzione dentro il file scaricato — un danno silenzioso
  proprio nel file che si spera di non dover mai usare.

## 0.256.64 — 2026-11-30

IL BACKUP COMPLETO ESCE DALLA RISPOSTA DELLA SERVER ACTION: ORA ARRIVA IN STREAMING.

- **Che cosa succedeva.** Premuto «Genera e scarica backup» su un database reale, la
  funzione faceva tutto il lavoro e poi la risposta veniva rifiutata: la piattaforma
  di hosting taglia i corpi di risposta sopra 4,5 MB, e la Server Action ci metteva
  dentro il file intero (in base64, circa un terzo in più). Nei log non restava
  nulla e a schermo compariva soltanto «An unexpected response was received from
  the server»: la stessa firma dei guasti del ripristino raccontati nelle voci
  0.109.x, ma sul lato opposto — allora era il corpo della RICHIESTA, ora quello
  della RISPOSTA.
- **Perché in locale non si vedeva.** Il tetto è dell'infrastruttura, non del
  codice: la demo, con 166 tabelle e 325 KB di file, scaricava il backup senza
  problemi. Su un database vero il file supera la soglia e non arriva mai.
- **Nuova rotta `/api/backup-database`, in streaming.** Genera il backup e lo
  restituisce come flusso: le risposte in streaming non hanno quel limite. La
  sessione Superadmin è verificata in testa (401/403 prima di fare qualsiasi cosa),
  la passphrase viaggia nel corpo della richiesta e mai nella query string, e i
  conteggi con l'esito del controllo d'integrità tornano in un'intestazione
  (`X-Backup-Esito`), così il file non viene letto due volte.
- **Un solo generatore.** La generazione ora sta in `src/lib/backup/completo.ts` e
  la usano sia la rotta sia la Server Action, che resta per il backup di sicurezza
  del ripristino: nessuna logica duplicata da tenere allineata.

## 0.256.63 — 2026-11-29

ANCHE LA CONSOLE DEL SUPERADMIN SOTTO I 640 PX DIVENTA UN CASSETTO.

- **La barra si apriva solo per caso, e non si apriva.** Aveva già la
  traslazione del cassetto (`-translate-x-full` sotto `md`) ma nessuno che la
  aprisse: i prop `mobileOpen`/`onMobileClose` esistevano e il layout non li
  passava, quindi da un telefono la console restava senza menu. Ora è lo stesso
  cassetto dello spazio: chiuso all'inizio, si apre dal bottone «Menu» in cima
  al contenuto, si chiude toccando fuori, con la X, con Esc o cambiando pagina
  (`FornitoreMenuSuperadmin` in `src/components/superadmin/MenuSuperadmin.tsx`).
- **Il bottone sta nel contenuto.** Come nello spazio, è una riga in flusso
  sopra la barra di stato dell'utente: su un telefono non copre né la
  navigazione né «Disconnetti».
- **Da `md` in su non cambia niente.** La barra resta fissa a sinistra, larga
  320 px (`w-20`, 80 px, se compressa), senza bottone né velo.

## 0.256.62 — 2026-11-29

IL PIANO DI RIENTRO NASCE DALLA PERCENTUALE IN USO.

- **Scrivere gli anni non riporta l’offerta al 100%.** Senza un piano di rientro
  salvato la base era la cifra offerta dalla proposta, ma quando la proposta non
  portava importi — o il lancio ricordava una percentuale sua — la base diventava
  il debito accertato: il campo «Offerta ipotizzata» passava dal 55% al 100% e le
  rate si dimensionavano sul debito intero. Ora la base è la percentuale in uso,
  applicata al dovuto dell’ente (`offertaDiPartenza` in
  `src/lib/piano/ricevente.ts`): la percentuale che si legge resta quella con cui
  il lancio è stato scritto, e il debito entra solo quando non c’è né percentuale
  né offerta.
- **Il piano torna con la stessa percentuale che l’ha fissato.** La percentuale
  del lancio è anche quella che il campo mostra finché non c’è un piano salvato:
  prima la cifra letta dalla proposta la sovrascriveva al ricaricamento della
  variante, e la decisione dell’operatore spariva.
- **La nota dell’offerta legge le stesse cifre del campo.** «Offerta del 40% dei
  245.000 € dovuti all’ente» riporta l’importo di quel 40%, non l’offerta della
  proposta che il piano non usa più.
- **La prova del caso.** In `src/lib/piano/ricevente.test.ts` il caso senza cifre
  nella proposta: il 55% di 245.000 € sono 134.750 €, restituiti in 60 rate da
  2.246 €, e non i 245.000 € del debito al 100%.

## 0.256.61 — 2026-11-28

SOTTO I 640 PX IL MENU DELLO SPAZIO DIVENTA UN CASSETTO.

- **La barra laterale non mangia più lo schermo.** Era larga 256 px e fissa: a
  390 px restavano al contenuto una settantina di pixel, e ogni pagina — la
  card del lancio compresa — andava a una parola per riga. Sotto `md` la barra
  è ora un cassetto chiuso all'inizio, che si apre dal bottone «Menu» in cima al
  contenuto e si chiude toccando fuori, con la X, con Esc o cambiando pagina;
  da `md` in su resta la barra fissa di sempre, senza bottone.
- **Il bottone sta nel contenuto, non sopra.** È una riga in flusso con il nome
  dello spazio: così non copre la barra di stato con utente, data e
  «Disconnetti», che su un telefono non ci sta accanto a nulla.
- **Il respiro del contenuto si stringe solo sul telefono.** Il pannello passa
  da `p-4` a `p-6` da `md` in su: sopra la resa è quella di prima.

Ne beneficiano tutte le pagine del pannello di spazio — Dashboard, Parametri di
Spazio, Utenti, Verifica amministrativa, Verifica contabile, Studi di settore,
Verifica azienda, Iconografie, Scenari (e le schede azienda, scenario, proposta,
simulazione), Normativa — perché condividono questo layout. Superadmin ha la sua
barra e resta com'è.

## 0.256.60 — 2026-11-28

RILETTURA DELLE CONSEGNE 0.256.55–0.256.57: MENO CASI, MENO DUPLICAZIONI.

Comportamento invariato: cambiano solo i modi di dire le stesse cose.

- **Un solo modo di costruire il piano dagli anni.** `pianoRientroDaAnni` in
  `src/lib/piano/ricevente.ts` decide che 0 anni è l’unica soluzione e quando
  l’offerta non c’è: la card lo usava due volte con lo stesso oggetto scritto a
  mano (`carica` e `impostaAnniRientro`), e il ramo «offerta assente» era
  ripetuto in entrambe le copie.
- **L’anteprima non si porta dietro l’orizzonte.** Le rate del piano dicono già
  su quanti anni sono distese (`anni`): `anteprimaRate` non riceve più
  l’orizzonte, quindi non può disegnare un numero diverso da quello su cui ha
  calcolato le rate. Il caso «unica soluzione» si riconosce dalla rata mensile
  (mai null altrimenti) invece che da due condizioni affiancate, e l’importo
  fuori dal piano esce dai totali già arrotondati.
- **L’avviso sugli anni tagliati cita l’orizzonte.** Il taglio è sempre
  all’orizzonte (lo fa `lancioPianoValido`), quindi `avvisoAnniRidotti` non
  riceve più anche il lancio salvato per ripetere lo stesso numero.
- **Il riparto ente/AdR si calcola in un passaggio.** Un solo tetto, quello
  sulla quota a ruolo, in `ripartoDebitoDelPiano`; l’offerta di partenza perde
  le difese dai numeri non finiti che non possono arrivare dal server.

## 0.256.59 — 2026-11-28

A 640 PX LE ETICHETTE NON SPOSTANO PIÙ I CAMPI.

- **Le quattro scelte del lancio restano allineate.** Nella fascia 640–767 la
  griglia passa a due colonne da ~130 px: «Restituzione del debito (anni)» e
  «Procedura da sostenere» vanno a capo su due righe, «Offerta ipotizzata (%)»
  e «Impostazione» no, e i campi della stessa riga finivano a quote diverse.
  Lì l’etichetta riserva due righe (`min-h-[2lh]`) e il testo resta appeso al
  campo, così i quattro campi partono alla stessa quota qualunque sia la
  lunghezza del nome.
- **Sopra i 768 px non cambia niente.** A una riga sola l’etichetta occupa
  esattamente una riga come prima, e a colonna singola la regola non si applica.

## 0.256.58 — 2026-11-28

GLI ANNI DI RESTITUZIONE NON RIPORTANO L’OFFERTA AL 100%.

- **Il piano di rientro parte dall’offerta in uso.** Scrivendo gli anni nel lancio
  senza un piano di rientro salvato, la card ricostruiva l’offerta sul debito
  intero: il campo «Offerta ipotizzata» passava dal 55% della proposta a 100, la
  percentuale spariva e le rate si dimensionavano sul debito pieno. Ora la base
  sono le cifre già offerte (`offertaDiPartenza` in
  `src/lib/piano/ricevente.ts`); il debito accertato resta la base solo quando la
  proposta non porta importi, così il piano non resta senza rate.
- **Lo stesso per i lanci già salvati.** La variante che torna con gli anni ma
  senza un piano di rientro si ricostruisce dalla stessa offerta, non dal debito:
  ricaricare il piano non cambia la percentuale.

## 0.256.57 — 2026-11-28

GLI ANNI TAGLIATI ALL’ORIZZONTE SI DICONO A CHI LI HA SCRITTI.

- **Il taglio non è più silenzioso.** Salvando il lancio, `lancioPianoValido`
  riporta gli anni dentro l’orizzonte della variante: prima il pannello ricaricava
  il piano e mostrava gli anni nuovi come se fossero quelli scritti. Ora
  `avvisoAnniRidotti` (`src/lib/piano/contestoContabile.ts`) compone la frase —
  «Gli anni di restituzione chiesti nel lancio (8) superano l’orizzonte del piano
  di 5 anni: il lancio è stato salvato con 5 anni, gli stessi della tabella.» —
  `salvaPianoSviluppoAction` la restituisce e la card del lancio la mostra sotto
  il campo, in ambra, finché non si torna a toccare gli anni.
- **La stessa nota dell’elaborazione.** È il gemello del testo che
  `elaboraPianoConAiAction` mette nella nota della variante quando è l’AI a
  superare l’orizzonte: stesso fatto, stesso tono, così il taglio si legge allo
  stesso modo da qualunque parte arrivi il numero.

## 0.256.56 — 2026-11-28

IL RIPARTO ENTE/ADR SI LEGGE DOVE SI SCRIVE, E UNA PROVA LO SEGUE FINO AL PROMPT.

- **La colonna esiste davvero.** `crediti_agente` è nel DDL dei tenant
  (`assicuraTabellaDebitoEnteMemorizzato`), nell’INSERT di `memorizzaDebitoEnte` e
  nelle letture: il nome usato era giusto. Il rischio era un altro, ed è chiuso:
  una query in stringa con il `catch` che restituisce zero righe non dice nulla
  quando la colonna non c’è.
- **La lettura sta in un punto solo.** L’azione del piano legge il debito
  memorizzato con `leggiRipartoDebitoMemorizzato`
  (`src/lib/debitiEnte/memorizzaDebitoEnte.ts`), che riusa
  `leggiDebitoEnteMemorizzato`: colonna e tetto della quota a ruolo non sono più
  copiati dentro `pianoSviluppo`. Il riparto che entra nel contesto si costruisce
  con `ripartoDebitoDelPiano` (`src/lib/piano/elaborazioneAi.ts`), la stessa
  funzione che usa la card del lancio.
- **Una prova dal database fino al prompt.** `ripartoDebitoMemorizzato.test.ts`
  crea la tabella con il DDL vero della provvigione, scrive la riga con
  `memorizzaDebitoEnte` (150.000 all’ente, 44.712 all’AdR), la rilegge con la
  funzione che usa l’azione e chiede al contesto la riga «DI CHI È IL DEBITO».
  Se la colonna cambia nome, la prova si rompe: il type-check non la vedrebbe.

## 0.256.55 — 2026-11-28

L’ANTEPRIMA DELLE RATE LEGGE LE RATE DELLA TABELLA.

- **La card del lancio non divide più il debito per i mesi.** La riga sotto gli anni
  diceva «Restituzione di X in N anni: N×12 rate da Y», con Y pari al debito accertato
  diviso i mesi: ignorava l’anticipo e il piano di rientro, e poteva annunciare una
  rata che la tabella sotto non mostrava. Ora legge le rate che il pannello calcola
  davvero — le stesse dell’orizzonte, ente e altri creditori, anticipo compreso — e la
  rata mensile esce dalla stessa divisione che riempie gli anni (`rateDaPianoRientro`
  in `src/lib/piano/ricevente.ts`).
- **Quando i conti non tornano lo dice.** Se il piano ammortizza in un numero di mesi
  diverso dagli anni scritti, se le rate restituiscono meno del debito dovuto o se
  l’ammortamento esce dall’orizzonte, la card aggiunge la riga in ambra che spiega la
  differenza, invece di affiancare due cifre diverse (`anteprimaRate`).

## 0.256.54 — 2026-11-28

LA QUOTA SI PAGA SOLO SE IL LAVORO SI FA, E IL PIANO SA A CHI DEVE I SOLDI.

Otto punti rimasti aperti nelle consegne del piano, chiusi insieme perché
riguardano la stessa catena: il lancio della simulazione, il tetto d’uso
dell’AI e il riparto del debito fra ente e Agente della Riscossione.

- **Un tentativo rifiutato non consuma quota.** Il contatore sale prima del
  controllo, e chi era già al tetto lo faceva salire ancora a ogni clic: dopo
  dieci clic il tetto orario era più lontano di quando si era cominciato. Ora il
  tentativo negato si toglie dai contatori — utente e spazio — nella stessa
  chiamata che lo rifiuta.
- **Una chiamata che non arriva al modello si rimborsa.** Chiave revocata,
  credito esaurito, rete assente: la richiesta era partita, il lavoro no. Nuova
  `rimborsaQuotaAi` in `limiteAi.ts`, usata dall’elaborazione del piano (anche a
  metà dei tre giri della ricerca web), dalla lettura della soluzione verde e
  dall’estrazione dell’anagrafica dalla visura.
- **Anche la lettura della soluzione ha il suo tetto.** `commentaSoluzionePianoAction`
  partiva con la sola sessione e non contava le chiamate, pur essendo una
  chiamata al modello a pagamento: ora consuma la quota delle elaborazioni del
  piano, con gli stessi contatori e gli stessi messaggi.
- **Il piano sa che una parte del debito è dell’AdR.** La verifica memorizza il
  debito accertato insieme alla quota già affidata all’Agente della Riscossione,
  ma l’elaborazione riceveva solo le rate: l’analisi vedeva un creditore solo.
  Ora il riparto (`ripartoDebito`, letto da `crediti_agente`) entra nel contesto
  e nel prompt: «all’ente 150.000, all’AdR 44.712 — due crediti distinti, le
  rate devono coprirli entrambi». Senza una cifra memorizzata la riga non si
  scrive: le posizioni dell’ente non distinguono le due destinazioni.
- **Il lancio entra nei documenti.** Brogliaccio e Relazione leggevano il piano
  senza le scelte che lo governano. La sintesi del piano porta ora una riga
  «LANCIO DELLA SIMULAZIONE» con procedura, offerta, anni di restituzione e
  impostazione, con le stesse parole del pannello (`testoLancio`).
- **La card del lancio mostra i numeri che produce.** Sotto i quattro campi,
  quando gli anni sono scritti, si legge che cosa diventano: «Restituzione di
  194.712 € in 5 anni: 60 rate da 3.245 €, su un piano di 5 anni». Prima la
  cifra stava solo nella tabella, più sotto.
- **Anni e orizzonte dicono la stessa cosa.** Il lancio si salvava con il tetto
  di sistema (dieci anni) e non con l’orizzonte della variante: ora si valida
  con l’orizzonte del piano che lo contiene, così una variante non promette una
  restituzione più lunga del piano che la mostra.
- **I log delle prove locali restano fuori dal repository.** `.gitignore` copre
  `/.demo-*.log` e `/.build-*.log`: sono rumore di macchina, non lavoro, e
  finivano tra i file non tracciati a ogni giro.
- **Test.** Quattro casi nuovi: il rifiuto che non consuma e il rimborso che
  restituisce la chiamata (`limiteAi.test.ts`), il rimborso quando il modello non
  risponde (`pianoSviluppo.quota.test.ts`), gli anni dentro l’orizzonte
  (`contestoContabile.test.ts`), il riparto ente/AdR nel prompt
  (`elaborazioneAi.test.ts`).

## 0.256.53 — 2026-11-27

IL LANCIO DELLA SIMULAZIONE SI DEFINISCE IN UN PUNTO SOLO.

La card della 0.256.51 ripeteva la stessa stringa su quattro campi: riga,
etichetta e campo. Una modifica alla resa andava ripetuta a mano quattro volte,
e tre erano destinate a divergere. A schermo non cambia niente.

- **Quattro costanti al posto di quattro copie.** Riga (`CLASSE_RIGA_LANCIO`),
  etichetta, campo e nota della card stanno sopra il componente, una volta sola;
  i campi le compongono, con `tabular-nums` per i due numeri.
- **Il fuoco è dei campi che si toccano.** L’anello viola è in una classe a
  parte: la procedura già scelta, che è un riquadro di sola lettura, non se lo
  porta dietro.
- **Due classi morte tolte dalle note.** «0 = unica soluzione» e «È quella dello
  scenario» dichiaravano `font-normal normal-case` contro un maiuscolo e un
  grassetto che stavano sull’etichetta sorella, non su di loro: non facevano
  niente e non fanno più niente.

## 0.256.52 — 2026-11-27

LE ALTRE RIGHE DI CAMPI DEL PIANO STANNO SULLA LINEA DEL LANCIO.

Il riallineamento della card del lancio valeva per una card sola. Nel resto del
pannello restavano due righe con lo stesso difetto: il campo appeso al testo e
largo una misura fissa, così i controlli cominciavano a quote diverse e i numeri
non si incolonnarono mai.

- **Le leve di questa simulazione.** Il sì/no stava centrato sulla riga mentre la
  misura pendeva da una didascalia che le abbassava il campo: due controlli
  della stessa riga a due altezze diverse. Ora ognuno ha la sua etichetta in cima
  — «nel piano», «misura (%)» — e il campo largo quanto la colonna, con lo stesso
  anello viola dei campi del lancio.
- **Il piano di rientro (passo 3).** Gli importi erano larghi 112 pixel e le
  misure 64, appesi al testo sulla stessa riga: il totale, il «di cui all’ente»,
  i mesi e la quota pagata subito cominciavano ognuno dove finiva la propria
  etichetta. Ora l’etichetta sta sopra e il campo prende tutta la larghezza
  della card, con l’unità nell’etichetta (€, mesi, %).
- **Le verifiche dell’ente non avevano niente da raddrizzare.** Le sue righe
  sono etichette e importi allineati a destra: nessun campo, nessuna fila da
  sistemare.

## 0.256.51 — 2026-11-27

IL LANCIO DELLA SIMULAZIONE STA SU QUATTRO COLONNE ALLINEATE.

Le quattro scelte del lancio — procedura, offerta, anni, impostazione — erano
messe in fila con `items-end`: campi larghi 128 pixel appoggiati in basso, e le
etichette a quote diverse perché ognuna aveva un’altezza sua. Ne usciva una
scalinata: la percentuale, stretta, sotto un’etichetta più larga di lei; gli
anni con la nota «0 = unica soluzione» che spingeva il campo più in alto degli
altri.

- **Una griglia invece di una fila.** Quattro colonne uguali da `xl`, due da
  `sm`, una sul telefono, con etichetta in cima e campo sotto: le etichette
  partono dalla stessa riga e i campi pure.
- **Il campo prende la larghezza della colonna.** Niente più `w-32`: la
  percentuale e gli anni si scrivono in un campo largo quanto la colonna, e i
  numeri sono `tabular-nums`, così si incolonnano.
- **Le note non spostano più i campi.** «0 = unica soluzione» e «è quella dello
  scenario» stanno sotto il proprio campo, come didascalia, e non alzano o
  abbassano la riga dei controlli.
- **La procedura bloccata si legge come un campo, non come un testo.** Quando lo
  scenario ha già scelto la procedura, il valore sta in un riquadro grigio
  identico agli altri campi, con la nota sotto: la riga resta allineata anche
  nel caso in cui non c’è niente da scegliere.
- **Il fuoco si vede.** I campi hanno un anello viola tenue quando sono attivi,
  coerente con il pulsante dell’elaborazione che sta nella stessa card.

## 0.256.50 — 2026-11-27

IL DEBITO CHE ENTRA NEL PIANO DICE QUANTO VA ALL’ENTE E QUANTO ALL’ADR.

Al passo 1 la card delle verifiche diceva una cifra sola — «1 verifica caricata —
194.712 €» — e chi scriveva le rate la leggeva come se andasse tutta all’ente.
Dentro quella cifra, però, ci sono due crediti che si restituiscono a due
soggetti diversi: quello dell’ente e quello già affidato all’Agente della
Riscossione, dove giacciono le posizioni a ruolo. Il piano le copre entrambe, e
ora lo dice prima che si scrivano le rate.

- **Due righe sotto la cifra del piano.** Nel riquadro «Di cui: quello che entra
  nel piano — 194.712 €» compaiono «Rimborso diretto all’ente» e «Rimborso
  all’AdR (Agente della Riscossione) — debiti già a ruolo». Sotto, una riga che
  spiega il caso: due incassi distinti se c’è una quota a ruolo, altrimenti che
  il debito si restituisce tutto all’ente.
- **La quota a ruolo non si stima.** È `creditiAgente`, che lo snapshot del
  debito ricava dalle sezioni della certificazione intestate all’Agente; la
  differenza con il totale è quello che si rimborsa direttamente all’ente. Se la
  quota a ruolo supera il totale — un dato incoerente — va tutta all’AdR e
  all’ente restano zero euro: nessuna cifra negativa in schermo.
- **La cifra del piano non è la somma dell’elenco, e il riquadro lo dice.** Il
  piano parte dal debito certo accertato dalla verifica, non dalla somma delle
  posizioni mostrate: sospese, non determinate e doppie restano fuori. Quando le
  due cifre non coincidono (scarto di almeno 50 centesimi) il riquadro lo
  dichiara, così nessuno cerca l’errore in un totale che i due conti fanno
  diverso per costruzione.
- **Finché la verifica non è chiusa il riparto si legge lo stesso.** Se la cifra
  memorizzata non viene ancora dalla certificazione, il riparto si calcola sulle
  posizioni correnti con `snapshotDebitoEnte`, cioè lo stesso conto che la
  chiusura memorizzerà. Il riquadro resta spento quando in elenco non c’è una
  certificazione dei debiti: le posizioni del triage e quelle dell’ente non
  distinguono le due destinazioni, e ripartirle sarebbe inventare.
- **La lettura in più non costa un giro al database.** Il debito memorizzato si
  legge insieme alle altre due letture del passo 1, con `Promise.all`.

Coperto da tre casi in `verificheEnte.test.ts`: riparto normale, cifra diversa
dall’elenco, quota a ruolo più grande del totale.

## 0.256.49 — 2026-11-27

IL PULSANTE DELL’ELABORAZIONE ORA HA UN TETTO D’USO E DICE QUANDO È FINITO.

L’elaborazione del piano con l’AI era l’ultima funzione a consumo che partiva con
la sola sessione e non contava le chiamate: un clic sul pulsante viola e il
modello più caro della piattaforma (contesto lungo, fino a sei ricerche web,
seimila token di risposta) rispondeva senza che nessuno tenesse il conto. Ora
conta anche lei, come le visure e i riscontri.

- **Quante volte si può, e dove si cambia.** Dieci elaborazioni all’ora per
  utente e sessanta al giorno per spazio, con contatori propri (non si sommano a
  quelli delle visure). I numeri si cambiano senza toccare il codice, con
  `AI_PIANI_PER_UTENTE_ORA` e `AI_PIANI_PER_SPAZIO_GIORNO`.
- **Il conto si paga solo se si arriva davvero al modello.** Il controllo sta
  dopo i rifiuti gratuiti — scenario bloccato, variante «elaborazione-ai» già
  progetto del piano, contesto incompleto — e accanto a quello della chiave:
  chi sbaglia un input, o lavora su un server senza `ANTHROPIC_API_KEY`, non
  consuma una delle sue dieci. Il problema che legge resta quello vero.
- **A quota finita l’avviso si legge sotto il pulsante, senza scorrere.** La
  riga ambra compare subito sotto «L’AI imposta manopole e scelte» e riporta il
  messaggio del server: «Limite di 10 elaborazioni del piano all’ora raggiunto.
  Riprova più tardi: il piano in schermo resta quello salvato.» Se è finito il
  tetto giornaliero dello spazio dice «Limite giornaliero di 60 elaborazioni del
  piano per questo spazio raggiunto», con lo stesso consiglio. I numeri nel
  testo sono quelli in vigore, non una frase scritta a mano.
- **Non cambia nient’altro.** Nessuna elaborazione parte, nessun credito si
  spende, e le ipotesi, le manopole e le varianti salvate restano sullo schermo
  esattamente com’erano: l’avviso è l’unica cosa che cambia.
- **Se il contatore non risponde, il lavoro non si ferma.** Come per le visure,
  un errore del database lascia passare la chiamata: il tetto serve a difendersi
  dai costi, non a impedire di lavorare.

## 0.256.48 — 2026-11-27

LA RICERCA DEL PIANO SI LEGGE IN UN PUNTO SOLO.

Nessun cambio di comportamento: i casi misurati nella 0.256.46 (3 mosse invece
di 12, 4 invece di 19, 8 invece di 30, stessi vincoli aperti) restano quelli.

- **La scelta della manopola era scritta due volte.** I due giri della ricerca —
  il passo piccolo, e lo scatto ampio quando nessuna manopola si muove per un
  guadagno visibile — avevano lo stesso corpo, e `prova` ricostruiva a mano il
  contesto che `manopole` costruiva già. Ora c’è un `migliore(...)` solo, un
  `resaDi(...)` solo e un tipo `StatoManopola` dichiarato una volta: la scelta si
  legge in una riga (`migliore(false) ?? migliore(true)`).
- **Un tentativo non si spende più quando il piano è già chiuso.** Se il primo
  scatto chiudeva i vincoli, il motore provava comunque lo scatto successivo per
  scoprire che non rendeva. L’estensione ora parte solo con i vincoli ancora
  aperti: il conteggio dei piani calcolati può calare di uno in quel caso limite.
- **`volte` non lo leggeva nessuno.** Il campo dei passi raggruppati, rimasto dal
  vecchio elenco «in N passaggi» della 0.256.45, è sparito insieme al conteggio.
- **Niente doppio calcolo su anni e offerta.** `anniFissati` veniva chiamato tre
  volte nella stessa espressione del contesto, e `etichettaPiano` aveva due rami
  consecutivi per la variante dell’analisi.

## 0.256.47 — 2026-11-26

LA PRIMA ELABORAZIONE VERA SI PUÒ LEGGERE FINO IN FONDO.

- **Chiave AI assente o errata: il pannello lo dice in italiano.** L’elaborazione del piano
  restituiva il messaggio grezzo del fornitore quando la chiave mancava, era revocata o il
  credito era esaurito. Ora passa da `messaggioChiaveAiMancante` e da `erroreServizioEsterno`,
  come le altre funzioni AI: si legge che cosa manca e dove si mette (nella demo locale
  `.env.local`, nell’edizione portable `apikey.txt`).
- **La traccia della ricerca non sparisce quando non gira nessuna manopola.** Se le ipotesi
  dell’analisi chiudevano già i vincoli, il pannello nascondeva anche il conteggio dei piani
  calcolati. Ora la ricerca si mostra sempre: manopole girate (o «nessuna manopola girata»),
  piani calcolati e, se ce ne sono, vincoli restano aperti.

---

## 0.256.46 — 2026-11-26

LA RICERCA ALLUNGA IL PASSO SULLA MANOPOLA CHE RENDE DI PIÙ.

- **Non più uno scatto uguale per tutte, un giro alla volta.** A ogni mossa il motore misura il
  ritorno del primo scatto di ogni manopola, sceglie quella che rende di più per unità di percorso
  speso e allunga il passo solo su quella, finché il rendimento tiene. Sulle stesse prove: 3 mosse
  invece di 12, 4 invece di 19, 8 invece di 30 — e gli stessi vincoli aperti di prima, mai uno in
  più.
- **L’ultimo scatto è rifinito.** Fra il passo che non chiudeva e quello che chiude il motore
  cerca il più corto che basta (crescita +9,6% invece di +10% arrotondato al passo fisso): i
  ricavi si alzano solo di quel tanto, e la distanza dal punto di partenza scende (9,6 contro
  12,0 nella prova con 150.000 € di rate).
- **La scelta guarda il rendimento, non l’ordine.** Le leve costano una frazione di punto di
  crescita e vengono prima quando rendono di più: la prima mossa non è più «sempre la crescita
  dei ricavi». Restano invariati il tetto di tentativi, la ricerca deterministica e la regola dei
  ricavi fermi solo con un vincolo documentato.

## 0.256.45 — 2026-11-26

LA RICERCA SI RACCONTA IN UNA RIGA PER MANOPOLA.

- **La nota dell’elaborazione non elenca più gli scatti.** Una manopola, una riga: «Crescita dei
  ricavi in ogni anno: +2% → +8%». Spariscono «in N passaggi» e l’elenco delle mosse in fila;
  restano il numero dei piani calcolati e l’esito in una riga.
- **I vincoli si dicono una volta, e solo se qualcuno resta aperto.** Quando il piano sta in
  piede la nota non ripete i vincoli chiusi; quando non sta in piede li elenca in fondo, da soli,
  invece di ripeterli per ogni manopola che li stava chiudendo.
- **Nel pannello la traccia è la stessa.** La riga «Motore: restava aperto: …» sotto ogni
  manopola è sparita: la manopola mostra da quale valore a quale è arrivata, e il riquadro dei
  vincoli aperti resta l’unico posto dove il dettaglio serve.

## 0.256.44 — 2026-11-26

IL LANCIO VIENE PRIMA DEL PIANO, E I SUOI NUMERI CONTANO.

- **Il lancio della simulazione ha un riquadro suo, prima del piano.** Procedura, offerta,
  anni di restituzione e impostazione stavano in coda alle leve, sotto il piano che dovevano
  guidare. Ora sono una card a sé, subito sopra «Piano di sviluppo»; le leve — che cosa
  l’azienda mette in gioco — restano sotto l’analisi del piano, e i testi che rimandavano
  all’una o all’altra posizione dicono quella vera.
- **L’offerta è una percentuale vera, non una nota.** Il campo mostra la percentuale che la
  proposta applica al dovuto dell’ente (`offerta.ente / dovuto.ente`, arrotondata) e dice a
  quanto ammonta: scriverla cambia la cifra offerta e quindi le rate del piano di rientro.
  Il server porta `dovuto` (ente e altri) accanto a `offerto`, così la percentuale si calcola
  dai dati e non si inventa.
- **0 anni = un’unica soluzione.** Il campo ammette lo 0: il piano di rientro passa a `UNICA`
  (tutto nel primo anno), `lancioPianoValido` non lo riporta più a 1 e il testo del lancio dice
  «in un’unica soluzione». `testoAnniRientro` è l’unico modo in cui gli anni si leggono nel
  pannello e nel riquadro dei parametri.
- **Gli anni e l’offerta scritti sono decisioni, non proposte.** L’elaborazione riceve
  `anniFissi` e `offertaFissa` e li impone al lancio salvato: il prompt non li chiede più e
  l’esempio di risposta non li contiene. Restano liberi solo quando il campo è vuoto, e allora
  è l’impostazione a governare l’orizzonte: prudente diluisce la restituzione, favorevole la
  stringe, neutra segue i dati — regola dichiarata nel prompt, senza soglie inventate.
- **L’elaborazione parte dalle rate del piano in schermo.** Mandava `dati.rate` (quelle della
  proposta) mentre il pannello calcolava su `pianoRientro`: l’AI vedeva un debito diverso da
  quello che l’operatore stava guardando.

## 0.256.43 — 2026-11-26

REVISIONE DELLA 0.256.41: UN SOLO NOME PER LA VARIANTE DELL’ANALISI.

- **I ricavi del piano dell’azienda si leggono in euro.** Il riquadro dei parametri sceglieva
  l’unità dalla riga: con il piano dell’azienda rettificato i ricavi sono importi assoluti e si
  leggevano come «+1.016.000%». Ora l’unità la decide il tipo dell’ipotesi e l’aliquota resta
  l’unica riga sempre in percentuale.
- **Un solo modo di dire «variante dell’analisi».** Il pannello la riconosceva con un prefisso,
  il confronto con un altro, la sintesi contando la seconda riga della nota. Ora
  `eVarianteDellAnalisi` e `nomeVariantePiano` stanno in `variantiPiano.ts`, e le versioni messe
  da parte si distinguono con il loro numero («Piano AI messo da parte (2)») nel confronto e
  nella scelta del piano della valutazione.
- **Ricavi fermi solo con un vincolo documentato.** L’azione passava alla ricerca anche i
  vincoli aperti del piano in schermo: una cassa negativa poteva congelare i ricavi, che invece
  vanno alzati. Il pannello manda ora `vincoliDocumentati` a parte — la sola verifica contabile —
  e la ricerca distingue i vincoli da chiudere da quelli che giustificano un piano fermo. Il
  testo del piano fermo non dice più «le manopole sono a zero» (non è detto) e non rimanda a
  note che non contengono il vincolo.
- **La sintesi dell’analisi si trova per etichetta.** La sintesi del piano leggeva la seconda
  riga della nota e la presentava come «impostazione dichiarata» — era la riga sulle leve. Ora
  la nota marca «Sintesi dell’analisi: » e la sintesi cerca quella riga.
- **Meno casi finti.** L’archivio non ripiega più su un nome col timestamp: nel limite dei 30
  caratteri ci stanno 999 nomi e, se sono presi, l’elaborazione si ferma con un messaggio invece
  di inventare un nome. Il costo del personale esce dai parametri dell’analisi (non è una
  manopola e non può essere un’ipotesi salvata) e `chiaviValide` in `scelteValutazione` era una
  condizione sempre vera.

## 0.256.42 — 2026-11-26

IL MOTORE CERCA IL PIANO, NON LO PROPONE IN UN COLPO SOLO.

- **La ricerca gira davvero le manopole.** Dopo la risposta dell’analisi il server chiama
  `cercaPiano` (`src/lib/piano/ricercaPiano.ts`): a piccoli passi alza la crescita dei ricavi,
  taglia la crescita dei costi, accende e rinforza le leve, spegne la tecnologia che non produce
  cassa nei primi anni, e ricalcola il piano a ogni tentativo finché le rate sono coperte, la cassa
  resta positiva e il patrimonio non si erode. Si ferma appena i vincoli si chiudono, non al tetto
  dello spazio; deterministico, senza chiamate all’AI e con un tetto dichiarato di tentativi.
- **I ricavi non restano fermi senza un vincolo.** Un piano che ripete l’ultimo bilancio per tutti
  gli anni è un vincolo aperto, non un’ipotesi prudente: la ricerca lo alza. Restano fermi solo
  quando un vincolo documentato (contabilità, procedure, note integrative) lo impone.
- **La traccia delle mosse.** Ogni manopola girata lascia un passo con il valore di partenza,
  quello di arrivo e il vincolo che stava chiudendo; il pannello mostra «Le manopole che il motore
  ha girato», quanti piani ha calcolato e che cosa resta aperto. La ricerca si salva nella nuova
  colonna `ricerca` della variante e la nota dell’elaborazione la racconta.
- **Un piano che non arriva lo dice.** Se le manopole ammesse non chiudono i vincoli, i vincoli
  aperti restano scritti accanto al piano, invece di essere coperti da numeri gonfiati.

## 0.256.41 — 2026-11-26

IL PIANO DELL’ANALISI DICE CON CHE PARAMETRI È NATO.

- **Niente numeri da inventare.** A manopole a zero il riquadro non chiede più all’operatore di
  «rifare le ipotesi»: dice che quel piano ripete l’ultimo bilancio e che l’azione è l’elaborazione
  dell’analisi, che fissa crescita, costi e margini con i bilanci, il settore e il contesto. Se il
  piano fermo è invece quello dell’analisi, la scelta è sua e la motivazione sta accanto alle righe.
- **I parametri che l’analisi ha usato.** Sotto le manopole, la variante dell’analisi mostra le
  ipotesi salvate anno per anno con la loro motivazione, il riferimento di settore e il lancio
  (procedura, offerta, anni, impostazione): cambiarli è a rischio dell’operatore, perché il piano
  non è più quello scelto dall’analisi.
- **La variante precedente si mette da parte.** Una nuova elaborazione non riscrive più
  «elaborazione-ai»: quella riga diventa «elaborazione-ai-archiviata-N» e resta confrontabile,
  mentre la nuova elaborazione scrive la sua. L’archiviazione avviene solo a risposta riuscita.

## 0.256.40 — 2026-11-26

IL PROMPT NON CHIEDE I CAMPI DEL LANCIO GIÀ FISSATI.

- **Procedura e impostazione.** Quando lo scenario ha già una procedura e l’operatore una
  impostazione, il prompt non le chiede più all’AI e l’esempio JSON non le contiene: il server
  conserva quelle scelte e scarterebbe le altre.
- **Anni di rientro.** Il prompt dice che `anniRientro` deve essere almeno il minimo dello
  scenario, così l’AI non propone un valore che il server alza.
- **Test.** Coperti sia il ramo con rettifiche sia quello con le manopole, con e senza campi
  fissati.

## 0.256.39 — 2026-11-26

IL PROMPT NON CHIEDE PIÙ LE LEVE GIÀ DECISE.

- **Niente leve nella risposta.** Quando l’operatore ha già cambiato le leve, il contesto non
  ripete più «LEVE CHIESTE AL LANCIO» e la sezione delle scelte dice che non fanno parte della
  risposta: l’analisi decide solo il lancio e il modello JSON non contiene `leve`.
- **Test aggiornato.** Il prompt con leve modificate non contiene più l’elenco delle leve, il campo
  `leve` né il contesto che le riproponeva.

## 0.256.38 — 2026-11-26

PERSONALE E RICAVI NUOVI NELLO STESSO CONTO.

- **Riga del personale coerente col totale.** Quando Personale e una leva sui ricavi sono accese
  insieme, il personale delle nuove linee entra nella base del taglio: «di cui costo del personale»
  comprende anche quella quota e la differenza con i costi operativi resta il costo non-personale.
- **Prompt senza le leve già decise.** Se l’operatore ha toccato le leve, l’analisi non riceve più
  l’elenco delle leve né il campo `leve` nel modello di risposta: decide solo il lancio; il server
  conserva le scelte del pannello.

## 0.256.37 — 2026-11-26

LE IPOTESI E LE LEVE DICONO LA STESSA COSA.

- **Personale coerente col percorso.** La leva dei tagli parte dalla quota storica applicata ai
  costi del percorso scritto, non dal solo costo dell’ultimo bilancio: se le ipotesi muovono i
  costi, la riga del personale si muove con loro e il risparmio resta dentro l’EBITDA.
- **Incidenza storica, non del primo anno.** I ricavi nuovi di produzione, mercati e clientela
  portano costi e crediti con l’incidenza del bilancio, come dichiarato nel prompt, anche quando il
  primo anno del piano ha già ipotesi diverse.
- **Solo le righe toccate.** Il modulo riscrive soltanto ricavi, costi, crediti o investimenti che
  una leva accesa modifica; le altre ipotesi restano nella forma scritta (percentuale o assoluta),
  senza arrotondamenti o riscritture inutili.
- **Una leva allo 0% è spenta.** Non viene contata, non entra nel prompt e non produce una nota sui
  costi; il pannello la spegne quando la misura arriva a zero.
- **Meno casi nel modulo.** Rimossi i campi degli effetti non letti dall’interfaccia, il ritorno
  duplicato delle ipotesi e gli export `ETICHETTA_LEVA`/`misuraSuggerita`, sostituiti dai dati già
  presenti in `LEVE`.
- **Un solo punto di calcolo resta quello della 0.256.36.** Pagina, confronto, sintesi e ricerca
  della soluzione verde continuano a passare da `calcolaPianoConLeve`.

## 0.256.36 — 2026-11-26

LE LEVE ENTRANO NEL CALCOLO IN UN SOLO PUNTO.

- **Un solo punto di applicazione.** Nuova `calcolaPianoConLeve` in
  `src/lib/piano/levePiano.ts`: applica le leve una volta alle ipotesi scritte e
  restituisce insieme il piano, le ipotesi che lo producono e gli effetti. Pagina,
  confronto tra i piani, autoverifica, sintesi per i documenti e ricerca della
  soluzione verde passano tutti da qui.
- **Stessi numeri in ogni vista.** La variante corrente nel confronto usa le leve vive
  del pannello, le altre quelle salvate: lo stesso piano non mostra più numeri diversi
  tra la scheda e la tabella riassuntiva.
- **Piano di sistema con le stesse leve.** La colonna «piano di sistema» applica le leve
  della variante; il riferimento di settore resta senza, perché è il metro con cui si
  misura il piano.
- **Niente doppio conteggio.** La ricerca della soluzione verde e il ritorno allo stato
  del pannello partono dalle ipotesi scritte, non da quelle già riscritte dalle leve.

## 0.256.35 — 2026-11-26

LA SIMULAZIONE DELL’AI COSTRUISCE IL PIANO, NON LO RIMANDA.

- **Il conto economico torna intero.** La tabella del piano mostra valore della produzione,
  ricavi, costi della produzione, costo del personale, EBITDA, EBIT, oneri finanziari,
  risultato, rate, flusso di gestione, cassa, patrimonio e debiti. Il costo del personale
  arriva dal bilancio (o dalla quota storica dei costi operativi) e resta dentro i costi:
  se un’ipotesi dice di ridurlo, la riduzione si vede nella riga e nell’EBITDA.
- **Le leve diventano numeri.** Nuovo modulo puro `src/lib/piano/levePiano.ts`: il personale
  riduce il costo del personale, la tecnologia investe una percentuale dei ricavi e
  ammortizza in cinque anni, produzione, mercati e clientela aggiungono ricavi nuovi a
  regime entro la rampa, con costi e crediti nell’incidenza storica del bilancio. Le leve
  non si sommano al risultato: riscrivono le ipotesi delle righe che toccano, così non c’è
  doppio conteggio al salvataggio o al ricaricamento. Il pannello dice che cosa fanno ai
  numeri e quali sacrifici chiedono.
- **L’analisi sceglie le leve e il percorso.** Il prompt della simulazione è riscritto in un
  ordine dichiarato: base contabile del passo 3, note integrative e trend, settore e mercati
  di sbocco con la ricerca web e la fonte, obiettivo (risanare, essere profittevole,
  restituire il debito), leve con misura e motivo, percorso anno per anno per ricavi e
  costi, sacrifici, copertura delle rate. Ricavi e costi non ammettono più un valore unico
  ripetuto: la risposta chiede una serie per anno. Prudente, neutra e favorevole cambiano
  misure e percorso; l’impostazione e la procedura restano quelle scelte dall’operatore o
  dallo scenario.
- **Il piano non è più corto del debito.** Gli anni di restituzione del debito sono il minimo
  dell’orizzonte: l’interfaccia non lascia scegliere meno anni, allunga il piano quando serve
  e l’analisi non può proporre una restituzione più lunga dell’orizzonte.

## 0.256.34 — 2026-11-25

IL PIANO DEVE CRESCERE, E LE SUE VARIABILI SONO DELL’OPERATORE.

- **Un piano che ripete il fatturato non è un piano.** Le istruzioni dell’analisi
  (0.256.34) dicono ora, prima delle scelte, che cosa deve fare un piano di sviluppo: alzare il
  fatturato anno per anno (ricavi fermi ammessi solo con un vincolo documentato e scritto nella
  motivazione), ridurre l’incidenza dei costi così che il margine EBITDA migliori, sfruttare
  l’evoluzione tecnologica con investimenti e ammortamenti che anticipano i ricavi, tenere
  conto dell’ambiente — situazione internazionale, stabilità politica, mercati emergenti,
  energia, tassi, cambi, dazi — e chiudere il piano sulle rate: il flusso di gestione deve
  coprirle, e se non ci arriva lo si dice invece di gonfiare i numeri.
- **L’ambiente si cerca.** L’elaborazione del piano usa lo strumento di ricerca web (fino a sei
  ricerche, con la ripresa del turno quando la ricerca lo sospende, e una scadenza più lunga):
  ogni ipotesi che dipende dall’ambiente cita la variabile e la fonte, e una variabile che non
  si trova non si inventa. È il lavoro che un operatore da solo non riuscirebbe a fare su tutte
  quelle variabili insieme.
- **Le leve sono le variabili del piano.** L’analisi le accende quando la crescita ne ha
  bisogno, invece di lasciarle tutte spente per prudenza: un piano che cresce senza mettere in
  gioco nulla non regge.
- **Appena l’operatore le tocca, l’analisi non le riscrive.** Il pannello manda il fatto che le
  leve siano già state scelte: il prompt chiede di non proporne altre e il server tiene le
  scelte dell’operatore, riportando nella sintesi che cosa l’analisi avrebbe proposto. Al
  salvataggio del piano restano quelle della variante.
- **I numeri fermi si vedono.** Se i ricavi del piano restano quelli dell’ultimo bilancio per
  tutto l’orizzonte e nessuna leva è accesa, sopra la tabella compare un avviso con la cifra: è
  così che si distingue una scelta da un’ipotesi che manca.
- **Test.** Le istruzioni dell’analisi sono verificate per entrambi i lati (Ricevente e
  Redigente) e per il caso in cui le leve siano già dell’operatore.

## 0.256.33 — 2026-11-25

I PARAMETRI DEGLI SCENARI HANNO UNA DECORRENZA, E I DOCUMENTI CHIUSI NON
CAMBIANO PIÙ NUMERI.

- **Ogni salvataggio è una versione, non una sovrascrittura.** Le percentuali del
  triage (spese di procedura, realizzo in liquidazione e cram down per rango) hanno ora
  una data da cui valgono: `parametri_scenari_versioni` e
  `parametri_scenari_versione_ranghi`. Una decorrenza futura prepara l’aggiornamento
  senza applicarlo subito; una decorrenza già registrata non si riscrive e il
  salvataggio si ferma con il motivo.
- **Le verifiche e i progetti già chiusi restano congelati.** `verifica_azienda_simulazioni`
  e `piano_sviluppo` portano `parametri_versione`, un’istantanea JSONB dei valori con cui
  il documento è nato. Non è un rimando alla versione: cancellare o aggiungere versioni
  non può riscrivere un numero già depositato. La fotografia della verifica, la
  simulazione contabile e il progetto del piano la scrivono al momento in cui nascono.
- **I calcoli nuovi prendono l’ultima versione in vigore.** Un lettore unico
  (`letturaParametriScenari`) serve la verifica aziendale, la stima senza provvedimento
  del giudice, la pagina dei parametri e il triage: ogni punto legge alla data del
  proprio fatto, non «l’ultima scritta». Se la verifica ha un’istantanea, quella vince
  sempre.
- **Scheda delle versioni in Parametri.** Il form dice quale versione è in vigore e da
  quando, propone la decorrenza (oggi, o il giorno dopo l’ultima registrata) e permette
  una nota; la tabella elenca tutte le versioni con stato — in vigore, programmata,
  superata — spese, percentuali per rango e nota. Una versione non si modifica: se ne
  registra una nuova.
- **Spazi esistenti senza sorprese.** Alla prima apertura i parametri già impostati
  diventano la prima versione, con la decorrenza dell’ultimo salvataggio: nessun numero
  cambia sotto i piedi a chi aggiorna. Le tabelle storiche restano e si allineano quando
  una versione decorre già, così export e ripristini continuano a funzionare.
- **Test.** `versioniParametri.test.ts` copre date, versione in vigore, stati,
  ordinamento, decorrenza proposta, congelamento e rilettura, riepilogo.

## 0.256.32 — 2026-11-25

IL PROGETTO NON SI APRE A META E NON SI SOVRASCRIVE CON L’AI.

- **Anche la variante «base» può diventare il progetto.** Finché non si salva non ha
  una riga in `piano_sviluppo`, e «Salva il progetto» la rifiutava («la variante non
  esiste»): il pulsante era spento. Ora `rendiProgettoPianoAction` riceve lo stato del
  pannello e, se la variante non è mai stata salvata, lo salva prima di renderla
  definitiva: il progetto è quello che si vede a schermo, non una variante vuota.
- **Una nuova elaborazione con l’AI non sovrascrive il progetto.** Se la variante
  «elaborazione-ai» è stata resa definitiva, l’elaborazione si ferma prima di chiamare
  il modello, con un messaggio che rimanda a creare una nuova variante da quella: come
  per il salvataggio a mano, il progetto resta la traccia di ciò che era depositato.

## 0.256.31 — 2026-11-25

LE SCELTE DEL PIANO LE SCRIVE L’ANALISI, E IL PROGETTO NON SI CANCELLA PIÙ.

- **Le leve e il lancio stanno sotto l’analisi del piano.** Erano in testa alla
  simulazione, come perimetro da compilare prima di guardare i numeri: adesso
  sono in coda alla tabella, nella scheda «Le scelte del piano — proposte
  dall’analisi». In testa resta ciò che è materia, non scelta: l’attenzione della
  verifica contabile e il piano dell’azienda dal passo 3.
- **Le propone l’AI, con le ipotesi.** Il prompt dell’elaborazione chiede anche le
  cinque leve (sì/no e misura) e il lancio — procedura da sostenere, offerta
  ipotizzata, anni di restituzione, impostazione — perché sono la risposta alla
  domanda «come si fa fronte agli impegni assunti con l’ente». I valori
  arrivano validati (procedura e impostazione fra quelle ammesse, percentuali
  0-100, anni dentro l’orizzonte) e si salvano con la variante «elaborazione-ai».
- **Il lancio si salva con la variante.** Prima viveva solo nello stato della
  pagina: richiamare una variante restituiva le ipotesi ma riportava procedura,
  offerta e anni ai valori predefiniti, e le rate tornavano quelle della proposta.
  Ora la variante li ricorda (colonna `lancio`), gli anni senza piano di rientro
  salvato dimensionano le rate, e chi cambia un valore lo salva con «Salva la
  variante».
- **Il progetto è definitivo.** «Salva il progetto» rende la variante corrente il
  progetto del piano: il cestino sparisce, il salvataggio si spegne e il server
  rifiuta sia la cancellazione sia la sovrascrittura. Un progetto per scenario:
  se un’altra variante lo era, torna modificabile. Per cambiare il progetto si
  crea una nuova variante da questa.
- **La descrizione del piano prende tutta la larghezza.** Era schiacciata nella
  colonna accanto ai pulsanti: ora sta su una riga sua, sotto il titolo, e si
  legge come un paragrafo.

## 0.256.30 — 2026-11-25

LE CIFRE GIUSTE AL POSTO GIUSTO, E I COLORI CHE DICONO QUALCOSA.

- **«Da classificare» dice da dove viene.** Sotto la riga della classificazione si
  legge la sua composizione: cartelle dell’Agente della Riscossione (credito già a
  ruolo, che porta un residuo senza riparto) e voci a cifra unica (verbali, note non
  definite). Se una riga fuori dall’Agente ha lo stesso importo di una cartella, la
  schermata lo segnala come possibile stessa cifra contata due volte.
- **Gli anni degli adempimenti nascono chiusi.** Il prospetto si apriva con
  centoundici righe di periodi e la lettura annegava: ogni anno dice già quante
  posizioni contiene, quante sono scoperte e il ritardo massimo, e si apre su
  richiesta. Resta nell’unico punto in cui è (passo 5 della verifica amministrativa).
- **Le due procedure si calcolano per davvero senza rango scelto.** Quando il
  triage non ha ancora scelto il rango, la certificazione lo dice lo stesso: ogni
  quota prende la percentuale del proprio rango (contributi e metà sanzioni civili
  privilegiati, il resto chirografo) e i netti si sommano. Nella posizione ente e
  nella verifica azienda gli importi non sono più un intervallo né «non
  calcolabile: dati incompleti»: sono la cifra puntuale, con l’importo che il
  documento non permette di collocare dichiarato a parte («fuori dai conti»).
- **I colori seguono il segno.** Verde se il valore è favorevole, rosso se è
  sfavorevole (compreso il fatto sfavorevole con numero positivo), arancione se è
  neutro; quando il valore non si riesce a interpretare — dato assente, intensità
  zero — il colore è uno solo, il grigio. La regola sta in `lib/ritratto/toni.ts`
  e la usano le barre dei grafici e l’intensità delle cinque dimensioni.
- **In simulazione non si chiede il provvedimento.** Lo scenario con il flag di
  simulazione non ha documenti da caricare: il riquadro di caricamento del passo 2
  sparisce e resta la stima già calcolata sul credito accertato.

## 0.256.29 — 2026-11-25

IL DATABASE SMETTE DI RIFARE IL LAVORO GIÀ FATTO.

- **Le garanzie delle tabelle si eseguono una volta per processo.** Il registro
  c'era ma era applicato a quattro istruzioni su 290: ogni azione rifaceva
  CREATE TABLE, ALTER TABLE e CREATE INDEX su tabelle già a posto, prendendo
  lock che mettevano in coda le letture. Ora la memoizzazione sta nel punto che
  esegue il DDL (testo + parametri, quindi con lo schema dentro); la stessa
  istruzione non torna su Postgres una seconda volta nello stesso processo, e
  `dimenticaTabelleGarantite` la riapre quando lo schema viene azzerato o
  ripristinato. Misura locale su PGlite: `assicuraTabelleParametriSpazio` da
  85 ms a 0,7 ms a caldo, `assicuraTabelleScenari` da 84 ms a 1 ms.
- **Un solo pool di connessioni.** Drizzle apriva un secondo pool con
  `postgres.js` (max 10) accanto al Pool `pg` di tutte le altre query: fino a
  20 connessioni per processo, doppio TLS, avvisi di Postgres nel log. Ora
  Drizzle monta sullo **stesso** Pool (driver `node-postgres`), il DDL passa da
  `pool.query` e il numero di connessioni è esplicito (`max: 10`).
- **Le letture ripetute si fanno una volta per richiesta.** Lo scenario era
  letto due volte (layout e pagina), la certificazione dei debiti tre o
  quattro, la posizione dell'ente due: ora `ottieniScenarioPerId`,
  `ottieniDebitiVera`, `ottieniDebitiEnte`, `verificheDisponibiliAziendaAction`,
  `leggiPassiCompilati` e `leggiRiferimentoAzienda` sono memorizzate con
  `cache()` di React, e le quattro letture del layout dello scenario partono in
  parallelo invece che una dopo l'altra.
- **La demo non si riallinea tutta a ogni pagina.** Aprire uno scenario di uno
  spazio demo riscriveva il percorso delle cinque aziende demo; ora si
  riallinea solo l'azienda dello scenario aperto (le altre quando le si apre):
  circa un quarto del lavoro in meno per navigazione (misura locale a caldo:
  176 ms per l'intero percorso, 134 ms per la sola azienda aperta).
- **Due indici che mancavano.** `titoli_ente(materia_id)` e
  `verifica_azienda_simulazioni(azienda_id)`: si leggono sempre per azienda o
  per materia e crescono a ogni ricalcolo.
- **Codice morto rimosso.** Sei file che nessuno importava (995 righe): fra
  questi `actions/permessi.ts`, con tre server action ancora esposte come
  endpoint e senza chiamanti, e `lib/archil.ts` con il suo controllo
  `check:archil` e la dipendenza `disk` — il disco Archil non è mai stato
  usato dall'applicazione (0.137.0).

## 0.256.28 — 2026-11-25

TRE COSE CHE NON TORNAVANO: IL PULSANTE, LE RATE, L'ATTO CHE NON C'È.

- **L'AI torna a muovere le manopole.** Nel percorso Redigente il contesto del
  confronto con il piano dell'azienda non arrivava mai, e il pulsante «L'AI
  imposta le manopole» restava spento senza spiegazione. Ora il contesto
  (crescita di riferimento, soglie) si legge direttamente quando il pannello
  del confronto non c'è; con il confronto presente vale quello come prima.
- **La restituzione del debito non resta a zero.** Se la proposta non porta
  rate e il debito accertato c'è, il piano lo distribuisce sugli anni
  dell'orizzonte e il piede della tabella dice che le rate vengono dal debito
  accertato: «restituzione in 5 anni» non convive più con rate a 0.
- **Con il flag di simulazione l'istruttoria non aspetta l'atto.** Nella
  pagina del provvedimento compare la stima parametrica: il credito accertato
  nella verifica amministrativa, il recupero atteso con le percentuali
  dell'ente (liquidazione, con le spese di procedura; cram down, senza) e la
  perdita rispetto al credito vantato. Quando il provvedimento arriva, la
  lettura dell'atto prende il posto della stima.

## 0.256.27 — 2026-11-25

IL DOCUMENTO DI CONFRONTO RITROVA LA SUA BASE.

- **La base scelta alla creazione si legge davvero.** `ottieniScenarioPerId`
  non leggeva `base_verifica` — la colonna vive nel DDL del tenant, fuori da
  Drizzle — e il documento di confronto dichiarava «Questo scenario non ha
  una base» anche sugli scenari aperti da verifica amministrativa o da
  simulazione aziendale. Ora la legge, e l'assenza resta il segnale degli
  scenari creati prima che la colonna esistesse.
- **Verificati a schermo e in stampa i totali per classe.** Con la base
  amministrativa il confronto mostra le quote per classe e rango con le
  percentuali del proprio rango, il «da classificare» fuori dai conti e il
  totale classificato; la certificazione dei debiti porta gli stessi importi
  nel foglio stampato, anche quando tutte le voci sono «da classificare».

## 0.256.26 — 2026-11-25

IL CONFRONTO COL PROVVEDIMENTO DICE ANCHE LA CLASSE DELLA VOCE.

- **Accanto al rango dell'atto c'è quello che l'ente attribuisce alla voce.**
  Nel confronto voce per voce con decreto e cram down, ogni riga della
  posizione porta la classe ricavata dalla certificazione (contributi · grado
  I, sanzioni civili · grado VIII, chirografo, «da classificare») e il rango
  che ne deriva. Si vede subito se il provvedimento tratta i contributi come
  privilegiati e le sanzioni come chirografe, senza ricostruire la
  composizione a mano.
- **Il rango difforme si segnala da sé.** Quando la voce dell'ente ha un rango
  unico e il provvedimento ne indica uno diverso, la riga lo dichiara. Una
  voce mista — contributi e sanzioni in una sola riga — non riceve un rango
  d'ufficio: il confronto resta sulle quote e la riga lo dice.
- **La classe viaggia con la voce della posizione.** `VoceEnte` la porta da
  `posizioneEnte.ts` al confronto (`confronto.ts`), che la riporta in ogni
  `DifferenzaVoce`; i confronti già salvati restano leggibili, semplicemente
  senza la colonna.

## 0.256.25 — 2026-11-25

ANCHE IL FOGLIO STAMPATO DICE DOVE SI COLLOCA IL CREDITO.

- **Il PDF della verifica amministrativa porta la classificazione.** Dopo il
  confronto per categoria, il foglio riporta la tabella per classe e grado:
  contributi al grado I, metà delle sanzioni civili al grado VIII, metà
  chirografaria e sanzioni amministrative al chirografo, «da classificare» con
  il suo importo, e il totale del debito certo. Sotto, le posizioni non
  determinate e i crediti a favore dell'azienda restano dichiarati a parte.
- **Il documento di confronto stampa la ripartizione anche quando è tutta «da
  classificare».** Prima il riquadro si nascondeva se nessuna riga aveva un
  rango: un ente con sole cartelle ADR o verbali stampava un documento senza
  dire nulla del credito. Ora il riquadro c'è e la riga «da classificare»
  espone l'importo, fuori dai conti, senza ripartizioni inventate.

## 0.256.24 — 2026-11-25

LA CLASSE DEL CREDITO ARRIVA ALLA RIGA E AGLI SCENARI.

- **Ogni riga della verifica amministrativa dice che cosa è.** Nel dettaglio
  della certificazione la colonna «Classe del credito» mostra le quote della
  riga: contributi al privilegio di I grado, sanzioni civili divise fra grado
  VIII e chirografo, sanzioni amministrative al chirografo. Dove il documento
  non separa gli importi — cartelle ADR, verbali di evasione, note di rettifica
  non definite — la riga dice «da classificare» con il suo importo, senza
  ripartizioni inventate.
- **Le percentuali per rango si applicano alle classi, non al totale.** Nel
  documento di confronto (liquidazione e cram down) il credito dell'ente è
  diviso per classe e rango, e ogni quota prende la percentuale del proprio
  rango: è questo che distingue un cram down graduato dal debito totale
  moltiplicato per una percentuale unica. Il «da classificare» resta fuori dai
  conti e si dichiara a parte; se una percentuale del rango manca, l'ipotesi
  resta non calcolabile invece di diventare zero.
- **La regola è una sola, in `src/lib/debitiEnte/classificazioneCredito.ts`**
  (`classificaRigaCompleta`, `rangoDellaQuota`, `scenariPerClasse`), con i suoi
  test: la usano la colonna della verifica e il documento di confronto.

## 0.256.23 — 2026-11-25

IL CREDITO DELL'ENTE SA DOVE SI COLLOCA NELLA LIQUIDAZIONE.

- **La certificazione si legge anche per classe e grado.** Il debito verso
  l'ente non è una cifra sola: i contributi hanno il privilegio generale
  mobiliare di I grado (art. 2753 c.c., art. 2778 n. 1 c.c.), le sanzioni
  civili sono accessorie e valgono metà con privilegio di grado VIII e metà
  chirografo (art. 2754 c.c., art. 2778 n. 8 c.c.), le sanzioni amministrative
  in senso stretto sono chirografe. La posizione della certificazione mostra
  ora questa ripartizione, calcolata dalle colonne che il file già porta
  (contributi, sanzioni, stato). La regola sta in
  `src/lib/debitiEnte/classificazioneCredito.ts` con i suoi test.
- **Nulla si attribuisce d'ufficio.** Le cartelle dell'Agente della Riscossione
  aggregano il residuo, i verbali di evasione e le note di rettifica portano una
  cifra unica: restano «da classificare» finché non arriva il dettaglio. Il
  resto che non quadra col riparto non si regala a una classe.
- **Il debito certo è quello che il file non dichiara ancora da lavorare.**
  Le voci «da verificare», «non definite», «sospese», «da contabilizzare»
  restano fuori dal debito certo e si espongono a parte; le verifiche concluse
  («Verificata», «Calcolati») sono certe. Nessun importo dell'ente si modifica:
  la classificazione è una lettura, e gli sgravi esistono solo con
  provvedimento del giudice e atto amministrativo che li sostiene.

## 0.256.22 — 2026-11-25

LA SIMULAZIONE SA GIÀ CHE COSA STA FACENDO, E LE MANOPOLE DICONO IL VERSO.

- **Con il flag non si chiede il piano dell'azienda.** Il riquadro «Piano
  dell'azienda» (Excel o PDF) e la frase «caricalo nel riquadro qui sopra» non
  compaiono più sugli scenari nati con il flag di simulazione: la base è quella
  salvata nel passo 3 della verifica aziendale, e chiedere un file dell'azienda
  contraddiceva la scelta già fatta.
- **Con il flag la procedura non si sceglie di nuovo.** «Procedura da sostenere»
  era un selettore separato dal tipo di scenario: ora, quando il flag è attivo,
  si legge soltanto quale procedura è (accordo, liquidazione o cram down),
  perché la scelta è quella fatta alla creazione dello scenario.
- **Le manopole colorano il verso della voce, non lo stato del piano.** L'arco
  era rosso su tutte le manopole appena un vincolo del piano scattava, anche sui
  costi appena ridotti. Ora il colore è della singola manopola: verde quando la
  si gira dalla parte favorevole (più ricavi, più apporti dei soci; meno costi,
  ammortamenti, oneri, crediti e debiti), rosso quando la si gira dalla parte
  contraria, grigio a riposo e per le voci senza verso (gli investimenti). La
  regola sta in `luceDellaLeva` (`src/lib/piano/statoAttuale.ts`) con i suoi test;
  lo stato globale del piano resta nei semafori sopra il cruscotto.
- **Le rate del piano di rientro hanno una voce che le fissa.** Accanto a offerta
  e impostazione c'è «Restituzione del debito (anni)»: indicati gli anni, le rate
  si dividono sul debito accertato dalla verifica amministrativa (o, in mancanza,
  sul totale offerto dalla proposta), invece di restare a zero quando la proposta
  non porta righe. Vuoto significa «come la proposta»; il piano lo dichiara nella
  riga sotto la tabella.

## 0.256.21 — 2026-11-25

IL FLAG E LA VERIFICA AMMINISTRATIVA VALGONO ANCHE DOPO LA CREAZIONE.

- **Con il flag di simulazione l'istruttoria della proposta non chiede documenti.**
  Alla creazione lo scenario dichiarava di partire dalla simulazione salvata nel passo 3
  della verifica aziendale, ma la pagina dell'istruttoria chiedeva comunque proposta,
  attestazione, piano e situazione contabile: la dichiarazione non arrivava a valle.
  Ora, con il flag acceso, il passo «Documenti ricevuti» non esiste: la pagina dice che
  la base è quella simulazione e porta alla verifica aziendale per correggerla. La
  Relazione di chiusura legge già i numeri del piano, quindi il percorso resta intero.
- **La verifica amministrativa è la base di ogni scenario e si apre già col debito.**
  Per decreto di liquidazione e cram down il confronto guardava solo le righe
  `debiti_ente` dell'azienda: se la verifica amministrativa aveva accertato il debito
  dalla certificazione o lo aveva memorizzato come atto concluso, la pagina diceva
  comunque «nessuna posizione accertata» e invitava ad aprire la verifica. Ora la
  posizione si legge in ordine — posizioni dell'azienda, righe di scenario anteriori,
  certificazione dei debiti, cifra memorizzata dalla verifica — con la scelta in
  `src/lib/giudice/posizioneEnte.ts` e i suoi test. Il riquadro resta solo quando
  davvero non c'è nulla, e dice lo stato del dato senza chiedere di andare altrove.
- **Alla creazione si legge che l'amministrativa c'è sempre.** La scheda della verifica
  amministrativa dice ora che è inclusa in ogni scenario, accordo compreso, e la nota
  sotto la situazione, con il flag acceso, parla della simulazione e non dei documenti
  dell'azienda.

## 0.256.20 — 2026-11-25

OGNI VERIFICA PARLA SOLO DEL PROPRIO DATO.

- **Il primo passo dell'esito amministrativo non parla più di bilancio.** Il riquadro
  dell'indicatore portava le voci del triage — «4 indici diagnostici di bilancio oltre
  la soglia» — che sono materia della contabile: in una verifica amministrativa faceva
  sembrare accertato qualcosa che quella verifica non guarda. Al suo posto stanno le
  segnalazioni delle verifiche della pagina stessa (check list dei prodotti, con le
  risposte mancanti e la criticità pesata, e certificazione dei debiti con importo e
  data): se non c'è nulla da dire, il riquadro non si mostra. Il calcolo sta in
  `src/lib/posizionePratica/segnalazioni.ts`, con i suoi test.
- **L'accordo vale alla soglia di riscontro, non alla media proposta.** Nella verifica
  azienda e nella posizione dell'ente la riga dell'accordo usava
  `parametri_proposta_redigente.percentuale_media_default` (30%): quella pre-compila le
  righe della proposta, non dice quanto deve offrire il debitore. Ora usa la soglia di
  riscontro della proposta (`limiti_ricevibilita.percentuale_minima` delle categorie
  dell'ente), e la riga si chiama «Accordo alla soglia di riscontro».
- **Senza rango scelto le procedure si leggono come intervallo.** Il tipo di credito non
  si conosce nella fase in cui questi numeri si producono: lo stesso ente può vantare
  crediti di categorie diverse. Invece di «non calcolabile: manca il rango», liquidazione
  e cram down mostrano ora l'importo dal rango con la percentuale più bassa a quello con
  la più alta (tabella Scenari del triage), con la dichiarazione che è un conto
  grossolano: serve ad avvertire, non a fissare l'importo.
- **Il flag di simulazione alla creazione dello scenario.** La casella mancava: c'era lo
  stato nel pannello ma nessun comando che lo accendesse. Con il flag lo scenario parte
  dal piano del passo 3 della verifica aziendale e non richiede i documenti dell'azienda
  (basta la simulazione salvata come base); senza, la verifica azienda chiede anche il
  bilancio XBRL, perché il piano si confronta con i prospetti dell'azienda.

## 0.256.19 — 2026-11-25

LA SIMULAZIONE RICORDA CON QUALI LEVE È STATA PRODOTTA.

- **Le leve si salvano con la variante.** Le cinque scelte del lancio (tagli del
  personale, investimenti in tecnologia, diversificazione della produzione e dei
  mercati, cambio del target di clientela) non restano più solo nello stato della
  pagina: finiscono nella variante del piano (`piano_sviluppo.leve`, jsonb), sia
  quando le scrive l'elaborazione con l'AI sia quando si salva a mano. Ricaricando
  la pagina o riaprendo la variante, il pannello riparte dalle leve con cui quel
  piano è nato, invece di tornare a tutte spente.
- **Accanto alla sintesi.** Nell'esito del piano compare l'elenco delle leve
  accese con la loro misura, riferito alla variante aperta: si legge che quel
  piano prevede, per esempio, tagli del personale al 12%, e non lo si deve
  dedurre dalle ipotesi. Una variante salvata prima di questa versione non ha
  leve registrate: la pagina lo dice e non ne inventa, e le leve di un salvataggio
  successivo restano quelle già registrate finché non arrivano nuove scelte.

## 0.256.18 — 2026-11-24

IL PIANO DELL'AI PARTE DA UN PRESUPPOSTO DICHIARATO, NON DAL VUOTO.

- **Le cinque leve del lancio.** Al momento di simulare il sistema chiede se il
  piano deve prevedere tagli del personale, investimenti in tecnologia,
  diversificazione della produzione, diversificazione dei mercati e cambio del
  target di clientela: SÌ/NO, e per ogni SÌ una misura in percentuale. La misura
  c'è già, suggerita (10%, 5%, 15%, 15%, 20%): un sì senza misura non dice
  all'AI quanto pesa la leva, e la parte che manca l'AI la inventerebbe. Chi
  simula la cambia o la lascia. Le leve accese entrano nel prompt una per una,
  con quello che comportano (i tagli abbassano i costi e la capacità
  produttiva; la tecnologia alza ammortamenti prima e ricavi dopo).
- **Il contesto economico del piano, nei Parametri.** Una tabella di voci che
  influenzano lo sviluppo di un piano — inflazione, spread nazionale, costo del
  carburante, incidenza di crisi internazionali, instabilità politica,
  tecnologia — con il campo descrittivo, il valore libero e la tendina che dice
  che cosa è quel valore: un importo in euro, una percentuale, una previsione a
  tendere. Sta nei Parametri perché non varia per azienda, e vale sia per il
  piano simulato sia per quello presentato dall'azienda. Gli esempi si
  precaricano **senza valori**: la cifra la scrive l'ente, non la piattaforma. Una
  voce senza valore entra come «valore non indicato», non come zero.
- **Il flag di simulazione ora ha un contenuto.** Lo scenario creato con il flag
  acceso usa come piano di sviluppo aziendale quello del passo 3 della verifica
  aziendale: la simulazione salvata (le annualità STORICO e CALCOLATO) si legge e
  si porta nel prompt, così dove l'AI se ne discosta lo deve motivare. Se il
  passo 3 non ha ancora annualità, la pagina lo dice invece di far credere che
  il piano parta da una proiezione dell'azienda che non esiste.
- **Contesto e piano della verifica li legge il server,** non il browser: sono
  dati dello spazio e dell'azienda, e il client manda solo le leve scelte.

## 0.256.17 — 2026-11-24

IL FOGLIO A4 DELL'ICONOGRAFIA PORTA ANCHE IL DEBITO E LA STRUTTURA.

- **Sezione 5 · Il debito verso l'ente.** Le due righe del box A — accertato in
  amministrativa e iscritto in bilancio — con il riscontro sotto («contabilizzato
  solo in parte: 70.000 € in bilancio contro 152.000 € accertati»). Prima il
  foglio portava solo «Debito memorizzato» nella tabella dell'impresa: la cosa
  che si cerca su un allegato — se quel debito è scritto in bilancio — restava a
  schermo.
- **Sezione 6 · La struttura.** Patrimonio netto e debiti totali sulla stessa
  scala, con la barra già dimensionata dal massimo del grafico e il rapporto
  accanto. Anche questa era solo a schermo.
- **I valori non si ricalcolano:** si ripescano dai grafici già composti (box A e
  box B) riconoscendo le righe del debito dal loro nome, esportato da
  `iconografia.ts` (`ETICHETTA_BARRA_DEBITO`). Se l'iconografia non c'è, i due
  blocchi non compaiono invece di stampare caselle vuote.
- **Il conto delle righe è rifatto insieme:** i due blocchi pagano titolo,
  margini, riscontro e didascalia come gli altri, e il budget delle lacune si
  restringe di conseguenza. Se nemmeno il contenuto fisso sta, `budget.sfora`
  diventa vero e il foglio lo dichiara in chiaro, invece di sforare in silenzio.

## 0.256.16 — 2026-11-24

IL DEBITO CONTABILIZZATO SOLO IN PARTE LO DICE ANCHE SOTTO LA BARRA.

- **La riga del debito contabile, nel box A, affermava la copertura intera.**
  Con 70.000 € iscritti contro 152.000 € accertati la barra era ambra e il
  riquadro sopra diceva «contabilizzato solo in parte», ma la riga sotto —
  `RISCONTRO[stato]` — recitava «le voci di bilancio verso i creditori pubblici
  lo contengono»: due frasi opposte nello stesso riquadro. Ora il caso parziale
  ha la sua: «contabilizzato solo in parte: 70.000 € in bilancio contro 152.000 €
  accertati».
- **Il testo del riscontro sta nella lib** (`riscontroDebito` in
  `src/lib/verifica/debitoInBilancio.ts`), accanto a `gravitaDebito` e
  `titoloDebito`: era l'ultima delle tre frasi del debito a vivere ancora nel
  componente, e per questo era rimasta indietro rispetto alle altre due.
- **Verificato in demo** (spazio RICEVENTE locale, Tessitura Lario e Meccanica
  Valsesia): il riquadro ambra dice già «contabilizzato solo in parte», e ora la
  riga del box A non lo contraddice più. Resta «la verifica in bilancio non è
  possibile» solo dove il bilancio XBRL non è letto (Impianti Adriatica,
  Meccanica Lombarda), che è il caso per cui quella frase esiste.

## 0.256.15 — 2026-11-24

L'ICONOGRAFIA NON PROMETTE PIÙ UN VALORE CHE NESSUNO PRODUCE.

- **Tolte le righe «a fine piano» dei box B e C**, con la loro nota: il
  `prospettico` che le alimentava era `null` in tutti e due i punti in cui
  l'iconografia si costruisce (ritratto e verifica contabile), quindi il ramo
  non si è mai acceso. Non è stato alimentato perché non si può: quelle due
  letture sono d'azienda, senza scenario, e il piano di sviluppo vive dentro uno
  scenario — e in più varianti, quindi sceglierne uno sarebbe una scelta
  inventata dal sistema.
- **Perché non bastano gli altri dati.** La proiezione contabile ricostruisce gli
  anni mancanti fino alla verifica: non porta il patrimonio, i ricavi e l'utile a
  una fine di piano, e chiamarli «a fine piano» sarebbe falso. Il debito verso
  l'ente del piano non è nemmeno esposto dal ritratto.
- **Il box B resta patrimonio netto e debiti totali**, il box C resta i due
  esercizi accostati: la barra dice il livello, la coppia la direzione, e non
  compare più una riga che prometteva un differenziale mai calcolato.

## 0.256.14 — 2026-11-24

LA SIMULAZIONE DEL PIANO PARTE DAL RIQUADRO DELL'ATTENZIONE DELLA CONTABILE.

- **Il riquadro «Dove si concentra l'attenzione» entra nel prompt.** Le
  dimensioni sopra la soglia dello spazio — esposizione, struttura, dinamica,
  affidabilità dei dati, quadro procedurale — arrivano all'AI con la loro
  intensità, i determinanti e le lacune, più il debito dell'ente ritrovato o no
  in bilancio. Prima la simulazione vedeva bilanci, rate e riferimento di
  settore: non sapeva su che cosa il piano doveva rispondere.
- **Ogni dimensione accesa diventa un vincolo.** Struttura fragile: il piano
  deve dire come ricostituisce il patrimonio. Dinamica in peggioramento: la
  crescita va ancorata allo storico. Dati affidabili poco: le voci scoperte si
  trattano in modo prudente e la lacuna si dichiara. Debito non iscritto: il
  piano deve prevederne iscrizione e copertura. L'AI li legge come vincoli di
  contenuto: i numeri restano del motore.
- **Parametri di lancio, scelti al momento della simulazione.** Procedura da
  sostenere (accordo, liquidazione, cram down), offerta ipotizzata in
  percentuale e impostazione (prudente, neutra, favorevole): valgono per quella
  simulazione e non per lo spazio.
- **Un parametro generale nuovo: la soglia dell'attenzione contabile**
  (`Parametri › Piano e simulazione AI`, predefinito 50, la stessa soglia con cui
  la contabile sceglie i propri determinanti). Sopra quella soglia una
  dimensione entra nella simulazione; sotto resta nella pagina della contabile
  senza condizionare il piano.
- **Senza contabile la simulazione funziona come prima**, e lo dice: se le
  dimensioni non sono leggibili (o chi simula non è Admin di spazio) il pannello
  dichiara che l'attenzione non è disponibile, e non inventa vincoli.

## 0.256.13 — 2026-11-24

POSIZIONE ENTE: SOLO LA VERIFICA AMMINISTRATIVA, NIENTE BILANCIO NÉ SCENARI.

- **Il passo «Le letture a confronto» sparisce.** Confrontava l'indicatore di
  attenzione (indici di bilancio) con la check list e l'aritmetica degli
  scenari: era il posto in cui la posizione dell'ente si metteva accanto a
  materia di altre verifiche. I passi successivi si rinumerano.
- **Il «Recupero minimo» sparisce.** Era il punto di pareggio misurato sulla
  liquidazione: uno scenario, non un dato della verifica amministrativa. Restano
  l'accordo alla percentuale media e il piano di versamenti in essere, che
  parlano del credito e dei flussi dell'ente.
- **La posizione non si blocca più per il bilancio.** La prontezza giudicava la
  pagina anche sulla verifica contabile e sulla fotografia dell'azienda
  («senza il prospetto non c'è una fotografia da leggere», «la fotografia non si
  compone»): erano blocchi di un'altra verifica, che rendevano la posizione
  dell'ente incompleta per ragioni che non la riguardano. Ora legge la verifica
  amministrativa: eseguita, copertura dell'indicatore, quadratura del credito,
  validità, documenti mancanti.
- **L'etichetta è «Posizione Ente»** nel titolo della pagina, nel pulsante
  dell'esito e nel passo 4 della verifica amministrativa.
- **Le frasi che citavano gli scenari sono riscritte**: la tolleranza della
  quadratura parla di chiarire la cifra prima della decisione, e le lacune
  chiuse sono quelle della verifica amministrativa.

## 0.256.12 — 2026-11-24

IL PIANO E LA SIMULAZIONE AI HANNO I LORO PARAMETRI, E SONO DELL'ENTE.

- **Una pagina nuova: Parametri › Piano e simulazione AI.** Quattro leve che
  l'AI usa quando scrive le ipotesi del piano di sviluppo — prima tutte fissate
  nel codice: l'**aliquota d'imposta predefinita** (27,9%, IRES 24% più IRAP
  3,9%, quando lo storico non la rivela e l'AI non la indica), la **variazione
  massima di una manopola** (±50%), il **tetto al tasso di crescita del
  riferimento di settore** (20%: oltre, la serie ISTAT non è più un riferimento
  credibile per una singola impresa) e l'**orizzonte proposto del piano** (5
  anni, quando lo scenario non ne ha ancora uno salvato).
- **Senza un valore impostato non cambia nulla.** La tabella tiene NULL dove lo
  spazio non ha deciso: NULL vale il predefinito di sistema, la pagina lo
  scrive accanto a ogni campo e il pulsante «Torna ai valori di sistema»
  cancella quelli dello spazio invece di riscriverne di uguali.
- **I parametri arrivano davvero alla simulazione.** Il tetto alla crescita
  entra in `crescitaDiRiferimento` e vale anche per la sintesi del piano, non
  solo per la schermata; l'ampiezza massima e l'aliquota entrano nel prompt e
  nella validazione delle ipotesi dell'AI (`elaborazioneAi`), dove l'aliquota
  non decisa dall'AI è quella dell'ente; l'orizzonte predefinito sostituisce il
  5 scritto nell'azione del piano.
- **Le soglie dei semafori restano dove sono.** Il confronto con il piano di
  settore continua a leggere la sua pagina: due posti per lo stesso numero
  sarebbero due verità.

## 0.256.11 — 2026-11-24

POSIZIONE ENTE: LE PAROLE DELLA LETTURA, NON QUELLE DELLA DECISIONE.

- **Il riquadro dello stato non vincola più.** «La posizione è decidibile»,
  «va letto prima di firmare» erano formule che dicevano a chi legge che cosa
  può fare; ora la pagina dice soltanto a che punto è la lettura («si legge per
  intero», «si legge, con due punti da tenere presenti», «non è ancora
  completa»).
- **Gli scenari escono dal riquadro.** Non esistono più nella posizione e,
  nella sequenza delle verifiche, sono l'ultimo passo: chiederne il calcolo qui
  faceva sembrare la posizione incompleta per un passo che non è ancora il suo.
  Tolti dagli ingressi della prontezza, dalle attenzioni e dal «prossimo atto».
- **«Riaccertato» diventa «verificato».** Il credito non viene riaccertato: si
  rilegge e si conferma un dato già analizzato, rimasto quello che era. Cambiati
  l'atto in cronologia, la voce dell'invecchiamento e la spiegazione in pagina.
- **Il passo 7 diventa una tabella di valori presunti.** Non si conosce a priori
  la natura del credito e non si attende la verifica dell'azienda che arriva
  agli scenari: si prende il debito amministrativo, lo si legge alle percentuali
  dei parametri dello spazio — compresi quelli di un eventuale piano — e se ne
  ricava un ordine di grandezza dichiarato come ipotetico, per ragionare sul
  tipo di recupero.
- **Senza il flag di simulazione il piano non si apre, e si dice perché.** Al
  posto del rimando secco alla panoramica, una pagina spiega che senza il flag
  l'unico dato è quello contabile del passo 3 della verifica azienda.

## 0.256.10 — 2026-11-24

IL DEBITO IN BILANCIO: TRE STATI, UNA SOLA LETTURA; BARRE CON UN'UNICA GEOMETRIA.

- Il terzo stato aveva due casi — contabilizzato solo in parte e verifica
  impossibile — e **schermata e stampa li chiamavano tutti e due «la verifica in
  bilancio non è possibile»**: un debito parzialmente iscritto, dove il
  confronto c'è ed è proprio lui a dire che manca una parte, veniva letto come un
  dato non verificabile. Ora c'è un titolo per caso.
- `gravitaDebito` e `titoloDebito` stanno nella lib e sono l'unica fonte di
  colore e titolo: la stessa catena di condizioni era ricopiata nel componente a
  schermo e in quello della stampa, e le due copie divergevano già.
- Toliti i campi che nessuno leggeva: `segnala` (ridondante con la gravità) e
  l'elenco degli alias nel risultato (serviva solo a comporre il testo, che li
  riporta già). La ripetizione dell'oggetto nei cinque esiti è ora una funzione
  sola.
- `geometriaBarra` è nella lib con i suoi test: dove cade lo zero, dove inizia e
  quanto è larga una barra. Il componente non ricalcola più la scala, e i valori
  negativi hanno una verifica scritta invece che solo visiva.
- Nell'iconografia A la seconda riga non ricalcola più lo zero del caso «non
  contabilizzato»: la lib lo mette già lei. `avvisoD` non riceve più i dati che
  non usava.

## 0.256.9 — 2026-11-24

CODICE CHE NESSUNO LEGGEVA, TOLTO DALL’ICONOGRAFIA.

- `zScoreBilancio` era esportato con il commento «per mostrarlo accanto al
  bilancio» ma non lo chiamava nessuno: lo Z″-score si calcola già dentro la
  dimensione B, e una seconda copia fuori dall’uso restava solo da mantenere.
- Il campo `unita` dei grafici (`'euro' | 'percento' | 'numero'`) non era letto
  da nessun componente: le cifre portano l’unità nel testo della barra. Tolto
  insieme al tipo `UnitaGrafico`; restano `massimo` e `minimo`, che sono la
  scala davvero usata.

## 0.256.8 — 2026-11-24

LE BARRE CHE NON SI LEGGEVANO: STRUTTURA IN EURO, SOTTO ZERO A SINISTRA.

Controllo a video dell’iconografia su una posizione con patrimonio netto
negativo e una procedura in visura. Tre cose non si leggevano.

- **B — struttura patrimoniale:** erano due rapporti percentuali scalati sul
  proprio massimo, e 6,11% e 8,33% occupavano quasi tutta la barra come se
  fossero grandezze. Ora patrimonio netto e debiti totali stanno in euro sulla
  stessa scala, il rapporto è scritto accanto («pari al −9,44% dei debiti
  totali») e il patrimonio negativo si vede per quello che è.
- **C — dinamica:** utile e patrimonio netto negativi venivano disegnati verso
  destra come valori positivi, con il segno solo nella cifra. La scala ha ora
  un fondo sotto zero, la barra parte dalla linea dello zero e cresce a
  sinistra; la linea dello zero è visibile e separa i due versi.
- **A — esposizione:** il debito accertato e quello iscritto in bilancio
  mancavano nell’iconografia (c’erano solo nell’esito della contabile) perché
  l’azione del ritratto non passava il confronto. Ora sono le prime due righe.
- **D:** l’avviso non resta più senza motivi quando l’intensità viene dalla
  quota di dati dichiarati o non noti, e la riga «nessun determinante in
  chiaro» non compare più sotto il riquadro rosso, dove sembrava negarlo.
- **Impianti:** etichette e valori non si sovrappongono a 1000 e 1280 px; il
  riquadro D non lascia più un blocco vuoto sotto il titolo.

## 0.256.7 — 2026-11-24

IL DEBITO SI CERCA NELLA VOCE DELL’ENTE, NON NELLA SOMMA.

Il controllo «debito in bilancio» sommava debiti tributari e previdenziali: un
debito di 40.000 verso l’INPS risultava «contabilizzato» grazie a 40.000 di
debiti tributari di tutt’altro, e viceversa per l’Agenzia delle Entrate.

- **La voce si sceglie dalla classificazione che già esiste.** L’elenco chiuso
  `limiti_ricevibilita.ente_25novies` (INPS, INAIL, AGENZIA_ENTRATE,
  AGENZIA_RISCOSSIONE, NON_PUBBLICO) dice chi è l’ente: INPS e INAIL si
  confrontano con i **debiti previdenziali**, l’Agenzia delle Entrate con i
  **debiti tributari**. Nessuna mappatura nuova.
- **Dove la voce unica non c’è, si torna alla somma e lo si dice.** Ente non
  classificato, `NON_PUBBLICO`, oppure Agente della Riscossione (porta a ruolo
  partite di natura diversa): il confronto è sulla somma e la frase dichiara
  che un importo può trovare riscontro in una posta di un altro creditore.
- **La voce non letta resta «non verificabile»**, non zero: se la classificazione
  indica i tributari e quel campo non è nel bilancio, la verifica non si
  esprime.
- **La riga in pagina** riporta la voce accanto all’importo («in bilancio
  (debiti previdenziali): 0 €»), così si vede su che cosa si è confrontato.

## 0.256.6 — 2026-11-24

IL PROSPETTO DEGLI ADEMPIMENTI, PER ANNO, E I BOX A–E CHE PORTANO I NUMERI.

Due punti della revisione: la tabella degli adempimenti che si legge per anno
come in un filtro di Excel, e la schermata «Dove si concentra l’attenzione»
che non si limita ai determinanti in prosa.

- **Adempimenti verso l’ente:** la tabella DATA / FONTE / SCAD. LEGALE /
  RITARDO non è più un elenco unico di sole scoperture. Ogni periodo ha le sue
  due righe (denuncia e pagamento) con lo stato — trasmesso, scoperto, coperto
  da una partita, fuori dall’arco — e le righe si aprono per anno: il nodo dice
  quante posizioni contiene, quante sono scoperte e il ritardo più alto. Due
  filtri: solo gli scoperti, e una sola fonte.
- **«Dove si concentra l’attenzione»:** i box A–E ora portano i grafici che
  prima stavano solo nel ritratto aziendale. A: debito amministrativo
  accertato e debito contabile iscritto in bilancio, con lo zero in evidenza
  quando il debito non c’è. B: struttura, con il patrimonio netto di bilancio
  accanto a quello a fine piano quando lo scenario ha un piano di sviluppo. C:
  i due esercizi e, con il piano, il valore a fine orizzonte con la differenza
  sul bilancio (anche per il debito verso l’ente, se il piano lo espone). D:
  avviso forte sui dati che non reggono. E: particolarità della visura, con
  l’elenco delle variazioni quando la visura le porta estratte — e la
  dichiarazione esplicita quando non le porta.
- **Nessun valore attualizzato inventato:** senza piano di sviluppo il box
  dice che il valore attualizzato si calcola dopo lo scenario, invece di
  mostrare il solo storico come se fosse tutta la lettura.

## 0.256.5 — 2026-11-24

IL DEBITO CHE NON C’È IN BILANCIO E LE CINQUE DIMENSIONI CHE SI VEDONO.

Due cose che mancavano alla lettura di una posizione: sapere se il debito
accertato dall’ente è scritto in bilancio, e vedere — non solo leggere in
prosa — da che cosa nascono le cinque dimensioni.

- **«Dove si concentra l’attenzione»:** nuova riga sul debito verso l’ente.
  L’importo accertato in amministrativa si cerca nelle voci del bilancio verso i
  creditori pubblici (debiti tributari e previdenziali); se non c’è, la riga lo
  dice in rosso e **l’importo del debito amministrativo si mostra in un altro
  colore** — quella posta non è nel perimetro su cui sono calcolati patrimonio
  e indici. Gli alias dell’ente, letti dai parametri, dicono con quali nomi
  l’azienda può indicarlo; se non sono configurati, la riga lo dichiara invece
  di dare per certo il confronto. La stessa riga entra nella prima pagina del
  documento stampato.
- **Iconografia dell’azienda — i grafici delle dimensioni:**
  - **A** barre a confronto dell’esposizione, ambito per ambito, con l’esito dei
    presupposti accanto;
  - **B** i due rapporti dello stesso bilancio (patrimonio sui debiti, margine
    EBITDA) confrontati con lo zero;
  - **C** i due esercizi accostati voce per voce (ricavi, utile, patrimonio
    netto): la lunghezza dice il livello, la coppia dice la direzione;
  - **D** un avviso forte, non una barra: se i dati non sono affidabili si dice
    prima dei numeri, non nella riga in fondo;
  - **E** le particolarità della visura: procedura pendente, stato dell’attività,
    patrimonio sotto il capitale sociale, età della visura.
- Le barre usano la scala del proprio grafico (nessun valore normalizzato a
  mano) e restano barre: cinque grandezze diverse non diventano un’area.

## 0.256.4 — 2026-11-24

DALLE PERCENTUALI AGLI EURO, SENZA RIFARE IL CONTO DUE VOLTE.

«30% del credito» è una regola; «30.000 euro» è la cifra su cui si decide. La
piattaforma sapeva fare il secondo conto solo dentro la verifica azienda, e la
posizione dell’ente mostrava «recupero minimo» senza dire da quale percentuale
venisse. Ora gli importi si calcolano in un posto solo e si leggono in due.

- **Nuova funzione `importiDaPercentuali`** (`src/lib/verificaAzienda`), con i
  suoi test: accordo = credito × media proposta, liquidazione = credito × tasso
  di realizzo del rango al netto delle spese di procedura, cram down = credito
  × percentuale di soddisfacimento del rango.
- **Posizione ente, riquadro «Accordo»:** l’importo alla media configurata in
  Parametri di Spazio, con la percentuale e la fonte accanto.
- **Posizione ente, riquadro «Procedure»:** gli importi di liquidazione e cram
  down alle percentuali del rango, sopra le comunicazioni alle unità
  operative. Una percentuale mancante non diventa zero: la riga dice che cosa
  manca.
- **Verifica azienda:** il confronto dei tre scenari si apre con la tabella
  degli importi — prima riga l’accordo alla media proposta — e la frase su
  quale procedura lascia la perdita minore resta sotto, a spiegare i numeri.

## 0.256.3 — 2026-11-24

LA POSIZIONE ENTE TORNA A DIRE A CHI SI SCRIVE.

Le procedure delle comunicazioni alle unità operative esistevano nel triage e
non si vedevano più da nessun’altra parte: chi lavora una posizione non sapeva
quali uffici devono contabilizzare i crediti ancora non contabilizzati, né con
quale testo chiederglielo.

- **Nuova sezione «Procedure» nella posizione ente:** una comunicazione per
  unità operativa, composta dalle stesse regole del triage (materie,
  lavorazioni, destinatari), con il testo da copiare. Da qui non parte nulla:
  l’invio resta personale, come nel triage.
- **La procedura è un parametro, non un passo registrato.** Che cosa va fatto
  per una tipologia di debito e a chi chiederlo è una regola dello spazio,
  uguale per tutte le aziende: registrarla come passo per ogni singola pratica
  avrebbe ricopiato la stessa regola tante volte quante sono le posizioni.
- **Via i riferimenti contabili dalla posizione ente:** la copertura dei
  periodi contabili, la lettura «proiezione» (cassa e flusso), la divergenza
  sulla cassa e il riquadro «Scoperto di cassa». La contabilità dell’azienda si
  legge nella sua verifica; qui resta il credito dell’ente.
- **«Contabile incompleta» esce dal portafoglio dell’ente:** è un numero della
  verifica contabile, non una posizione da chiudere in amministrativa. Il
  riquadro sparisce e la pagina non legge più lo stato della contabile.

## 0.256.2 — 2026-11-24

ANCHE LA PROCEDURA DELLO SCENARIO HA I SUOI PASSI.

Lo scenario non era numerato: la Redigente aveva quattro fasi con un numero
scritto a mano e senza dire a che cosa servivano, la Ricevente e l’istruttoria
del provvedimento idem. Ora tutte le strade dello scenario usano lo stesso
componente delle verifiche, con l’obiettivo dichiarato a ogni passaggio.

- **Primo passo, comune a ogni scenario:** le verifiche dell’ente (prima era
  «0 · Primo passo»).
- **Redigente:** 2 lo stato attuale dell’azienda, 3 la proposta, 4 il piano di
  sviluppo, 5 documenti e Relazione.
- **Ricevente:** 2 documenti ricevuti, 3 conferma di ciò che è stato letto, 4
  valutazione della proposta.
- **Decreto di liquidazione e cram down:** 2 provvedimento e documenti, 3
  confronto con la posizione dell’ente, 4 analisi critica e perdita.
- I titoli numerati a mano (pallini «1 · 2 · 3 ·» e «0 · Primo passo») sono
  spariti dal codice.

## 0.256.1 — 2026-11-24

LE FUNZIONI SI SCEGLONO AZIENDA PER AZIENDA.

Scelti il profilo e le aziende, nella gestione Utenti si dice per ciascuna
azienda che cosa quella persona legge e che cosa scrive: per esempio legge la
verifica amministrativa e scrive quella contabile, oppure legge gli scenari e
non li tocca. Le stesse funzioni possono valere in modo diverso da un’azienda
all’altra.

- **Il profilo resta la proposta di partenza.** Operatore propone scenari e
  check list in scrittura e il resto in lettura; Consultatore propone tutto in
  sola lettura, e per lui la scrittura non è selezionabile (la regola è anche
  nel server: un livello di scrittura inviato dal browser viene registrato
  come lettura).
- **I controlli d’accesso leggono la scelta.** Il livello effettivo su un
  modulo e un’azienda è quello scelto per quell’azienda; se non c’è, valgono il
  permesso di modulo e il tetto dell’associazione, come prima. La scrittura non
  concessa su un’azienda viene rifiutata anche quando il modulo altrove è in
  scrittura.
- **Niente più doppio selettore.** Il livello sull’associazione non si sceglie
  più a mano: si ricava dalle funzioni (scrittura se almeno una è in scrittura).
  Le funzioni delle aziende tolte vengono cancellate.
- Tabella nuova `permessi_azienda_utente`, creata a runtime e idempotente: gli
  schemi che non l’hanno ancora continuano a funzionare con il modello
  precedente.
- I passi delle verifiche usano ovunque il componente `PassoProcedura`: non
  restano numerazioni scritte a mano.

## 0.256.0 — 2026-11-24

I PASSI DELLE PROCEDURE SONO NUMERATI E SPIEGATI.

Ogni verifica accompagna chi la esegue: i passaggi hanno un numero, un titolo e
una frase che dice a che cosa serve quel passaggio. Il componente è uno solo
(`PassoProcedura`) e si usa nelle verifiche amministrativa, contabile e
aziendale e nella posizione dell’ente: niente più elenchi di riquadri senza
ordine dichiarato.

- **Verifica amministrativa** — il passo 1 si apre con un riquadro e il
  pulsante «+ Aggiungi nuova verifica» al posto del campo file nudo; l’esito è
  numerato dall’indicatore di attenzione al supporto decisionale. Il tasto
  «Verifica aziendale» non sta più qui: la verifica aziendale arriva quando le
  due verifiche hanno un senso insieme, e da qui si sarebbe potuti arrivare con
  l’amministrativa ancora aperta e senza la contabile.
- **Verifica contabile** — l’ordine è quello con cui la verifica nasce: visura
  storica, campi dell’ente, bilanci XBRL, prospetto e indici, differenziali e
  simulazione, report. Non presuppone più che la contabile si faccia dopo
  l’amministrativa: i reparti possono lavorarle in parallelo.
- **Adempimenti verso l’ente** — le righe sciolte dei periodi scoperti
  diventano una tabella con data, fonte, scadenza legale e ritardo in giorni.
- **Posizione ente** — il titolo dice «ente», le sezioni sono numerate, e dove
  il dato non torna si dice il perché: fonti del credito che non coincidono
  (tolleranza e che cosa allinea) e debito riaccertato (che cosa vuol dire e
  che cosa comporta). Quando la Check List non ha una valutazione pesata il
  link porta ai pesi, con l’invito all’amministratore per chi non li può
  modificare.

## 0.255.16 — 2026-11-23

- **La gestione utenti torna nel menù Utenti.** Creare un utente non si fa più dalla scheda
  dell’azienda su cui lavora: da /spazio/[codice]/utenti si scrive l’anagrafica, si sceglie il
  profilo e si spuntano le aziende attive. La pagina Operatori della singola azienda e il suo
  componente sono stati rimossi, con il pulsante che li apriva.
- **Due profili.** `OPERATIVO` lavora (scenari e check list in scrittura, il resto in lettura);
  `CONSULTATORE` legge tutto e non scrive niente. I flag iniziali vivono in
  `src/lib/profiliUtente.ts`, con i loro test.
- **Le funzioni si vedono alla fine del salvataggio.** Dopo la creazione compaiono username e
  password temporanea, poi l’elenco delle funzioni del profilo con i flag accesi: l’Admin li spegne
  o li riaccende e li salva con `impostaPermessiUtenteAction`. Il livello per azienda (sola lettura
  o lettura e scrittura) si sceglie nella stessa schermata, accanto a ogni azienda spuntata.

## 0.255.15 — 2026-11-23

- **La demo si rifà a tre aziende e tre tappe.** Meccanica Valsesia è completa (amministrativa,
  contabile, aziendale, accordo e cram down); Tessitura Lario si ferma alla contabile (visura,
  bilanci, parametri, nessun atto); Logistica Padana si ferma all’amministrativa (anagrafica,
  posizioni TS, soglie, nessun bilancio). Cantieri Brianza e Impianti Adriatica escono dal set,
  con i loro documenti e le loro varianti.
- **I percorsi dicono dove finiscono.** `profondita` per ogni azienda (`COMPLETA` o `CONTABILE`):
  il caricamento non crea gli scenari, le istruttorie e la verifica aziendale delle posizioni che
  non ci arrivano, così una tappa a metà non finge di essere completa.
- **I caricamenti seguono la posizione.** I documenti del set sono quelli che servono alla tappa di
  ciascuna azienda: la Meccanica ha proposta e dispositivo, Tessitura solo la contabile, Logistica
  fascicolo, certificazione, denunce e deleghe. Il pacchetto `/demo/documenti-demo.zip` è rigenerato
  con gli stessi file.
- **Solo il set demo, solo in demo.** In uno spazio demo l’upload riconosce i documenti del set dal
  nome (`eDocumentoDemo`) e rifiuta con 403 qualsiasi altro file; fuori dal demo la guardia non
  esiste e la produzione non cambia comportamento.

## 0.255.14 — 2026-11-23

- **Torna il livello di permesso per azienda.** L’associazione utente↔azienda esisteva già, ma
  senza profilo: chi era associato a un’azienda poteva tutto ciò che il suo permesso di modulo
  consentiva, su tutte le aziende. `utenti_aziende` ha ora `livello` (`LETTURA` oppure
  `SCRITTURA`), con le associazioni preesistenti che valgono `SCRITTURA`: nessuno resta chiuso
  fuori.
- **Creazione**: dal form «Nuovo operatore» nella scheda azienda il livello si sceglie insieme
  all’associazione. **Manutenzione e profilatura**: accanto a ogni operatore associato c’è il
  selettore del livello, salvato con `impostaLivelloAziendaAction`; associare o rimuovere
  un’azienda non azzera il livello delle altre.
- **Applicazione**: il livello per azienda è un tetto al permesso di modulo, applicato da
  `verificaAziendaConsentita` (quindi da `richiediAccessoAzienda` e `richiediAccessoScenario`
  quando chiedono la scrittura). Un Operatore in sola lettura su un’azienda non può modificarla
  nemmeno se il modulo è in scrittura; la regola pura sta in `src/lib/permessiAzienda.ts` con i
  suoi test. La panoramica Utenti mostra il livello accanto a ogni azienda.

## 0.255.13 — 2026-11-23

- **Un binario solo verso la verifica aziendale.** L’esito della verifica amministrativa offriva
  una voce «Scheda azienda» che apriva l’anagrafica, la quale si presentava con una propria
  barra delle tre verifiche: due pagine chiamate «verifica aziendale» e due documenti diversi.
  Ora quella voce porta alla verifica aziendale (fotografia, colonne del prospetto e tre
  scenari, con il documento da rilasciare), e l’anagrafica non ripete più i pulsanti delle
  verifiche: le tiene una sola pagina, con un rimando inverso «Anagrafica azienda» per
  correggere un dato senza tornare all’elenco.

## 0.255.12 — 2026-11-23

- **Liquidazione e cram down non chiedono più la posizione debitoria.** Il debito è quello
  accertato nella verifica amministrativa: la lettura del provvedimento parte dalle righe a
  livello azienda (le righe di scenario restano solo come riserva per gli scenari vecchi) e il
  banner dell’istruttoria rimanda alla verifica, non al passo di inserimento. Il passo
  `/scenari/[id]/situazione-debitoria` resta raggiungibile solo per gli scenari che hanno righe
  proprie, ed è motivato in `scripts/porte-rotte.json`.
- **Il documento di confronto diventa il report di supporto.** La pagina `/confronto` porta ora
  il confronto fra quanto dichiarato (crediti letti nel provvedimento), quanto accertato
  (posizione amministrativa) e quanto calcolato con i parametri dello spazio: voci con esito,
  recupero atteso, perdita, totali per rango, avvisi ed elementi contestabili, con legenda dei
  colori e stampa. Se il provvedimento non è ancora stato letto lo dice, senza inventare numeri.

## 0.255.11 — 2026-11-23

- **Si stampano gli studi di settore dell’azienda.** La pagina «Andamento del settore» —
  codice ATECO, serie ISTAT, crescita composta, destinazione dei costi ai ricavi e ai costi —
  aveva già tutto il necessario per essere un documento, ma nessun modo di portarlo via. Ora
  il pulsante «Stampa / PDF» sta in testata e sulla carta restano solo i numeri: i ritorni e
  il rimando alla verifica azienda spariscono (i margini A4 e i colori sono quelli di
  `globals.css`).

## 0.255.10 — 2026-11-23

- **I colori dicono una cosa sola, e adesso c’è scritto che cosa.** Verde, giallo, rosso e
  grigio esprimevano un giudizio con classi ripetute in ogni schermata, senza una legenda che
  dicesse a cosa corrispondevano. Il significato ora sta in un solo posto
  (`src/lib/colori/significato.ts`: favorevole / attenzione / allerta / senza giudizio), e le
  schermate che colorano un giudizio portano a margine la legenda che lo traduce. Blu e sky
  restano azione e identità di colonna: mai un giudizio, così «buono» resta verde e non blu.
- **Dove è entrata la legenda**: la barra delle tre verifiche nella scheda azienda (verde =
  completata, giallo = da fare, grigio = non disponibile, con la nota che il verde dice
  «chiusa» e non «favorevole»); il semaforo dell’attenzione (attenzione minima / da
  approfondire / priorità alta); le tabelle degli indici — prospetto contabile, configurazione
  indici, indici per periodo — con «dentro la soglia / oltre la soglia / non calcolabile»; il
  quadro della Check List.

## 0.255.9 — 2026-11-23

- **Le sotto-pagine legacy della scheda azienda non restano aperte da sole.** `bilanci`,
  `screening`, `checklist` e `indici` vivevano ancora come pagine raggiungibili solo da un
  vecchio segnalibro, dentro la scheda azienda, con l’uscita «Torna alle aziende» che non
  c’entrava con quello che si stava facendo. Ora ognuna porta alla sua casa nuova:
  `bilanci` → la verifica contabile, dove il caricamento XBRL è la prima sezione; `indici` →
  la configurazione XBRL, che ora contiene anche gli indici dell’azienda; `checklist` → la
  Check List dello scenario; `screening` rimandava già alla verifica contabile e resta così.
- **Il Test pratico ha una porta.** Era compilabile solo dalla pagina legacy della Check
  List, che teneva anche una seconda copia delle 56 domande su un archivio aziendale che
  nessun conteggio leggeva — la lavorazione della proposta conta le risposte dello scenario.
  Ora il Test pratico (Sezione I) apre la Check List dello scenario per il Redigente, con il
  ritorno alla lavorazione, e le domande sono una sola volta.
- **«Analisi Bilancio» non è più un percorso in tre schede.** Bilanci XBRL / Configurazione
  XBRL / Indici sparisce come sotto-navigazione insieme alle pagine che la componevano; la
  configurazione XBRL porta un’uscita esplicita alla verifica contabile, e il rimando «Vai a
  Bilanci XBRL» arriva alla sezione giusta invece che a una pagina doppia.

## 0.255.8 — 2026-11-23

- **«Torna alle aziende» non resta più un segnaposto.** Guardando la scheda in locale è emerso
  che, aprendo la scheda senza `?ritorno` — cioè dal caso più frequente, l’elenco o un URL
  diretto — l’uscita restava il ripiego del confine di sospensione: uno `<span>`, quindi non
  cliccabile. La via d’uscita spariva proprio quando serviva. Il componente non usa più
  `useSearchParams` (che sospende il render): il primo HTML contiene già un link vero
  all’elenco Aziende, e l’origine si applica appena il componente è vivo.
- **Con `?ritorno` l’uscita funziona come promesso**: dalla griglia delle iconografie
  l’etichetta è «Torna alle iconografie» e il clic riporta a `/ritratti`; senza origine è
  «Torna alle aziende» e porta all’elenco.

## 0.255.7 — 2026-11-23

- **L’iconografia non ha più una tab nella scheda azienda.** La tab doveva restare solo se
  la pagina fosse una vera rappresentazione, e la sola forma lecita resta la barra: le cinque
  dimensioni non si sommano e non hanno pesi, quindi una ragnatela a cinque assi con l’area
  riempita — o una bolla, che è un’area — reintrodurrebbe per via grafica il voto d’insieme
  che il modello rifiuta da sempre («due giudizi sulla stessa posizione e nessuno che dica
  quale credere»). Il grafico più leggibile non aggiungeva una lettura corretta: ne
  aggiungeva una proibita. La pagina resta, con le sue barre e i suoi quattro riquadri, e si
  raggiunge dalla voce «Iconografie» e dalla griglia che elenca le posizioni.
- **La barra delle direttrici resta a tre verifiche più Operatori**: sono le tappe del
  lavoro; la lettura d’insieme sta dove appartiene.

## 0.255.6 — 2026-11-23

- **«Torna alle aziende» torna dove si è entrati.** La scheda azienda si apre da più punti —
  l’elenco Aziende, la griglia delle iconografie, la verifica amministrativa — e l’uscita
  fissa a `/aziende` obbligava chi era entrato da altrove a ricominciare il giro da un menù
  che non era quello da cui veniva. Ora l’ingresso porta con sé la sua origine (`?ritorno=…`,
  lo stesso meccanismo dei rimandi ai Parametri) e l’uscita la segue: dalla griglia delle
  iconografie si torna alle iconografie, dall’elenco all’elenco.
- **Se l’origine manca, si esce dall’elenco Aziende** — non dai Parametri, che non sono una
  porta della scheda — e l’etichetta cambia con la destinazione: «Torna alle aziende»,
  «Torna alle iconografie», «Torna alla verifica amministrativa», «Torna alla dashboard».
  Le regole di sicurezza restano quelle di sempre: solo percorsi dello spazio di chi naviga,
  niente catene di ritorni, niente URL esterni.

## 0.255.5 — 2026-11-23

- **La scheda azienda non ha più una tab per il report.** Il foglio dell’iconografia si
  scarica già da tre punti: la griglia di ingresso, la mappa e il pulsante nero dentro
  l’iconografia stessa. Una quarta porta con lo stesso nome, in fila alle tab delle tre
  verifiche, faceva sembrare il report una quarta verifica da attraversare. Resta la tab
  «Iconografia», che non è il controllo che il documento esista: è la rappresentazione — i
  quattro riquadri e le barre delle dimensioni — e da lì il report si lancia.
- **«Torna alle aziende» riporta a un menù che dice il suo nome.** L’elenco su cui si usciva
  dalla scheda si intitolava «Verifica contabile aziendale»: chi tornava indietro credeva di
  essere finito in un’altra sezione. Ora la pagina si chiama «Aziende» e dichiara di essere
  il punto d’ingresso alle posizioni, con anagrafica, tre verifiche e iconografia.

## 0.255.4 — 2026-11-22

- **Il foglio dell’iconografia ha un budget di righe.** Le lacune entravano tutte e nessun
  conto verificava che il contenuto restasse su un A4: bastava una posizione con molte
  mancanze perché il foglio sforasse in silenzio, contro la promessa scritta in testata. Il
  modello ora costa le righe di ogni blocco — titoli e margini compresi, per stare larghi —
  contro `RIGHE_FOGLIO` (66: i 279 mm utili di un A4 divisi per i 4,2 mm di una riga media) e
  tiene le
  lacune finché il conto regge. Quelle che restano fuori si contano (`mancanzeOltre`) e la
  pagina le dichiara — «e altre N lacune: stanno nell’iconografia a schermo» — invece di
  perderle o di allungare il foglio.
- **Un test difende la pagina unica.** Quaranta lacune lunghe non devono far superare il
  budget; una lacuna più lunga del budget restante non deve fermare quelle brevi che seguono;
  una posizione normale non deve perdere nemmeno una lacuna.

## 0.255.3 — 2026-11-22

- **Lo stile della carta sta in un posto solo.** Canvas, foglio 210×297, barra dei comandi,
  margini di `@page` e regole di stampa del report dell'iconografia duplicavano quelli del
  report della verifica amministrativa: ora li produce `stileFoglioA4`
  (`src/lib/stampe/foglioA4.ts`), che i due documenti chiamano con i propri margini. Le
  tipografie restano nelle due pagine, dove si leggono insieme al contenuto.
- **Meno rami nel report dell'iconografia.** Il tono del semaforo e la parola da stampare accanto
  all'etichetta li decide il modello (`componiReportIconografia`) invece della pagina, che non ha
  più mappe dell'esito né il caso «Attenzione (attenzione)». L'arco della copertura usa
  `pathLength`, quindi la percentuale è il trattino e non si ricalcola la circonferenza; il campo
  `cosa` delle direttrici, mai stampato, è uscito dal modello.
- **La posizione incompleta si stampa con le sue lacune scritte.** Provato il foglio su una
  posizione mai verificata: le direttrici dicono che cosa manca, il riquadro finale elenca le
  quattro lacune e il giudizio dichiara la copertura 0/4. Due punti si leggevano male e sono
  corretti: l'elenco «Accertato» vuoto stampava un trattino isolato — ora dice «Nessun elemento
  accertato.» — e le cinque barre a zero, tutte «non misurate», sembravano un'intensità nulla:
  accanto al grafico una riga dichiara che manca il dato.
- **I nomi tornano quelli della piattaforma.** Il bottone del report si chiama «Report PDF», come
  quello della verifica amministrativa, e non più «Report A4»: è lo stesso gesto, e due nomi per
  lo stesso gesto confondono. Sul foglio lo stato delle direttrici si colora sul codice della
  verifica (COMPLETO/PARZIALE…), non sull'etichetta tradotta; il riquadro delle lacune riprende
  il titolo dell'iconografia a schermo, «Che cosa l'iconografia non dice».

## 0.255.2 — 2026-11-22

- **La voce di menu «Ritratti» si chiama «Iconografie»**, e con lei il titolo della pagina,
  i bottoni delle posizioni e il titolo della scheda. Il percorso resta `/ritratti`: è un
  indirizzo, non un'etichetta, e cambiarlo romperebbe i collegamenti già in giro.
- **Ogni iconografia ha il suo report A4.** Un foglio solo, con tabelle e due grafici: impresa
  e posizione, il giudizio con l'arco della copertura, le tre direttrici con lo stato e ciò che
  resta, le cinque dimensioni come barre d'intensità, l'elenco di ciò che è accertato e di ciò
  che resta da accertare, e in coda le mancanze dichiarate. Si apre dalla posizione e
  dall'elenco, e parte direttamente in stampa (Stampa → Salva come PDF).
- **Il report non ricalcola nulla.** `componiReportIconografia` riduce il ritratto già composto:
  esiti, date, coperture e intensità entrano ed escono identici. Gli elenchi che non starebbero
  sul foglio si riducono alle prime voci, con «e altre N voci» scritto nel documento e il
  rimando al testo integrale a schermo: nessun taglio silenzioso.

## 0.255.1 — 2026-11-22

- **Il debito memorizzato non si perde più sulle posizioni dell'ente.** Il riallineamento della verifica
  amministrativa legge solo la certificazione dei debiti e le posizioni del triage: quando la cifra
  stava nelle posizioni registrate per l'azienda (`debiti_ente`) non la trovava e la toglieva, così
  il ritratto tornava a dire «nessun debito memorizzato» pur con la verifica fatta. Ora quella
  tabella è la terza lettura — dopo certificazione e triage, e senza contare le copie su scenario —
  con la fonte «posizioni» dichiarata e contributi e sanzioni distinti.
- **Il seed della demo usa la stessa regola.** Il debito delle aziende demo viene composto dalla
  funzione che usa il prodotto (`snapshotDebitoEnteDaPosizioni`), quindi la cifra del seed e quella
  ricavabile dagli archivi coincidono: per Tessitura Lario 152.000 € (contributi 140.000, sanzioni
  12.000), coerente con le posizioni INPS della posizione.

## 0.255.0 — 2026-11-22

- **La demo nasce con una posizione al ritratto completo.** Il seed del percorso ente chiude ora
  contabile e verifica aziendale di Tessitura Lario: visura del fascicolo demo, parametri dell'ente
  (matricola INPS, posizione Gestione Separata, codice CSC, codice autorizzazione, sede competente)
  e fotografia salvata come base della proposta. Cancellando `.dati-demo` il ritratto completo si
  rivede senza rifare le verifiche a mano; le altre posizioni restano a metà di proposito, così si
  vedono entrambi i rami.
- **Il debito memorizzato c'è.** Il seed scrive `debiti_ente_memorizzati` dalle posizioni dell'ente
  (contributi e sanzioni distinti, fonte «triage» dichiarata, ripartizione non inventata): i ritratti
  non dicono più «nessun debito memorizzato» e la contabile trova la cifra per il ponte.
- **Perché una verifica aziendale è chiusa, ora è dichiarato.** La base della proposta è un dato
  dell'azienda (`verifiche.baseAziendale`) e non più dedotta dalla natura dello scenario: anche una
  liquidazione con le due verifiche pronte può chiudere l'aziendale. Il seed resta idempotente e non
  sovrascrive visure, parametri e cifre già presenti.

## 0.254.0 — 2026-11-21

- **Il ritratto aziendale, prima versione.** Una pagina per azienda
  (`/spazio/[codice]/aziende/[id]/ritratto`) che mette in quattro riquadri quello che il sistema ha
  già sviluppato: l'impresa e i dati acquisiti, le tre
  direttrici con il loro stadio e ciò che manca a ciascuna, l'esito unico della verifica con la
  copertura e le due liste (accertato / da accertare), le cinque dimensioni che spiegano l'esito con
  determinanti e lacune.
- **Nessun numero nuovo e nessun totale.** Il modulo puro `src/lib/ritratto/ritratto.ts` (con i suoi
  test) non ricalcola nulla: legge lo stato delle direttrici da `statoDirettrici` e il giudizio da
  `componiEsitoVerifica`. Le barre delle dimensioni dicono quanto pesa ciascuna, non sono un voto e
  non si sommano: il giudizio resta quello del semaforo, e la copertura resta un elemento di primo
  piano.
- **Che cosa il ritratto non dice.** Un riquadro in chiusura dichiara le parti mancanti — verifica
  amministrativa non eseguita, contabile incompleta o non leggibile, fotografia non salvata,
  dimensioni non misurate — invece di lasciare che una fotografia sintetica sembri completa.
- **Una voce di menù sua: «Ritratti».** Sta dopo «Verifica azienda» e prima di «Scenari» perché è
  l'ultima lettura del percorso: legge ciò che le tre verifiche hanno già accertato, mentre gli
  scenari rappresentano il futuro. La pagina elenca le aziende attive con lo stadio di ciascuna
  direttrice: quelle che hanno chiuso tutte e tre le attività aprono il ritratto completo, le
  altre trovano scritto che cosa manca (con il link per andarci) e possono leggere il ritratto
  parziale, che dichiara le proprie lacune. Il ritratto non si apre più dalla testata della
  scheda: la sua casa è questa voce, in chiusura del percorso.

---

## 0.253.0 — 2026-11-21

- **La terza direttrice si accende quando la verifica aziendale è stata letta, non quando arriva il
  debito.** Il verde di «Verifica aziendale» scattava appena la verifica amministrativa memorizzava
  il debito dell'ente: il debito è un dato in ingresso, non la lettura incrociata, e la barra
  dichiarava fatto un lavoro che nessuno aveva ancora fatto. Ora il verde vuole la fotografia
  salvata come base della proposta (`verifica_azienda_simulazioni.base_per_proposta`), e la
  direttrice resta parziale finché la contabile non è completa. La contabile, dal canto suo, mostra
  il suo stato vero: completa con visura, parametri e almeno un bilancio; parziale con uno dei tre.
- **I tre semafori hanno una regola sola.** La scheda azienda li calcolava per conto suo e la
  dashboard per un altro: due modi di dire la stessa cosa. La regola vive in
  `src/lib/verificaAzienda/direttrici.ts` (pura, 4 test) e la leggono entrambe, così non possono
  più accendersi su segnali diversi. `avanzamento.ts` non guarda più il debito né gli anni XBRL
  sciolti: riceve i segnali e li passa alla regola (12 test, compreso il caso «contabile completa
  ma base non salvata → parziale»).
- **La verifica contabile non numera più le sue sezioni.** Le intestazioni dicevano 1–4 su sei
  blocchi: la numerazione è tolta da «Bilanci XBRL», «Prospetto a scalare e indici», «Report
  contabile» e «Differenziali e simulazione», e resta solo l'ordine di lettura. Sparisce anche la
  seconda copia del documento: quello che il pulsante chiama «report contabile» era «fotografia»
  nell'URL, con un motore che ristampava gli stessi numeri. Ora c'è un nome solo, il percorso
  `/fotografia` rinvia a `/report` per non spezzare i segnalibri, e `src/lib/contabile/fotografia.ts`
  con il suo test è eliminato.
- **La simulazione contabile si salva senza le due quote di crescita.** Il motore la applica già
  dentro le colonne: le colonne `crescita_storica_pct` e `crescita_applicata_pct` non venivano più
  lette e ora restano ai loro difetti, con un test PGlite che copre il salvataggio.

## 0.252.0 — 2026-11-20

- **La verifica aziendale non affianca più le due verifiche: le incrocia.** Cinque letture
  attraversano amministrativa e contabile — il credito dell'ente contro il debito dichiarato nel
  bilancio, l'esito amministrativo contro gli indici oltre soglia, la continuità dichiarata dagli
  amministratori contro il patrimonio netto, la capacità di risposta contro il credito vantato, il
  perimetro delle dimensioni coperte dall'una e dall'altra. Ogni incrocio dichiara che cosa vede
  ciascuna verifica, se concordano o divergono, che cosa significa leggerle insieme e — quando
  divergono — l'errore che la spiegazione evita. Composizione pura e testata
  (`src/lib/verificaAzienda/interpolazione.ts`, 8 test).
- **Una fotografia complessiva da rilasciare all'ente.** La nuova pagina
  `verifica-azienda/[id]/fotografia` stampa il documento che l'ente porta con sé: la sintesi della
  posizione, gli incroci con le loro nature, ciò che l'ente vanta, ciò che dicono i numeri, ciò che
  l'azienda può rispondere, dove le due letture divergono e ciò che manca per chiudere la
  fotografia. La scheda della verifica aziendale mostra lo stesso contenuto: una sola lettura
  (`leggiFotografiaComplessiva`), non due copie.
- **Le divergenze non si spengono.** Una dichiarazione di continuità accanto a un patrimonio netto
  negativo, un'esito amministrativo rosso accanto a indici in soglia, una cassa che copre il
  credito accanto a una segnalazione: ogni caso resta scritto con la sua natura (fatto accertato,
  dichiarazione, proiezione, aritmetica) e con la ragione per cui le due letture possono divergere
  senza che una sia sbagliata. Nessuna conclusione giuridica: la scelta resta al valutatore.

## 0.251.0 — 2026-11-20

- **Un report per ogni tabella, e uno che le tiene insieme.** La verifica contabile produce tre
  tabelle che dicono cose diverse: prospetto depositato, differenziali (scarto di ogni anno dalla
  base, in euro e in punti, con il passo) e simulazione (valori storico e calcolato fino all'anno
  della verifica). Ognuna ha ora il suo documento stampabile — `/verifica-contabile/[id]/report/`
  `prospetto`, `differenziali`, `simulazione` — con i valori e lo spazio per la spiegazione.
  Il report contabile (`/verifica-contabile/[id]/report`) le mette in fila e ci aggiunge le note
  integrative del bilancio: si legge come un documento solo e non rimanda più alla fotografia per
  i numeri che lo sostengono. Composizione pura in `src/lib/contabile/reportContabile.ts`, con i
  suoi test.
- **La spiegazione dei valori si scrive e si stampa.** Accanto a ogni tabella il valutatore dice
  che cosa spiegano quei numeri (`verifica_contabile_spiegazioni`, una riga per azienda e tabella,
  creata a runtime). Il testo salvato entra nel report stampato; quando manca, sulla carta resta lo
  spazio per scriverlo a mano, così chi firma vede che quella riga è ancora da dire. Il testo vuoto
  cancella la riga: una spiegazione tolta non resta a stampare.
- **Le note integrative sono il documento, non una sintesi.** Il report le legge dall'istanza XBRL
  con `selezionaNote` (sezioni rilevanti, testi ripuliti, taglio dichiarato) e le accosta ai numeri
  che spiegano. Senza note il documento lo dice, invece di riassumere una nota che non c'è.

## 0.250.0 — 2026-11-20

- **Le tre direttrici si leggono come tre cose diverse.** La dashboard mandava ogni posizione
  sulla scheda dell'azienda — la vecchia sequenza «Anagrafica → Analisi Bilancio → Verifica
  contabile → Check List» — e chi arrivava da «Verifica amministrativa» o da «Scenari» finiva in un
  punto che non c'entrava. Ora la riga del riepilogo apre dove la posizione si sta lavorando: la
  prima tappa cominciata (contabile, poi aziendale), altrimenti il triage, e quando le tre verifiche
  sono chiuse la verifica aziendale, che è la fotografia completa. La regola è pura e testata
  (`hrefPosizione` in `src/lib/dashboard/avanzamento.ts`).
- **La scheda dell'azienda non è più il percorso dello screening.** La barra dei passi è sostituita
  dalle tre direttrici: verifica amministrativa (il triage), contabile (il dato XBRL) e aziendale
  (le due lette insieme). Le vecchie sotto-pagine restano al loro URL finché non si ripuliscono, ma
  non sono più una tappa da attraversare, e la verifica amministrativa di una posizione già presa in
  carico si riapre nella sua Posizione, non nella scheda dell'anagrafica.
- **La verifica contabile comincia dai numeri.** L'ordine è quello della direttrice: 1. bilanci XBRL, 2. prospetto a scalare e indici, 3. differenziali e simulazione fino all'anno della verifica, 4. report contabile stampabile. Visura storica e parametri dell'ente scendono in fondo come
  corredo dichiarato: identificano l'azienda presso l'ente e non sono la verifica.
- **I parametri dell'ente hanno un nome solo.** La sezione mostrava «Parametro 1…10» e poi le
  mascherava con le voci configurate nello spazio, così sembravano due cose. Ora compaiono solo i
  campi attivi con l'etichetta dell'ente; se lo spazio non ne ha configurati la sezione lo dice e
  manda a configurarli, invece di inventare nomi.
- **La simulazione si salva per la verifica azienda.** La simulazione alla data della verifica non è
  più un calcolo da guardare e perdere: `salvaSimulazioneContabileAction` la ricalcola dal dato
  (mai da ciò che manda il browser) e la conserva in `verifica_azienda_simulazioni` come base della
  posizione, con le colonne storico/calcolato e le avvertenze. Le simulazioni precedenti restano
  scritte e perdono solo il ruolo di base.

## 0.249.0 — 2026-11-19

- **Il debito dell'ente esce dal Piano-ponte** (secondo passo del piano di rimozione). Il calcolo
  degli snapshot — certificazione dei debiti, posizioni del triage, scala di ripiego — e il tipo del
  debito (`DebitoEntePonte`) vivevano in `src/lib/ponte`, ma non sono una nozione del ponte: nascono
  dalla verifica amministrativa e da lì servono alla contabile e alla memorizzazione. Ora stanno in
  `src/lib/debitiEnte` (`debitoEnte.ts`, `types.ts`), con i loro test, e il ponte li importa come
  chiunque altro. Nessun comportamento cambia: sono gli stessi calcoli, spostati; il ponte, le sue
  azioni e i suoi dati restano al loro posto, e la rimozione prosegue nei passi successivi.

## 0.248.0 — 2026-11-18

- **La valutazione completa dell'ente non aspetta più il Piano-ponte** (primo passo del piano di
  rimozione). Il vincolo legava una funzione nuova a una vecchia: chi aveva i bilanci in archivio ma
  non aveva calcolato il ponte restava fermo, e il ponte lo si poteva non volere. La condizione ora è
  la presenza della contabile — almeno un bilancio XBRL — oppure la dichiarazione esplicita di
  procedere senza («Procedi senza bilancio XBRL»), che arriva anche al server e lascia l'assenza
  scritta nella relazione. La regola è pura e testata
  (`src/lib/screening/prerequisitiValutazione.ts`): l'azione la applica, la schermata la mostra, e la
  prima elaborazione automatica al salvataggio dei parametri resta senza vincoli.
- **Il tab Piano-ponte non è più una tappa obbligata.** Si apre sempre e diventa verde quando il
  ponte è calcolato; la valutazione completa non dipende più da lui. Nulla è stato cancellato: il
  ponte, le sue azioni e i suoi dati sono ancora lì — questo è il primo passo, la rimozione viene
  dopo, nell'ordine già scritto.

## 0.247.0 — 2026-11-18

- **Il report conclusivo dice che cosa resta da decidere.** Il documento si chiudeva con le strade
  possibili, ma non con la domanda che chi legge porta con sé: se lo scenario valutato sta in piedi
  e, se non ci sta, quale strada lascia all'ente la perdita minore. La nuova sezione «La decisione
  che resta» (`src/lib/reportAzienda/decisioneFinale.ts`, con i suoi test) dichiara il piano
  mancante o non leggibile, l'impraticabilità quando la contabile la sostiene (patrimonio netto
  negativo, indici oltre soglia), accosta i recuperi già calcolati dalla verifica azienda di
  liquidazione giudiziale e cram down indicando la perdita minore, e pesa la documentazione
  mancante (peso alto quando senza quel documento la conclusione cambia, medio quando toglie forza
  alla lettura). Nessuna conclusione giuridica: il confronto è sui numeri configurati nell'ente.
- **La risposta della check list si riscrive prima di cancellare la vecchia.** Il riallineamento al
  prodotto attuale inserisce la riga nuova e solo dopo toglie quella scritta sotto l'id vecchio: un
  errore in scrittura lascia la risposta dov'era, invece di perderla. La lettura successiva la
  ritrova.

## 0.246.0 — 2026-11-18

- **La risposta della check list non dipende più dal numero di riga del prodotto.** `prodotti_ente.id`
  è una SERIAL: ricreare il prodotto (un ripristino, una configurazione rinnovata, due ambienti con
  la stessa configurazione e id diversi) cambia il numero, e le risposte restavano scritte sotto un
  id che non esiste più — la check list sembrava vuota e il salvataggio rispondeva «Prodotto non
  trovato.» con la domanda davanti. Accanto alla risposta si conserva ora la chiave stabile del
  prodotto (direttrice + nome, la stessa dell'indice unico) e ogni lettura riporta la riga sul
  prodotto di adesso (`src/lib/prodotti/risposteProdotti.ts`, con i suoi test). Il salvataggio cerca
  il prodotto per id e, se l'id non c'è più, per la chiave che la scheda porta con sé: la risposta
  finisce sulla riga giusta invece di perdersi, e la riga vecchia non resta a contare due volte.
  Le righe senza chiave e con un id sparito restano scritte e fuori dal quadro: non si attribuiscono
  a caso. La colonna `prodotto_chiave` si aggiunge da sola agli spazi già attivi, senza migrazioni.

## 0.245.0 — 2026-11-18

- **In portable una riga trovata non è più «nessuna riga».** PGlite restituisce `affectedRows: 0`
  anche per un `SELECT` che trova righe; il wrapper ne ricavava `rowCount` e ogni controllo
  `rowCount === 0` concludeva che la riga non c'era. Effetto osservabile: la check list dei
  prodotti mostrava le domande e al primo salvataggio rispondeva «Prodotto non trovato.» con il
  prodotto nella tabella. Ora le righe lette valgono sempre più di `affectedRows`
  (`src/lib/portable/risultato.ts`, con i suoi test), e vale per ogni azione che controlla
  `rowCount` dopo una lettura, non solo per la check list.
- **La check list dei prodotti si legge meglio.** Le domande demo sono riscritte su fatti
  verificabili (`… prima che scadesse l'avviso`, `… senza solleciti`, un anno senza deposito) e
  una legge il «Sì» come risposta negativa: il quadro conta le risposte secondo la polarità scelta
  in configurazione, non secondo la parola, e il riepilogo dichiara quante domande hanno la
  polarità invertita.
- **L'upload non richiede più `Content-Length`.** Le route `blob-upload` e `xbrl/parse`
  rifiutavano con 413 un corpo senza lunghezza dichiarata: è il caso di un corpo trasmesso a pezzi
  dietro un proxy — l'anteprima cloud — dove ogni PDF veniva respinto. Ora il tetto si applica al
  corpo letto, a blocchi, e si ferma appena lo supera (`src/lib/file/corpoLimitato.ts`).
- **La consegna su `main` può chiudere verde.** `npm run consegna` su `main` attendeva anche le due
  anteprime Vercel, che per un push su `main` non esistono: la consegna restava in corso per
  sempre. Su `main` ora si attendono le produzioni e la CI; le anteprime restano attese sui rami di
  lavoro, dove il push le genera davvero.
- **Il credito dei servizi a pagamento ha un pannello.** `Superadmin › Servizi a pagamento` chiede
  al fornitore lo stato di Anthropic (chiave, credito, limiti), GitHub (richieste residue e
  rinnovo), archivio file e database, con il rimedio per ogni stato; sotto, i consumi AI delle
  ultime 24 ore. «Credito esaurito», «limite raggiunto» e «chiave non valida» non sono la stessa
  cosa e non hanno lo stesso rimedio: il pannello li distingue invece di riportare un generico
  errore.
- **La dashboard dice a che punto è ogni posizione.** Un riepilogo unisce i quattro pannelli in una
  riga per azienda con quattro tappe (amministrativa, contabile, completa aziendale, scenari) e la
  simbologia piena/mezza/vuota: chi ha dieci aziende in verifica vede subito chi ha finito e chi è
  fermo, senza riconoscere la stessa azienda in quattro elenchi.

## 0.244.1 — 2026-11-17

- **Lo storico della Posizione non si svuota più se una colonna manca.** `ottieniStoricoVerificheAction`
  leggeva autore e modalità in un colpo solo: su uno spazio creato prima della 0.244.0 e non ancora
  riallineato la query falliva e la pagina mostrava «nessun atto datato», come se le verifiche non
  fossero mai state eseguite. Ora, se la lettura con le colonne dell'autore fallisce, si rilegge
  senza: le righe restano, l'autore compare come «non registrato» e la pagina lo dice.
- **La colonna della modalità si aggiunge dove si aggiunge quella dell'autore.** In
  `assicuraTabellaAziende` l'`ALTER TABLE … ADD COLUMN IF NOT EXISTS verifica_eseguita_da_modalita`
  sta accanto a `verifica_eseguita_da`: ogni spazio esistente la riceve alla prima apertura, senza
  toccare le verifiche già registrate, che restano con modalità null.

## 0.244.0 — 2026-11-17

- **La decisione deve stare in piedi con la posizione.** «Proseguire» su una posizione bloccata
  ora si rifiuta: la traccia avrebbe annotato un atto che i numeri smentiscono. Gli altri esiti —
  chiedere documenti, rimandare, archiviare — restano sempre possibili, anche quando la posizione
  è ferma. La regola è pura e testata (`validaCoerenzaDecisione`), e il messaggio elenca il primo
  blocco che la impedisce.
- **La firma verifica la posizione, non il modulo.** La pagina manda un'impronta dei numeri su cui
  si firma — credito, copertura, dimensioni fuori, grado, numero di blocchi, quadratura, scoperto.
  Prima di scrivere, l'azione rilegge la posizione con la stessa lettura della pagina, ricalcola
  l'impronta e rifiuta se è diversa: meglio un rifiuto che una decisione annotata con numeri che
  nessuno ha visto. Il modulo ricarica i numeri nuovi lasciando scritto il motivo.
- **Credito e copertura non arrivano più dal browser.** Li legge il server al momento della firma,
  insieme al grado e al numero di blocchi, e li annota in `pratica_decisioni` (`stato_grado`,
  `stato_blocchi`, aggiunte idempotenti). La traccia mostra «firmata con 1 blocco»: chi rilegge sa
  su che cosa si è deciso.
- **Le verifiche in ispezione si dichiarano.** Anche la verifica amministrativa registra la
  modalità di chi la esegue (`aziende.verifica_eseguita_da_modalita`), non solo il nome. La
  testata e la cronologia della Posizione scrivono «in ispezione» accanto all'atto: un documento
  letto in salvagente non diventa un atto dell'ente.
- **Una lettura sola per pagina e azione.** Le dodici fonti della posizione si leggono in
  `src/lib/posizionePratica/letturaPosizione.ts`: la posizione mostrata e quella verificata alla
  firma non possono più essere due posizioni diverse.

## 0.243.0 — 2026-11-17

- **In salvagente la decisione non si firma più.** Nella prova della 0.242.4 una decisione era
  finita in traccia come «superadmin · sessione Superadmin»: tecnicamente corretta, ma era un
  atto dell'ente firmato dall'assistenza. Ora l'azione rifiuta la registrazione in ispezione e il
  modulo spiega perché, invece di offrire un pulsante che produce una firma sbagliata.
- **La traccia non si modifica né si cancella.** Un trigger `BEFORE UPDATE OR DELETE` su
  `pratica_decisioni` rifiuta la correzione a mano: una traccia modificabile non è una prova.
  Le righe già scritte restano, e la funzione si ricrea a ogni apertura senza duplicare il
  trigger.
- **L'autore resta leggibile nel tempo.** `leggiDecisioniPratica` verifica se la riga utente che
  ha firmato esiste ancora: l'elenco mostra «utente #12 · non più attivo» invece di far sparire o
  confondere un firmatario disattivato. Le decisioni senza id (salvagente, righe anteriori alla
  0.242.4) restano dichiarate come tali.
- **La traccia si cerca.** Filtri per autore, motivo, esito e periodo (`filtraDecisioni`, pura e
  testata) con il conteggio «quante di quante»: un registro che si può solo scorrere non serve a
  chi deve mostrare «tutte le decisioni di giugno».
- **Anche le verifiche hanno un autore.** `verifiche_apertura` guadagna `aperta_da`,
  `aperta_da_id` e `aperta_da_modalita` (idempotenti), e `aziende.verifica_eseguita_da` registra
  chi ha chiuso la verifica amministrativa. La pagina della Posizione lo mostra nella testata e
  nella cronologia; le verifiche anteriori restano senza autore e lo dichiarano.
- **La cronologia degli atti.** `componiPosizione` restituisce gli atti in ordine di tempo —
  verifica amministrativa, contabile, visura, flussi, debito riaccertato e decisioni — con data e
  autore. La pagina era ordinata per argomento: nessuno poteva dire che cosa era successo prima.
- **La copertura dice quale dimensione manca.** La testata mostra «fuori: …» con i nomi delle
  dimensioni scoperte, non solo «3/4»: l'informazione c'era già e non si vedeva.
- **Ogni «non calcolabile» dice che cosa manca.** `BreakEvenAccordo` porta `mancanti` (credito,
  disponibilità, percentuali del rango, flusso) e la pagina lo scrive: chi legge sa che documento
  chiedere invece di indovinare.
- **Un solo formattatore per gli importi.** `src/lib/formato/numeri.ts` scrive numeri, euro e
  date; la locale italiana non separa le quattro cifre (7782 accanto a 77.090), quindi il
  raggruppamento è esplicito. Un test verifica che i file della Posizione non chiamino più
  `toLocaleString` per conto loro.
- **La demo e i test usano gli stessi numeri.** `src/lib/demo/numeriPosizioneDemo.ts` è la fonte
  unica di credito, cassa, scoperto e recupero minimo della demo: i test della composizione li
  importano e un test di coerenza li confronta con il percorso demo, così la pagina non può
  mostrare numeri che i test non conoscono.
- **`npm run demo` ricrea l'ambiente locale in un comando.** Script `scripts/demo-locale.mjs`:
  PGlite cifrato in `.dati-demo/` (nessun Postgres da installare, i dati sopravvivono al riavvio
  del runner), due spazi portable e — con `PORTABLE_SEED_ENTE_DEMO=1` — il percorso demo
  dell'ente con Tessitura Lario già pronta. Usa la build di produzione, perché in questo
  ambiente `next dev` non compila `pg`; se la build manca la costruisce una volta.
- **Ancore alle sezioni della posizione.** Un indice in testa e gli `id` sulle sezioni: un punto
  della posizione si cita in una mail con un link, invece di rispiegarlo a voce.
- Test: 29 nuovi (formattatore, filtri, cause del non calcolabile, cronologia, demo coerente,
  registro su PGlite con immutabilità e autore attivo). Verificato: `tsc` 0 errori, `next lint` 0
  errori, 1944 test verdi, `npm run build` verde; `npm run demo` avviato e login 200.

## 0.242.4 — 2026-11-16

- **La traccia delle decisioni porta anche l'id di chi firma.** La 0.242.3 aveva tolto la casella
  «chi decide» e ricavato l'autore dalla sessione, ma salvava solo il nome: due utenti omonimi, o
  un utente rinominato, rendevano la riga indistinguibile. Ora `pratica_decisioni` ha
  `autore_id` e `autore_modalita` (`ADMIN_SPAZIO` | `OPERATORE` | `SALVAGENTE`), valorizzati
  dall'azione con `contesto.adminId ?? contesto.utenteId` e la modalità di accesso: l'id da solo
  sarebbe ambiguo fra `admin_workspace` e `utenti_spazio`, la coppia no. Il modulo mostra
  «utente #12» accanto alla data, o «sessione Superadmin» quando non c'è una riga utente (il
  Superadmin in salvagente).
- **Le tabelle esistenti si aggiornano da sole**, senza perdere le righe della 0.242.0:
  `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`; le decisioni già scritte restano con id null e il
  nome di allora.
- Test: la bozza ora porta l'id, e un id impossibile (0 o frazionario) viene rifiutato dalla
  validazione.
- Verificato: `tsc` 0 errori, `next lint` 0 errori, 1915 test verdi, `npm run build` verde.

## 0.242.3 — 2026-11-16

- **La decisione si firma con la sessione, non con una casella di testo.** Il modulo chiedeva
  «chi decide» in un campo libero: chiunque poteva scrivere il nome di un altro, e una traccia
  compilabile con un nome falso non è una traccia. Ora `autoreDaSessione()` ricava l'autore
  dall'utente autenticato (`username`, altrimenti l'email), l'azione
  `registraDecisionePraticaAction` lo riapplica lato server e non accetta più un autore dal
  browser, e il modulo mostra la firma invece di chiederla. Se la sessione non porta alcun nome
  l'azione rifiuta: nessun autore inventato.
- **La posizione composta restituisce solo ciò che la pagina rende.** `PosizioneComposta`
  perdeva `ragioneSociale`, `dataRiferimento`, `copertura` e `qualitativo`: nessuno li leggeva,
  e il quadro qualitativo era una seconda copia di quello che `confronto` già porta. Restano
  `coperturaTesto` (per la testata), `credito` e `testoRichiesta` per le decisioni; la ragione
  sociale resta un ingresso, perché serve alla richiesta all'azienda.
- Test: tre casi su `autoreDaSessione` (username, email di riserva, nessun nome) e il caso della
  check list incompleta ora legge il quadro dentro `confronto`.
- Verificato: `tsc` 0 errori, `next lint` 0 errori, 1914 test verdi, `npm run build` verde.

## 0.242.2 — 2026-11-16

- **La Posizione si compone in `src/lib`, non nella pagina.** Quadratura del credito, quadro
  qualitativo, letture a confronto, richieste all'azienda, prontezza, invecchiamento, punto di
  pareggio e piano in essere erano calcolati dentro il componente (569 righe): l'unico modo di
  provarli era aprire la pagina con i dati giusti. Ora `componiPosizione(dati, adesso)` in
  `src/lib/posizionePratica/composizione.ts` riceve ciò che le fonti hanno già letto e restituisce
  la posizione composta; la pagina legge, chiama la funzione e rende (436 righe).
- La funzione è pura: nessun accesso al database, nessun motore richiamato, e `adesso` è un
  ingresso, così la validità di una posizione si prova senza aspettare sei mesi. Le stesse regole
  restano nei loro moduli (`quadratura`, `prontezza`, `invecchiamento`, `divergenze`, `richieste`,
  `breakEven`, `pianoInEssere`): `composizione.ts` le mette in fila, non le riscrive.
- Nove test nuovi sulla composizione: posizione completa, credito divergente, check list
  incompleta, fotografia assente, debito riaccertato dopo la verifica, flussi scoperti, verifica
  scaduta, debito non accertato, copertura parziale.
- Verificato: `tsc` 0 errori, `next lint` 0 errori, 1911 test verdi, `npm run build` verde; la
  pagina della demo mostra gli stessi numeri di prima (scoperto 77.090 €, recupero minimo 30.400 €).

## 0.242.1 — 2026-11-16

- **Il quadro qualitativo si legge una volta sola.** La regola dei due terzi, la valutazione pesata
  al 50% e la decisione che il quadro pesa solo a check list completa erano scritte due volte:
  nell'azione dell'indicatore e nella pagina della Posizione. Le due copie divergevano già — la
  pagina mostrava il quadro anche su una check list a metà, l'indicatore no. Ora stanno in
  `src/lib/checklist/letturaQualitativa.ts` (`componiLetturaQualitativa`,
  `leggiQualitativaAzienda`), come la lettura della fotografia in `letturaVerifica.ts`: l'indicatore
  e la Posizione chiamano la stessa funzione.
- La lettura dichiara anche perché il quadro resta fuori (check list incompleta con i numeri,
  nessun prodotto in elenco, nessuna domanda chiusa) e restituisce la sintesi letta, così la pagina
  non la rilegge per comporre le richieste di documenti.
- Verificato: `tsc` 0 errori, `next lint` 0 errori, 1902 test verdi, `npm run build` verde.

## 0.242.0 — 2026-11-16

- **Una posizione, un documento.** Le quattro verifiche dicevano ciascuna se stessa; nessuna diceva
  la cosa che serve a chi decide. Nuova pagina _Posizione_ della pratica
  (`verifica-salute/[aziendaId]/posizione`), raggiungibile dalla verifica amministrativa e stampabile
  così com'è: stato, credito e quadratura, date, letture a confronto, accordo e procedure, documenti
  da chiedere, decisioni, glossario. Non ricalcola nulla per conto suo.
- **Il credito quadra, o si dice che non quadra.** `quadraturaCredito` confronta il debito accertato,
  la certificazione dei debiti e — senza farla entrare nel confronto — l'esposizione contributiva,
  che è un sottoinsieme. Tolleranza un euro; oltre, la pagina dichiara lo scostamento invece di
  mostrare due cifre vicine che sembrano la stessa. È la divergenza vera che resta dopo che la
  0.240.0 ha eliminato quella finta.
- **Quanto è pronta la posizione.** `valutaProntezza` distingue blocchi (amministrativa non chiusa,
  credito divergente, contabile incompleta, fotografia che non si compone) da attenzioni (copertura
  parziale, scenari non calcolabili, verifica scaduta, documenti mancanti) e indica il prossimo atto.
  Un blocco ferma; un'attenzione lascia decidere sapendo che cosa manca.
- **Le date e l'invecchiamento.** La validità a sei mesi valeva solo per il triage. Ora
  `valutaInvecchiamento` confronta i dati (debito riaccertato, visura ricaricata) con la data della
  verifica: se uno è più recente, la posizione è «da ricalcolare», e non è un errore — è un
  aggiornamento mancante.
- **Le letture a confronto, con la divergenza spiegata.** Indicatore, check list, fotografia e
  scenari hanno nature diverse (accertato, dichiarato, proiezione, aritmetica) e possono
  contraddirsi. `confrontoLetture` elenca le letture e, quando divergono, dice perché e quale errore
  evita la spiegazione: la cassa che copre il credito non cancella una soglia superata, un quadro
  dichiarativo favorevole non annulla un indice oltre soglia.
- **La decisione lascia una traccia.** Tabella `pratica_decisioni` per spazio e modulo nella pagina:
  esito, motivazione (almeno 20 caratteri), autore, credito e copertura del giorno. Il giudizio resta
  ricalcolabile; l'atto resta scritto.
- **Le lacune diventano una richiesta.** `richiesteDa` raccoglie da indicatore, dimensioni scoperte,
  check list e flussi i documenti mancanti, senza duplicati, con la frase che sbloccano e chi li
  produce; `testoRichiesta` compone il testo da copiare, senza valutazioni giuridiche.
- **Punto di pareggio e piano in essere.** `breakEvenAccordo` dice sotto quale recupero l'accordo
  rende meno della migliore procedura e quanto resta scoperto di cassa; `pianoInEssere` legge i
  flussi dell'ente e aggiunge un'avvertenza all'accordo quando i versamenti non sono regolari. Sono
  conti, non previsioni: senza credito o cassa il risultato è «non calcolabile».
- **Il portafoglio dell'ente.** La pagina della verifica amministrativa apre con i conteggi dello
  storico: posizioni verificate, da rivedere, rosse, contabile incompleta, e le prime da rinnovare.
- **Un glossario solo.** `glossario.ts` registra le etichette della catena con ciò che significano e
  ciò che NON significano, con un test di contratto: ogni parola mostrata ha la sua spiegazione, e
  nessuna può essere aggiunta senza scriverla.
- **Una lettura sola della fotografia.** La composizione della verifica azienda è uscita dall'azione
  (`lib/verificaAzienda/letturaVerifica.ts`): la pagina della Posizione e la scheda leggono la stessa
  funzione, e l'azione conserva solo la scrittura. Due copie della stessa lettura sarebbero stati di
  nuovo due motori.
- Verificato: `tsc` 0 errori, `next lint` 0 errori, 1897 test verdi, `npm run build` verde.

## 0.241.0 — 2026-11-16

- **La check list è un orientamento sommario, non un verdetto.** Oltre i due terzi delle risposte
  chiuse lette come negative l'orientamento è sfavorevole, anche se qualche risposta positiva c'è:
  due terzi esatti non bastano, la regola dice «oltre». La soglia sta nella sintesi della check list
  dei prodotti (`percentualeNegative`, `sfavorevolePerDueTerzi`), non in una schermata, e il
  dettaglio porta i numeri che l'hanno prodotta («5 su 7, 71%»).
- **La valutazione pesata resta la più conservativa, con la sua soglia al 50%.** Fra la quota di
  risposte negative e la percentuale di criticità pesata della Check List si legge la più severa
  (`coloreQualitativoSommario` in `src/lib/checklist/pesoProdotti.ts`): nessuna delle due può
  migliorare l'altra. Se la pesata non è compilata vale la sola quota; se mancano entrambe la
  dimensione resta scoperta, non verde. In `indicatore.ts` la dimensione qualitativa continua a
  poter solo peggiorare l'esito e a fermarsi al giallo: la Check List è una dichiarazione, non un
  fatto accertato.
- **Collegata al prospetto dell'ente e alle soglie.** La percentuale pesata si legge con
  `leggiPercentualeCriticitaPesata` (una lettura sola, senza i permessi da Admin di spazio che
  l'azione della Check List ministeriale richiede) e confluisce nello stesso indicatore che misura
  il debito dal prospetto e le soglie dell'art. 25-novies; la verifica amministrativa dice accanto
  al supporto decisionale che l'orientamento entra «insieme al prospetto dell'ente e alle soglie».
- Verificato: `tsc` 0 errori, `next lint` 0 errori, 1839 test verdi, `npm run build` verde; in
  pagina la verifica amministrativa della demo.

## 0.240.0 — 2026-11-16

- **La verifica azienda è una fotografia, non una seconda simulazione.** La scheda rifaceva il
  calcolo della contabile: tre profili (standard, migliorativo, peggiorativo), un orizzonte scelto a
  mano, una traiettoria di ricavi e costi costruita lì. Due motori potevano dire numeri diversi
  sugli stessi bilanci. Ora legge il prospetto contabile già proiettato — depositati più annualità
  costruite fino all'anno della verifica — e lo mostra con gli indici di ogni colonna.
- **Tre scenari sul credito vantato.** L'accordo non misura un recupero: misura la capacità di
  risposta dell'azienda (cassa alla data e flusso dell'esercizio) a fronte del credito accertato; se
  non lo copre, la proposta è probabilmente destinata al rigetto. Liquidazione e cram down si
  misurano sul credito vantato con le percentuali per rango di `parametri_scenari_rango`, meno le
  spese di procedura nella sola liquidazione. Perdita = credito − recupero; una percentuale
  mancante rende lo scenario non calcolabile, non una perdita zero.
- **Smontato il motore.** Eliminati `simulazione.ts` e i suoi test, `baseSimulazione.ts`,
  `ModelloProiezioneManager`, la pagina Parametri di Spazio → Modello di proiezione e le azioni di
  profilo, orizzonte e flag. La base letta da ScenariManager e dal confronto scenario ora è la
  fotografia (`baseFotografia.ts`), con le sue colonne; il report la cita come «Fotografia
  contabile» e non le attribuisce crescite applicate.
- Demo: la base della verifica aziendale porta le due annualità depositate.
- Verificato: `tsc` 0 errori, `next lint` 0 errori, 1833 test verdi, `npm run build` verde; in
  pagina fotografia 2023–2026 con voce dell'ente 22.000 €, accordo con scoperto 77.090 € su 152.000 €,
  liquidazione 6,4% → 7.782 € (perdita 144.218 €), cram down 20% → 30.400 € (perdita 121.600 €).

## 0.239.2 — 2026-11-16

- **Le righe del prospetto tornano a sommare.** «Costi della produzione» e «Totale debiti»
  mostravano la serie senza la quota del ponte: sulla riga si leggeva 2.726.850 e 1.733.760, mentre
  EBIT e passivo usavano 2.748.850 e 1.755.760 — uno scarto di 22.000 fra il numero scritto e il
  conto che il lettore rifà. Ora la riga della motrice porta la quota dell'anno (costi) e la quota
  accumulata (debiti): 2.845.920 − 2.748.850 = 97.070, e il passivo chiude sul totale.
- **La demo mostra il ponte senza smentire se stessa.** Il costo del personale si deriva come quota
  dei costi (26,5% salari, 7,5% oneri) e il credito dell'ente verso Tessitura comprende i contributi
  2026 maturati e non versati (152.000, offerta al 40%): prima l'accordo dichiarava 92.000 mentre le
  posizioni ne sommavano 152.000.
- Verificato in pagina: personale 927.129 (722.615 + 204.514), voce dell'ente 22.000, costi
  2.748.850, EBIT 97.070, totale debiti 1.755.760, C5 0,09 (152.000 sul passivo); `tsc` 0 errori,
  70 test verdi su demo e contabile, `npm run build` verde.

## 0.239.1 — 2026-11-16

- **La voce dell’ente ha una riga sua.** Nel prospetto contabile la quota ricostruita per
  differenza non si somma più agli oneri sociali: quelli restano il valore depositato — riportato
  nella proporzione dei costi, senza aggiunte — e la quota compare come «Voce dell’ente
  (contribuzione, assicurazione, fiscalità)». Serviva a tenere la voce puntuale: sommandola agli
  oneri sociali, la riga del bilancio diventava un numero che nel bilancio non c’è.
- **Il ponte resta lo stesso conto, letto meglio.** Il totale dei costi continua a comprendere la
  quota, il debito continua ad accumularsi nel passivo, e alla data della verifica la somma delle
  quote torna alla differenza accertata: il test lo verifica anche sulla nuova riga (60 su 60).
- Verificato: `tsc --noEmit` 0 errori, 22 test verdi sul modulo contabile, `npm run build` verde.

## 0.239.0 — 2026-11-16

- **Il costo del personale entra nel bilancio letto.** Salari e stipendi (B.9.a), oneri sociali
  (B.9.b) e totale del costo del personale (B.9) erano nei file XBRL ma non nella mappatura: il
  parser li leggeva e li scartava, perché non erano chiavi canoniche. Ora sono tre campi del
  periodo, con i loro alias nel seed e nel fallback, e la voce del personale si può scomporre invece
  di leggere solo il totale dei costi.
- **La voce dell’ente si ancora al dato accertato, per differenza.** La contabile è indietro nel
  tempo, l’amministrativa fotografa il debito verso l’ente alla data della verifica. Il ponte non è
  una stima: l’ultimo bilancio dichiara i debiti tributari e previdenziali, la verifica
  amministrativa accerta uno stock, e la differenza è — per presunzione dichiarata — il debito
  cresciuto nel periodo ricostruito. Si ripartisce sulle annualità calcolate in proporzione agli
  oneri sociali proiettati, si iscrive nel passivo (accumulando nel totale dei debiti, non solo
  nella rata dell’anno) e l’onere corrispondente va negli oneri sociali. Alla data della verifica le
  due voci tornano esattamente allo stock accertato: il test lo verifica al centesimo, e il
  prospetto lo dichiara invece di lasciarlo dedurre.
- **Un solo asse per contabile e verifica azienda.** Il ponte si calcola dove si calcola
  `componiProiezione`; la verifica azienda legge il debito memorizzato prima di comporre l’asse e
  passa lo stesso dato, invece di ricostruire una variante per conto suo.
- **Nessun dato inventato quando il ponte non si può fare.** Senza debito memorizzato il ponte è
  `null`, non zero; se il debito dichiarato non è inferiore a quello accertato il ponte non si
  applica e dice perché; le voci del personale restano `—` quando il bilancio non le espone.
- Verificato: `tsc --noEmit` 0 errori, 139 test verdi sui moduli toccati (14 nel motore della
  proiezione, 4 nuovi); lint e build eseguiti in consegna.

## 0.238.0 — 2026-11-16

- **La proiezione contabile distingue voci motrici e voci derivate.** Proiettare ogni riga per conto
  suo trattava il prospetto a scalare come dieci serie indipendenti: in pagina l’EBIT restava fermo
  a 100.000 mentre il valore della produzione cresceva del 34% e i costi del 36%, e l’utile diceva
  31.743 contro i 69.790 che EBIT meno oneri dava nella stessa colonna. Ora hanno una serie propria
  solo valore della produzione, costi della produzione, oneri finanziari, totale debiti e debiti verso
  banche; EBIT, EBITDA, utile, patrimonio netto, ricavi e liquidità si ricavano da quelle con le
  identità del prospetto. Un EBIT che cresce mentre i costi corrono non era un’ipotesi: era un errore
  di lettura travestito da riga di tabella.
- **Il valore della produzione è la grandezza che guida.** I ricavi delle vendite non hanno più un
  tasso proprio: seguono il valore della produzione con lo stesso margine non-ricavi dell’ultimo
  bilancio, così non possono raccontare una storia diversa dalla riga che li contiene.
- **Le derivate si dichiarano.** Nella scheda «Differenziali» compaiono solo le motrici, con scarto,
  punti della base e passo; sotto, l’elenco delle derivate con la formula usata. Nella
  «Simulazione» ogni riga derivata lo dice, e il patrimonio netto e la cassa si accumulano con
  l’utile dell’anno invece di crescere con un tasso proprio.
- **La coerenza ha i suoi test.** I test verificano le identità in ogni anno calcolato — EBIT =
  valore della produzione − costi, EBITDA = EBIT + ammortamenti, utile = EBIT − oneri, patrimonio e
  cassa accumulati, debiti verso banche entro il totale dei debiti — e sorvegliano il difetto: un
  EBIT identico in due anni mentre valore e costi cambiano fa fallire la prova.

## 0.237.0 — 2026-11-15

- **I differenziali si contano sulla base e si applicano all’ultimo bilancio.** Lo scarto di ogni
  anno dalla base — in euro e in punti della base — non si somma alla base stessa: la serie
  geometrica dei differenziali (ragione fra primo e ultimo) si applica ai valori dell’ultimo
  bilancio utile, quello che nessun calcolo ha toccato. La contabile aveva il rischio opposto:
  la serie cresceva sul punto più vecchio e il futuro partiva da lì. Ora la base resta il punto di
  partenza della serie e il 2024 quello del futuro: con 2022, 2023 e 2024 e verifica nel 2026, il
  2025 è 2024 × (1 + differenziale 2024 × passo) e il 2026 un passo più avanti.
- **Due schede, perché sono due letture.** «Differenziali» mostra base, scarto in euro, differenziale
  in punti e passo per voce; «Simulazione» mostra i valori anno per anno. La proiezione resta nella
  verifica contabile: lì c’è il dato depositato e lì si apre la verifica.
- **Storico e calcolato hanno un nome.** Ogni annualità porta la sua etichetta: «storico» è il
  bilancio depositato, «calcolato» è quello costruito dai differenziali, «proiezione» è la sola
  traiettoria della verifica azienda. Anche la mappa della verifica azienda e il report leggono le
  tre etichette invece di trattare tutto ciò che non è proiezione come passato.
- **La verifica azienda non proietta più il tratto che spetta alla contabile.** Prende gli anni
  depositati e quelli calcolati dalla contabile, fino all’anno di apertura della verifica, e da lì
  in avanti proietta lei: la crescita storica si legge solo sui bilanci depositati, perché un dato
  costruito non è passato e non deve pesare come tale. Nel riquadro compare l’asse usato (base,
  ultimo bilancio, anno della verifica) e l’orizzonte configurabile ora dice «annualità oltre la
  verifica».
- **Niente numeri inventati.** Base zero, ultimo valore non positivo, serie che cambia segno,
  differenziale che porterebbe il valore a zero: la voce resta ferma e il prospetto dice quale e
  perché. Il passo massimo ammesso resta 3, dichiarato.

## 0.236.0 — 2026-11-15

- **La proiezione dei dati contabili passa nella verifica contabile.** Gli indici sono una fotografia
  di un anno: non guardano né avanti né indietro. Il dato depositato però arriva in colonne
  affiancate, e la parte più vecchia della serie è quella che nessun file porta con sé. La verifica
  contabile ha ora il riquadro «Proiezione all’anno della verifica»: base = il bilancio più vecchio
  in archivio (quello senza un «-1» a coprirlo), scarti di ogni anno **sulla base** e non sull’anno
  precedente, ragione geometrica fra ultimo e primo scarto, applicata fino all’anno di apertura
  della verifica. Con 2022, 2023 e 2024 e verifica nel 2026, gli anni costruiti sono 2025 e 2026.
- **La data di apertura di ogni verifica è conservata.** Nuova tabella `verifiche_apertura` (una
  riga per azienda e tipo: amministrativa, contabile, aziendale): si scrive alla prima apertura e non
  si sposta, così una verifica rifatta più avanti si può confrontare con gli stessi criteri di
  partenza. La verifica contabile la usa come fine della serie; la verifica azienda la registra alla
  prima simulazione.
- **Nessun numero inventato.** Con un biennio in archivio il passo non si ricava: la voce resta
  ferma all’ultimo dato e il riquadro dichiara quale voce e perché. Stessa cosa per una serie che
  cambia segno. Il passo è limitato a 3 dichiaratamente, e note integrative e studi di settore sono
  richiamati come materia di discussione dell’ipotesi, non come fonte di un tasso.

## 0.235.0 — 2026-11-15

- **Corretto un difetto che solo la demo vera mostrava.** Caricando lo spazio demo in un database
  nuovo, le righe della proposta finivano su OGNI scenario dell’azienda — anche sul decreto e sul
  cram down — e lo scenario di accordo di Tessitura e Logistica ereditava l’istruttoria del
  decreto. Nei dati del set i due errori non si vedevano: si vedevano nel report, dove l’atto di
  accordo mostrava i numeri del provvedimento. Ora le righe le ha solo l’accordo e l’istruttoria
  solo il provvedimento, e il caricamento ripulisce gli avanzi rimasti negli spazi già creati.
- **Numeri allineati al documento.** Il dispositivo di cram down della Meccanica ammette 150.000
  euro di contributi al 71,4% e 14.000 di sanzioni al 40%: all’ente vanno 112.700 euro, non
  155.600 come diceva la nota della 0.233.0 (corretta anche nel CHANGELOG).
- **Verificato a mano, non solo nei test.** Spazio demo creato da zero in un Postgres locale,
  ingresso come Admin di Spazio, report generato per Tessitura, Meccanica e Logistica: in tutti e
  tre il confronto fra gli atti legge due termini veri (22.472 contro 36.800; 112.700 contro
  134.750; 5.200 contro 8.100).

## 0.234.0 — 2026-11-15

- **Anche Tessitura e Logistica hanno due atti.** La demo diceva nel nome dello scenario che prima
  c’era un accordo, ma quell’accordo non esisteva: restavano il decreto (Tessitura) e il cram down
  (Logistica) da soli, senza niente da confrontare. Ora l’accordo c’è come secondo scenario, con le
  sue righe: Tessitura offre 36.800 euro su 92.000 al 40% in sei rate contro i 22.472 della
  liquidazione; Logistica 8.100 su 13.500 al 60% contro 5.200 del cram down.
- **Le righe seguono l’atto, non l’azienda.** Il seed scrive le righe dell’accordo anche quando
  l’accordo è lo scenario aggiuntivo, e solo se quello scenario non ne ha già: la Meccanica resta
  l’unica con l’accordo come primo atto, le altre due lo hanno come alternativa.

## 0.233.0 — 2026-11-14

- **L’atto di accordo ha i suoi numeri.** La demo caricava la proposta come documento ma senza le
  righe dei creditori: nel confronto fra gli atti l’accordo restava una casella vuota, e la
  differenza con la liquidazione non si poteva dire. Ora la Meccanica ha tre righe — banca, INPS
  (l’unica «rilevante per l’ente», 245.000 euro al 55% in cinque rate), fornitori — scritte una
  volta sola e mai sopra una proposta già lavorata.
- **Il report legge l’accordo per quello che è.** Quando l’atto è una proposta, la riga dice
  «offerta 55% di 245.000 €, 134.750 € all’ente, 5 rate, perdita 110.250 €»; quando è un
  provvedimento, «riconosciuti 164.000 su 245.000, recupero atteso 112.700, 18 mesi». Il confronto
  finale mette insieme i due modi e dice la differenza: 22.050 euro.
- **Anche il secondo atto porta la sua istruttoria.** Il cram down della Meccanica ha il dispositivo
  con gli stessi numeri del documento consegnato (150.000 su 210.000 di contributi, 14.000 su 35.000
  di sanzioni, 12% di spese, diciotto mesi): senza, il confronto avrebbe avuto un solo termine.

## 0.232.0 — 2026-11-14

- **Il report dice che cosa cambia per l’ente fra gli atti.** Quando la stessa azienda ne valuta più
  di uno, accanto a ciascuno il documento riporta i numeri del confronto già calcolato in istruttoria
  — crediti riconosciuti sul credito dell’ente, recupero atteso, perdita, tempi — e chiude con la
  differenza: il recupero va da X a Y, con lo scarto in euro e i tempi dichiarati da ogni atto. Se
  solo un atto ha il confronto lo dice, invece di fingere un paragone.
- **Le istanze XBRL della demo portano le note integrative.** Prima c’era una sola nota su otto voci
  di sintesi: il Piano-ponte non aveva materiale per allineare il bilancio alla data della verifica e
  l’azione restava zoppa. Ora le note sono otto (continuità, criteri, immobilizzazioni, crediti,
  debiti, ricavi, personale, eventi successivi), con cifre coerenti con i fact dello stesso file.
- **Il seed salva le note in `note_fatti`.** Il bilancio demo arrivava in archivio senza note: la
  lettura del Piano-ponte trovava il vuoto. Le note vivono in `src/lib/demo/noteIntegrative.json`,
  che il generatore dei file e il seed leggono dallo stesso posto, con l’impronta del file.
- **Un check completo sulla demo** (`src/lib/demo/demoCompleto.test.ts`): ogni documento dichiarato
  esiste e non è vuoto, ogni azienda ha fascicolo, bilancio XBRL e prospetto, certificazione e check
  list, ogni natura che ne ha bisogno trova il suo provvedimento, ogni istanza porta le note e i
  numeri che la simulazione legge. È il controllo che avrebbe fermato la demo zoppa.

## 0.231.0 — 2026-11-14

- **Il report dell’azienda mette insieme i suoi atti.** Quando la stessa azienda valuta più di uno
  scenario — l’accordo e, in alternativa, la liquidazione o il cram down — il documento li presenta in
  un’unica sezione «Gli atti in valutazione», con nome, natura, esito dichiarato e stato di ciascuno.
  Prima erano righe di «Proposte ed esiti valutati» che sembravano proposte diverse della stessa cosa.
- La nota della sezione dice ciò che l’impostazione del sistema implica: la differenza sta nell’atto,
  non nell’impresa, e verifica amministrativa, contabile e aziendale sono dell’azienda e valgono per
  tutti gli atti. Con un atto solo la sezione resta al singolare («Atto in valutazione»), senza il
  confronto che non servirebbe.

## 0.230.0 — 2026-11-14

- **La demo prende l’impostazione del sistema: le verifiche sono dell’azienda, la natura è dello
  scenario.** La verifica amministrativa ora c’è su ogni azienda demo — è obbligatoria, è quella che
  dice quanto l’ente vanta — e la contabile e l’aziendale ci sono dove ha senso, con una azienda
  (Cantieri Brianza) volutamente senza le due facoltative: il documento lo dichiara invece di
  riempire le sezioni. Prima nessuna delle tre era eseguita e la scheda le mostrava tutte da fare.
- **Una stessa azienda con due atti in valutazione.** Meccanica Valsesia ha l’accordo e, in
  alternativa, il cram down: stessa azienda, stesse verifiche, natura diversa sullo scenario. Il
  secondo scenario nasce in corso e senza istruttoria, con il suo dispositivo dimostrativo
  (`dispositivo-cram-down-meccanica-valsesia.pdf`) e la sua voce nel pacchetto dei documenti.
- **Il seed delle verifiche sta in un modulo suo** (`src/lib/demo/verificheDemo.ts`) ed è idempotente:
  non sovrascrive una verifica già fatta, non duplica la simulazione aziendale, non ricrea lo scenario
  aggiuntivo. Tre prove su Postgres in memoria coprono proprio questo.
- **Report dell’azienda: quando l’analisi è più vecchia dei dati, lo dice.** Nella SANMICHELE la
  relazione affermava che la posizione debitoria non era inserita mentre la sezione 2 riportava il
  debito certificato: ora un avviso dichiara che l’analisi è stata generata prima della verifica
  amministrativa o del debito e va riletta o rigenerata. Nella sezione dell’analisi è scritto anche
  che i valori sono quelli delle sezioni precedenti, non una seconda misura.

## 0.229.0 — 2026-11-14

- **Il cambio di natura riporta all’ingresso degli scenari.** Cambiare l’atto dello scenario lasciava
  l’operatore dentro la scheda dell’atto precedente, che chiede passi e dati che a quell’atto non
  servono più (il decreto di liquidazione pretende la posizione debitoria, l’accordo no). Ora, firmato
  il cambio, si torna all’elenco degli scenari e da lì si riparte con la nuova formulazione.
- **Il report della verifica amministrativa comincia dai materiali.** Nuova sezione 2 «Materiali
  esaminati» — certificazione dei debiti, soglie, check list, flussi, con i conteggi di quello che è
  stato letto davvero — prima dell’esito: chi legge trova le carte prima della conclusione, e quelle
  che mancano non vengono date per lette. Le sezioni successive scalano di numero, indice compreso.
- **Le soglie non si ripetono più.** L’elenco dei motivi stampava due volte la stessa soglia, perché
  l’elenco arrivava con la voce duplicata: la tabella la mostrava una volta, i motivi due. Ora si
  tiene una riga per ambito.
- **Il report dell’azienda conta i capitoli nell’ordine in cui stanno.** La numerazione era scritta a
  mano nei titoli (1 identikit, 2 esito, 3 contabile, 4 mappa, 5 analisi, 6 riscontri) mentre fra il 2
  e il 3 entravano tre sezioni senza numero — supporto decisionale, proposte, prospetto — per nove
  titoli e sei numeri. Ora il numero è la posizione: i capitoli si contano da soli, e restano senza
  numero solo l’allegato di lavoro e i riferimenti di metodo, che non sono capitoli della valutazione.
- La causale del cambio di natura non può più confondere il codice dello spazio con la natura scelta:
  il comando locale che la leggeva si chiamava «codice» come il codice dello spazio, e la destinazione
  dopo il cambio sarebbe finita su una rotta inesistente. Una prova lo copre.
- I fatti accertati e quelli da accertare non stampano più titoli e puntini vuoti quando la voce è
  vuota, e i nomi dei flussi nel documento vanno fra virgolette («senza «UNIEMENS»» si legge, «senza
  UNIEMENS» no).

## 0.228.0 — 2026-11-14

- **Gli enti hanno una tabella, e i flussi si agganciano a quella.** Prima del profilo di flusso nasce
  l’anagrafica `enti` dello spazio (INPS, INAIL, Agenzia delle Entrate, Agente della Riscossione già
  inseriti, più quelli che l’ente aggiunge); `flussi_ente_profili` porta `ente_id` con la chiave
  esterna e un indice. I profili creati prima si riagganciano da soli: il tipo del flusso è l’ente che
  lo riceve. In schermata i flussi si leggono raggruppati per ente nei parametri e filtrati per ente
  nella verifica.
- **I flussi entrano nel report PDF.** Nuova sezione «Flussi dell’ente — attesi e ricevuti», dopo il
  debito: una tabella con, per ogni ente e flusso, periodi attesi, denunce, pagamenti e periodi
  scoperti; l’elenco compatto di dove manca qualcosa (con i periodi coperti da TS 27 o dall’Agente
  della Riscossione), le attese più lunghe con la scadenza e i giorni, e la nota che dichiara perché il
  ritardo dei flussi presenti non si misura. Le sezioni successive scalano di numero, indice compreso.
- **L’arco dei periodi si salva.** Quando in verifica si conferma l’arco con «Ricalcola», resta
  scritto per quell’azienda: il report PDF usa lo stesso perimetro, invece di ripartire
  dall’archivio e mostrare numeri diversi dalla schermata.
- Il numero e il calcolo restano gli stessi della verifica amministrativa: il report li legge dalla
  stessa funzione, non da una seconda copia.

## 0.227.0 — 2026-11-14

- **Il flusso che l’ente riceve diventa un parametro.** Nei Parametri dello spazio c’è la voce
  «Flusso che l’ente riceve»: per ogni flusso, che cosa l’azienda trasmette (denunce e pagamenti,
  con i nomi che usa l’ente), la periodicità, quanti periodi cadono in un anno, il giorno e i mesi
  di scadenza di denuncia e pagamento, quante rate. Arriva già compilato per INPS (UNIEMENS
  mensile, scadenze a fine mese e al 15), INAIL (autoliquidazione annuale in quattro rate) e
  Agenzia delle Entrate (dichiarazioni annuali, liquidazioni IVA): sono valori di partenza da
  confermare, non una fonte normativa, e il documento lo dice.
- **Il confronto attesi/ricevuti, periodo per periodo.** Nella verifica amministrativa dell’azienda
  il nuovo blocco «Flussi dell’ente» conta i periodi che l’ente doveva ricevere in un arco scelto
  (ricavato dai dati in archivio, modificabile), quanti ne ha ricevuti, quali denunce e quali
  pagamenti mancano, con il ritardo misurato dalla scadenza alla data della verifica. I periodi
  coperti da una partita già passata in TS 27 o all’Agente della Riscossione non si contano fra i
  mancanti: si elencano a parte con la voce che li copre. I flussi fuori dall’arco scelto sono
  segnalati, non nascosti.
- **Le sospensioni della matricola le registra l’operatore**, come intervalli da mese a mese con il
  motivo: quei mesi escono dal conteggio degli attesi invece di diventare periodi mancanti. Stanno
  sull’azienda, perché la matricola è dell’azienda.
- **Il limite è dichiarato, non aggirato**: il file della certificazione dei debiti non porta la data
  di trasmissione né quella di versamento, quindi il ritardo dei flussi PRESENTI non è calcolabile e
  il blocco lo scrive. Si misura solo quello dei periodi mancanti, che è un dato vero.
- Il supporto decisionale resta in fondo alla verifica, chiuso: le indicazioni su accordo,
  liquidazione e cram down arrivano a lettura conclusa, non prima.

## 0.226.0 — 2026-11-14

- **I numeri chiave vanno in prima pagina.** La copertina ora dice, subito sotto l'esito: debito
  dell'ente, soglie superate con l'esposizione, primo confronto con chi decide e copertura. La data
  della verifica resta come riga di testo, senza riquadro.
- **La sintesi finale torna a fare una cosa sola**: le strade possibili con i loro esiti e chi le
  decide. Via i numeri ripetuti, via le soglie con l'importo e il «da accertare», che stanno già
  nella sezione 3 e nella sezione 2. Se le strade non sono disponibili, la sintesi lo dice invece di
  restare vuota.

## 0.225.0 — 2026-11-14

- **I numeri del documento stanno in un posto solo.** La copertina ripeteva debito e primo confronto, che
  tornavano nella «Sintesi finale»; la sintesi ripeteva l'esito, che è già in copertina. Ora la
  divisione è netta: **copertina = esito** (con copertura e data della verifica), **sintesi finale =
  numeri** (debito, soglie superate con il loro importo, primo confronto). Nessuna cifra ripetuta.
- Il salto pagina dopo l'indice resta, ma con una sola forzatura (la prima sezione), invece di due
  regole che chiedevano lo stesso salto.

## 0.224.0 — 2026-11-13

- **La check list dei prodotti sta chiusa dietro un link, come il supporto decisionale.** Aperta
  occupava decine di schermate prima ancora del debito e delle soglie. Ora è una riga: titolo e
  stato — quante risposte mancano su quante, oppure il quadro raggiunto — con «Apri» a destra. Le
  domande restano lì, a un clic, e il salvataggio continua ad aggiornare indicatore e supporto.
- **Il documento inizia su una pagina nuova.** La copertina con l'indice resta la copertina: la
  sezione «1 Dati della verifica» non parte più a metà foglio sotto l'elenco dei contenuti.

## 0.223.0 — 2026-11-13

- **La check list dei prodotti si compila nella pagina dell'esito, fra l'indicatore e il debito.**
  Non è una formalità del triage: è uno degli oggetti dell'analisi, insieme alla visura e ai
  prospetti, e sta prima del debito e delle soglie perché è da lì che la storia dell'azienda prende
  forma. Le risposte salvate aggiornano la pagina da sole: l'indicatore e il supporto decisionale
  mostrano subito il peso nuovo, senza ricaricare a mano.
- **Il supporto decisionale torna in fondo, dopo tutto.** Dare il riscontro della lettura prima
  ancora delle soglie non aveva senso né logico né pratico: il blocco ora arriva dopo la posizione
  dell'ente e le soglie, chiuso dietro il suo link, e dichiara i materiali su cui è condotta
  l'analisi: visura camerale, prospetti contabili, check list dei prodotti con il suo quadro.
- **Il debito è quello della verifica azienda, non della contabile**: cambia l'intestazione della
  scheda, che confondeva i due percorsi.

## 0.222.0 — 2026-11-13

- **Quando nessun prodotto è in check list la pagina non scrive più «0/0 risposte».** Zero domande
  non è una check list incompleta a metà: è un quadro che non si può formare, e il numero 0/0
  sembrava un guasto. Ora la verifica e il report dicono che non ci sono domande da porre, perché il
  quadro qualitativo non entra nella valutazione, e dove si scrivono le domande (Parametri di spazio
  → Prodotti, flag «in check list»). Quando invece le domande ci sono ma non sono tutte risposte,
  resta il conteggio reale e il rimando al triage.

## 0.221.0 — 2026-11-13

- **Il supporto decisionale non si sposta più mentre la pagina carica.** Stava in fondo alla
  pagina, dopo «Posizione ente»: quella sezione parte con «Caricamento...» e poi si apre in
  migliaia di pixel di tabelle (certificazione dei debiti, 54 righe, dettagli per categoria). Il
  blocco veniva quindi spinto fuori schermo mentre i dati arrivavano, e sembrava sparire. Ora sta
  alla fine della **verifica** — dopo l'indicatore di attenzione e il debito consegnato — e prima
  della posizione dell'ente: il posto non cambia più, e il discorso resta a un link di distanza.

## 0.220.0 — 2026-11-13

- **La check list che qualifica è quella dei prodotti, non quella ministeriale.** La 0.219.0 aveva
  corretto la fonte sbagliata con un'altra fonte sbagliata: la ministeriale si compila, nella
  peggiore delle ipotesi, nella fase redigente, e non può qualificare una valutazione che la
  precede. Ora il quadro qualitativo — e quindi il peso sull'indicatore di attenzione — viene dalle
  risposte alle domande dei prodotti in check list, quelle del triage: `SISTEMICA` non peggiora,
  `DA_APPROFONDIRE` porta ad «Attenzione», `SQUILIBRIO` porta ad «Attenzione», `NON_VALUTABILE`
  lascia la dimensione scoperta (mai «grigio»). Fra gli elementi accertati compaiono etichetta,
  risposte positive e negative sulle domande chiuse, risposte date sul totale.
- **Il supporto decisionale non sparisce più.** La stessa pagina aveva tre stati per lo stesso
  contenuto: il discorso in mezzo alla verifica, poi un riquadro che lo sostituiva, poi niente. Ora
  il blocco c'è sempre, in fondo, chiuso dietro il suo link, con tutto il discorso — lettura,
  percorsi, esiti, limiti — e in testa una riga che dice quanto pesa. Se la check list dei prodotti
  è incompleta il blocco resta leggibile, dichiara le risposte mancanti e rimanda al triage
  dell'azienda, che è il posto dove si compila.
- Nel report la sezione del quadro qualitativo e l'Allegato A leggono la stessa check list dei
  prodotti; quando non è completa il documento dice perché l'allegato manca, invece di tacerlo.

## 0.219.0 — 2026-11-12

- **La check list ministeriale pesa davvero sull’indicatore di attenzione.** La dimensione
  qualitativa leggeva `checklist_quadro`, una tabella che nessuno scrive: restava sempre scoperta,
  così compilare la check list non cambiava nulla. Ora il quadro si calcola dalle risposte effettive
  della check list dell’azienda, con lo stesso motore della scheda: se è **completa** e il quadro è
  giallo o rosso, l’esito sale ad «Attenzione», il fattore determinante lo dichiara e fra gli
  elementi accertati compare il quadro **con i suoi numeri** (etichetta, percentuale di criticità
  pesata, domande risposte sul totale).
- Restano le regole dell’indicatore: il quadro qualitativo può peggiorare l’esito ma non migliorarlo,
  non arriva da solo al rosso, e se la check list è incompleta non entra — la dimensione resta
  scoperta e la copertura lo dice.

## 0.218.0 — 2026-11-12

- **Il supporto decisionale esce dalla verifica e si apre su richiesta, dopo la check list.** La
  lettura dei dati, i tre percorsi e i loro esiti non stanno più in mezzo all’esito: sono in fondo
  alla pagina, chiusi, e si aprono da un comando. Si aprono **solo se la check list ministeriale
  dell’azienda è completa**, perché è dalle risposte che quella lettura prende peso nella
  valutazione amministrativa; finché manca, il blocco dice quante domande restano e porta alla
  check list.
- **Nel report lo stesso discorso diventa l’Allegato A**, in fondo al documento: viene riportato
  solo a check list completa, con il quadro qualitativo dichiarato; se non lo è, il documento dice
  perché non c’è. Il quadro qualitativo (etichetta e percentuale di criticità pesata) entra anche
  nella sezione dell’esito, con il numero di domande risposte sul totale.
- Le sezioni del report sono riordinate: elementi letti (5), limiti (6), allegato A, sintesi finale.

## 0.217.0 — 2026-11-12

- **Sintesi finale nel report: i numeri in trenta secondi.** Ultima pagina, su foglio suo: esito,
  debito certo con il numero di voci, soglie superate sul totale con l’esposizione complessiva,
  primo confronto; sotto, le soglie superate una per una con l’importo, quelle non calcolabili con
  il motivo, ciò che resta da accertare, e per ogni percorso chi decide e quali esiti porta. Chiude
  la frase che tiene insieme tutto il documento: la direzione non è scritta nel report, la sceglie
  l’ente.

## 0.216.0 — 2026-11-12

- **Le soglie di segnalazione entrano nel report, una per riga.** Nuova sezione 3 «Soglie di
  segnalazione (art. 25-novies)»: per ogni soglia applicabile all’azienda, l’ambito, la
  descrizione con la soglia di legge, l’esposizione confrontata e l’esito (superata, non superata,
  non determinabile), seguiti dal motivo con i numeri del confronto. In uno spazio ente si valuta
  la soglia dell’ente, in uno redigente tutte; se il dato manca lo dice, invece di far sembrare
  rispettata una soglia che non è stata calcolata. Le sezioni successive sono rinumerate.

## 0.215.0 — 2026-11-12

- **Il report esce dal Pannello Spazio: è un documento, non una schermata.** Nuova rotta autonoma
  `/report/verifica-amministrativa/[spazio]/[azienda]`, senza sidebar né barre: foglio A4 con
  copertina (azienda, esito, copertura, data, debito certo, primo confronto), indice, sezioni
  numerate — dati della verifica, esito con accertato e da accertare, debito con la scomposizione
  e la fonte, lettura, percorsi distinti con gli esiti in tabella, elementi letti, limiti — testata
  e piede che si ripetono a ogni pagina, controllo dei salti di pagina, unità di misura da carta
  (mm e pt), non classi da schermo. Il bottone «Report PDF» apre direttamente la stampa.
- Il vecchio indirizzo `/verifica-salute/[id]/supporto` reindirizza al nuovo report, così i
  collegamenti già salvati continuano a funzionare.

## 0.214.1 — 2026-11-12

- Anche il riquadro dell'assistente resta fuori dalla stampa: era l'ultimo elemento fisso del
  guscio che poteva finire sopra il documento.

## 0.214.0 — 2026-11-12

- **Il report della verifica amministrativa è un documento, non una pagina mandata in stampa.**
  Il difetto era nel guscio: la stampa prendeva la schermata con sidebar, barra di ispezione e
  contenitore scorrevole, e si fermava alla prima pagina. In stampa il guscio ora non c'è e il
  contenitore torna alto quanto il documento; il report è stato ridisegnato — frontespizio, sintesi
  in quattro numeri (esito, copertura, data della verifica, debito certo), esito con accertato e da
  accertare, **debito dell'ente con la sua scomposizione e la fonte**, lettura, i percorsi distinti
  con gli esiti della proposta in tabella, elementi letti numerati, limiti e piede — impaginato su
  A4 con filetti e sezioni numerate.
- **La direzione dello scenario si dichiara alla fine.** La conferma dell'esito della proposta —
  definizione dell'accordo, presentazione al tribunale, cram down — è tornata nella pagina dello
  scenario, sotto PIN, ma nel punto in cui si decide: la chiusura dell'analisi, accanto alla
  Relazione. Nella testata dell'atto resta solo la natura, senza la riga sull'esito; nella pagina
  «Natura ed esito» l'esito si legge con i passaggi registrati e si cambia alla chiusura.

## 0.213.0 — 2026-11-12

- **Ricavi e costi non crescono più della stessa misura.** Il profilo della simulazione applicava
  ai costi la stessa percentuale dei ricavi, con un solo scostamento di profilo: le due colonne
  erano la stessa curva. Ora i costi partono dalla _loro_ crescita storica (letta dai bilanci) e
  arrivano alla crescita di settore ridotta da un'elasticità dichiarata (85%): solo la parte
  variabile segue i volumi. La scheda e la mappa mostrano due traiettorie, e l'avvertenza dice
  perché.
- **Il debito dell'ente esce dalle righe simulate.** Non è un'assunzione del modello: è il debito
  accertato nella verifica amministrativa. Compare in un blocco suo, fuori dalla mappa, con la
  fonte, la data della verifica e le annualità di iscrizione, rimborso e residuo; dentro i costi
  della produzione non è più un «di cui» che sembrava una voce di bilancio.
- **Il passaggio dell'esito della proposta è sotto PIN e lascia traccia.** Cambiare l'esito
  richiede il PIN del secondo fattore, verificato sul server; ogni passaggio va in
  `esito_proposta_storico` con esito precedente, nuovo esito, data e autore, e la cronologia si
  legge nella pagina «Natura ed esito dello scenario».
- **Nuova voce di menu «Studi di settore»**, fra la verifica contabile e la verifica azienda:
  mostra, per l'azienda scelta, la serie ISTAT del gruppo ATECO, la crescita composta che ne esce
  e la quota che la simulazione applica ai costi. La mappa della verifica azienda rimanda lì, così
  i tassi non sembrano più numeri presi a caso.
- **Bottone «Report PDF»** nella testata dell'esito della verifica amministrativa: apre il report
  stampabile con la finestra di stampa già aperta (Stampa → Salva come PDF).

## 0.212.0 — 2026-11-12

- **Anche l'esito della proposta esce dalla fase operativa.** Nello scenario l'esito si legge —
  «Esito della proposta in valutazione: …» — e si dichiara nella pagina dedicata, insieme alla
  natura dell'atto; la scheda continua a portarlo con sé, anche in stampa. Niente più bottoni
  dentro il lavoro dello scenario: quello che si amministra sta in un posto solo.
- La pagina dedicata prende il nome di «Natura ed esito dello scenario», con la cronologia e gli
  sblocchi sotto; il collegamento dalla scheda si chiama «Natura e cronologia».

## 0.211.0 — 2026-11-12

- **La natura dello scenario esce dalla fase operativa.** Dentro lo scenario non ci sono più i tre
  bottoni che ripetevano la scelta fatta alla creazione: c'è la natura in sola lettura, con l'origine
  e l'eventuale cambio. La correzione — con PIN — sta nella pagina dedicata, raggiungibile dalla
  scheda; la stampa della scheda resta sulla scheda, accanto allo stato.
- **Nessun consiglio, nessuna guida.** La comunicazione è stata riarmonizzata: i titoli dicono che
  cosa è disponibile («Quadro contabile grave: il confronto con la liquidazione giudiziale è
  disponibile»), non che cosa fare; «si consiglia di valutare» è sparito da tutta la piattaforma e
  il percorso messo per primo è detto «primo confronto». La decisione non dipende
  dall'applicativo: la piattaforma è uno strumento di supporto.
- **Report stampabile della verifica amministrativa.** Nuova pagina «report di supporto»: esito con
  accertato e da accertare, i tre percorsi distinti con gli esiti della proposta, gli elementi letti
  e i limiti, impaginata per la carta (Stampa → Salva come PDF). Si apre dal riquadro di supporto.
- **Corretto il link alla fotografia contabile**, che puntava a un percorso inesistente e finiva in
  404: ora apre la pagina stampabile della verifica contabile.
- **Due provvedimenti fittizi** per il collaudo del percorso ricevente (liquidazione giudiziale e
  cram down), generati da `scripts/genera-provvedimenti-fittizi.mjs` con i dati che la lettura deve
  estrarre.

## 0.210.0 — 2026-11-12

- **L'esito della proposta entra nel report dell'azienda.** Nuova sezione «Proposte ed esiti
  valutati»: gli scenari dell'azienda con l'atto e l'esito dichiarato — definizione dell'accordo,
  apertura della liquidazione giudiziale, cram down — ciascuno con **chi decide**. È la fotografia
  di ciò che è stato messo in valutazione, non un secondo giudizio: la nota ripete che sono
  ipotesi e che accordo e cram down non si equiparano.
- **Nella stampa della scheda scenario** l'esito compare come riga del documento («Esito in
  valutazione: … — decide …»), mentre i comandi per cambiarlo restano a video e non finiscono
  sulla carta.

## 0.209.0 — 2026-11-12

- **Il report dell'amministrativa separa i percorsi.** La raccomandazione non scrive più «accordo
  con cram down»: descrive i tre percorsi uno per uno, con **chi decide** — i creditori col voto,
  il tribunale con l'apertura, il giudice con il provvedimento — i presupposti e i limiti. La nota
  sul confine fra accordo e cram down sta a video e nel report dell'azienda, non in una riga di
  chiusura.
- **Gli esiti della proposta sono previsti negli scenari.** Uno scenario di accordo transattivo
  dichiara quale esito si sta valutando: **definizione dell'accordo**, **presentazione al
  tribunale con apertura della liquidazione giudiziale**, oppure **cram down**. È un'ipotesi
  dichiarata, non una previsione; si registra solo sugli scenari di accordo, e l'azione rifiuta
  liquidazione e cram down perché lì il percorso è già quello dell'atto. Colonna
  `esito_proposta` aggiunta con `ADD COLUMN IF NOT EXISTS`.
- **La fotografia contabile dichiara le assunzioni.** Nuova sezione «Assunzioni della traduzione
  (XBRL → schemi)»: cosa viene dai tag mappati, quali valori sono di riserva (valore della
  produzione dai ricavi, EBIT dalla differenza, EBITDA dagli ammortamenti, PFN dai soli debiti
  bancari), che i fact assenti non si stimano, e che nota integrativa e DSCR restano fuori dal
  calcolo invece di essere forzati dentro.

## 0.208.0 — 2026-11-12

- **Il modello di proiezione è un parametro, non una costante.** Nei Parametri di Spazio la voce
  «Modello di proiezione» raccoglie le tre ipotesi dichiarate della simulazione: annualità
  proiettate, **decadimento della crescita** (quanto resta ogni anno dello scostamento dal settore:
  0% converge subito, 90% resta a lungo vicina al passato) e **rate di rientro del debito
  dell'ente**. Predefiniti invariati — 3 annualità, 60%, 3 rate — ma ora si vedono e si cambiano.
- **Gli spazi esistenti non richiedono migrazioni.** Le due colonne nascono con un `ALTER TABLE …
ADD COLUMN IF NOT EXISTS` su `verifica_azienda_config`, come le altre aggiunte idempotenti; il
  motore continua a limitare i valori al proprio intervallo, anche se arrivassero da fuori.
- **Le simulazioni già salvate restano com'erano.** Le ipotesi nuove valgono per i calcoli
  successivi: cambiare il modello non riscrive le valutazioni emesse.

## 0.207.0 — 2026-11-12

- **La fotografia contabile: un documento schematico, stampabile.** Dalla verifica contabile si
  apre una pagina che mette in fila i documenti in possesso, il prospetto a scalare, TUTTI gli
  indici abilitati nei parametri su ogni annualità e la diagnosi: quanti indici oltre soglia anno
  per anno, patrimonio netto, debiti su ricavi, posizione finanziaria netta, con la direzione
  della tendenza (in riduzione, in aumento, invariata) calcolata sui conteggi, non a parole.
- **Il DSCR è nel documento, con il suo perché.** Gli indicatori del CCII che un bilancio non
  basta a calcolare — DSCR e test pratico — compaiono dichiarati «n/d» con il motivo: serve il
  servizio del debito, che si legge sugli scenari. La composizione sta in
  `src/lib/contabile/fotografia.ts`, pura e con i suoi test.
- **Nessun calcolo nuovo.** I valori sono quelli salvati dal motore XBRL: la fotografia non
  introduce formule parallele che potrebbero disallinearsi dagli indici del resto della
  piattaforma.

## 0.206.0 — 2026-11-12

- **L'esito amministrativo ora instrada.** Alla data della verifica il debito verso l'ente è un
  fatto strategico: da lì si decide se la verifica contabile è necessaria, se va valutata la
  liquidazione o se va valutato un accordo con cram down. La raccomandazione è deterministica —
  esito, copertura, patrimonio netto, indici oltre soglia, debito memorizzato, dati contabili
  presenti — e parla sempre nella forma «si consiglia di valutare», con i motivi a fianco e i
  limiti dichiarati: nessuna conclusione giuridica, e il DSCR resta fuori perché dal bilancio non
  si calcola (`src/lib/verificaAmministrativa/raccomandazione.ts`, con i test).
- **A video, nella verifica amministrativa.** Nuovo riquadro «Supporto decisionale» sotto l'esito:
  titolo, sintesi, motivi, passi che ne discendono e limiti, con i collegamenti alla verifica
  contabile e agli scenari.
- **Nel report dell'azienda.** Il documento porta una sezione «Supporto decisionale» subito dopo
  l'esito amministrativo: il report la cita com'era al momento dell'emissione, senza ricalcolarla,
  perché lo snapshot resta la fotografia di ciò che l'operatore ha consegnato.

## 0.205.0 — 2026-11-12

- **La proiezione ha una traiettoria, non una moltiplicazione.** Ogni annualità cresceva dello
  stesso tasso: ricavi, EBITDA e debiti salivano su righe parallele. Ora la crescita parte dal
  composto dei ricavi depositati e si avvicina, anno dopo anno, a quella del settore ISTAT del
  gruppo ATECO dell'azienda (`g(t) = g_settore + (g_storica − g_settore) · 0,6^(t−1)`). Senza
  serie di settore converge verso ricavi invariati: il passato non viene spacciato per
  previsione. La traiettoria è a video, annualità per annualità, con la sua fonte.
- **Il debito dell'ente flette.** Si iscrive nella prima annualità proiettata e si estingue in
  rate costanti (tre, dichiarate): passivo e posizione finanziaria netta scendono, invece di
  restare piatti per sempre. Le disponibilità liquide seguono il risultato al netto dei
  rimborsi — l'unica ipotesi è dichiarata sotto la mappa.
- **L'orizzonte è per azienda.** Il predefinito dello spazio vive nei Parametri di Spazio
  («Orizzonte di proiezione»); ogni azienda può avere il suo, e si imposta nella verifica
  contabile con «Salva per questa azienda» o si riporta al predefinito con un clic. Le
  simulazioni già salvate conservano l'orizzonte con cui sono nate: cambiarlo non riscrive
  valutazioni fatte.
- **La nota integrativa si legge accanto alla simulazione.** Dell'ultimo bilancio si mostrano le
  sezioni presenti e i testi di continuità e piani: è il contesto dichiarato dagli
  amministratori, e non viene convertito in un tasso inventato.

## 0.204.0 — 2026-11-12

- **Gli indici dei parametri tornano visibili tutti.** La tabella «Indici per colonna» della
  verifica azienda e quella del prospetto contabile filtravano i codici abilitati nello spazio su
  una sola delle due liste che il motore produce (i 5 CNDCEC). Ogni indice abilitato oltre quelli
  — ROE, ROI, rotazione dell'attivo, incidenza dell'indebitamento — veniva scartato in silenzio, e
  i parametri sembravano senza effetto. Ora le due liste si leggono insieme, da un unico punto
  (`src/lib/xbrl/indiciVisibili.ts`), con i suoi test.
- **Il DSCR si dice dove sta.** Non è calcolabile da un bilancio depositato: serve il servizio del
  debito (quota capitale e interessi in scadenza). In Parametri di Spazio è dichiarato accanto agli
  altri indicatori del CCII, e nelle tabelle dei bilanci compare come «n/d» con il motivo, invece
  di mancare senza spiegazione. Si calcola sugli scenari, dove esiste il piano di rientro.
- **Via la simulazione di scenario.** «Ramo contabile per anno» — pagina, componente, azioni,
  motore puro, tabelle di appoggio e collegamento nella testata dello scenario — è rimossa:
  aprire una situazione da modificare con i dati aziendali è la simulazione della verifica
  contabile, non un ramo dello scenario. Negli schemi già creati la tabella `contabile_rami`
  resta, ma non viene più né creata né letta.

## 0.203.2 — 2026-11-11

- **I numeri della dashboard contano le posizioni della card.** «Verifica amministrativa»,
  «Verifica contabile» e «Verifica azienda» mostrano quante posizioni contengono — lo stesso
  criterio degli scenari — e sono le etichette di riga a dire cosa resta da fare (triage da
  decidere, contabile da completare, debito da memorizzare). Prima il numero contava solo la coda:
  una card con una riga e «0» in testa sembrava un errore di conteggio.

## 0.203.1 — 2026-11-11

- **L'ultima card della dashboard si chiama come si deve.** Il collegamento alla verifica azienda
  dice «Tutte le aziende in verifica», non «Tutte le verifiche azienda».

## 0.203.0 — 2026-11-11

- **La dashboard torna a quattro pannelli.** Verifica amministrativa, verifica contabile, verifica
  azienda e scenari: ogni card mostra quante posizioni aspettano un lavoro — triage da decidere,
  contabile da completare, debito dell’ente da memorizzare — e apre l’elenco giusto. Le due
  verifiche aziendali sono riservate all’Admin: a un Operatore la card lo dichiara invece di
  mostrare uno zero che non è un dato.
- **«Aziendale» esce dai nomi.** Nel menù e nella dashboard le voci sono «Verifica amministrativa»
  e «Verifica contabile», come i rispettivi pannelli.

## 0.202.0 — 2026-11-11

- **Cambiare l’atto in valutazione è un atto firmato.** Il tipo di scenario si sceglie alla
  creazione: dopo, non si cambia con un clic. La scheda chiede il PIN del secondo fattore — lo
  stesso dell’accesso, verificato sul server con tentativi limitati — e il cambio resta tracciato
  in cronologia con autore e data, riporta lo scenario in bozza e dice che cosa va ricontrollato.
  Su scenario bloccato resta la via dell’Admin con sblocco motivato.
- **Il cambio non lancia simulazioni.** Riallineare l’atto non ricalcola la mappa della verifica
  azienda né il ramo contabile: le proiezioni si lanciano dove nascono, e il PIN non è un modo per
  riaprirle da qui.

## 0.201.0 — 2026-11-11

- **La mappa della verifica azienda entra nel report.** Quando esiste una simulazione salvata come
  base degli scenari, il documento porta la mappa a colonne con il profilo, le annualità proiettate
  e il debito dell’ente come «di cui» dei costi della produzione, nell’anno in cui entra. Senza una
  base salvata il report lo dichiara: non si inventa una proiezione.
- **Le soglie dell’art. 25-novies nei riscontri.** Le righe applicabili entrano nel report con
  importo confrontato, esito e motivo, e con la qualificazione che il superamento di una soglia non
  accerta lo stato di crisi né attesta l’obbligo di segnalazione: il requisito dei novanta giorni
  non è verificabile dai dati della piattaforma.

## 0.200.0 — 2026-11-11

- **Report dell’azienda, uno e in sola lettura.** Il documento mette insieme l’esito della
  verifica amministrativa (con il debito memorizzato, la fonte e la data), il dato della verifica
  contabile e l’analisi della valutazione completa. L’amministrativa si cita, non si modifica: dal
  report non si ricalcola e non si rilancia, e se non è chiusa il documento lo dichiara invece di
  scrivere zero.
- **Si sceglie prima di emettere.** Pannello delle inclusioni: analisi riusata, rigenerata o
  esclusa; riscontri normativi; questionario come allegato (escluso di default); riferimenti e
  metodo. L’emissione è definitiva — rigenerare crea una nuova generazione, con versione e
  impronta SHA-256 del contenuto, e le precedenti restano leggibili com’erano.
- **Chiude il placeholder delle «cinque tipologie».** `/spazio/[codice]/report` è ora l’elenco
  delle aziende con l’ultimo report emesso e lo stato delle fonti; il documento vive nella scheda
  dell’azienda, accanto alla verifica azienda.
- **Avvisi deterministici in testa al documento.** Verifica amministrativa assente o senza debito,
  contabile incompleta, analisi scaduta o assente: ciascuno ha la sua riga, perché un report
  parziale si legge per quello che è.

## 0.199.0 — 2026-11-11

- **Segnali dell’impresa fuori dalla piattaforma.** I sette importi di libro paga,
  scadenzario fornitori e centrale dei rischi non si chiedono più nella scheda Soglie: sono
  dati che può fornire solo l’azienda. L’esito dell’art. 3, comma 4 mostra la sola lettera d),
  il rinvio alle soglie dell’art. 25-novies, che la piattaforma confronta davvero.
- **Anagrafica Ente nella verifica contabile con le etichette dello spazio.** I campi attivi
  si chiamano come li configura l’ente (matricola, CSC, CA…) e l’ID ente resta in coda: prima
  la contabile mostrava «Parametro 1…10» al posto delle etichette vere.
- **Indici abilitati, non i primi cinque.** Il prospetto contabile e la mappa della verifica
  azienda mostrano gli indici attivi in Parametri di Spazio → Indici.
- **Rientro dalla verifica azienda.** Aprendo l’esito amministrativo o la verifica contabile
  dalla scheda azienda, il ritorno riporta lì con i dati riletti, non al menu.
- **Debito dell’ente come «di cui» dei costi della produzione.** Nella mappa della simulazione
  compare sotto i costi, nell’annualità in cui entra, invece di sembrare una voce a sé.

## 0.198.1 — 2026-11-10

**Il debito memorizzato segue la verifica a cui appartiene.**

- Riaprendo l’azienda per un nuovo ciclo di triage, la cifra consegnata alla contabile dalla
  verifica precedente viene tolta: il lavoro da cui era stata letta è già nell’archivio del
  ciclo, e lasciarla in tabella faceva apparire verde una verifica che non aveva ancora prodotto
  nulla. La lista torna a dichiarare «Debito ente da memorizzare».
- La chiusura della verifica usa lo stesso riallineamento: se gli archivi non portano posizioni,
  il debito memorizzato viene rimosso invece di restare quello di una verifica diversa, e
  l’esito lo dichiara; se la scrittura fallisce, l’esito resta valido con l’avviso.
- Il rinnovo esplicito «Memorizza debito» continua a non cancellare nulla quando non c’è niente
  da leggere, così un archivio momentaneamente vuoto non perde una cifra già consegnata.

## 0.198.0 — 2026-11-10

**Il debito dell’ente si memorizza da dove lo si vede.**

- Nella lista **Verifica azienda**, accanto al badge «Debito ente da memorizzare», c’è ora
  l’azione **Memorizza debito**: rilegge gli archivi dell’ente e scrive la cifra nella tabella
  che contabile, verifica azienda e scenari leggono. Il badge diventa verde con l’importo, senza
  dover riaprire la verifica amministrativa per rifarne l’esito.
- L’**esito della verifica amministrativa** mostra il debito consegnato alla contabile con la sua
  scomposizione, la fonte e la data, e permette di rinnovarlo dagli archivi. È la sede in cui il
  dato resta consultabile anche a verifica chiusa.
- Se non c’è nulla da memorizzare (mancano certificazione e posizioni del triage) l’azione lo
  dichiara accanto al pulsante, senza cancellare una cifra precedente.

## 0.197.0 — 2026-11-10

**Il documento di confronto si apre anche agli Operatori.**

- La valutazione delle **soglie** ha ora una porta che chiede il solo accesso all’azienda
  (`valutaSoglieAziendaAction`): il documento di confronto dello scenario la usa, così un
  Operatore assegnato all’azienda vede le soglie superate, quelle non determinabili e i dati
  mancanti. L’azione riservata all’Admin resta per le pagine di configurazione e la verifica
  salute, con la stessa logica.
- La lettura dei **parametri delle soglie** è estratta in un modulo di sola lettura, riusato
  dall’azione Admin: nessuna duplicazione dei valori di legge e un solo punto in cui la
  tabella assente ricade sui valori dell’articolo.
- Nessun cambio di calcolo: formule, soglie e risultati restano quelli già verificati.

## 0.196.0 — 2026-11-10

**Il documento di confronto e la traccia delle sovrascritture.**

- Nuovo **documento di confronto** dello scenario, raggiungibile dalla scheda. Con la base
  **amministrativa** mette a confronto liquidazione giudiziale e cram down sull’esposizione
  dell’ente: rango selezionabile, tasso di realizzo e spese di procedura per la liquidazione,
  percentuale di soddisfacimento per il cram down, confronto fra i due netti e parametri usati.
  Accanto, l’esito delle **soglie** (superate, non determinabili, dati mancanti) e il credito
  memorizzato a fine verifica. Stampa/PDF dalla pagina.
- Con la base **aziendale** il documento mostra il dato storico della simulazione e permette di
  **sovrascrivere** ogni voce per anno. Il server rilegge la base, calcola la differenza e la
  conserva: la simulazione non viene alterata, la correzione resta tracciata con autore e data.
  Il documento riepiloga le celle sovrascritte, lo scostamento assoluto e medio, le differenze per
  anno e l’elenco puntuale base/inserito/differenza.
- Nuova tabella `scenario_sovrascritture` (DDL idempotente, una riga per scenario/anno/voce);
  azioni di lettura e salvataggio con la guardia dello scenario e il calcolo del delta lato server.
- `ottieniScenarioPerId` restituisce anche la base dello scenario; la scheda mostra il collegamento
  al confronto solo quando la base esiste.
- **Test**: statistiche delle sovrascritture e documento (confronto, cambio rango, salvataggio con
  differenza).

## 0.195.0 — 2026-11-10

**Due verifiche, due box; la simulazione diventa la base degli scenari.**

- Nella **verifica azienda** l’amministrativa e la contabile stanno in due riquadri distinti, con
  indicatore, debito, annualità, visura e parametri, e il collegamento alla pagina che li produce.
  Sotto i box c’è il **flag che abilita la simulazione** e il lancio: senza flag non si calcola
  nulla, e il flag resta salvato per lo spazio.
- La simulazione calcolata si può **salvare come base per la proposta**: una sola per azienda,
  diventa la base degli scenari di accordo transattivo. Liquidazione e cram down non la usano.
- Via dalla verifica azienda il riquadro di liquidazione e cram down: quei numeri appartengono agli
  scenari, non alla simulazione.
- **Ingresso negli scenari**: si sceglie prima la verifica di base — **verifica azienda**
  (amministrativa + contabile, richiede la simulazione salvata) per l’accordo transattivo, **verifica
  amministrativa** per liquidazione e cram down — e le situazioni proposte seguono la base. La scelta
  è registrata sullo scenario (`base_verifica`) e il server rifiuta combinazioni incoerenti o una
  base aziendale senza simulazione salvata.
- Nuove letture e scritture: flag `simulazione_attiva`, `base_per_proposta` sulle simulazioni,
  `base_verifica` sugli scenari (DDL idempotente per i tenant esistenti).
- **Test**: scheda verifica azienda riscritta sul nuovo flusso (due box, flag, lancio, base).

## 0.194.0 — 2026-11-10

**L’esito della verifica amministrativa ha una casa propria.**

- Nuova pagina **Esito della verifica amministrativa** per azienda: indicatore di attenzione con
  accertato e da accertare, certificazione dei debiti e soglie di segnalazione. La riga «presa in
  carico» della dashboard porta qui, non più alla scheda azienda (che rimandava alla contabile).
- **Posizione Ente** non è più un passo della scheda azienda: il vecchio indirizzo rimanda
  all’esito, così segnalibri e collegamenti restano validi.
- La **verifica contabile** resta solo storica: via il debito memorizzato dalla scheda e il badge
  «Debito ente» dall’elenco. Certificazione e soglie non si duplicano più.
- **Test**: 1.717 verdi (nessuna nuova asserzione: cambiano collegamenti e collocazione).

## 0.193.0 — 2026-11-10

**La traccia si legge tutta, sblocchi compresi.**

- Nella scheda della situazione, accanto alle ultime voci, c’è il collegamento **Tutta la
  cronologia**: una pagina dedicata con tutti i cambi (data, atto di partenza e di arrivo,
  autore, eventuale annullamento) e tutti gli **sblocchi** con motivo e autore.
- La scheda mostra anche gli ultimi sblocchi, così la ragione per cui lo scenario è stato
  rimesso in lavorazione è visibile senza aprire il database.
- Lettura condivisa `leggiStoricoSblocchi` (con guardia sulla tabella assente per gli spazi
  vecchi); nessuna nuova scrittura.
- **Test**: sblocchi e collegamento nella scheda.

## 0.192.0 — 2026-11-10

**La traccia dice chi, e la Relazione porta con sé situazione e cronologia.**

- Ogni cambio di situazione registra l’**autore** (email dalla sessione, mai dal browser);
  anche l’annullamento dice chi l’ha fatto. La scheda mostra «· anna@alfa.it» accanto alla
  voce e «(annullato da …)» quando il cambio è stato corretto.
- **Annullamento su scenario bloccato**: l’Admin può farlo solo dopo uno **sblocco esplicito
  con motivo**, che resta nella cronologia degli sblocchi; senza motivo il server rifiuta.
- La **Relazione finale** riceve un blocco deterministico con situazione attuale e cronologia
  completa (date, atti, autori, annullamenti), riportato per intero nel testo e incluso nella
  stampa del documento.
- **Test**: autore e annullamento con sblocco su PGlite; blocco Relazione su casi con e senza
  cronologia e con un cambio annullato.

## 0.191.0 — 2026-11-10

**L’Admin può annullare l’ultimo cambio, e la scheda si stampa con avviso e cronologia.**

- **Annulla ultimo cambio**: riservato all’Admin di Spazio, riporta lo scenario all’atto
  precedente con l’origine riallineata e in bozza. La traccia non si cancella: la riga resta
  marcata **«annullato»**, così si legge anche la correzione. Il comando non compare su
  scenari bloccati o in demo, e il server lo impone comunque.
- **Stampa scheda**: avviso dei passi da rivedere e cronologia fanno parte del documento
  stampato, con un pulsante dedicato nella scheda scenario. I comandi restano fuori dalla stampa.
- **Test**: l’annullamento su PGlite verifica ripristino dell’atto e origine, riga marcata,
  guardia, demo e caso senza cambi; il componente verifica il comando e la voce «annullato».

## 0.190.0 — 2026-11-10

**L’avviso dove si corregge il dato, e la cronologia dei cambi di situazione.**

- Nella pagina **Proposta** l’avviso dice che la situazione è cambiata e che cosa
  ricontrollare, con i numeri veri: è lì che il dato si corregge, non solo nella scheda.
- Ogni cambio lascia una **traccia**: da che atto a che atto, con data e ora, in una tabella
  dedicata (`situazione_storico`, creata al primo cambio). La scheda la mostra in forma
  compatta, con le ultime cinque voci; il dato precedente non si perde.
- **Test**: l’azione su PGlite verifica anche la riga di cronologia (e che non ne nasca una
  quando la situazione non cambia o il cambio è rifiutato); il componente della scheda
  controlla la cronologia visibile.

## 0.189.0 — 2026-11-10

**Cambiare la situazione riallinea lo scenario, senza cancellare il lavoro fatto.**

- Il cambio di situazione non è più una semplice etichetta: lo scenario torna in
  **bozza**, l’origine si riallinea (azienda per l’accordo, tribunale per decreto e cram down)
  e viene registrata la **data del cambio**. Il dato già compilato resta al suo posto.
- La scheda dice **che cosa va rivisto**, con i numeri veri: righe di proposta e risposte di
  Check List da ricontrollare. Indici, XBRL e contabile non dipendono dall’atto e non si
  elencano. Se non è stato compilato nulla, lo dice invece di allarmare.
- Se la situazione scelta è già quella dello scenario non succede niente: nessun ritorno in
  bozza e nessun avviso.
- **Test lato server** dell’azione su Postgres (PGlite): guardia di accesso, scenario bloccato,
  spazio demo, origine per ENTE e per redigente, situazione non valida, caso invariato.

## 0.188.0 — 2026-11-10

**La situazione dello scenario si corregge dalla scheda, e le nuove schermate hanno i loro test.**

- La **scheda dello scenario** mostra la situazione — accordo transattivo, liquidazione
  giudiziale, cram down — come scelta attiva: si cambia finché la Relazione finale non ha
  congelato lo scenario. L’**origine si riallinea da sola** (azienda per la proposta,
  tribunale per decreto e cram down) e il server rifiuta situazioni non riconosciute; in demo i
  percorsi restano predisposti.
- **Test di rendering** per la mappa della verifica azienda (tre profili, colonne storiche e
  proiettate, debito certo e caso senza debito, profilo richiesto al server) e per la creazione
  dello scenario (tre situazioni, nessun campo tipo proposta/origine, situazione e origine
  giuste nella chiamata).

## 0.187.0 — 2026-11-10

**Verifica azienda: le due verifiche diventano una mappa sola, e lo scenario si crea dalla situazione.**

- Nuova voce di menu **Verifica azienda**, sotto la contabile: elenco delle aziende con debito
  memorizzato, annualità XBRL e stato della contabile; per ognuna la **mappa a sezioni
  affiancate** con gli anni storici e le annualità proiettate.
- Il **check in testa** è mutuamente esclusivo — standard, migliorativo, peggiorativo — e
  ricalcola dati e indici delle sole colonne proiettate: lo standard usa la crescita storica
  composta dei ricavi, gli altri due la scostano di una misura dichiarata (3 punti sui ricavi, 2
  sui costi). Nessuna stima di settore spacciata per dato.
- Il **debito memorizzato dalla verifica amministrativa** è il dato certo della simulazione:
  entra nel passivo nella prima annualità proiettata, una volta sola, con data e fonte
  dichiarate. Se manca, la mappa lo dice e non iscrive zero.
- **Indici per colonna** dallo stesso motore del resto della piattaforma; in coda il raffronto
  **liquidazione giudiziale / cram down** sul credito dell’ente, con le percentuali dei parametri
  di spazio e il rango dichiarato dall’operatore. Termini di paragone, non conclusioni giuridiche.
- Le annualità di proiezione si fissano **una volta per spazio** (predefinite 3): lo stesso
  orizzonte per tutte le aziende, altrimenti i confronti non reggono. Ogni calcolo si conserva in
  `verifica_azienda_simulazioni` con profilo, crescita e avvertenze: è la memoria storica su cui
  misurare gli scostamenti.
- **Nuovo scenario**: titolo e **situazione** — accordo transattivo, liquidazione giudiziale, cram
  down. Spariscono tipo proposta e origine: il tipo si deriva dallo spazio (ENTE riceve) e
  l’origine dalla situazione (azienda o tribunale).

## 0.186.0 — 2026-11-10

**Verifica contabile autonoma a livello azienda: visura storica, parametri ente, bilanci XBRL e prospetto a scalare con gli indici.**

- Nuova voce di menu **Verifica contabile aziendale** con il proprio percorso
  (`/verifica-contabile`): elenco delle aziende con lo stato di ogni acquisizione e, per ognuna,
  la scheda guidata in quattro passi — visura storica, parametri dell’ente, bilanci XBRL,
  prospetto a scalare e indici.
- La **visura storica** si chiede qui di nuovo, ma con un altro scopo: non racconta la vita
  dell’azienda, fissa l’anagrafica su cui si innestano i parametri dell’ente. Si può leggerne i
  dati con il modello, che restano proposti e non salvati: l’anagrafica si modifica nella sua
  scheda.
- I **parametri dell’ente** restano a livello azienda (id ente e campi configurati), non di
  scenario: sono la caratterizzazione dell’azienda dentro l’ente.
- Il **prospetto a scalare** affianca una colonna per annualità con ricavi, valore e costi della
  produzione, EBITDA, EBIT, risultato, patrimonio netto, debiti, liquidità e PFN, seguito dagli
  **indici per annualità** con la soglia e il semaforo. Nessun calcolo nuovo: i dati sono quelli
  già archiviati dal motore XBRL.
- La **certificazione dei debiti non è più un requisito** della contabile: l’aggancio si chiude
  con visura e bilancio, il debito si mostra quando la verifica amministrativa lo ha consegnato.
- Il **debito memorizzato** compare nella scheda della verifica amministrativa e in quella
  contabile, con i tre stati, la fonte e la data, e si può rinnovare dagli archivi con un gesto
  esplicito.
- Le **simulazioni contabili** partono con la quota del debito dell’ente già compilata dalla
  cifra memorizzata, e dichiarano da dove viene e di quando è.

## 0.185.0 — 2026-11-10

**La verifica amministrativa consegna il debito alla contabile: la cifra si memorizza quando la verifica si chiude.**

- A esito registrato il sistema legge dagli archivi dell’ente il **debito dell’azienda**
  (certificazione dei debiti; se la base certa manca, posizioni del triage; altrimenti posizioni
  segnalate alle unità operative, dichiarate come stima) e lo **memorizza** in
  `debiti_ente_memorizzati`, una riga per azienda con i tre stati separati, la fonte e la data.
- La cifra è un **atto della verifica**, non un ricalcolo: la verifica contabile legge quella
  memorizzata, non l’ultimo file importato. Una nuova memorizzazione sostituisce la precedente e
  ne dichiara la data; senza memorizzazione si rilegge dagli archivi, come prima.
- Se la scrittura fallisce l’esito resta valido — non si annulla un atto già compiuto — ma la
  scheda lo dichiara invece di lasciare che la contabile lavori su un dato diverso.
- Modulo puro `memorizzazione.ts` con 9 test (ripiego, tre stati, arrotondamenti, descrizione):
  nessuno zero al posto di un’assenza, nessuna ripartizione inventata per il triage.
- Azioni `debitoEnteMemorizzatoAction` (lettura) e `aggiornaDebitoEnteMemorizzatoAction`
  (rinnovo esplicito quando gli archivi cambiano senza rifare la verifica).

## 0.184.0 — 2026-11-09

**Il ramo contabile per anno: dal bilancio XBRL depositato alla simulazione, accanto al percorso di partenza.**

- Ogni bilancio XBRL apre il proprio **ramo contabile** sullo scenario (`contabile_rami`): i
  rami restano accanto agli altri anni, non li sostituiscono. Il ramo porta con sé dati
  finanziari, indici, situazione debitoria e semaforo già calcolati: riaprendolo si vede il
  prospetto che l’operatore ha lasciato, non un ricalcolo silenzioso.
- Sul ramo di partenza si lanciano le **simulazioni** con ipotesi dichiarate: variazione dei
  ricavi, variazione dei costi, **quota del debito dell’ente che entra nel passivo** (con la
  natura, previdenziale o tributaria: è l’aggancio alla verifica amministrativa del passo 0).
  Le leve si riconducono in un intervallo ammesso (-90%/+90%, debito non negativo) e il ramo
  di partenza non viene mai modificato: ogni simulazione è un ramo nuovo.
- Gli indici si ricalcolano con **lo stesso motore** del resto della piattaforma
  (`costruisciBundleIndici`): nessuna formula parallela. Il raffronto base/simulazione mostra
  le voci del prospetto con delta assoluto e percentuale, e la tabella degli indici mette a
  confronto il ramo di partenza e tutte le sue simulazioni, PFN compresa.
- La **valutazione del ramo** è deterministica e dichiarata operativa: patrimonio netto non
  positivo o tre indici oltre soglia → «non sostenibile sulle ipotesi»; uno o due indici oltre
  soglia o risultato negativo → «da approfondire». Nessun giudizio di sostenibilità, nessuna
  conclusione giuridica: il testo lo dice a ogni lettura.
- Nuova pagina **Ramo contabile per anno** nello scenario, raggiungibile dalla testata, con
  l’elenco degli anni in archivio, i rami aperti, le leve, il prospetto di raffronto e gli
  indici. Senza bilancio XBRL la scheda lo dice e porta al caricamento: il ramo non si inventa.

## 0.183.0 — 2026-11-09

**La verifica contabile si aggancia all’amministrativa: visura e debito splittato in chiaro, e non si spunta se quei dati mancano.**

- La contabile non si sceglie più «a parte»: la scheda del passo 0 mostra che cosa prende
  dalla verifica amministrativa — **visura dell’ente** (con il giorno in cui è stata
  acquisita) e **debito dell’ente diviso tra contabilizzato e da contabilizzare**, con la
  fonte dichiarata — più i **bilanci XBRL** disponibili per anno. Sono i due dati che, per
  tua indicazione, servono per scendere nella contabile: la visura è la stessa, il debito
  splittato è la voce che entra nella definizione del dato contabile.
- **La contabile si spunta solo quando l’aggancio è completo**: visura, debito e almeno un
  bilancio. Se manca qualcosa il riquadro dice che cosa manca (`Per aprire la contabile
manca …`) e offre il collegamento per acquisirlo; il server rifiuta comunque il
  salvataggio, così lo scenario non dichiara una verifica che l’azienda non ha ancora
  fornito. Se il debito arriva solo dalle posizioni del triage, la cifra si mostra ma la
  scheda dichiara che la ripartizione non è registrata.
- Il ripiego del debito è lo stesso del Piano-ponte (`debitoContabile` in
  `src/lib/debitiEnte/aggancioContabile.ts`, con 9 test): base certa, poi posizioni del
  triage, poi le segnalate alle unità operative — mai zero davanti a un debito accertato.
- La preselezione alla creazione segue la stessa regola: la verifica completa si propone
  solo se la contabile è agganciabile davvero, non solo perché esiste un file XBRL.
- Il salvataggio delle spunte passa a SQL diretto con `now()` (niente più conversioni di
  data lato Drizzle): la data del caricamento si scrive una volta e non si sposta.

## 0.182.1 — 2026-11-09

**Le spunte delle verifiche dell’ente si salvano davvero: la verifica contabile torna selezionabile.**

- La 0.182.0 scriveva la data di caricamento come stringa ISO in colonne `timestamp`
  Drizzle in modalità `date`, e la scrittura chiama `toISOString()` sul valore: ogni
  spunta falliva con «a.toISOString is not a function». La verifica contabile restava
  quindi non selezionabile, pur essendo disponibile, e il salvataggio dalla creazione
  dello scenario aveva lo stesso difetto. Ora si passano oggetti `Date`
  (`impostaVerificheScenarioAction`, `creaScenarioAction`).
- Le date tornano all’interfaccia in ISO (`isoData` in `src/app/actions/scenari.ts`):
  «caricata nello scenario il 09/11/2026» si legge di nuovo, invece di una data locale
  non tagliabile.

## 0.182.0 — 2026-11-09

**Il Ponte non mostra più zero su un debito accertato, le verifiche dell’ente diventano spunte che dicono se il dato è nello scenario, e l’avviso demo sparisce dalle pagine dello spazio.**

- **Il debito ente non si contraddice più con il triage.** La scheda del Piano-ponte
  sommava solo contabilizzato e da contabilizzare: se la certificazione aveva posizioni
  segnalate alle unità operative (o nessuna posizione certa), mostrava **0 €** mentre il
  triage denunciava 312.434 € di contributi INPS scaduti e il passo 0 dello scenario
  leggeva 54 posizioni. Ora la base certa resta la prima scelta; quando vale zero il Ponte
  usa le posizioni del triage — importi veri, categorie qualificate — e, se non ci sono,
  le posizioni segnalate, dichiarandole come stima. La fonte resta scritta nella scheda.
  Senza nulla da usare il debito è «non disponibile», non zero
  (`debitoEnteConRipiego` in `src/lib/ponte/debitoEnte.ts`, con i suoi test).
- **Le due verifiche dell’ente sono check, non un giro da aprire.** Il passo 0 di ogni
  scenario non porta più nel flusso del triage: mostra due riquadri spuntabili —
  **verifica amministrativa** (visura e prospetti dell’ente, dato attuale: obbligatoria,
  non deselezionabile) e **verifica contabile** (visura e bilancio XBRL, dato storico:
  facoltativa). La spunta è uno stato dello scenario, registrato con la data: la pagina
  dice «caricata nello scenario il …» oppure «non caricata», senza lasciare il dubbio. I
  dati restano letti dalla posizione dell’azienda, così un aggiornamento vale subito.
  Colonne nuove su `scenari` (`verifica_amministrativa`, `verifica_contabile` e le date),
  azione `impostaVerificheScenarioAction`.
- **La verifica più completa si preseleziona alla creazione.** Creando uno scenario si
  scelgono le verifiche che entrano: completa (amministrativa + contabile) se esistono
  entrambe, altrimenti amministrativa, altrimenti la sola contabile storica quando il dato
  attuale manca. La scelta resta modificabile dal passo 0 (azione
  `verificheDisponibiliAziendaAction` per sapere che cosa esiste davvero sull’azienda).
- **L’avviso «Spazio demo non attivo» è stato rimosso** da tutte le pagine dello spazio:
  il percorso demo si attiva dall’anagrafica dello spazio e da Manutenzione Spazi, non da
  un banner che sembrava una réclame.

## 0.181.0 — 2026-11-09

**La certificazione che non si salva lo dice, il Piano-ponte si riconosce a colpo d’occhio, e ogni Scenario parte dalle verifiche dell’ente.**

- **Un salvataggio fallito non resta muto.** La verifica amministrativa leggeva la
  certificazione dei debiti, la mostrava a schermo e chiamava il salvataggio senza guardarne
  l’esito: se la scrittura non riusciva, la posizione dell’azienda restava vuota mentre la
  schermata sembrava completa — ed era esattamente il caso da cui nasceva il «Debito ente 0 €»
  del Piano-ponte. Ora l’esito si controlla, l’errore dice quante righe sono rimaste fuori e
  perché, la nota resta accanto alle altre, e le righe non si rileggono dal database come se il
  salvataggio fosse andato bene. I messaggi stanno in `src/lib/debitiEnte/salvataggioVera.ts`,
  con i loro test; anche l’import della certificazione da uno scenario già si comportava così.
- **Il Piano-ponte ha una veste sua.** È la base contabile su cui lo Scenario confronta le
  assunzioni, non un’altra scheda dell’ente: ora si apre su un pannello indaco con il titolo più
  grande, le sezioni in indaco e le tabelle con le righe in tinta. Chi lo guarda dopo la
  posizione dell’ente non lo confonde con quello che l’azienda ha già dichiarato.
- **Le verifiche dell’ente sono il primo passo dello Scenario.** In testa a ogni tipo di
  scenario — Redigente, Ricevente, decreto, cram down — c’è il passo 0: l’elenco, filtrato
  sull’azienda dello scenario, di ciò che l’ente ha già verificato su di lei (certificazione dei
  debiti del triage e Posizione Debitoria dell’Ente), con posizioni, totale e data di lettura.
  Se non c’è nulla lo dice e porta a caricarle; se c’è, porta ad aprirle. Le verifiche non si
  copiano dentro lo scenario: restano lette dalla posizione dell’azienda, così un dato
  aggiornato non resta fermo in una fotografia.

## 0.180.0 — 2026-11-09

**Il debito ente arriva anche dal triage, ogni salvataggio delle assunzioni è una versione, e una proposta AI vuota non si spaccia più per riuscita.**

- **Debito ente dal triage.** Il Piano-ponte leggeva le posizioni solo da `debiti_vera`: un’azienda
  certificata nel triage ma senza posizione importata mostrava «0 € / 1 segnalata» su oltre 300.000 €
  di contributi scaduti. Ora, se la certificazione non è arrivata alla posizione dell’azienda, il
  Ponte legge le posizioni del triage — le categorie qualificate dell’anno di verifica — e **dichiara
  la fonte nella scheda**. Lo snapshot dichiara anche i suoi limiti: il triage non distingue
  contabilizzato, da contabilizzare e sanzioni, e le posizioni non qualificate (commerciali, altri
  tributi) restano fuori perché non sono credito di questo ente.
- **«Salva e ricalcola» crea una versione.** Prima il salvataggio sovrascriveva la versione corrente:
  stesso numero, pannello della proposta ancora aperto, nessuna traccia del cambiamento — e sembrava
  che non avesse elaborato nulla. Ora nasce una versione nuova (`CALCOLATO`), la precedente passa a
  `SUPERATO` e resta nello storico con le assunzioni che aveva; la scheda conferma con il numero di
  versione e chiude il pannello della proposta.
- **Una proposta AI vuota è un errore, non un successo.** Se ogni assunzione viene scartata — fuori
  intervallo, senza motivazione, codice sconosciuto — la risposta non è più `success` con «Nessuna
  sintesi proposta dall’AI»: torna il motivo, con le righe scartate, e l’indicazione di inserire le
  assunzioni a mano. Il caso è coperto dai test di `assunzioniAi`.

## 0.179.0 — 2026-11-09

**Le note integrative si leggono per sezione, e l’HTML del file non arriva più al motore.**

- **Note XBRL classificate.** `src/lib/xbrl/note.ts` riconosce le sezioni che cambiano le
  assunzioni — continuità aziendale, fatti di rilievo dopo la chiusura, impegni e passività
  potenziali, parti correlate, eventi straordinari, piani e intenzioni, criteri di valutazione — e
  tiene quelle prima delle altre quando il tetto taglia.
- **HTML ripulito.** Le tassonomie ITCC-CI mettono la nota dentro paragrafi codificati
  (`&lt;p style=…&gt;`): prima il testo arrivava al Piano-ponte con tag ed entità, ora arriva
  leggibile, con le entità numeriche risolte e la doppia codifica gestita.
- **Taglio dichiarato.** Il tetto (40 testi, 6.000 caratteri per testo, 48.000 in totale) non è
  silenzioso: se scatta, l’analisi aggiunge un avviso con quanti testi c’erano nel file e quanti
  sono stati conservati.
- **Duplicati ed etichette fuori.** I testi ripetuti e quelli sotto gli 80 caratteri non entrano
  nelle note: erano intestazioni e denominazioni, non note integrative.
- **Il file vero come riferimento.** La verifica è stata fatta sui tag di un XBRL ITCC-CI reale
  (`itcc-ci:IntroduzioneNotaIntegrativa`, `CommentoPrincipiRedazione`, `ImpegniEPassivitaPotenziali`,
  `ContinuitaAziendale`), non solo sui file dimostrativi.

## 0.178.0 — 2026-11-08

**Il debito ente del Piano-ponte si legge in tre stati, e nulla sparisce in silenzio.**

- **Debito ente: contabilizzato, da contabilizzare, segnalato.** Il totale del Ponte somma solo
  le prime due grandezze; le posizioni segnalate alle unità operative si dichiarano a parte e non
  entrano nella base contabile. Una riga che porta la cifra soltanto in contributi e sanzioni non
  vale più zero: prima un’azienda con 34 posizioni aperte mostrava 0 €.
- **Visura del triage riconosciuta.** Se la visura è stata caricata nel triage ma i fatti camerali
  non sono ancora stati letti, il Ponte lo dice («acquisita, non ancora letta») invece di
  dichiararla assente.
- **Note integrative dichiarate.** Quando l’archivio non ha testi, la scheda spiega che le note si
  estraggono al caricamento del bilancio e che un file già in archivio va ricaricato: il Ponte non
  le inventa.
- **Terna di scenari.** Centrale, pessimistico e ottimistico: tre letture, non un ventaglio.
- **Navigazione coerente.** La scheda azienda torna a «Verifica contabile aziendale» e il Ponte
  alla «valutazione completa»: menu e titoli delle pagine dicono la stessa cosa.

## 0.177.0 — 2026-11-08

**Il Piano-ponte viene prima della valutazione completa, e la simulazione ha i bilanci XBRL.**

- **Voci di menu rinominate.** «Verifica salute azienda» diventa «Verifica amministrativa
  aziendale» e «Aziende» diventa «Verifica contabile aziendale»: due nomi che dicono cosa si
  fa, senza toccare rotte e permessi già salvati.
- **Piano-ponte prima della valutazione completa.** Nella scheda azienda il passo del ponte
  precede la valutazione (ex «Screening»), che resta bloccata finché il ponte non è calcolato;
  l’azione lo riverifica, così il vincolo non è solo un pulsante disabilitato. La prima
  elaborazione automatica al salvataggio dei parametri dell’ente resta possibile: avviene nel
  triage, prima che il ponte esista.
- **La simulazione ha i bilanci XBRL.** Ogni azienda demo — compresa Impianti Adriatica, ferma
  al triage — porta con sé un’istanza XBRL con contesti, fatti e nota integrativa: il campo
  «Carica i bilanci XBRL» non apre più una schermata con zero documenti, e il ponte si può
  provare su una posizione non precostituita. Al campo XBRL si propongono solo istanze
  .xbrl/.xml, non i prospetti Excel.

## 0.176.0 — 2026-11-08

**Il Piano-ponte confronta credito, debito e recupero, e si fa assistere dall’AI solo sulle assunzioni.**

- **Sintesi integrata nel Ponte.** Accanto al debito stimato alla Data verifica compaiono il credito
  certo dell’ente e le due ipotesi di recupero: realizzo in liquidazione (al netto delle spese di
  procedura) e soddisfacimento nel cram down. Le percentuali sono quelle configurate dall’ente in
  Parametri › Scenari, rango per rango; se mancano, il recupero è dichiarato non calcolabile invece
  di diventare zero. Il recupero non si sottrae al debito: sono tre termini di paragone.
- **Proposta di assunzioni con l’AI, validata dal motore.** Il pulsante «Proponi con l’AI» legge
  bilanci, note integrative, visura, debito ente e settore, e propone crescita, margine, giorni di
  incasso e pagamento con la motivazione. Ogni valore passa dagli stessi intervalli del motore:
  quelli fuori scala, senza motivazione o con un codice sconosciuto vengono scartati e mostrati
  all’operatore. La chiamata consuma la quota AI dedicata (`AI_PONTE_PER_UTENTE_ORA`,
  `AI_PONTE_PER_SPAZIO_GIORNO`).
- **Report aggiornato.** Il report stampabile contiene la sezione della Sintesi integrata, con il
  dettaglio delle due ipotesi e i motivi per cui una non è calcolabile.
- **Nessuna conclusione giuridica automatica.** Il Ponte continua a misurare e riconciliare: il
  recupero dipende dai parametri dell’ente e la qualificazione resta al professionista.

## 0.175.0 — 2026-11-08

**Il Piano-ponte porta il bilancio storico alla Data verifica, con fonti e riconciliazione.**

- **Note integrative lette davvero.** Il parser XBRL separa i fact numerici dai testi: una nota non
  diventa più uno zero e viene conservata con l’impronta del file, pronta per il Ponte.
- **Ponte a livello azienda.** Data verifica, ultimo XBRL, certificazione dei debiti, visura e
  crescita di settore alimentano un motore mensile deterministico, senza creare uno Scenario.
- **Debito ente una volta sola.** La differenza tra esposizione certa e quota storica è una
  rettifica esplicita; la cassa negativa resta fabbisogno e non diventa debito.
- **Assunzioni modificabili e versionate.** Crescita, margine, giorni di incasso e pagamento
  passano dal motore; la versione confermata è immutabile e supera la precedente, senza
  sovrascriverla. Lo storico e il report conservano impronte e avvertenze.
- **Scheda e report.** Proiezione, scenari favorevole/sfavorevole, riconciliazione, copertura e
  limiti sono visibili e stampabili; il percorso è raggiungibile dallo Screening e dalla barra
  dei passi dell’azienda.

## 0.174.10 — 2026-11-08

**Il triage demo produce report per le unità operative, con materie e codici reali.**

- **Posizioni demo lavorabili.** Le posizioni TS 27, TS 25 e TS 81 sono da contabilizzare,
  quindi entrano nelle comunicazioni e nei report per unità operativa con periodi e riparto
  contributi/sanzioni.
- **Materie e dipendenze vere.** Il seed crea tre materie confermate, le collega ai titoli 27,
  25 e 81 e assegna a ciascuna una TS con ufficio, procedura ed esito; il vecchio segnaposto
  `materia_id = 0` viene rimosso.
- **Demo già create riallineate.** All’apertura della dashboard le vecchie posizioni demo
  vengono portate sui nuovi codici e sullo stato da contabilizzare, senza duplicati.
- **Verifica del percorso reale.** Un test legge il seed dal database e ricostruisce il report
  UO con gli stessi dati della schermata: due uffici, codici 25/27/81, 180.000 € di contributi
  e 25.000 € di sanzioni, nessuna posizione senza dipendenza.

## 0.174.9 — 2026-11-08

**Dashboard essenziale, triage demo davvero rosso e percorso piano azienda → AI → confronto.**

- **Dashboard a due pannelli.** Restano Triage e Scenari: le aziende sono già in uno dei due
  elenchi e l’«ultimo report» non è un’indicazione affidabile quando i report sono più d’uno,
  anche intermedi.
- **Impianti Adriatica diventa un caso ROSSO completo.** Contributi scaduti oltre soglia e oltre
  90 giorni, posizioni instradate a due reparti (contributi e sanzioni), configurazione delle
  lavorazioni e check list demo pertinente: il triage mostra comunicazioni, report per unità
  operativa e presa in carico. Le demo già esistenti vengono riallineate solo se sono ancora
  ferme al vecchio seed, senza sovrascrivere posizioni promosse o lavorate.
- **Caricamenti demo applicati davvero.** Ogni campo documentale usa i file demo dell’azienda e
  li consegna al campo con progresso e conferma visibili; la check list ha il suo file compilato
  per azienda.
- **Piano dell’azienda prima, piano AI poi, confronto dopo la parte operativa.** Il piano
  aziendale si carica in testa; l’elaborazione AI resta disponibile anche con il piano caricato;
  sotto la tabella il link «Confronta i piani» apre la selezione multi-piano con i numeri
  calcolati dallo stesso motore.
- **Domanda prima di «Avvia la valutazione».** Se il piano è attivo, l’istruttore sceglie se
  includere il piano aziendale, quale piano orienta il giudizio, se inserire il confronto nella
  relazione e quali piani confrontare. Le scelte sono salvate sullo scenario e lette dalla
  sintesi e dall’analisi finale.
- **Flag piano attivo sugli scenari demo.** Il percorso transattivo non parte più senza il
  passaggio di verifica del piano.

## 0.174.8 — 2026-11-07

**Il triage legge le risposte per quello che significano, e gli scenari si vedono tutti insieme.**

- **La risposta negativa si sceglie in configurazione.** Per ogni domanda chiusa l’ente indica
  quale delle due risposte è negativa; la sintesi qualitativa usa quella scelta, non il conteggio
  dei «sì» come se avessero tutti lo stesso significato. Le configurazioni precedenti valgono
  «No» negativo.
- **Niente colori sulle risposte.** I pulsanti Sì/No della check list restano neutri: il colore
  non può dire se una risposta è buona o cattiva quando la polarità dipende dalla domanda.
- **Scenari in tabella, senza tendina.** Il confronto mostra tutti i ranghi nello stesso contesto,
  con recupero in liquidazione, cram down e differenza; il rango non è più una scelta a video.
- **Excel e riepilogo allineati.** Il foglio dei prodotti conserva la polarità, il riepilogo PDF
  mostra tutte le righe e la lettura positiva/negativa di ogni risposta.

## 0.174.7 — 2026-11-07

**La quinta azienda compare anche nelle demo già attive, e il triage demo mostra acquisizione documenti e check list.**

- **Il seed parte dalla dashboard.** Le demo create prima della 0.174.6 non passano da «Crea spazio»:
  all’apertura della dashboard il caricamento idempotente assicura la quinta posizione senza
  toccare le altre quattro. Il conteggio delle aziende da verificare passa così da 0 a 1.
- **Documenti demo dedicati al triage.** Impianti Adriatica ha visura, certificazione dei debiti,
  elenco denunce DM10 e deleghe F24: sono file fittizi con filigrana DEMO e restano separati dai
  documenti delle aziende già arrivate allo scenario.
- **Acquisizione simulata prima della valutazione.** Riaprendo la posizione in demo si vede il
  gesto di acquisizione dei quattro documenti, con avanzamento e riscontri, senza leggere file
  dal computer dell’operatore.
- **Check list in popup.** Subito dopo l’acquisizione si apre la check list dei prodotti; le
  risposte restano obbligatorie e il quadro qualitativo entra nella valutazione insieme ai dati
  quantitativi già presenti nel percorso.

## 0.174.6 — 2026-11-07

**La demo lascia un’azienda al Triage, così il passaggio prima dello screening si vede.**

- **Una quinta posizione resta in verifica.** Impianti Adriatica Demo S.r.l. ha anagrafica,
  soglie e posizioni, ma non screening né scenario: la dashboard la mostra tra le «Aziende da
  verificare» con l’etichetta «Triage — da decidere», e da lì si riapre la verifica di salute con
  la scelta se procedere o archiviare ancora aperta.
- **Le altre quattro restano complete.** Meccanica, Tessitura, Logistica e Cantieri conservano i
  rispettivi percorsi; il caricamento demo crea la quinta solo se manca e non tocca ciò che è già
  stato lavorato.
- **La capienza richiesta sale a cinque aziende.** Il form di creazione, i messaggi di
  attivazione e i test del set demo sono allineati al nuovo conteggio.

## 0.174.5 — 2026-11-06

**La valutazione può chiudersi anche quando ISTAT non risponde, e la prima lettura non mostra più il JSON del provider.**

- **Dopo il tentativo fallito si prosegue.** Se «Riprova» non porta i dati di settore, la lista
  di controllo dichiara l’assenza e sblocca la valutazione: il confronto ISTAT resta fuori, le
  altre verifiche e la Relazione di chiusura restano disponibili. «Riprova ancora» resta a
  disposizione.
- **La prima lettura AI degrada in modo leggibile.** Un errore del provider — per esempio il
  credito API esaurito — non viene più stampato come JSON grezzo: si legge cosa è successo e si
  può compilare l’inquadramento a mano.

## 0.174.4 — 2026-11-05

**L’acquisizione demo arriva al prospetto, non solo al modale.**

- **La certificazione compila la Posizione Debitoria.** Quando si conferma l’acquisizione
  demo della certificazione dei debiti, le righe del percorso vengono copiate nel prospetto
  dello scenario: la tabella mostra contributi e sanzioni con i rispettivi importi, invece di
  restare vuota dopo la barra di caricamento.
- **La tabella si vede subito.** Dopo la conferma la pagina porta in vista il prospetto e
  mostra un riepilogo dell’acquisizione (righe e totale), così il gesto non finisce dietro il
  modale o sotto il fold.
- **Nessun duplicato.** Se lo scenario ha già una posizione, l’acquisizione lo dichiara e non
  ricopia le righe; le righe restano anche a livello azienda, per un altro scenario.
- **Vale per tutti i percorsi demo.** Meccanica, Tessitura, Logistica e Cantieri usano la
  stessa acquisizione, ciascuna con i propri importi e la propria certificazione.

## 0.174.3 — 2026-11-05

**La selezione demo arriva alla pagina, e lo scenario si riallinea da solo.**

- **La conferma non resta nel modale.** Nei flussi con «Carica e leggi» i documenti scelti
  vengono applicati al campo della pagina: si vedono esattamente i file selezionati e il
  pulsante di lettura si predispone, senza aprire il selettore del computer.
- **Mai una selezione vuota per un ruolo assente.** Se il campo chiede un documento che
  l’azienda non ha (per esempio una proposta su Tessitura, che segue la liquidazione), la demo
  preseleziona i documenti disponibili invece di aprire il modale con zero file.
- **Il riallineamento non dipende più da Scenari.** Aprendo direttamente uno scenario demo
  vengono aggiornati nomi e tipi: Tessitura mostra la liquidazione giudiziale, Logistica il cram
  down, Cantieri la valutazione aperta, anche senza passare dall’elenco.
- **La versione è visibile nel modale.** Il piè di pagina indica la versione demo attiva, così
  una pagina servita da una build precedente si riconosce subito.

## 0.174.2 — 2026-11-05

**La demo sceglie i documenti giusti, e sa restare aperta.**

- **La schermata di acquisizione non mescola più le aziende.** Aprendo il caricamento dalla
  scheda di un’azienda o di uno scenario si vedono solo i suoi documenti: la proposta di
  Meccanica non convive con il decreto di Tessitura o il dispositivo di Logistica.
- **I documenti sono selezionabili e il criterio è visibile.** Ogni campo dichiara i ruoli
  pertinenti (fascicolo, bilancio, certificazione, proposta, provvedimento, stato passivo): quelli
  partono già spuntati, gli altri documenti della stessa azienda restano disponibili. Si può
  aggiungere o togliere un file prima di confermare l’acquisizione simulata.
- **Tre percorsi distinti e una valutazione aperta.** Meccanica segue proposta e concordato,
  Tessitura la liquidazione giudiziale, Logistica il cram down. Cantieri Brianza è la quarta
  posizione, volutamente senza percorso precostituito: la scelta tra proposta, liquidazione e cram
  down resta all’operatore e la piattaforma prepara la lettura e il confronto della variante scelta.
- **Le demo già attive si riallineano senza duplicati.** Aprendo Scenari vengono aggiornati nomi e
  tipi degli scenari demo, compare la quarta azienda e la scelta già fatta sulla valutazione aperta
  non viene sovrascritta.

## 0.174.1 — 2026-11-05

**Anche il trascinamento resta dentro la simulazione.**

- Nelle aree di caricamento libere — come «Trascina qui i file» dei bilanci XBRL — il drop non
  è più un varco: qualsiasi file trascinato nell’area demo apre la schermata con i documenti
  già selezionati e non viene letto dal disco. I testi trascinati restano intatti.

## 0.174.0 — 2026-11-05

**La demo mostra l’acquisizione dei documenti, senza chiedere file veri.**

- **Il caricamento è una simulazione, non un file picker.** In tutti i punti dell’area demo —
  screening, XBRL, posizione aggiornata, provvedimento, proposta, certificazione dei debiti,
  check list — il click su «Scegli file» apre una schermata di acquisizione con i documenti già
  selezionati dall’applicativo. Nessun documento reale viene letto dal computer dell’operatore
  o caricato fuori contesto.
- **Tre percorsi distinti per le tre aziende.** Meccanica Valsesia va verso la proposta e la sua
  cascata; Tessitura Lario verso il decreto di liquidazione, con stato passivo e confronto già
  predisposti; Logistica Padana verso il cram down, con dispositivo e analisi demo. Riapplicare
  la demo aggiorna gli scenari esistenti senza duplicarli.
- **Niente nuovi scenari nella demo.** Il pulsante è sostituito da un avviso: senza documenti da
  associare, uno scenario nuovo sarebbe una schermata vuota e pericolosa. La regola è anche nel
  server action, non solo nell’interfaccia.
- **Documenti PDF ed Excel con filigrana DEMO.** Fascicoli storici, prospetti di bilancio,
  certificazioni dei debiti, proposta, decreto, stato passivo e dispositivo di cram down: i file
  sono in `public/demo`, scaricabili anche in un pacchetto unico, e dichiarano su ogni pagina o
  foglio di essere fittizi.

## 0.173.2 — 2026-11-05

**L'attivazione demo è dove la stai cercando.**

- Nello spazio ENTE, il Superadmin in ispezione vede un banner «Spazio demo non attivo» con il
  pulsante **Attiva demo** in tutte le pagine dello spazio, anagrafica compresa. Non serve più
  passare da Manutenzione Spazi per trovare il flag.
- Nella creazione dello spazio il flag **Spazio demo** non è più disabilitato quando è scelto
  «Non Ente»: selezionarlo porta automaticamente il tipo a ENTE e il minimo a tre aziende.
- L'attivazione carica le tre posizioni e i parametri dell'export, poi rimuove il vecchio set
  demo e CROWDOWN S.R.L.; le altre aziende restano intatte.

## 0.173.1 — 2026-11-05

**La prova Cram down non resta accanto al percorso demo.**

- All'attivazione dello spazio demo viene rimossa anche `CROWDOWN S.R.L.`, la posizione creata
  a mano per la verifica di salute «Cram down»: era l'ultima metà del vecchio ambiente e
  teneva in vita un report PDF separato. La rimozione resta circoscritta ai nomi demo noti;
  le altre aziende non vengono toccate.

## 0.173.0 — 2026-11-05

**Un solo spazio demo, che nasce già con i parametri giusti.**

- **Il flag si attiva anche dopo la creazione.** Uno spazio ENTE già esistente può essere
  trasformato in demo da Manutenzione Spazi: vengono caricate le tre posizioni complete e i
  parametri, senza dover eliminare e ricreare lo spazio. Il flag resta spento per tutti gli
  altri spazi.
- **I parametri arrivano dall'export dello spazio demo.** Soglie art. 25-novies, riscontro
  della proposta, percentuale delle spese di procedura, ipotesi di realizzo e cram down per
  rango, schede XBRL: sono gli stessi valori della configurazione esportata, non valori
  inventati nel codice. Le direttrici e le domande dello screening restano quelle del
  percorso demo.
- **Niente doppio binario.** Il vecchio set «provvedimenti del giudice» non è più caricabile
  dalla pagina Scenari e non genera più PDF. All'attivazione del flag le sei aziende di quel
  set, se presenti, vengono rimosse per nome esatto: le altre aziende non vengono toccate.
- **Meno vincoli INPS nell'interfaccia.** La voce «Contributi per anno» sparisce dalla
  sidebar e la tabella dei contributi sparisce dalla scheda Indici. Le soglie previdenziali
  restano dove servono — nel triage e nella verifica di salute — ma non occupano più una
  pagina di analisi a sé.

## 0.172.0 — 2026-11-05

**Spazio demo: il percorso completo parte dal triage, non dal provvedimento già emesso.**

- **Un flag alla creazione, non dati sparsi in produzione.** Creando uno spazio ENTE si può
  attivare «Spazio demo»: la piattaforma carica tre posizioni complete e il database non resta un
  foglio bianco. Senza il flag non viene scritto nulla, come per ogni altro spazio. Il flag è
  riservato agli spazi ENTE e richiede almeno tre aziende, perché lo screening è un passaggio del
  percorso dell’ente creditore.
- **La storia nell’ordine in cui la vede il funzionario.** Le tre aziende hanno anagrafica,
  posizione debitoria, scheda soglie, bilancio XBRL con due esercizi, screening già risposto e
  scenario aperto. La verifica di salute si riapre dallo storico del triage; lo screening mostra
  domande, risposte e relazione; lo scenario è nella pagina Scenari come quelli creati a mano.
- **Tre profili diversi, per mostrare tre risposte.** La prima posizione supera la soglia di
  segnalazione e ha tre indici oltre parametro (rosso); la seconda resta sotto soglia con un solo
  indice fuori parametro (giallo); la terza non ha criticità rilevabili con i dati disponibili
  (attenzione minima). I numeri di debito, soglie e bilancio vengono da un’unica fonte, così la
  fotografia non si contraddice.
- **Caricamento idempotente e non distruttivo.** Un’azienda già presente non viene duplicata e non
  viene toccata; un secondo caricamento non crea doppioni. Se il caricamento fallisce, lo spazio
  esiste comunque e l’errore viene dichiarato, senza perdere le credenziali appena generate.

## 0.171.0 — 2026-11-04

**Due set demo per provare il percorso del provvedimento, senza inventare documenti a mano.**

- **Sei aziende, due percorsi.** Tre per la liquidazione giudiziale e tre per il cram down, ognuna
  con una posizione debitoria dell'ente, uno scenario già aperto sul tipo di atto corretto e un
  confronto già calcolato. Si caricano dalla pagina Scenari con un pulsante, solo per l'Admin di
  Spazio di un ente.
- **PDF verosimili ma dichiarati.** Decreto o dispositivo, stato passivo o attestazione, relazione
  dell'ausiliario o piano: ogni documento è generato con jsPDF, porta la filigrana «DEMO» e
  l'intestazione «non valido ai fini di legge», e usa tribunali, nomi e numeri di ruolo marcati
  come esempio. Nessun atto reale, nessuna azienda reale.
- **Numeri coerenti per costruzione.** Le righe della posizione debitoria, i crediti del
  provvedimento e il testo dei PDF nascono dallo stesso dato: le difformità sono volute e
  dichiarate, non un effetto collaterale di due elenchi scritti separatamente. Un caso del cram down
  è interamente conforme, per mostrare che il percorso sa dire anche «nessuna contestazione».
- **Caricamento idempotente.** Un'azienda già presente non viene duplicata e i PDF caricati per lei
  vengono eliminati, così un secondo clic non lascia file orfani. Il confronto si apre senza
  chiamare l'AI; l'analisi critica resta il passo successivo, quando la chiave è configurata.

## 0.170.0 — 2026-11-04

**Decreto di liquidazione e cram down: non una proposta da valutare, un atto da riscontrare.**

- **La prima domanda, appena creato lo scenario.** Uno scenario ricevuto si apre chiedendo che cosa
  ha in mano l'azienda: una proposta, un decreto di liquidazione giudiziale o un dispositivo di cram
  down. La scelta decide il percorso e resta modificabile finché non si caricano documenti. Gli
  scenari già esistenti restano sulla proposta e non ricevono la domanda.
- **Il provvedimento si legge, non si interpreta.** Si caricano il decreto o il dispositivo e gli
  allegati (stato passivo, perizia, relazione del commissario, piano). La lettura estrae solo ciò che
  è scritto: crediti, rango, percentuali, spese e tempi. Se un dato manca resta vuoto.
- **Il confronto è aritmetico, non affidato all'AI.** Ogni credito a ruolo dell'ente viene abbinato
  al credito corrispondente del provvedimento; si vedono le differenze voce per voce, i totali per
  rango, la minore ammissione, il recupero atteso e la perdita. Se il provvedimento non indica una
  percentuale, il recupero e la perdita si dichiarano non calcolabili: nessuna stima di comodo.
- **L'analisi critica dice dove guardare.** Il testo spiega le difformità, la perdita e gli elementi
  che possono fondare una contestazione, senza citare articoli o rimedi: la qualificazione giuridica
  resta al legale dell'ente. I documenti vengono eliminati dopo la generazione; lettura e confronto
  restano, così l'analisi si può rigenerare.

## 0.169.0 — 2026-11-04

**La check list prima delle criticità, e la ricerca web che non si ferma al dato ufficiale.**

- **Il quadro qualitativo viene prima del giudizio.** Nel triage e nel foglio di riepilogo la check
  list dei prodotti si legge subito prima delle criticità: le risposte diventano lo strumento con
  cui si interpretano le soglie, non un allegato in fondo alla pagina. Nel riepilogo è la prima
  sezione, e il giudizio la segue citandola.
- **La ricerca web cerca anche casistiche e best practice.** Quando ISTAT, Banca d'Italia o le
  statistiche dei tribunali non coprono un rango, la ricerca non restituisce più un campo vuoto:
  cerca omologazioni, relazioni dei commissari, osservatori, prassi e linee guida, e propone un
  valore tipico dichiarando che è una stima. La proposta porta con sé la base (dato ufficiale,
  casistica, prassi o mista) e le fonti lette; l'ente resta libero di correggerla e salvarla.
- **Nessun numero inventato.** Se manca anche la casistica il valore resta vuoto e l'ipotesi si
  dichiara non calcolabile: una stima dichiarata è utile, un numero senza fonte no.

## 0.168.0 — 2026-11-04

**Una sola check list: quella dei prodotti.** La parte ricevente aveva due questionari sullo
stesso fatto — quello generato dallo screening, con i pesi delle direttrici, e quello dei prodotti —
e il primo copriva il secondo. Resta il secondo, e diventa la lettura qualitativa dell'azienda:
sempre prima dell'elaborato di triage, di cui è parte integrante.

- **Le domande sono quelle salvate sui prodotti.** Ogni prodotto agganciato alla direttrice porta il
  flag «in check list» e le sue domande: entrano tutte, una per una, nell'ordine prodotto → domanda.
  Un test lo blocca, perché una domanda dimenticata sarebbe una verifica che nessuno sa di dover
  fare.
- **La check list dello screening è stata eliminata.** Spariscono il questionario con le risposte nel
  triage, la sua sezione nel foglio di riepilogo, la pagina dei pesi delle direttrici e il codice che
  la preparava. Per l'ente la voce «Check List» nei Parametri non c'è più: chi arriva da un vecchio
  link trova l'indirizzo ai Prodotti dell'ente. La Check List Ministeriale resta al RED, che è la sua
  parte.
- **La Relazione del Ricevente cita il quadro dei prodotti.** Il blocco qualitativo della proposta
  non legge più il questionario dello screening: usa le stesse risposte del triage, con le domande
  senza risposta dichiarate come verifiche non ancora compiute.
- **La ricerca web nei parametri degli scenari.** Nella pagina Parametri › Scenari c'è il pulsante
  «Cerca sul web»: propone, rango per rango, il tasso di realizzo in liquidazione e la percentuale
  di cram down, con le fonti. Non salva nulla — i campi si compilano e restano modificabili — e se
  non trova un dato documentato lo dice, invece di restituire zeri.

## 0.167.0 — 2026-11-03

**Il codice della TS è unico dentro il prodotto, non nello spazio.** La numerazione delle TS
riparte per prodotto: la 81 di «Diffida M400» e la 81 di «Diffida sgravi contributivi» sono due
lavorazioni diverse, con la loro descrizione e il loro processo, e il catalogo le rifiutava come
doppioni. L'unica via restava rinumerare una delle due, cioè cambiare il numero che il documento
cita.

- **Stesso codice, prodotti diversi: due TS.** Scrivendo la 81 su «Diffida sgravi contributivi» il
  catalogo accetta la riga e la tiene distinta da quella di «Diffida M400»: ognuna resta con la sua
  descrizione e il suo processo operativo.
- **Il doppione vero resta vietato.** Due TS con lo stesso codice sullo stesso prodotto sono la
  stessa lavorazione scritta due volte: il salvataggio risponde ancora «esiste già», e dice su
  quale prodotto, così si sa dove aggiungere l'associazione invece di cercarla.
- **Le TS senza prodotto restano una per codice.** Finché non si dice dove stanno non hanno un
  posto in cui distinguersi: il vincolo resta anche nel database, con un indice unico parziale.
- **Nessuna migrazione da fare a mano.** L'indice unico sul solo codice diventa un indice semplice
  e il catalogo esistente resta com'era: nessuna riga cambia numero.

## 0.166.0 — 2026-11-03

**Una TS, più prodotti.** L'associazione è tanti a tanti, come il lavoro chiede: la stessa
lavorazione serve la sollecitazione e la mora, una direttrice e l'altra, e finché il prodotto era
una colonna sola la seconda associazione non si poteva scrivere.

- **Il codice resta unico, i prodotti no.** Il catalogo era già un codice con la sua descrizione,
  ma portava un solo prodotto: provare ad associare la stessa TS a un secondo prodotto rispondeva
  «esiste già una TS con il codice 81», e l'unica via era duplicare la TS — cioè tornare al
  problema che il catalogo piatto aveva risolto. Ora si modifica la TS e si spuntano i prodotti
  che la usano, quanti servono.
- **La direttrice arriva dal prodotto.** Ogni associazione porta con sé la sua direttrice, presa
  dall'elenco dei prodotti configurati: il nome dell'ufficio non si riscrive e non si può
  sbagliare.
- **Nessuna migrazione da fare a mano.** Al primo accesso il prodotto già scritto sulla TS diventa
  la sua prima associazione; le TS che non ne hanno nessuna restano «storiche» e valgono come
  prima. Il processo operativo continua a trovare la coppia singola, perché la prima associazione
  resta scritta anche lì.
- **Una TS per codice, non due.** Due righe con lo stesso codice restano un errore: sono due
  lavorazioni diverse chiamate allo stesso modo, e nei documenti il codice è quello che si cita.

## 0.165.0 — 2026-11-03

**I prodotti e le loro domande si mantengono in blocco, con un foglio Excel che si può
riportare dentro.** Centinaia di campi compilati uno alla volta sono una manutenzione che
non si fa: si lascia com'è, e il triage continua a chiedere quello che era stato scritto
anni prima.

- **Un foglio, una riga per domanda.** Direttrice, prodotto, flag per la check list, id e
  testo della domanda, tipo di risposta e tetto dei caratteri. Le righe con la stessa
  coppia direttrice/prodotto sono lo stesso prodotto: la stessa identità del salvataggio
  singolo, quindi reimportare aggiorna e non duplica.
- **Si scarica ciò che c'è, non solo il modello vuoto.** Con i prodotti configurati il
  foglio è la configurazione attuale, da correggere in Excel e rileggere; le direttrici
  ancora senza prodotti restano come righe da completare, così un blocco non finito non
  sparisce dal foglio.
- **Anteprima prima di scrivere.** Nuovo, aggiorna o invariato per ogni prodotto, con le
  domande aggiunte, modificate e tolte, e le righe in errore con il loro numero: finché
  c'è un errore non si importa niente. La validazione è quella della schermata
  (`validaProdotto`), non una seconda copia più permissiva: un flag acceso senza domande
  resta un errore, come nel salvataggio singolo.
- **L'id della domanda non si rigenera.** Le risposte del triage sono agganciate a
  prodotto + id: un id nuovo è una domanda nuova, e la risposta già data resterebbe
  orfana. Se la colonna è vuota l'id si ricava dalla posizione (`q1`, `q2`, …), quindi lo
  stesso file riletto due volte produce gli stessi id; un id tolto dal foglio non porta
  via la domanda se qualcuno ha già risposto — il riepilogo dice quante sono state
  conservate per questo.
- **Una transazione sola.** L'import scrive tutti i prodotti insieme e riallinea le
  direttrici una volta, alla fine, invece di riscrivere la struttura letta dallo screening
  a ogni prodotto.

## 0.164.0 — 2026-11-03

**L'export della configurazione porta anche le tabelle rimaste fuori, e il ripristino le prepara.**
Un ripristino «riuscito» poteva lasciare il triage senza le domande della check list: il file
non conteneva tutte le sezioni, e lo spazio di arrivo non aveva le tabelle per riceverle.

- **Scenari del triage nell'export.** `parametri_scenari` (spese di procedura) e
  `parametri_scenari_rango` (percentuali per rango) sono parametri dell'ente, non dati
  d'azienda: senza di loro un ripristino riapriva il triage con le ipotesi «non calcolabili»,
  come se nessuno avesse mai scritto i numeri.
- **Voci della certificazione dei debiti nell'export.** `vera_voci` è la materia scelta una
  volta per voce dello spazio: fuori dal file, il ripristino la riportava sulla deduzione
  automatica.
- **Il ripristino crea le tabelle della catena.** Prima non venivano preparate: su uno spazio
  appena creato il file conteneva i prodotti con le domande, ma le tabelle `tl`, `materia_tl`,
  `prodotti_ente`, `processo_prodotto`, `categoria_tl` e gli scenari non esistevano, e la
  sezione si saltava in silenzio.
- **Il riepilogo dice cosa il file non contiene.** Le sezioni che il file non porta restano
  com'erano e vengono elencate: un file anteriore a questa parte della piattaforma non si
  riconosce più dal solo «ripristino riuscito».

## 0.163.0 — 2026-11-03

**La check di perimetro esce dal triage, e i prodotti tornano dall'export.**

- **Export dei parametri completo.** Il file di configurazione non conteneva `prodotti_ente` né
  `processo_prodotto`: un ripristino riportava materie, TS e titoli ma non i prodotti con le
  domande della check list, e il triage andava in stand-by senza domande da porre. Ora le due
  tabelle si esportano e si ripristinano con il flag della check list, le domande e i gruppi
  delle operatività; le risposte delle aziende restano fuori, come le aziende.
- **La check di perimetro dei crediti è ritirata.** Le sue voci nascevano dai contrassegni
  `check_list`/`verso_check_list` delle materie, che non si impostano più: restavano visibili
  solo dove erano stati dati prima, e chiedevano una risposta obbligatoria su un perimetro che
  nessuno poteva più configurare. Spariscono il riquadro del triage, il blocco del riepilogo
  stampabile, la sezione dell'elaborato di Screening e il vincolo sul pulsante «Procedi». I
  dati già salvati restano nel database: non si cancella nulla.
- **«Procedi» resta legato alla check list dei prodotti**, l'unica parte obbligatoria della
  valutazione: senza prodotti in check list non blocca nulla.

## 0.162.0 — 2026-11-03

**La check list arriva subito dopo i documenti, il flag esce dalle TS e il processo diventa un’operatività.**
Tre correzioni nate dall’uso della versione precedente: il questionario era nel posto giusto come contenuto e
nel posto sbagliato come momento, il flag della check list si chiedeva due volte, e il processo costringeva a
una TS per riga.

- **La check list dei prodotti viene prima dell’esito.** Appena visura e prospetti sono letti, il triage si
  ferma in una videata di stand-by con le domande dei prodotti accesi: la valutazione — indicatore, soglie,
  perimetro, scenari — si apre con «Continua con la valutazione» quando ogni domanda ha una risposta. Prima il
  questionario stava in fondo alla valutazione, dove si legge l’esito invece di concorrere a formarlo. Una
  verifica riaperta che ha domande in sospeso ritrova il rimando per tornarci.
- **Il flag della check list non si chiede più nella creazione della TS.** Il flag e le domande sono proprietà
  del prodotto: la stessa direttrice può avere un prodotto presidiato e uno no. Il catalogo delle TS resta
  codice, descrizione e prodotto; il contrassegno della check di perimetro resta valido dove era già stato
  dato, e la check continua a non bloccare il triage quando non ha voci.
- **Il processo operativo è un’operatività, non una riga per TS.** Si sceglie il prodotto, si spuntano le TS
  che servono a quella operatività e si scrivono le attività: la stessa TS può comparire in due operatività —
  la diffida come passo della sollecitazione e come passo della mora —, un’operatività può metterne insieme
  più d’una (le M400 sul licenziamento, gli sgravi sulla vita lavorativa) e una TS può servire più prodotti.
  Le righe salvate insieme condividono un gruppo, così modificarle le tiene allineate; i processi scritti
  prima dei gruppi restano leggibili e modificabili uno per uno.

## 0.161.0 — 2026-11-03

**Triage e Parametri in quattro blocchi, e la check list del triage diventa dinamica.**
La catena ora ha un ordine esplicito: Direttrici → Prodotti → TS → Processo operativo. Prima i
prodotti nascevano dentro le direttrici come stringhe, la TS portava con sé ufficio e passi, e il
processo si chiamava «materia»: tre nomi per lo stesso lavoro, e nessun posto dove dire «questo
prodotto va in check list, e con quali domande».

- **Blocco 1 — Direttrici** (`/parametri/direttrici-ente`): solo i nomi delle aree e degli uffici.
  Non si creano più prodotti qui; una direttrice senza prodotti resta salvabile, perché è una
  direttrice da completare, non un errore.
- **Blocco 2 — Prodotti** (`/parametri/prodotti`): il prodotto dentro una direttrice, con il flag
  «in check list» e le domande. Per ogni domanda si sceglie la risposta chiusa Sì/No oppure il
  testo libero, con il tetto dei 1000 caratteri applicato anche lato server.
- **Blocco 3 — Catalogo delle TS** (`/parametri/tl`): il codice si associa al prodotto e alla sua
  direttrice; più TS possono stare sullo stesso prodotto.
- **Blocco 4 — Processo operativo** (`/parametri/processo-operativo`): dato il prodotto, che porta
  con sé TS e direttrice, si descrivono le attività dell'ufficio e l'esito. La parola «materia»
  esce dalle schermate; la tabella resta, perché i report già emessi la leggono.
- **La check list del triage è generata dai flag.** Dopo visura, prospetti e la dichiarazione sui
  lavoratori il sistema va in stand-by e chiede le domande dei soli prodotti accesi, con la forma
  scelta in configurazione. «Procedi» resta spento finché una domanda è senza risposta; un prodotto
  col flag e senza domande viene rifiutato al salvataggio.
- **Le risposte qualificano l'operato, non misurano il debito.** Il quadro legge le domande chiuse
  come azione sistemica, squilibrio da tavolo di trattativa o quadro misto da approfondire: è una
  qualificazione istruttoria, che si affianca alle soglie (misurate sugli importi) e alle note
  libere. Entra nel riepilogo stampabile con la qualificazione e le risposte.
- **La tabella isolata resta ma non si vede.** «Lavorazioni per tipo di debito» non compare più
  nell'indice dei Parametri: la pagina e i suoi agganci restano, per non riscrivere i punti che la
  leggono.

## 0.160.0 — 2026-11-02

**Due nomi nuovi per le stesse cose: le TL diventano TS e il V.E.R.A. diventa la certificazione
dei debiti.** È il linguaggio con cui i nostri uffici chiamano le due cose, e la piattaforma ora
lo usa in ogni pagina, nei documenti generati e nei messaggi di errore.

- **Catalogo delle TS** (`tl`): codice, descrizione, flag per la check list. Cambiano la pagina
  Parametri › Catalogo delle TS, il passo «Materie e TS», il collegamento per categoria di debito
  e le etichette nei titoli di credito, nella check di perimetro e nei documenti.
- **Certificazione dei debiti al posto di «V.E.R.A.»**: la scheda della posizione dell'ente, la
  mappatura delle sezioni, l'obbligo nel triage, il report per unità operativa, i PDF, le
  comunicazioni ai reparti e la verifica di salute leggono il nuovo nome.
- **Nessuna migrazione.** Cambiano le etichette, non i dati: tabelle (`tl`, `materia_tl`,
  `categoria_tl`, `debiti_vera`), colonne ed enumerazioni restano quelle di prima, così gli spazi
  già configurati continuano a leggere le stesse righe senza passaggi a mano.

## 0.159.0 — 2026-11-02

**Le TL tornano a essere semplici: codice, descrizione, flag per la check list.**
La TL era scritta dentro il prodotto e portava con sé ufficio, passi ed esito: la stessa TL 81
compariva tante volte quanti erano i prodotti che la usavano, e ogni copia andava corretta a
parte. Lo schema ora è quello che il lavoro chiede, in tre anelli.

- **Un catalogo piatto** (`tl`, pagina Parametri › Catalogo delle TL): codice, descrizione, flag
  per la check list (con il verso, collaborativa o di resistenza). La TL si scrive una volta
  sola e non appartiene più a un prodotto.
- **La materia mutua l'associazione** (`materia_tl`): sceglie direttrice e prodotto e scrive il
  processo — ufficio, passi, esito, ordine. È questo che finisce nel report per unità operativa
  e nelle comunicazioni ai reparti. La stessa TL può essere applicata da più materie senza
  duplicati.
- **Il titolo compone la vestizione legale** (`titoli_ente`): TL + direttrice + prodotto, accanto
  ad atto, presupposto giuridico e riferimento interno. La riga mostra la TL e il prodotto, e
  dipendenza e procedura restano ereditate dalla materia salvo scelta propria del codice.
- **La migrazione non perde lavoro.** Al primo accesso le vecchie TL di `prodotti_tl` diventano
  una riga di catalogo per codice; direttrice, prodotto e processo passano sulle associazioni,
  e gli id si rimappano su `categoria_tl` e sulle risposte della check di perimetro. `prodotti_tl`
  resta come storico e non viene più letta.
- **La scheda delle direttrici si alleggerisce.** Spariscono le tabelle TL annidate sotto ogni
  prodotto e la rinomina in blocco dei prodotti importati; al loro posto il rimando al catalogo e
  a Materie e TL. Le direttrici restano l'unico posto in cui si scrive il nome di un ufficio.
- **La configurazione dello spazio esporta il catalogo.** `tl` entra nell'elenco delle tabelle di
  configurazione al posto di `prodotti_tl`, così un ripristino non perde il catalogo.

## 0.158.0 — 2026-11-01

**Un solo posto per l'ufficio: le lavorazioni per tipologia di debito entrano nel catalogo.**
`lavorazioni_tipo_debito` scriveva a mano lavorazione e destinatario per ogni categoria di
debito, mentre le stesse informazioni vivevano già nelle TL dei prodotti: due elenchi di uffici
da tenere allineati e la stessa procedura scritta due volte.

- **La categoria punta alla TL.** `categoria_tl` collega ogni categoria di debito alle TL di
  `prodotti_tl`: una categoria può usare più TL e la stessa TL può servire più categorie.
  Cambiare l'ufficio nella TL lo cambia per tutte, in un posto solo.
- **La migrazione non chiede nulla.** Al primo accesso le righe della vecchia tabella creano le
  TL che il catalogo non ha (stesso ufficio e stessa lavorazione) e vengono collegate; se la
  categoria ha già collegamenti non si torna indietro sopra le scelte fatte.
- **La pagina collega, non scrive.** «Lavorazioni per tipologia di debito» mostra per ogni
  categoria le TL in uso, permette di collegarne altre dal catalogo e di togliere un
  collegamento, e dice quante categorie restano senza TL.
- **Sparisce la sola lettura.** Il congelamento esisteva perché due tabelle non potevano essere
  allineate: con un catalogo solo la configurazione torna modificabile, e l'interruttore
  `LAVORAZIONI_TIPO_DEBITO_SOLA_LETTURA` è stato rimosso insieme alla pagina che lo leggeva.
- **Rinomina in blocco dei prodotti importati.** La scheda delle direttrici elenca i prodotti
  che il catalogo conosce e la direttrice non configura — i nomi copiati dalle vecchie
  lavorazioni — e li rinomina tutti in una volta su un prodotto esistente o nuovo, rifiutando
  l'accorpamento quando creerebbe due TL identiche.
- **La documentazione dice il flusso nuovo.** `docs/ARCHITETTURA-E-GESTIONE.md` descrive la
  catena direttrici e prodotti → TL delle materie → titoli, il ruolo di `categoria_tl` e la
  tabella dei prodotti; `docs/ANALISI-LAVORAZIONI-TIPO-DEBITO.md` porta una nota in testa che
  dice quali punti dell'analisi il catalogo ha superato.

## 0.157.0 — 2026-11-01

**Le TL si scrivono nei prodotti, e la materia le eredita.**
Il flusso è 1 → 2 → 3 — direttrici e prodotti, lavorazioni, titoli di credito — ma girava al
contrario: il prodotto era soltanto un nome nel questionario, la TL nasceva nella materia, e per
lavorare un DURC bisognava aspettare che una materia esistesse, inventare lì la tipologia e solo
alla fine associarla ai codici. Chi configurava tornava al passo 1 a mani vuote.

- **Un catalogo, sotto il prodotto.** Ogni prodotto di ogni direttrice porta la sua tabella di TL:
  tipologia, esito, ufficio, passi e contrassegno di perimetro. Si scrive una volta, dove il lavoro
  si organizza.
- **La materia associa, non possiede.** «Materie e TL» elenca le TL che la materia eredita e
  permette di associarne altre dal catalogo, con l'ordine di esecuzione: la prima è quella che il
  titolo del codice eredita, e un ufficio scritto sul singolo codice ha ancora la precedenza.
- **Le configurazioni esistenti non si perdono.** Le TL già scritte nelle materie vengono copiate
  nel catalogo al primo accesso — con lo stesso id, così le risposte della check di perimetro
  restano agganciate — sotto un prodotto che porta il loro nome, rinominabile. La vecchia tabella
  resta come storico: non è più letta né scritta.
- **La check di perimetro resta una voce per TL.** Se la stessa TL copre più materie la domanda è
  una sola: è la lavorazione a essere stata attivata o no, non la materia in cui cade il codice.

## 0.156.0 — 2026-11-01

**Le tre check del triage restano a schermo, e dalla verifica si torna alla dashboard.**
La check di perimetro compariva e spariva in un istante: era montata nella fase di conferma, ma
l'azienda — da cui le voci dipendono — esiste solo dopo la conferma, e il passaggio alla fase
d'esito la smontava subito. L'esito restava senza check e, memore dell'esito mancato, dichiarava
il triage incompleto e spegneva «Procedi»: il lavoro da fare non era più raggiungibile da nessun
punto della videata. Chiudeva il giro l'unica via d'uscita, uscire e rientrare, che ricaricava
lo stato senza la check e faceva sparire l'avviso senza aver risolto nulla.

- **Le check vivono nella fase d'esito.** Check di perimetro, check list dello screening e scenari
  si montano dove si resta a lavorare, non nell'istante fra la creazione dell'azienda e il
  passaggio alla fase successiva. La conferma dice che si aprono al termine della valutazione.
- **«Procedi» si blocca sulle voci mancanti, non sul flag della check.** Una spazio senza TL
  rilevanti non ha voci da rispondere: contano le voci rimaste senza risposta, non `completa`.
  L'esito della check si azzera quando si apre una nuova verifica — quello dell'azienda precedente
  non deve bloccare o sbloccare la successiva.
- **Dalla verifica si torna alla dashboard del triage.** In cima alla videata, in ogni fase, c'è il
  ritorno alle verifiche in sospeso: prima si usciva solo perdendo quello che si aveva a schermo.

## 0.155.0 — 2026-11-01

**La check list nasce anche per un'azienda nuova, si corregge dal triage e finisce nel foglio
stampato.**
Il giro della verifica si chiudeva con un passo indietro: per generare il questionario bisognava
uscire dal triage e compilare l'Anagrafica Ente, e per cambiare una domanda scritta male si tornava
allo Screening. E il riepilogo che si consegna al responsabile portava l'esito del questionario
senza le domande.

- **Gli identificativi dell'ente si raccolgono sul posto.** Quando l'azienda è nuova e i parametri
  dell'ente non ci sono, il blocco della check list apre i campi con le etichette configurate dallo
  spazio (matricola, posizione…, più ID Ente): si salvano lì, restano nell'Anagrafica Ente e la
  generazione diventa possibile senza lasciare il triage. Il vincolo non cambia — l'elaborato nasce
  solo con i riferimenti interni dell'ente, altrimenti non porta con sé il modo in cui l'ente
  ritrova i propri documenti — cambia il giro che serviva per averli. Chiude il punto lasciato
  aperto dalla 0.154.0.
- **Il testo della domanda si corregge dalla matita.** Accanto a ogni domanda del questionario
  compare una matita: si cambia il testo e si salva. L'identificativo della domanda non cambia, così
  le risposte già date restano agganciate al fatto che rappresentano.
- **La polarità si corregge senza tornare allo Screening.** Il pulsante «Correggi polarità» rilegge
  le domande già generate e riformula solo quelle in cui «Sì» non è la buona notizia, invertendo le
  risposte già date a quelle domande: un «Sì» dato alla vecchia formulazione non può restare «Sì»
  sulla nuova, cambierebbe il fatto. Il risultato dice quante domande sono state riformulate e
  quante risposte invertite.
- **Il riepilogo stampabile porta la check list con le risposte.** Accanto alla check di perimetro,
  il foglio elenca le domande sezione per sezione con la risposta data, l'esito delle direttrici e
  la data della generazione. Una domanda senza risposta si stampa come «senza risposta»: «non ho
  ancora guardato» non è un «no», e confonderli cambierebbe il senso dell'esito. Senza questionario
  generato la sezione non compare.

**Resta aperto:** la correzione della polarità e la modifica del testo riguardano le domande di
questa azienda (una riga per azienda): una domanda sbagliata in una direttrice va ancora corretta
azienda per azienda, perché il questionario nasce per azienda e non come modello dello spazio.

## 0.154.0 — 2026-11-01

**La check list dello screening entra nel triage, e la check di perimetro entra nell'elaborato.**
Erano due schede dell'Azienda per lo stesso atto: una generava il questionario, l'altra raccoglieva
le risposte, e il semaforo diceva quando il giro era finito. Chi decide se procedere adesso trova
il questionario dove prende la decisione.

- **Generazione e risposte nello stesso posto.** Nel triage, dopo la check di perimetro, c'è il
  blocco della check list: se il questionario non c'è si genera dalla visura già caricata nel
  triage — non si richiede lo stesso PDF due volte — e le domande si rispondono lì. Il passo
  «Check List» sparisce dal percorso dell'Azienda per gli spazi ENTE; la vecchia rotta rimanda al
  triage, così i collegamenti salvati non si rompono. Per il Redigente il passo resta: lì la stessa
  scheda ospita il Test pratico e la check Ministeriale.
- **I parametri dell'ente restano un presupposto.** La generazione non salta il vincolo: senza
  almeno un identificativo dell'ente salvato il questionario non si elabora, e il blocco lo dice
  con il collegamento a Posizione Ente → Anagrafica Ente, invece di restare spento senza
  spiegazione. Quando i parametri si salvano, la prima elaborazione parte da sola come prima.
- **La check di perimetro nell'elaborato dello screening.** La stampa dello Screening aggiunge la
  tabella delle TL rilevanti con l'esito dichiarato nel triage. La parte obbligatoria c'è sempre,
  anche quando una voce è ancora «da verificare»; la nota facoltativa si stampa solo se scritta, e
  quando manca non lascia avvisi. Una check senza voci non produce una sezione vuota.
- **Meno riletture nel triage.** Lo storico delle verifiche e il registro delle consegne si
  rileggevano a ogni passaggio di fase (caricamento, conferma, esito), pur essendo lo stesso
  elenco: ora si leggono quando cambia l'azienda. Sono due chiamate server in meno per visita,
  contate sul codice: non c'è stato un profilo di runtime, perché qui manca il database.

**Resta aperto:** la generazione della check list dentro il triage funziona quando gli
identificativi dell'ente esistono già (riapertura di una verifica, o dopo il salvataggio
dell'Anagrafica Ente). Per un'azienda nuova il questionario nasce al salvataggio dei parametri,
come prima: farlo nascere prima significherebbe un elaborato senza i riferimenti interni
dell'ente, che è esattamente il problema che quel vincolo evita.

## 0.153.0 — 2026-11-01

**Il triage dice anche che cosa sta facendo l'azienda, non solo quanto deve.** Le soglie misurano
un importo; non dicono se il mancato pagamento è un incidente o il modo in cui l'azienda sta sul
mercato. La risposta non è in nessun documento che la piattaforma legge, ma nella qualificazione
dei titoli che l'ente ha già fatto.

- **La TL si contrassegna.** In Materie e lavorazioni ogni lavorazione può essere dichiarata
  rilevante per il perimetro, con il verso: collaborativa, oppure di resistenza. Solo le TL
  contrassegnate generano una voce nella check del triage.
- **Check obbligatoria, con i codici sotto gli occhi.** Il triage mostra una voce per ogni TL
  rilevante, con i codici di partita della sua materia e l'ufficio che la lavora. Si dichiara se è
  stata riscontrata; se non lo è, la natura è obbligatoria — problema momentaneo, modus operandi,
  o non valutabile. Finché una TL rilevante non ha risposta il triage non si chiude: il pulsante
  «Procedi» resta spento e dice quante voci mancano.
- **Il quadro separa i codici.** Il riepilogo non somma «crediti da attenzionare»: tiene distinti i
  codici sotto un modus operandi da quelli che vengono da un problema momentaneo, perché portano a
  decisioni diverse. Una TL di resistenza non riscontrata resta da attenzionare anche quando la
  natura non è ancora dichiarata.
- **Il confronto con le due ipotesi.** Accanto alle soglie, il triage calcola quanto l'ente
  recupererebbe in una liquidazione giudiziale (realizzo lordo meno spese di procedura) e in un cram
  down omologato, sul credito e sul rango scelti per l'azienda. Le percentuali sono dell'ente:
  **nessun valore di default**. Se una manca, l'ipotesi si dichiara non calcolabile con il dato che
  serve, invece di stampare uno zero o una media di settore.
- **Il rendiconto è a box numerati.** Ogni sezione del riepilogo porta il numero in alto a sinistra,
  i numeri che la fondano, la spiegazione e i riferimenti; ogni box comincia su una pagina nuova.
  La convenzione vale da qui in poi per i report in cascata.
- **Il riferimento normativo corretto.** Il confronto cita gli artt. 84, 87 e 112 CCII, non gli
  artt. 63/88 (che riguardano i soli crediti fiscali e contributivi). Il comma del cram down è
  dichiarato «da verificare sul testo».

**Cosa non è stato fatto in questa consegna.** La check list generata dallo screening non è stata
ancora spostata nel triage, e la sua parte facoltativa non è ancora distinta nella elaborazione
dello screening. Il confronto non stima l'attivo dell'azienda: applica al credito dell'ente le
percentuali configurate.

## 0.152.0 — 2026-11-01

**I segnali dell'art. 3, comma 4 diventano misurabili.** Sette importi — retribuzioni
scadute e monte mensile, fornitori scaduti e non scaduti, scaduto bancario, sforamento
dell'affidamento, esposizioni totali — si dichiarano nella scheda Soglie, accanto a quelli
dell'art. 25-novies, e le quattro lettere si confrontano subito, mentre si scrive. Restano
facoltativi: un campo vuoto lascia la lettera «non verificabile» con la fonte che manca, e
compilarne uno non rende verificabili gli altri. Le colonne nascono a runtime con lo stesso
`ADD COLUMN IF NOT EXISTS` delle altre, così gli spazi esistenti non richiedono migrazioni.

**Riduzione del capitale per perdite: verificata, con una scadenza da segnare.** Artt. 2446,
2447, 2482-bis, 2482-ter c.c. e art. 6 D.L. 23/2020 letti sul testo: la sospensione COVID
copre le perdite emerse entro il 31/12/2022 e sposta il termine al quinto esercizio
successivo, quindi per le perdite 2020 il quinquennio si è chiuso con il bilancio 2025 e gli
obblighi sono tornati operativi; restano sospesi per il 2021 e il 2022. La convocazione
dell'assemblea con la relazione sulla situazione patrimoniale non è mai stata sospesa.

**Il confronto con la liquidazione aveva il riferimento sbagliato.** Gli artt. 63 e 88, citati
dal prodotto, regolano il trattamento dei crediti tributari e contributivi — convenienza nel
concordato liquidatorio, trattamento non deteriore in continuità — e non il criterio generale,
che è la non inferiorità dell'art. 84, c. 1, con il valore di liquidazione dell'art. 87, c. 1,
lett. c) e il giudizio di convenienza dell'art. 112, cc. 3 e 5. La griglia ora lo dichiara:
il rinvio del prodotto va allineato, non lasciato passare per verificato.

## 0.151.0 — 2026-10-31

**I segnali dell'art. 3, comma 4 hanno un posto, un esito e una fonte
dichiarata.** Nuovo modulo `src/lib/segnaliArt3/segnali.ts`, mostrato nella
scheda azienda accanto alle soglie: retribuzioni scadute da almeno 30 giorni
oltre la metà del monte mensile, fornitori scaduti da 90 giorni superiori ai non
scaduti, banche scadute da oltre 60 giorni o oltre affidamento da almeno 60 se
raggiungono il 5% delle esposizioni, e rinvio alle soglie dell'art. 25-novies.
I versi sono quelli della legge — «oltre la metà» è `>`, «superiore» è `>`,
«almeno il cinque per cento» è `>=` — e i test li fissano sui valori di confine.
La lettera d) si alimenta dal confronto con l'art. 25-novies già eseguito; le
lettere a), b) e c) restano **non verificabili** e dicono quale documento
servirebbe: libro paga, scadenzario fornitori, centrale dei rischi. Un segnale
non misurato non diventa un segnale assente.

**Cinque articoli in meno da verificare nella griglia.** Artt. 56, 57, 60, 61 e
63 letti sul testo (Brocardi, aggiornato al 12/08/2026): accordi ordinari al
60%, agevolati al 30%, ad efficacia estesa al 75% dei crediti della categoria;
transazione fiscale al 50% con altri aderenti per almeno un quarto
dell'indebitamento e al 60% con dilazione non oltre dieci anni, con risoluzione
di diritto se i pagamenti non sono integrali entro 60 giorni. Restano segnati
«da verificare» soltanto la riduzione del capitale per perdite con la
sospensione COVID e il confronto con la liquidazione.

## 0.150.0 — 2026-10-31

**Il perimetro delle operazioni è scritto, con i buchi dichiarati.** Nuovo
`docs/GRIGLIA-OPERAZIONI-CCII.md`: venti operazioni con descrizione, rimando
normativo, documento interno dell'ente e riferimenti divulgativi, e un segno per
ogni fonte — letto, parziale, da verificare, oppure nessun documento reperito.
Le soglie dell'art. 25-novies risultano allineate al testo (30% e 15.000 € con
lavoratori, 5.000 € senza, 5.000 € INAIL, 5.000 € e 10% del volume d'affari per
l'IVA, 100.000/200.000/500.000 € per l'Agente della Riscossione), compresi i
versi dei confronti e l'esclusione dei 90 giorni per l'IVA. Restano segnalati
come lacune i segnali dell'art. 3, comma 4 — retribuzioni a 30 giorni, fornitori
a 90, banche a 60 — che la piattaforma non copre, e le soglie dell'art. 63 e
degli artt. 57/60/61, che il prodotto usa ma che questa verifica non ha
riscontrato sul testo. Le pagine Altalex non sono citabili (login Wolters
Kluwer): il documento lo dice invece di incollare link che non si aprono.

**Una soglia non applicata non è una soglia sotto.** Con «presenza di
lavoratori» o «forma giuridica» non dichiarate, le due righe INPS (o le tre
dell'Agente della Riscossione) restavano fuori dal confronto e il riepilogo del
triage poteva titolare «Nessun parametro oltre soglia»: una conclusione
favorevole su una soglia che nessuno aveva valutato. Ora il motore conta le
soglie rimaste fuori per dato mancante, il riepilogo le nomina e l'esito scende
a «non determinabile».

**Scheda Indici e vista d'insieme dichiarano la stessa fonte.** La scheda
azienda taceva la provenienza della serie quando veniva dai file e la scriveva a
parole proprie quando era ricostruita; ora usa la stessa funzione dell'elenco,
quindi non può dire «DM10 / inadempienze» se uno solo dei due file ha dato un
anno.

**Un test sul file vero.** `lettura.reale.test.ts` legge un Elenco denunce del
Cassetto indicato con `ELENCO_DENUNCE_FILE` o appoggiato in
`src/lib/denunce/__fixtures__/`: verifica che i periodi si leggano tutti e che i
dovuti per anno siano la somma dei saldi, senza anni aggiunti. Se il file non
c'è, il test si salta dichiarandolo.

## 0.149.0 — 2026-10-30

**La vista dei contributi si filtra.** Quattro pastiglie sopra la tabella — tutte, in crescita, con
ritardo oltre 90 giorni, e le due cose insieme — con il numero di aziende accanto a ciascuna. Il
filtro sta nell'URL, non nello stato del browser: il link si manda a un collega e ricaricare la
pagina non riporta all'elenco intero. Le due condizioni restano separate perché sono cose diverse;
l'ultima pastiglia le mette insieme per chi vuole l'elenco corto. Anche l'Excel esporta le righe
mostrate, non quelle nascoste.

**Il periodo di competenza si legge anche quando è una data.** Nei file INPS la colonna del periodo
spesso non è testo ma una vera cella di data: letta come stringa diventava «Mon Sep 01 2024…», non
somigliava a nessuna delle forme attese e la riga spariva senza un avviso. L'Elenco denunce
risultava così senza denunce, e il triage scriveva «nessuna denuncia presente nel file per
quell'anno»: un'accusa all'azienda al posto di un errore di lettura. Ora una sola funzione
riconosce date, seriali di Excel, `09/2024`, `2024/09`, `AAAAMM` e il mese a parole, e restituisce
sempre la stessa coppia anno / mese. Vale per denunce, deleghe e inadempienze, compresa la fine del
periodo che serve all'anzianità della partita.

**Se il file non si legge, lo dice.** Intestazioni riconosciute e zero periodi letti non sono più
un'azienda che non dichiara: è un file che questa lettura non ha capito. La nota del triage lo
dichiara con il numero di righe scartate, e la serie resta senza il lato mancante invece di
ereditare un elenco di «denunce non presentate» calcolato sul vuoto. Per la stessa ragione la
colonna «Fonte» non scrive più «DM10 / inadempienze» quando uno solo dei due file ha dato un anno:
dichiara il lato che c'è.

## 0.148.0 — 2026-10-30

**La vista d'insieme dei contributi si porta via in Excel.** La tabella delle aziende con il
rapporto scaduti / dovuti per esercizio si scarica così com'è, con un pulsante accanto al titolo:
una riga per azienda, una colonna per anno, e in coda variazione in punti, debito scaduto da oltre
90 giorni, esercizi che lo compongono, provenienza della serie e data della ricostruzione. L'ordine
è quello della pagina — prima chi cresce di più — così chi apre il foglio trova le aziende dove le
ha lasciate, senza riordinare a mano.

**Le celle vuote restano vuote.** Un anno con il dovuto e senza lo scaduto non ha un rapporto
calcolabile: nel foglio la cella è vuota, non zero. Lo stesso per il ritardo oltre 90 giorni, che le
serie ricostruite dal triage non portano. Le quote sono numeri veri formattati a percentuale, non
testo: si possono ordinare e sommare, e la nota in testa al foglio dichiara cosa vuol dire il vuoto
e che la crescita non è una soglia superata, perché il file viaggia senza la pagina che lo spiega.

**Stessa etichetta di provenienza in pagina e nel file.** «DM10 / inadempienze», «posizioni
triage», «valori conservati», con la data della ricostruzione: una sola funzione la produce, così
tabella e Excel non possono dire due cose diverse sulla stessa serie.

## 0.147.0 — 2026-10-30

**Il quadro d'insieme dei contributi, in una pagina.** La scheda Indici dice a un'azienda alla
volta se il rapporto scaduti / dovuti sale; il ricalcolo d'ufficio scrive la serie di tutte le
aziende verificate, ma per leggerle insieme bisognava aprirle tutte. Nella nuova voce «Contributi
per anno» della sidebar c'è una tabella con una riga per azienda e una colonna per esercizio: la
quota di ciascun anno, la variazione in punti tra la prima e l'ultima quota calcolabile, e accanto
il debito scaduto da oltre 90 giorni. Chi sale di più sta in alto, con l'etichetta «in crescita»;
in testa quattro conteggi dicono quante aziende hanno una serie, quante crescono, quante hanno un
ritardo misurato e quanto vale in tutto.

**«In crescita» non è «soglia superata».** La variazione si misura tra il primo e l'ultimo anno in
cui il rapporto si può calcolare, saltando — non azzerando — gli esercizi a cui manca un lato. Un
anno senza lo scaduto non vale zero: vale «non lo so», e resta fuori dal confronto. La pagina lo
dichiara sotto la tabella, perché una crescita dal 2% al 4% resta una crescita senza essere la
fattispecie dell'art. 25-novies, che richiede anche il ritardo e, con lavoratori, i 15.000 euro.

**Il ritardo non misurato resta un trattino.** Le serie ricostruite dalle posizioni del triage o
dai valori conservati non portano il «di cui oltre 90 giorni»: la colonna mostra «—» e non zero.
La colonna «Fonte» dice da dove viene ogni serie (DM10 e inadempienze, posizioni, valori
conservati) con la data della ricostruzione. Le aziende senza serie non spariscono in silenzio: si
contano, e la pagina rimanda al ricalcolo in Parametri di Spazio › Soglie.

**Pagina di sola lettura.** Non ricostruisce nulla mentre si apre: la serie si forma nel triage o
con il ricalcolo d'ufficio, così il risultato non dipende dall'ordine con cui si aprono le schede.
Come la gestione aziende, è riservata all'Admin di spazio: un Operatore vede solo le posizioni
assegnate, non il quadro completo.

## 0.146.0 — 2026-10-30

**La serie dei contributi si ricostruisce per tutto lo spazio, in un comando.** La ricostruzione
d'ufficio nasce dal limite della versione precedente: la serie si ricomponeva aprendo la scheda
Indici di un'azienda, quindi chi voleva guardare il quadro d'insieme — quali posizioni hanno un
rapporto che sale, e da quando — doveva aprire ogni fascicolo. In Parametri di Spazio > Soglie c'è
ora un comando che la ricostruisce una volta per tutte le aziende passate da una verifica o con
posizioni del triage, e la conserva: dalle posizioni previdenziali, e in mancanza dai due valori
della scheda Soglie. Il comando dice quante serie ha ricostruito, quante erano già lette dai file
e quante non hanno abbastanza dati — non dichiara «fatto» al posto dei numeri. Le serie lette da
DM10 e Lista Inadempienze non si toccano: i file restano la fonte, e una ricostruzione non li
sostituisce.

**La ricostruzione non si presenta più come lettura dei file.** La serie conservata porta ora la
sua origine (`contributi_per_anno_origine`), così una serie dedotta dal triage riletta dopo il
ricalcolo continua a dichiararsi ricostruita invece di passare per i fogli INPS. Resta senza
ritardo oltre 90 giorni, che compare come «—» e non come zero.

**Corretto un salvataggio che perdeva il ritardo.** Scrivendo la serie letta dai file si
conservavano solo dovuti e scaduti: il «di cui oltre 90 giorni» sarebbe sparito al primo
ricaricamento della scheda. Ora fa parte della serie salvata.

**Test.** Il nuovo test di componente della scheda Indici guarda le tre forme della stessa tabella:
serie dai file con ritardo misurato (uno zero misurato è «0 €»), serie ricostruita dalle posizioni
(ritardo non misurato, trattino e nota con la data), serie ricostruita dai valori conservati
(nessun rapporto quando i due lati cadono su anni diversi).

## 0.145.0 — 2026-10-30

**Il requisito del ritardo accanto al rapporto, e la serie anche per chi ha gia' verificato.** La
quota scaduti/dovuti dice quanto, non da quando, e da sola non integra la fattispecie della lett.
a): serve anche un ritardo di oltre 90 giorni. La scheda Indici mostra ora, per ciascun esercizio,
la parte dei contributi scaduti gia' oltre i 90 giorni alla data della verifica, letta con la
stessa partizione che il triage usa per la soglia: si vede se il rapporto che si e' acceso poggia
anche sul requisito temporale. Il ritardo e' misurato alla data della verifica, quindi per gli
esercizi piu' vecchi il debito e' per intero oltre i 90 giorni — la riga dice quali esercizi
compongono quel debito, non quando ci sono arrivati, e la nota lo dichiara. Inoltre la serie dei
contributi non richiede piu' un nuovo caricamento dei file: se per un'azienda verificata prima non
c'e', si ricostruisce dalle posizioni del triage (tre anni) o dai valori conservati nella scheda
Soglie, e la scheda dice che e' ricostruita. I file INPS restano nel browser e non si conservano
sul server: una ricostruzione parziale dichiarata e' meglio di una scheda vuota, e non si presenta
come la lettura dei file.

## 0.144.0 — 2026-10-30

**I contributi INPS non si digitano più: si leggono dai file e restano, anno per anno.** Il
triage leggeva già il DM10 e la Lista Inadempienze e ne cavava il dovuto dell'anno precedente e
lo scaduto di oggi: due numeri usati per la soglia e poi buttati via. Il resto della serie —
gli altri anni, e soprattutto il rapporto fra i due lati — non restava da nessuna parte, così
il rapporto dell'art. 25-novies, comma 1, lett. a) si poteva leggere solo nell'istante del
triage. Ora i contributi si conservano (colonna `contributi_per_anno`, JSON, idempotente) con i
dovuti dal saldo delle denunce e gli scaduti dalla lista inadempienze, aggregati per esercizio.
La scheda Soglie riempie da sé i campi vuoti con quei valori e dichiara la fonte; la scheda
Indici li mostra nelle stesse colonne degli indici — dovuti, scaduti, rapporto con la quota del
30% — così si vede in quale esercizio il rapporto si è acceso. La quota oltre il 30% resta una
misura e non un giudizio: la soglia richiede anche il ritardo di oltre 90 giorni e, con
lavoratori, i 15.000 €, e le righe portano il nome dei file, non un semaforo.

## 0.143.9 — 2026-10-30

**C5 non è più una cifra sola, e la soglia INPS si legge col suo denominatore.** L'indice C5
somma debito tributario e previdenziale sul totale dei debiti: comodo per il semaforo, inutile per
capire quale creditore pubblico sta crescendo, perché un debito fiscale che sale porta C5 oltre
0,30 mentre la posizione previdenziale resta fisiologica. In Indici, sotto la riga C5, compaiono
ora due righe «di cui» — quota tributaria e quota previdenziale per ciascuna annualità — calcolate
dalla scomposizione già salvata col bilancio: nessuna migrazione, nessuna soglia cambiata, nessun
effetto sulla severità. In Soglie di segnalazione la riga INPS con lavoratori espone anche il
rapporto fra contributi scaduti e contributi dovuti dell'anno precedente («44.471 € / 48.380 € =
91,9% contro la soglia del 30,0%»), così il 30% non resta un numero senza denominatore: la norma
lo misura sui contributi dovuti, non sul debito iscritto in bilancio.

## 0.143.8 — 2026-10-30

**I bilanci XBRL hanno una scheda loro, e si caricano più file in un colpo.** In Analisi Bilancio
il caricamento era finito dentro «Configurazione XBRL», mescolato ai checkbox delle tab: chi
apriva il passo vedeva due sole schede, Indici e Configurazione, e non trovava il punto da cui si
carica il bilancio. Ora le schede sono tre — **Bilanci XBRL**, Configurazione XBRL, Indici — e la
prima è quella del caricamento: selezione multipla dal disco o trascinamento di più file (uno per
annualità depositata), analisi in sequenza con l'avanzamento «file 2 di 3», un esito per file (un
file difettoso non blocca gli altri) e l'elenco delle annualità in archivio. Il caricamento resta
lo stesso motore di sempre — parsing, registrazione nel fascicolo con l'impronta, upsert per anno
con il comparativo — e la scheda di configurazione ora rimanda qui invece di ospitare il
riquadro. Aprire Bilanci XBRL vale come presa visione della parte XBRL del passo: nessuna
migrazione, la colonna è la stessa.

## 0.143.7 — 2026-10-30

**Il bilancio XBRL si carica dove serve, prima dello Screening.** Il percorso è triage → Analisi
Bilancio → Screening, ma il caricamento del bilancio esisteva solo nello Scenario — che viene
dopo, quando lo Screening è già stato generato — e dentro lo Screening stesso: chi aveva appena
preso in carico l'azienda arrivava ad Analisi Bilancio e trovava solo la configurazione delle
tab, nessun modo di caricare il file. Ora lo step Analisi Bilancio › Configurazione XBRL carica
il bilancio, lo analizza con lo stesso motore (`/api/xbrl/parse`), lo registra nel fascicolo di
evidenza con la sua impronta e lo salva nello storico dell'azienda; l'elenco delle annualità in
archivio è lì, con anno, file e severità, e il passo diventa verde appena il bilancio c'è. Un
file può essere ricaricato per correggere un anno: l'upsert lo sovrascrive senza duplicarlo. Lo
Scenario resta il punto in cui si aggiungono le annualità della proposta, e lo Screening
continua a poter procedere senza bilancio, dichiarandolo nella relazione.

## 0.143.6 — 2026-10-29

**Il foglio stampato porta in testa i due avvisi che a video si vedono.** Il riepilogo del
triage è ciò che resta in mano all'ufficio quando la videata è chiusa, ma taceva due cose che
la scheda diceva: che i numeri sono vecchi e che un'esposizione sotto la soglia non è
un'assenza di debito. Ora, superato il trentesimo giorno dalla data di riferimento, il foglio
dichiara quanti giorni sono trascorsi, quando si è chiusa la finestra per il ricontrollo e che
le posizioni sono quelle lette allora; e quando nessun parametro dell'art. 25-novies risulta
superato, dichiara l'importo confrontato e la soglia, precisando che il debito resta dovuto e
che il foglio non conclude nulla sulla crisi dell'impresa. Stessa regola di calcolo della
scheda (`etaVerifica`, in UTC), così foglio e videata non possono dire due cose diverse; con
una soglia superata la nota tace, perché l'alert dice già di più.

## 0.143.5 — 2026-10-29

**Il semaforo non dice più «nessuna criticità» mentre un debito c'è.** Con 16.756 € di
contributi scaduti sotto il 30% dei dovuti, l'indicatore restava verde con la sola scritta
«Nessuna criticità rilevata con i dati disponibili» e nessun numero: le posizioni che il triage
stava instradando agli uffici non comparivano da nessuna parte, e la videata contraddiceva i
documenti. Ora, quando l'esposizione non integra i presupposti dell'art. 25-novies, il semaforo
dichiara l'importo fra gli elementi accertati, riporta il confronto con la soglia così com'è
calcolato dal motore — 30% dei dovuti e importo assoluto — e intitola l'esito «Esposizione sotto
la soglia di segnalazione». L'esposizione portata all'indicatore è quella che il motore
confronta davvero (posizioni del triage prima della scheda, scheda prima del V.E.R.A.), e la
copertura informativa passa al singolare quando la dimensione è una sola.

## 0.143.4 — 2026-10-29

**La verifica riaperta dice quando è il momento di ricontrollare.** La finestra dei trenta
giorni era scritta nel foglio che si consegna, ma la videata non la usava: riaperta la verifica
dopo due mesi, i numeri si presentavano identici a quelli del primo giorno, senza un segno del
tempo passato. Ora, superato il trentesimo giorno dalla data di riferimento, la scheda lo scrive
— quanti giorni sono passati, quando si è chiusa la finestra, e che i prospetti vanno riletti
prima di decidere. Il calcolo sta in `src/lib/triage/etaVerifica.ts`, in UTC e con il confine
esatto: il trentesimo giorno è ancora dentro, il trentunesimo no.

## 0.143.3 — 2026-10-29

**Il riepilogo ristampato dice anche quando i prospetti sono stati letti.** La verifica
riferita al 28/10 non diceva se le posizioni venivano da un V.E.R.A. caricato quel giorno o un
mese prima: bastava un nuovo caricamento perché i numeri cambiassero senza che il foglio lo
mostrasse. Ora la data di rigiro — `debiti_vera.created_at`, letta dalle righe salvate e non
ricalcolata — compare in testa accanto alle altre due, e la lettura è tollerante: uno spazio
senza la colonna continua a mostrare le posizioni, semplicemente senza quella data.

## 0.143.2 — 2026-10-29

**La ristampa di una verifica riaperta dichiara di essere una ricostruzione.** In testa al
foglio, prima di ogni numero, ora c’è un riquadro con la data della verifica e quella della
ristampa, e la nota che posizioni e importi sono quelli letti dai documenti mentre le
assegnazioni ai reparti e le soglie sono ricalcolate con la configurazione attuale. Senza
quelle due date il documento sembrava emesso nella stessa seduta della verifica, e chi lo
rileggeva dopo un cambio di mappatura non aveva modo di sapere che cosa era cambiato dopo.

## 0.143.1 — 2026-10-29

**La finestra delle soglie non nega più i numeri che la pagina mostra.** Il
triage aveva in mano il dovuto dell'anno precedente e il ritardo accertato sui
periodi, ma la valutazione delle soglie leggeva solo il database: se il
salvataggio era in ritardo, o non era arrivato, la stessa schermata diceva
242.107 € di dovuto sopra e «non determinabile» dentro la finestra. Ora i valori
appena letti viaggiano con la richiesta (`daSessione` in `valutaSoglieAction`) e
vincono su ciò che è salvato; un campo non fornito non cancella quello scritto
in scheda. La finestra dice anche **perché** un esito resta aperto, riga per
riga: «non determinabile» senza il motivo è un diniego.

**Il riepilogo si stampa anche da una verifica riaperta.** I file caricati non
esistono più, i numeri sì: il comando era nascosto proprio dove serviva, e la
nota diceva che il foglio non era ristampabile. Ora è lì, con i valori
conservati (con lavoratori, dovuto dell'anno precedente, contributi oltre i 90
giorni, ritardo, crediti all'Agente) e con una riga che dichiara, al posto
dell'elenco dei file, che quelli non sono più disponibili. Attenzione, soglie,
evidenze per ufficio e giorno della riverifica restano dove sono.

## 0.143.0 — 2026-10-29

**Il triage non giudica più un documento che non ha chiesto.** I bilanci XBRL
entrano nell'analisi dopo la presa in carico: prima, un'impresa costituita nel
2013 senza bilancio caricato veniva segnalata per «bilanci non depositati» in una
fase in cui nessuno li aveva chiesti, e la copertura contava «1 dimensione su 4»
comprendendo una dimensione che non si stava guardando. Ora la dimensione esce
dal conteggio (`senzaBilancio`), l'XBRL non si legge nemmeno, e il sistema
chiede i bilanci dove si leggono davvero — nello screening e nell'analisi di
bilancio. L'unico dato esterno del triage resta la visura, che dà la storia
dell'azienda.

**Le soglie non passano dalla matricola.** La finestra del confronto mostrava
«Riconosciuta dall'ente come» e, senza identificativi salvati, lasciava credere
che il calcolo dipendesse da quelli. Non è così: il confronto si misura sui
documenti caricati — il V.E.R.A. per i debiti certi e in divenire, le denunce per
il dovuto dell'anno precedente (la base del 30%), le deleghe F24 per il requisito
dei 90 giorni — e l'unica anagrafica che serve è quella camerale.

**Il flusso di regolarizzazione nasceva nel punto sbagliato.** «Flusso di
regolarizzazione» contiene «flusso», e la regola generica dei flussi assegnava la
voce alla prima materia con «flussi» nel nome — i Flussi Uniemens — mandandola
all'ufficio sbagliato: si spostava soltanto scegliendo a mano la materia sulla
voce. Ora la descrizione più specifica vince (regolarizzazioni, variazioni) e la
regola larga non cattura le materie che hanno un titolo proprio.

**Il paper della verifica, e il pulsante che non sparisce più.** Il riepilogo
stampabile compare con una condizione stabile — prima dipendeva da uno stato che
nasceva vuoto e si popolava dopo, e il comando appariva per un istante per poi
togliere sé stesso. Il foglio ora porta, oltre a indicazione, valori, documenti e
perimetro: le soglie riga per riga con l'alert quando una è superata, le evidenze
preparate per ogni reparto con posizioni e totale, e il giorno entro cui tornare
a verificare che i reparti si siano attivati (30 giorni dalla data della
verifica, non da oggi).

## 0.142.1 — 2026-10-29

**La denuncia non trasmessa è «Omesso», non «Contabilizzato».** Nel foglio
dell'ufficio la natura di un flusso mai partito non può essere quella di un
importo iscritto in contabilità: sarebbe falsa proprio dove si chiede di
intervenire. La colonna «Natura» ora scrive «Omesso», e la cifra resta quella
dell'F24 che il file scrive accanto. Se l'operatore dichiara che sono due debiti
distinti, la riga torna un debito iscritto e la natura torna quella del file.

**Una lavorazione, una pagina.** Con più lavorazioni la tabella compatta
spezzava la procedura a metà foglio e i passi di una finivano sotto il titolo
dell'altra: chi lavora la partita leggeva un elenco di compiti senza sapere
quale procedura stesse seguendo. Ora ognuna comincia su una pagina sua, con il
codice e la materia in testa perché il foglio sciolto non perda il riferimento;
con una sola lavorazione resta la tabella.

**La soglia INPS si misura sul debito scaduto da oltre 90 giorni.** L'art.
25-novies, comma 1, lett. a) confronta i contributi scaduti da oltre 90 giorni
con il 30% dei dovuti dell'anno precedente e con 15.000 euro — non
l'esposizione complessiva. Senza la Lista Inadempienze la piattaforma ripiegava
sul totale del V.E.R.A., che comprende anche i periodi appena scaduti: con
quattro anni di denunce non trasmesse il requisito risultava superato da un
debito che il tempo non lo soddisfa ancora. Ora il V.E.R.A. si legge riga per
riga, la scadenza si ricava dal periodo (il 16 del mese successivo) e al
confronto concorre la sola parte oltre i 90 giorni; i periodi più recenti e le
partite senza periodo databile si dichiarano a parte, e la base del 30% resta
quella dei contributi dovuti nell'anno precedente letta dalle denunce.

## 0.142.0 — 2026-10-29

**La denuncia non trasmessa smette di sparire dal foglio dell'ufficio.** Il V.E.R.A.
scrive lo stesso debito due volte — «F24 non presentato» e «Denunce non trasmesse»,
stesso periodo e stessa cifra — e la piattaforma scontava la DENUNCIA tenendo l'F24.
La cifra restava una, ma la posizione che arrivava al Presidio dei flussi informativi
era la misura finanziaria del debito, senza l'adempimento che le appartiene: mesi di
flussi Uniemens non trasmessi non comparivano in nessun report per unità operativa.
Ora si sconta l'F24 e resta la denuncia, che è l'unica delle due ad avere un ufficio a
cui andare; l'importo è lo stesso al centesimo, quindi i totali non si muovono, e il
foglio dichiara che quella cifra è scritta due volte nel file.

**La denuncia ha una sorta sua.** Lo stato vuoto del V.E.R.A. vale «contabilizzato»,
ma su una denuncia mai trasmessa non può voler dire che il debito è iscritto:
l'importo è già in contabilità sotto la riga F24, l'intervento aperto è la
trasmissione. Prende la sorta `ADEMPIMENTO`: elencata nel documento del suo ufficio,
fuori dal conteggio delle posizioni «non ancora contabilizzate» — dire a un ufficio di
contabilizzare un debito già iscritto sarebbe falso quanto non dirgli nulla.

**Il foglio dice da quanti giorni il versamento è scoperto.** Il file dichiara il
periodo di competenza, non la scadenza: il versamento di un mese si esegue entro il 16
del successivo, e la distanza da quel termine alla data della verifica è un conto che
si fa, non un dato da chiedere. Nuova colonna «Scoperto da», con la soglia dei 30
giorni dichiarata sul foglio — oltre, la denuncia va presa in carico senza attendere.
Vale per F24 e denunce: verbali, verifiche e cartelle non hanno un termine del 16, e
misurarli come versamenti scaduti produrrebbe numeri senza senso.

Test: 7 sul calcolo della scopertura, 2 sulle nature con termine, e le prove della
doppia scrittura riscritte sull'inversione (la posizione elencata è la denuncia).

## 0.141.0 — 2026-10-29

**Il V.E.R.A. obbligatorio smette di essere una regola uguale per tutti.** Nel triage
il file era un presupposto senza eccezioni: senza, la conferma restava spenta e un
altro ente — o un professionista, che il file lo chiede all'istituto — non aveva modo
di cominciare. Ma il V.E.R.A. è la fonte delle posizioni solo per l'INPS: per gli
altri non esiste. Ora l'obbligo è un parametro dello spazio (`parametri_triage`): di
default segue l'ente — obbligatorio se lo spazio è dell'INPS, facoltativo per gli
altri — e l'Admin può imporlo o spegnerlo da Parametri di Spazio → Triage. Dove è
facoltativo il triage parte lo stesso e lo dice: si perdono le posizioni dell'ente,
non la visita. Se il parametro non si legge, la pagina non allenta la regola.

**L'ente si legge dove lo leggono già le soglie.** Un solo ente fra quelli
configurati nelle soglie dell'art. 25-novies è l'ente dello spazio; più d'uno (o
nessuno) è una configurazione ambigua, e non si indovina: il facoltativo è il
default e la scheda chiede di scegliere.

Test aggiunti: 5 sulla regola (ente, impostazione che prevale, assenza di ente).

## 0.140.0 — 2026-10-28

**I debiti che il V.E.R.A. scrive soltanto nel totale non spariscono più.** Il
report per le unità operative era incompleto: c'erano posizioni che finivano fra le
«già contabilizzate» — dichiarate in testa al foglio e mai elencate — pur non essendo
mai state iscritte in contabilità dall'ente. Il segno era nel file: quelle righe
portano la cifra SOLTANTO nel «Totale debito» o nel «Totale credito», mentre una
posizione già contabilizzata porta anche la sua composizione (contributi, sanzioni,
iscritto, residuo, riscosso). Un debito che l'ente deve ancora contabilizzare, non
essendo certo, liquido ed esigibile, non può comparire in quelle colonne. Ora la riga
si riconosce, prende il trattamento «da contabilizzare» e arriva all'ufficio giusto;
l'esposizione e le soglie dell'art. 25-novies non si muovono, perché i totali
contavano già quella cifra.

**Il foglio dice perché la posizione è arrivata a quell'ufficio.** Accanto a ogni voce,
la provenienza: dal codice di partita, dalla voce stessa, dal titolo della sezione,
dalla mappatura della sezione o dalla materia scelta a mano. È ciò che permette
all'ufficio di controllare l'instradamento invece di scoprire l'errore lavorando la
partita — e la versione del documento lo comprende, così un cambio di provenienza
produce una nuova versione da inviare.

**Una mappatura inerte si corregge dove nasce.** Il riquadro che dichiara «questa
mappatura di sezione non sposta nulla» ha ora il comando che apre la materia delle
voci: si sceglie, si salva e il report si ricompone lì, senza uscire dal triage né
passare dalla scheda dell'azienda. La scelta è dello spazio — una voce si legge allo
stesso modo in tutte le aziende — batte la deduzione automatica e si toglie da sé
(«Riconduci da sé»). Table `vera_voci`, che il DDL del tenant crea alla prima lettura.

**Il triage resta una visita, non un'istruttoria.** Via il caricamento dei bilanci
XBRL: si carica dallo screening in poi, quando l'azienda si è decisa a proseguire. Il
triage mantiene i prospetti aziendali e la visura.

**Una sola uscita per i colleghi.** La sezione «Comunicazioni ai colleghi» è stata
ritirata: diceva le stesse cose del report per unità operativa, senza registrare
l'invio a chi riceve il foglio. Restano i report, con lo scaricamento e la conferma
d'invio nel registro delle consegne.

Test aggiunti: 7 (tre sul V.E.R.A. con la cifra solo nel totale, due sulla materia
scelta sulla voce, uno sulla provenienza nel PDF, uno sul collegamento al registro).

# Changelog

Ogni consegna riporta qui il numero di versione e le modifiche incluse.
Per verificare quale versione è davvero online: guarda in fondo alla
pagina di login, oppure confronta questo file con quello nel repository al
commit che Vercel mostra come "Production".

**Due linee di versione, indipendenti** (per non confondere le due
situazioni):

- **Cloud** — la piattaforma SaaS servita da Vercel. Numerazione `0.x`
  (allineata a `version` in `package.json` e a `APP_VERSION`). Ultima
  release cloud: **0.138.8**. (I numeri 0.102–0.104 non sono stati riusati
  per il cloud: erano già comparsi su build portable consegnate, così
  nessun numero è mai condiviso tra le due linee.)
- **Portable** — l'edizione stand-alone da chiavetta USB. Contatore
  proprio (`Portable X.Y.Z`, mostrato con l'etichetta "Portable" nella
  barra di stato), che avanza solo per il lavoro portable e **non** tocca
  il numero cloud. Le voci qui sotto che nel passato erano numerate
  0.102–0.104 appartengono in realtà a questa linea e sono state
  ri-etichettate di conseguenza.

Versionamento libero (non segue semver in senso stretto): il primo numero
sale per cambi strutturali importanti, il secondo per funzionalità nuove,
il terzo per correzioni.

---

## 0.139.16 — 2026-10-28

**Nel triage si vede da dove viene ogni posizione di un ufficio, e perché.** Accanto a ogni
report per unità operativa c'è ora l'elenco delle voci del V.E.R.A. che quel foglio contiene —
sezione, denominazione, quante posizioni, importo — con la via per cui ci sono arrivate: dal
codice di partita, dalla voce che si riconduce da sé alla materia, dal titolo della sezione
quando la voce non basta, oppure da una mappatura della sezione.

**E si vede subito una mappatura che non sposta niente.** La mappatura di sezione è un ripiego:
vale per le voci che nessuna materia riconosce. Quando le voci si riconducono già da sole, la
scelta salvata resta ma non cambia il documento — e prima lo si poteva solo dedurre da un
report che non si era mosso. Ora un riquadro dichiara sezione, destinazione scelta, posizioni e
importo che la mappatura non ha spostato, e dice dove si cambia davvero la destinazione (la
materia della voce). Nel modello, la provenienza di una riga è un dato del report
(`MotivoInstradamento`, `ProvenienzaVoce`, `MappatureSenzaEffetto`), non una frase della
scheda: la stessa informazione resta disponibile a chi legge il report da un'altra parte.

I documenti non cambiano: la provenienza non entra nella versione del PDF, quindi i fogli già
scaricati dagli uffici restano validi e non vanno riscaricati.

Test aggiunti: 3 (la voce che si riconduce da sé contro la mappatura scavalcata; codice di
partita e titolo di sezione distinti; nessuna mappatura inerte da dichiarare).

## 0.139.15 — 2026-10-28

**La vigilanza torna a ricevere i suoi verbali.** Nel V.E.R.A. vero i verbali di evasione
stanno dentro la sezione dei flussi contributivi («Gestione lavoratori dipendenti privati»).
Da quando la sezione si può mappare dal triage, mapparla sui flussi — la scelta che il titolo
suggerisce — trascinava con sé anche i verbali: un solo documento, quello del presidio dei
flussi informativi, e l'ufficio di vigilanza senza il suo foglio (prima ne aveva uno con 5
posizioni per 26.226,79 €).

La materia di una posizione senza codice si legge ora prima dalla VOCE («Verbale Evasione»,
«Note di rettifica», «Adr …») e solo in seconda battuta dal titolo della sezione: la voce dice
che cos'è quel debito, il titolo dice soltanto in che parte del file sta. La mappatura della
sezione resta il ripiego per ciò che il file non identifica, e continua a valere: le voci che
nessuna materia riconosce vanno dove sono state mappate. La stessa precedenza vale per il
report per unità operativa e per le comunicazioni, che leggono la stessa funzione.

**Il registro delle consegne non si arrende a una tabella sparita.** La scheda mostrava
«Registro non leggibile: relation … does not exist»: il DDL dei tenant si ricorda di essere
già stato eseguito (`src/db/provision.ts`), e quella memoria può essere più vecchia della
tabella. Ora la lettura riconosce l'assenza (`tabellaMancante`), dimentica la garanzia,
ricrea la tabella e riprova una volta — per la lettura e per la registrazione, che è la prova
che un documento è uscito.

Le posizioni di sola manifestazione finanziaria («F24 non presentato») non hanno un ufficio
che le lavori: restano fuori dai documenti, e ciò che resta fuori si dichiara — in testa al
foglio se è già contabilizzato, nei riquadri di esclusione se è sospeso o fuori perimetro.
Nessuna riga sparisce in silenzio.

Test aggiunti: 6 (materia dalla voce prima che dalla sezione, instradamento con la mappatura
come ripiego, il caso del file vero con vigilanza e presidio, tabella mancante e registro
ricreato).

## 0.139.14 — 2026-10-28

**Le sospensioni già salvate si riallineano da sole, e l'immagine server non cade più per un pull**

- Le verifiche salvate prima del trattamento «Sospesa (provvedimento giudiziario)»
  tenevano quelle posizioni in «Ignora»: fuori dai totali e fuori da ogni ufficio. Ora
  vengono riallineate da sole la prima volta che lo spazio rilegge il suo V.E.R.A. —
  solo dove il trattamento è ancora «Ignora» (una scelta diversa fatta a mano resta
  com'è) e solo per le posizioni sospese. È idempotente: dal secondo passaggio non
  cambia nulla, e non serve correggerle a mano spazio per spazio.
- CI: il job dell'immagine server scarica `node:22-alpine` una volta sola, con
  ritentativi, prima della build. Il Dockerfile ha tre stadi che la dichiarano: senza
  l'immagine in cache il registro viene interrogato più volte nella stessa build, e un
  limite di Docker Hub faceva cadere il passo prima di compilare. La build ora usa
  `--progress=plain` (si vede quale comando cade), ha un secondo tentativo per le
  cadute di rete e un passo che registra Docker, spazio e memoria del runner.

## 0.139.13 — 2026-10-28

**Le sospensioni giudiziarie hanno un posto loro, e la mappatura non porta via i report**

- Una posizione che il V.E.R.A. segna «Sospeso» non è più una colonna da ignorare: ha
  il trattamento **«Sospesa (provvedimento giudiziario)»**. Non si contabilizza e non
  entra nei totali, ma **arriva al foglio del suo ufficio** — periodo, stato, importo —
  così quando il ricorso si chiude la posizione è già assegnata a chi deve riprenderla.
  Il report la dichiara in un blocco suo, la comunicazione al collega con il suo importo.
- La mappatura di una sezione vale ora **per entrambi i documenti**: anche quando punta
  a una categoria di debito, il report per unità operativa la legge. Prima la scelta
  spostava le posizioni solo nelle comunicazioni, e l'ufficio restava senza foglio. Un
  test con tre uffici lo fissa: mappata la sezione che ne aveva bisogno, i documenti
  degli altri due restano, con le loro posizioni e i loro totali.
- Meno ripetizioni nel triage: ciò che resta fuori dai documenti si dichiara una volta
  sola, nel riquadro che lo esclude, e non più anche nella comunicazione e nel riquadro
  di esito. La frase «1 posizione resta fuori perimetro» compariva tre volte.

## 0.139.12 — 2026-10-28

**La mappatura V.E.R.A. si apre anche dal report per unità operativa**

L'avviso del report che dichiara le posizioni senza codice di partita e senza materia
riconoscibile diceva il danno ma non offriva il rimedio: il comando per mappare le
sezioni viveva solo nel riquadro delle comunicazioni ai colleghi, così chi guardava il
report per primo doveva andarlo a cercare altrove. Ora anche quell'avviso porta
«Mappa le sezioni qui», apre la stessa finestra e, al salvataggio, aggancia le posizioni
già lette allo stesso modo: i documenti per le unità operative si compongono subito.

## 0.139.11 — 2026-10-28

**La mappatura V.E.R.A. si fa dal triage, e aggancia subito le posizioni**

Una sezione del file di verifica che non si riconduce a una materia lascia le sue
posizioni fuori da ogni documento per gli uffici. L'unico posto dove mapparla era la
scheda Posizione V.E.R.A. della singola azienda — e ci si arrivava uscendo dal triage,
con la scheda che si apriva solo dopo l'anagrafica: il rimando `?scheda=vera` non
veniva nemmeno letto, quindi si finiva sull'Anagrafica.

- La mappatura si apre ora **in una finestra dal triage** («Mappa le sezioni qui»),
  con le sezioni che nessuna materia e nessuna categoria reclamano, le loro posizioni
  e il loro importo. È un dato dello **spazio**, non dell'azienda: non serve
  l'anagrafica, non si esce dalla verifica.
- Al salvataggio la scelta viene **riagganciata alle posizioni già lette**
  (`salvaMappaturaTitoliVeraAction` riapplica la categoria anche alle righe
  importate): i documenti per le unità operative si compongono subito, senza
  ricaricare il file né rifare il triage.

**Una sola uscita per gli uffici: il report per unità operativa**

- «Comunica ai reparti» è stato ritirato: faceva lo stesso lavoro del report per
  unità operativa, che in più legge le lavorazioni delle materie — la procedura che
  l'ufficio deve eseguire. Due fogli per lo stesso destinatario erano due versioni da
  tenere allineate, e la seconda era la meno informata delle due.
- L'avviso «puoi procedere» conta ora un solo documento per ufficio, con le stesse
  cifre che il report dichiara (già contabilizzate, quota TS 25/27/81, doppie
  scritture del file).
- Ritirati i due rimandi che non portavano da nessuna parte: «Vedi le lavorazioni»
  (la tabella dei destinatari è in sola lettura, e la pagina mostra le stesse righe) e
  «Dipendenze e lavorazioni delle materie». Resta il solo rimando utile, quello che
  **nomina** la materia da completare.

## 0.139.10 — 2026-10-28

**La conferma di una materia si toglie o si corregge, e i codici che vi cadono lo sanno subito**

Una materia «Confermata» copre i codici che vi cadono: il loro riscontro è quello della materia,
riletto a ogni caricamento. La conferma, però, una volta data non si poteva né ritirare né
correggere — così un verde dato per errore, o un presupposto cambiato dopo una correzione
normativa, restava appeso ai codici di quella materia e nessuno poteva più toglierlo.

- **Si toglie**: «Togli la conferma» riporta la materia alla proposta (o alla ricerca, se non c'è
  una proposta da rileggere) e cancella nome e data della conferma. Il presupposto resta scritto —
  è lavoro, non una firma — così si corregge e si riconferma senza rifare la ricerca. La pagina
  dice quanti codici smettono di essere coperti e ricarica subito materie e codici: nessun verde
  resta appeso a una materia che nessuno ha più confermato.
- **Si corregge**: «Correggi la conferma» riapre i due campi che si confermano — presupposto e
  riferimenti interni — con il testo attuale. Confermando, i codici della materia leggono da subito
  il presupposto nuovo, con la data della nuova conferma e il numero dei codici che lo leggono.
- **Sui codici non si cancella niente**: il loro verde non è una copia salvata, è la materia
  riletta (`src/lib/titoliEnte/riscontroMateria.ts`). Cambiato lo stato o il testo della materia,
  l'esito dei codici cambia con lei. Gli esiti propri del codice — confermato, in contrasto, in
  verifica — restano suoi.

Nella stessa consegna, la correzione sulle comunicazioni per le unità operative: l'avviso che dice
se si può procedere contava le posizioni solo sui documenti per reparto. Un ufficio raggiunto dal
solo report per unità operativa — un codice con la sua dipendenza e una materia senza lavorazioni —
finiva in «1 ufficio, 0 posizioni, 0,00 €», come se le posizioni fossero svanite, e il link portava
a un riquadro vuoto. Ora si conta per ufficio, una volta sola: il documento per reparto se c'è,
altrimenti il report.

Verifiche: 2 test nuovi sulla logica della revoca e della correzione (`materie.test.ts`), 1 sul
riscontro revocato che non copre più il codice (`riscontroMateria.test.ts`), 3 d'interfaccia sulla
pagina delle materie (togliere, correggere, materia non confermata) e 1 sulla verifica riaperta
(l'avviso che conta la posizione del report invece di zero). `type-check`, `lint`, `test` e `build`
verdi.

## 0.139.9 — 2026-10-27

**Il riscontro fatto una volta per la materia vale per tutti i codici che vi cadono**

Nella pagina dei titoli di credito si leggeva una contraddizione: la materia in alto, verde,
«Confermata» con il suo presupposto e le sue circolari, e sotto il codice di quella stessa
materia con l'etichetta gialla «da riscontrare». Non è un errore di visualizzazione: sono due
ricerche diverse. Il verde è la materia — l'AI ha cercato sul sito dell'ente, una persona ha
confermato — e vale per ogni codice che vi cade; il giallo è la ricerca sulle fonti ufficiali del
codice, che era partita per un presupposto o un riferimento interno suoi, o che non è arrivata
(quota esaurita, fonte non raggiungibile). Chiedere al codice la ricerca che la materia ha già
fatto e confermato è lavoro doppio, e a schermo diventa un allarme che non c'è.

- **La riga del codice legge il riscontro effettivo** (`src/lib/titoliEnte/riscontroMateria.ts`):
  dove il codice non ha un esito proprio vale quello della materia, verde, con la dicitura «dalla
  materia» — la stessa lingua già usata per dipendenza e procedura. Nella scheda di modifica il
  riquadro dei riscontri dice da quale materia arriva e che il codice rifà la ricerca solo se ha
  un presupposto o un riferimento interno suoi.
- **Il codice vince dove ha un esito suo che conta**: confermato, in contrasto, o in verifica in
  questo momento. Un contrasto non si nasconde mai dietro una conferma d'insieme, e la segnalazione
  dei codici in contrasto continua a contare gli stessi.
- **Una materia non confermata, o che non porta il contenuto da verificare** (un riferimento
  interno che nessuno ha scritto e che nessuna circolare proposta copre), non copre nulla: la riga
  resta col suo esito, perché lì nessuno ha ancora verificato.

Verifiche: 8 test nuovi sulla logica pura dell'eredità (materia confermata o solo proposta,
presupposto e riferimenti, contrasto del codice che resta suo) e 4 d'interfaccia sulla tabella
vera (riscontro ereditato e dichiarato, «da riscontrare» che non cancella la materia confermata,
codice senza materia confermata che resta giallo, contrasto sempre in vista). Suite intera verde.

## 0.139.8 — 2026-10-27

**La coppia F24 / denunce si può confermare o smentire a mano**

Il riconoscimento della doppia scrittura è un criterio, non una verità: due righe con lo stesso
periodo e lo stesso importo possono descrivere due obbligazioni diverse, e chi lavora la
posizione lo sa meglio del criterio. Fino a qui l'unica possibilità era subire la scelta del
programma — un'esposizione scontata che nessuno poteva correggere.

- **Nella verifica, un riquadro per ogni coppia riconosciuta** («La stessa cifra scritta due
  volte nel V.E.R.A.»): le due righe, il periodo, la cifra in gioco e lo stato della decisione,
  con i comandi **Sì, è lo stesso debito**, **No, sono due debiti** e **Torna all'automatico**.
- **La scelta si registra sulla riga** (`debiti_vera.duplicato_stato`: «CONFERMATO», «NEGATO»,
  vuoto = automatico) insieme alla posizione, e da lì la rileggono l'esposizione, il
  certo-per-certo, i documenti per gli uffici, il totale del fascicolo di evidenza e la verifica
  riaperta: dichiarata «distinta», la cifra torna a contare due volte in tutti, e il riquadro lo
  dice. La riga resta in elenco anche quando è scontata: la denuncia va comunque trasmessa.
- **Una denuncia dichiarata distinta non consuma la cifra di un'altra**: le due passate del
  riconoscimento sono separate, così le righe restano indipendenti.
- Un nuovo import del V.E.R.A. ricostruisce le righe e riparte dal riconoscimento automatico: la
  scelta è una lettura della posizione, e la posizione è quella del file.

Verifiche: 8 test nuovi (riconoscimento con le decisioni, esclusione reciproca fra denunce,
indicazione della riga F24 giusta, dichiarazione che torna a contare due volte), 4 su Postgres
reale (PGlite: scrittura, rilettura con la riga, rifiuto di una riga di un'altra azienda, valori
non ammessi) e 1 d'interfaccia (il riquadro, i due comandi e i totali che cambiano). Suite
intera verde.

## 0.139.7 — 2026-10-27

**Anche il fascicolo di evidenza conta una volta sola la doppia scrittura del V.E.R.A.**

La 0.139.6 ha scontato la ripetizione «F24 non presentato» / «Denunce non trasmesse»
dall'esposizione, dai documenti e dal triage, ma il fascicolo di evidenza è rimasto indietro: la
sua evidenza derivata «V.E.R.A. — totale» somma le righe come sono nel file, e sul file di prova
dichiarava 31.236,35 € in più dell'esposizione della verifica — due numeri diversi per lo stesso
debito, nella stessa pratica.

- La riga V.E.R.A. del fascicolo porta anche il **periodo** (`v.periodo`): senza, non c'è prova
  che le due righe siano lo stesso debito e l'accoppiamento non si fa.
- Il totale usa `denunceDuplicateVera`: conta una volta sola la riga denunce e **lo dichiara**
  nella descrizione («un importo è ripetuto nel file come «F24 non presentato» e come «Denunce
  non trasmesse», stesso periodo (…): contati una volta sola»), mentre `derivatoDa.ids` elenca
  le sole evidenze sommate.
- Le due evidenze di riga restano entrambe: sono due righe del file, e la denuncia è comunque
  lavoro da fare.

Verifiche: 2 test nuovi nel fascicolo (totale scontato con la ripetizione dichiarata e
`derivatoDa` allineato; senza periodo le due cifre restano due). Suite intera verde.

## 0.139.6 — 2026-10-27

**Lo stesso debito scritto due volte nel V.E.R.A. non si somma più due volte**

Con la lettura dell'importo dalle colonne di dettaglio (0.139.5) sono rientrate nelle somme
le righe «F24 Non presentato». Ma quelle cifre il file le scrive **due volte**: le ripete
sotto «Denunce non trasmesse», nello stesso periodo e per lo stesso importo. È la stessa
obbligazione descritta da due lati — il versamento non eseguito e la denuncia non
trasmessa — e sommarle dichiarava un'esposizione più alta del debito vero: sul file di prova
133.920,67 € con 31.236,35 € contati due volte. Scontata la ripetizione, l'esposizione torna a
102.684,32 €, che è il debito reale verso l'ente.

- **Il riconoscimento è stretto** (`src/lib/debitiEnte/duplicatiVera.ts`): stessa natura
  contrapposta («F24» e «denunce»), stesso periodo di competenza (i tre formati del file) e
  stesso importo al centesimo, in accoppiamento uno a uno. Senza periodo non si accoppia:
  senza il periodo non c'è prova che sia lo stesso debito, e scontarne una a caso toglierebbe
  dall'esposizione un debito che esiste.
- **Si sconta la riga «Denunce non trasmesse», non quella F24.** La cifra che resta è quella
  del F24, la riga che porta la quota di contributi e che quindi entra nella base della
  soglia dell'art. 25-novies.
- **L'ambiguità si dichiara, non si corregge in silenzio.** Il triage aggiunge un avviso con
  numero, periodi e importo scontato; la stessa riga entra nel contesto della relazione, così
  il numero non viene presentato come debito aggiuntivo; la scheda Posizione V.E.R.A. lo dice
  sotto l'esposizione; i documenti per gli uffici e il report per unità operativa aggiungono
  in coda alla dichiarazione delle già contabilizzate che N posizioni sono lo stesso debito
  scritto due volte e sono contate una volta sola.
- **La riga resta in elenco**, perché dice qualcosa che l'altra non dice: la denuncia va
  comunque trasmessa. Si sconta la cifra dalle somme, non la posizione dal lavoro.

Verifiche: 12 test nuovi (`duplicatiVera.test.ts`, con le quattro coppie del file reale e un
foglio costruito nel test che attraversa il lettore V.E.R.A.), più i test dei documenti su
dichiarazione e conteggio. Suite intera verde.

## 0.139.5 — 2026-10-27

**Il debito che nel V.E.R.A. c'è anche quando il «Totale debito» è vuoto**

Nelle gestioni contributive le righe «F24 Non presentato» portano la cifra nelle colonne
«Contributi» e «Sanzioni» e lasciano vuoto il «Totale debito». Il lettore guardava solo il
totale: importo zero, posizione dichiarata «a importo ignoto» con il numero scritto due
colonne prima, e ritardo di oltre 90 giorni — che è un requisito dell'art. 25-novies — mai
misurato su quei debiti. Sul V.E.R.A. di prova erano quattro righe per 31.236,35 €.

- **L'importo si legge dove c'è.** Se il totale è vuoto, l'importo è `contributi + sanzioni`;
  se il totale c'è, è lui (le colonne di dettaglio ne sono la composizione, e sommarle
  conterebbe due volte). «0» nel totale resta un valore, non un'assenza.
- **Quelle righe sono contabilizzate**, non «da accertare»: entrano nell'esposizione V.E.R.A.
  e nei documenti per gli uffici fra le posizioni già contabilizzate, dichiarate e non
  elencate.
- **Il ritardo si allinea ai formati del file** (`periodoDaVera`): «202506 - 202506»,
  «06/2026» e la data vera che xlsx legge come AAAA-MM-GG. Prima solo il primo formato era
  riconosciuto, e le righe F24 restavano senza periodo.
- **Il ritardo conta le stesse partite della soglia**: solo quelle con una quota di
  contributi, cioè quelle che formano la base INPS. Una riga a soli importi (note di
  rettifica, «Denunce non trasmesse» che ripetono il debito del F24) non entra nella base e
  non deve entrare nel ritardo: importo e ritardo devono riguardare lo stesso debito, come
  già per le partite della Lista Inadempienze.

Sul file di prova il ritardo passa da 13 partite per 18.392,80 € a 17 partite per 49.629,15 €
(le tredici TS più le quattro F24), periodi da 2025/06 a 2026/06. La base della soglia non
cambia: la query somma già la colonna dei contributi.

Test aggiunti: 7 (foglio costruito nel test con le righe del caso reale: importo, assenza di
doppio conteggio, trattamenti, ritardo sui tre formati di periodo e sulle sole partite della
base).

## 0.139.4 — 2026-10-27

**Le comunicazioni per le unità operative chiedono solo ciò che manca**

Il V.E.R.A. porta due tipi di riga, e i documenti li trattavano allo stesso modo: le posizioni
ancora da contabilizzare — quelle che nella colonna «Stato» hanno un riferimento, «Calcolati»,
«Da Verificare», «Verificata» — e quelle già in contabilità, che non hanno stato. Elencarle
insieme faceva sembrare lavoro da fare ciò che è già fatto, allungava i fogli e diluiva le
posizioni su cui si deve davvero intervenire; e il totale del documento sembrava più basso del
debito senza che nessuno dicesse perché. Sul V.E.R.A. di prova: 11 posizioni da lavorare contro
27 già contabilizzate.

- **Si elenca ciò che manca** (`src/lib/lavorazioni/daLavorare.ts`, una sola classificazione per
  tre uscite): stato valorizzato → da lavorare; importo ignoto (natura senza importo, «Denunce
  non trasmesse») → da accertare; stato vuoto → già contabilizzata. Comunicazione al collega,
  documento per reparto e report per unità operativa condividono la stessa regola, quindi non
  possono elencare posizioni diverse partendo dagli stessi dati.
- **Ciò che è già in contabilità si dichiara**: numero e importo, in una frase nel testo e sul
  PDF, così chi confronta il documento con il V.E.R.A. trova la differenza spiegata invece di
  concludere che manchi roba.
- **Le TS 25, 27 e 81 a parte**: sono contabilizzate; l’unica decisione ancora aperta è se
  affidarle all’Agente della Riscossione, un passaggio che sposta la stessa partita e non cambia
  lo stato complessivo. Non è quindi un intervento da chiedere all’ufficio, ma non si tace:
  l’avviso che annuncia i documenti dice quante sono e per quanto. Se il V.E.R.A. segna una di
  queste voci come ancora da contabilizzare, vince il file e la posizione si lavora.
- **Un ufficio che ha solo posizioni già contabilizzate non riceve un documento**: non ha nulla
  da fare, e un foglio vuoto sarebbe solo una perdita di tempo. L’importo resta dichiarato.
- **Il foglio non è più scambiato per un documento nuovo**: l’impronta di versione include ciò
  che il documento dichiara di non elencare (formato 2 per i reparti, 3 per le unità operative),
  quindi una variazione dell’importo contabilizzato non lascia in giro un PDF che sembra
  aggiornato.

Test aggiunti: 14 (dominio della classificazione e dei testi, esclusione e dichiarazione nelle
tre uscite, quota AdR sul PDF).

## 0.139.3 — 2026-10-27

**La verifica riaperta finisce dove deve: due comandi inerti tornano a funzionare, e i Parametri
riportano alla verifica**

Tre cose viste riaprendo una verifica. «Non procedo» apriva uno stato che nessuna parte della
videata leggeva — la finestra del motivo era sparita in una rifattorizzazione — e «Verifica
un'altra azienda» cambiava videata lasciando lo scorrimento dov'era, su uno spazio vuoto: due
comandi visibili e muti sono peggio di due comandi assenti, perché chi li preme crede di aver
deciso qualcosa. Il pannello dell'indicatore dichiarava «3 dimensioni su 4» e subito sotto
«Nulla da integrare». E ogni rimando ai Parametri lasciava lì: si entrava nel triage per
sistemare una materia e si usciva nella dashboard dei parametri, con la verifica persa.

- **«Non procedo» chiede il motivo e archivia davvero.** La finestra è tornata, il motivo è
  obbligatorio (almeno qualche parola: un'archiviazione senza spiegazione è indistinguibile da
  una dimenticanza) e a conferma la videata torna al caricamento, in cima.
- **«Verifica un'altra azienda» riporta in cima.** La videata cambiava, ma restando allo
  scorrimento di prima si finiva sul vuoto e il comando sembrava non aver fatto nulla.
- **La copertura non si smentisce.** Quando una dimensione resta fuori, l'elenco «Da accertare»
  la nomina (quadro qualitativo, indici non calcolabili…) e dice perché non cambia l'esito: le
  lacune portanti continuano a comparire come lacune, quelle accessorie restano fuori dai
  dovuti approfondimenti ma non più nel silenzio.
- **I rimandi ai Parametri portano con sé la via del ritorno** (`src/lib/navigazione/ritorno.ts`,
  componente `LinkRitorno`): lavorazioni delle materie, direttrici, titoli, categorie e soglie
  aggiungono `?ritorno=`, e la loro uscita riporta alla verifica (con la sua azienda) invece che
  alla dashboard dei parametri. Il percorso si accetta solo dentro lo spazio di chi naviga, non
  si seguono catene di ritorni, e il ritorno si propaga nei rimandi fra una gestione e l'altra.

## 0.139.2 — 2026-10-26

**Il riallineamento guidato: quando l'ufficio è solo un altro modo di scrivere una direttrice**

L'elenco degli uffici fuori elenco diceva che cosa non tornava, ma non dove andava: chi
configura doveva riconoscere a occhio, tra le direttrici, quella che l'ufficio voleva già
essere. Ora la riga lo dice — sembra lo stesso ufficio di «Presidio dei flussi informativi»,
scritto in un altro modo — e la destinazione è già scelta: riportarlo costa un clic.

- **Il confronto è quello degli uffici sosia** (`dipendenzeSosia`): stesse parole, senza
  articoli e preposizioni. Non una somiglianza di lettere, che proporrebbe l'ufficio sbagliato.
- **Se a somigliare sono due direttrici non si sceglie per l'ente**: «Ufficio legale Napoli»
  può somigliare sia a «Ufficio legale» sia a «Ufficio legale Milano», e potrebbero essere due
  sedi diverse. La riga le nomina entrambe e lascia il selettore vuoto.
- **Il pulsante sposta dove si vede**: agisce sulla destinazione mostrata dal selettore, scelta
  o suggerita, così non esiste il caso in cui il comando parte per un'altra direttrice.

## 0.139.1 — 2026-10-26

**Riportare un ufficio fuori elenco a una direttrice, in un clic**

La catena delle direttrici sapeva dire quali uffici restavano fuori elenco, ma per sistemarli
bisognava andare nelle lavorazioni, una per una, e riscegliere il destinatario: con trenta
materie è il modo in cui l'ufficio si risdoppia di nuovo. Ora la pagina delle direttrici, dove
l'elenco è già scritto, offre il comando accanto a ogni ufficio: si sceglie la direttrice e si
riporta lì — con la grafia scritta nei Parametri, maiuscole, accenti e punteggiatura compresi.

- **Si sposta il nome, non si indovina il significato**: vengono riportate le lavorazioni delle
  materie che nominano quell'ufficio e i titoli che lo dichiarano sul proprio codice, perché
  finché ne resta uno solo il destinatario continua a sdoppiarsi nel documento.
- **Le due scritture stanno in una transazione**: o si sposta tutto, o niente.
- **Il comando rifiuta di fare danni**: una direttrice come origine (non c'è nulla da
  riportare), un nome libero come destinazione, o nessuna riga che nomini più l'ufficio — in
  tutti e tre i casi lo dice e non tocca la configurazione.
- Alla fine il riquadro della catena si ricarica da solo e l'ufficio sparisce dall'elenco dei
  fuori elenco: quel destinatario ha di nuovo un nome solo, in ogni documento.

## 0.139.0 — 2026-10-26

**Un solo ingresso: le direttrici dell'ente, e da lì scende tutto il resto**

Le direttrici erano nate per lo screening e, nella pratica, erano già gli uffici dell'ente: ma
il loro nome si riscriveva a mano nelle lavorazioni delle materie, con la grafia del momento.
Un ufficio solo, tre nomi, tre documenti. Ora sono l'unico punto in cui un ufficio ha un nome:
da lì il nome scende nella dipendenza delle lavorazioni, il titolo di credito lo eredita dalla
materia, e arriva alle comunicazioni ai reparti e al report per unità operativa.

- **La dipendenza si sceglie tra le direttrici**, nei campi della pagina delle lavorazioni: un
  elenco, non un testo libero. Gli uffici già in uso che non sono direttrici restano
  scegliibili, e senza direttrici il campo torna testo libero — nessuno resta fermo per una
  configurazione che manca.
- **Il nome si salva come è scritto nelle direttrici**, anche quando arriva dal browser con
  altre maiuscole, spazi o accenti: la stessa regola vale per le lavorazioni delle materie e
  per il campo del titolo. Non nascono più varianti dello stesso ufficio.
- **La catena si guarda**: nella pagina delle direttrici, per ogni nome, quante lavorazioni la
  usano, quante materie e quanti codici ci arrivano; più gli uffici rimasti fuori elenco, le
  lavorazioni senza ufficio e i codici che non arrivano a nessuno. Una catena che funziona e
  nessuno guarda è una catena che si rompe in silenzio.
- **I Parametri seguono l'ordine della catena**: direttrici (1), lavorazioni delle materie (2),
  titoli di credito (3), numerati e prima degli altri parametri.

Test aggiunti: 14 (10 di dominio sulla catena, 2 sulla videata delle direttrici, 2 sul campo
dipendenza).

## 0.138.8 — 2026-10-26

**Il triage dice se si può procedere, dove si configura e con quale nome di ufficio**

Quattro cose che facevano perdere il filo a chi lavora, tutte nei Parametri e nel triage.

- **L'avviso sulle comunicazioni per le unità operative.** Il triage produceva le
  comunicazioni ai colleghi, un documento per reparto e un report per ufficio senza mai dire
  «ci sono, puoi mandarli». Ora un avviso lo dice, con i numeri (uffici, posizioni, importo),
  e porta ai due riquadri; quando non si può, dice che cosa manca e dove si configura. Anche
  l'elenco delle verifiche già eseguite spiega che una verifica in sospeso si riapre da lì.
- **Le soglie si aprono in una finestra, non portano fuori dal triage.** Il pulsante mandava
  nella scheda dell'azienda — cioè fuori, verso lo screening — e non si capiva da dove
  arrivassero matricola e codici CSC. Ora apre il confronto riga per riga e gli identificativi
  **salvati per quell'azienda** (Anagrafica Ente), con l'indicazione di dove si caricano.
- **Il link alle lavorazioni dice quale.** «Configura le lavorazioni» apriva i Parametri senza
  indicare la riga: ora il link nomina le materie scoperte e apre quella
  (`/parametri/materie-lavorazione?materia=…`), con la materia in evidenza. Lo stesso vale per
  le tipologie senza lavorazione e per le voci senza ufficio nel report per unità operativa.
- **Un ufficio, un nome.** La dipendenza si scriveva in tre punti e lo stesso ufficio finiva
  con tre nomi: tre documenti, ognuno con metà delle posizioni. Il confronto ora ignora
  maiuscole, accenti, spazi e punteggiatura, e le consegne si registrano per ufficio e non per
  grafia. Il salvataggio riusa la grafia già configurata, il campo propone gli uffici esistenti
  e — se due nomi restano diversi pur sembrando lo stesso ufficio — il triage lo segnala senza
  unirli da solo, perché due sedi possono chiamarsi quasi uguale.

## 0.138.7 — 2026-10-26

**Report per unità operativa: anche le posizioni senza codice arrivano all'ufficio giusto**

Il report per unità operativa raggruppava solo per codice di partita. Una posizione che non
ne porta uno — «interessi di mora», un accessorio della sezione, una voce senza «TS» — usciva
dal documento e finiva in una riga di conteggio: l'ufficio riceveva un foglio incompleto e il
totale non tornava con quello a schermo, benché la sezione dicesse a quale materia quella
posizione appartiene e quindi quale ufficio la lavora.

**Cosa cambia.** Una voce senza codice viene ricondotta alla materia con le stesse regole
che instradano le comunicazioni (materia della riga, codici indicativi, descrizione e
sezione) e finisce nel PDF del suo ufficio, sotto la materia, con le lavorazioni configurate.
Il foglio la intitola «senza codice di partita» invece di inventare un codice: chi lo legge
sa che va ricondotta. L'intestazione distingue i codici dalle voci senza codice, e il formato
del documento passa alla versione 2 perché la struttura è cambiata.

Resta fuori, dichiarato, solo ciò che nessuna chiave reclama: una voce senza codice e senza
una materia riconoscibile si conta a parte; una materia senza ufficio si elenca fra le voci
da configurare.

## 0.138.6 — 2026-10-26

**Il V.E.R.A. instrada per materia: i documenti arrivano agli uffici davvero configurati**

La mappatura delle sezioni V.E.R.A. e il raggruppamento dei documenti leggevano solo la
vecchia tabella «Lavorazioni per tipo di debito». Con le materie configurate — che portano i
presupposti legali e, con `materie_lavorazione`, le azioni da compiere e l'ufficio che le
compie — il triage dichiarava «sezioni non mappate» e non produceva i PDF per le dipendenze,
benché la posizione una materia ce l'avesse già.

**Cosa cambia.** Le posizioni vengono instradate sulla **materia**: quella già risolta sulla
riga, quella scelta a mano sulla sezione, altrimenti quella dedotta dal codice di partita o
dalla descrizione. La materia vince, la categoria resta come ripiego per gli spazi
configurati prima, così nessuno perde i documenti che già produceva. Le attività dei PDF sono
le lavorazioni della materia, con i loro passi e il loro esito; l'ufficio è quello della
lavorazione. Una sezione che si riconduce da sola a una materia non viene più mostrata come
«da mappare», e il selettore delle sezioni nuove offre le materie accanto alle categorie.
La chiave `MATERIA:<id>` è interna: a schermo e sui fogli si legge il nome della materia.

Resta dichiarato, non nascosto: una posizione senza materia e senza categoria non viene
attribuita a nessun ufficio — si conta e si dice.

## 0.138.5 — 2026-10-25

**Il triage sopravvive a un’interruzione, e i debiti arrivano alle unità operative raggruppati per codice**

Due cose che mancavano, e che si vedevano solo quando qualcosa andava storto.

**1. Le comunicazioni non si perdono più chiudendo la pagina.** La videata di esito —
comunicazioni ai colleghi, documenti per i reparti, la decisione se procedere — viveva
soltanto nella scheda del browser. Una ricarica, un crash, uno sbalzo di tensione la
chiudevano, e da lì non si tornava: la pagina ripartiva dalla visura, e l’unica via
d’uscita dalla scheda azienda era «rifai la verifica», che apre un ciclo nuovo e archivia il
lavoro precedente. Ora l’azienda entra nell’URL (`/verifica-salute?azienda=<id>`), quindi
ricaricare riapre la stessa videata; l’esito si ricompone dai dati salvati (posizioni
V.E.R.A., esito, soglie ricalcolate, configurazioni attuali) e da lì si riscaricano i
documenti e si prende la decisione. La via di ritorno c’è anche dalla scheda azienda
(«Riprendi la verifica») e dalla dashboard per le verifiche ancora in sospeso. Se l’azienda
è già stata presa in carico o la verifica è archiviata, la si consulta ma non si decide di
nuovo: la decisione è presa e non si ripete.

- Servivano due dati che il database non conservava: il **periodo di competenza** delle
  posizioni (`debiti_vera.periodo`, colonna idempotente) e la **data di riferimento della
  verifica** (`aziende.verifica_riferita_al`). Senza, una verifica riaperta avrebbe
  stampato una colonna «Periodo» vuota e ricostruito i documenti su un’altra data,
  cambiandone l’impronta di versione senza che nulla fosse cambiato. Per le verifiche
  eseguite prima della colonna si usa il giorno dell’esecuzione, e la scheda lo dichiara.
- Il riepilogo dei documenti letti non è ristampabile da una verifica riaperta: quei file
  non ci sono più, sono diventati righe di database. La pagina lo dice invece di produrre
  un foglio incompleto.

**2. Report per unità operativa: i debiti raggruppati per CODICE, divisi per dipendenza.**
Accanto al documento per reparto (che indirizza per tipologia di debito) c’è una seconda
uscita, che risponde alla domanda di chi lavora la partita: _questo codice, che procedura
segue, e quali inadempienze lo compongono?_ Un PDF per ufficio, e dentro, per ogni codice
di partita: la materia, il totale, le inadempienze (voce, periodo di competenza, stato,
importo) e le lavorazioni configurate sulla materia, con i passi e l’esito.

- L’ufficio è la **dipendenza**: quella del codice se c’è, altrimenti quella della sua
  materia — la stessa regola della scheda dei titoli, «il codice vince». Le due uscite
  restano distinte: il documento per reparto continua a indirizzare per categoria.
- Nulla sparisce in silenzio: le posizioni sospese restano fuori dai totali e si
  dichiarano; le voci senza codice di partita si contano; i codici senza dipendenza si
  elencano a parte (configurazione mancante, non debito inesistente); i codici senza
  lavorazioni lo dicono sul foglio.
- Il registro delle consegne tiene separati i due documenti (`tipo` = `reparto` |
  `dipendenza`): le due impronte di versione non sono confrontabili, e un ufficio che si
  chiama come un reparto non deve far risultare «superato» un foglio che nessuno ha mai
  ricevuto. Scaricamento e conferma d’invio funzionano come per i reparti.

**Nuovi test (21)**: raggruppamento per codice e dipendenza, precedenza del codice sulla
materia, posizioni senza codice, codici senza dipendenza, sospese fuori dai totali,
versione e nome file; PDF con periodo, lavorazioni e dichiarazione dei codici scoperti;
lettura del registro per tipo; riapertura di una verifica su Postgres vero (PGlite),
compresa la data approssimata per le verifiche già eseguite.

---

## 0.138.4 — 2026-10-25

**Triage: i documenti per reparto non contengono più ciò che non va lavorato, e il registro dice la verità su ciò che è**

Correzioni nate dal fascicolo [docs/ANALISI-LAVORAZIONI-TIPO-DEBITO.md](docs/ANALISI-LAVORAZIONI-TIPO-DEBITO.md),
applicate tutte tranne le due che chiedono una decisione (riaprire la configurazione,
rapporto fra lavorazioni per categoria e per materia).

- **Le posizioni sospese non finiscono più nei documenti né nei totali.** Il V.E.R.A.
  assegna il trattamento «Ignora» alle partite sospese (tipicamente da un giudice), ma
  l’estrazione in triage non scartava nulla: quelle righe entravano nell’elenco «debiti da
  lavorare», con la colonna «Natura» che diceva «Ignora», e **il loro importo entrava nel
  totale** — mentre il triage, per le soglie, lo escludeva già. La stessa azienda mostrava
  due esposizioni diverse a seconda della scheda. Ora restano fuori da comunicazioni e
  documenti, sono contate e dichiarate con il loro importo (a schermo e nel PDF), e il testo
  al collega dice che non vanno contabilizzate.
- **La colonna «Periodo» del PDF non è più vuota.** Il periodo di competenza veniva letto
  dal file ma non copiato nella riga: il documento stampava «—» per costruzione, benché sia
  l’informazione con cui il reparto decide quale versamento regolarizzare. Ora compare nel
  PDF e nel testo al collega. **Conseguenza da conoscere:** la versione di ogni documento
  cambia, quindi le consegne già registrate risultano «superate» e quei PDF vanno riscaricati
  e reinviati una volta.
- **Il registro delle consegne non si cancella con l’azienda.** La chiave esterna era
  `ON DELETE CASCADE`: cancellare l’anagrafica — un’operazione ordinaria — azzerava anche le
  dichiarazioni d’invio già firmate, e le righe non contenevano la ragione sociale, quindi
  ciò che restava non sarebbe stato leggibile. Ora la riga conserva la ragione sociale al
  momento della consegna (letta dal database, non dal browser) e la chiave è `SET NULL`: la
  riga orfana resta, con il suo significato. Gli scaricamenti già leggibili dall’app restano
  quelli delle aziende esistenti; il resto è conservato per l’audit.
- **Il registro si chiama per quello che è.** La versione e i totali di una consegna sono
  quelli che il browser ha usato per il PDF: la piattaforma scrive data e nome, non verifica
  il contenuto del file. Interfaccia e PDF ora dicono «autodichiarazione di scaricamento»
  invece di lasciar credere a un controllo.
- **Quando un documento è «superato» si legge perché.** «Riscarica il PDF» identico per otto
  reparti, senza la causa, sembra un guasto: ora accanto a ogni reparto si legge se è
  cambiata la data della verifica, il numero di posizioni o il totale, e un comando riscarica
  insieme tutti i documenti cambiati.
- **Una tipologia creata ora non resta in silenzio senza destinatario.** La tabella dei
  destinatari è congelata ma le categorie restano modificabili: la pagina «Categorie tipo
  debito» lo dice, e nella pagina congelata le lavorazioni che puntano a una categoria
  cancellata sono segnalate come «tipologia non più esistente» invece di restare indistinguibili.
- **Meno lavoro a ogni render, senza cambiare i risultati.** Le due uscite del triage erano
  due calcoli nel corpo del componente, ognuno con il proprio raggruppamento: ogni tasto
  digitato in una nota d’invio ripassava tutto il V.E.R.A. due volte. Il raggruppamento ora è
  uno, condiviso e memorizzato, e il formatter degli importi è riusato. Misurato sullo stesso
  V.E.R.A. sintetico del fascicolo: da **77 a 2,6 ms** con 300 righe, da **447 a 9,7 ms** con
  1.500, da **1,4 s a 30 ms** con 5.000; a parità di dati il calcolo non si ripete affatto.
- **Il registro si legge in modo costante.** Veniva scaricato tutto il diario di un’azienda
  per ridurlo nel browser a una riga per reparto: ora la query restituisce l’ultima consegna
  per reparto con il numero vero di scaricamenti, e il DDL del registro non gira più a ogni
  chiamata (una volta per processo e per schema, con l’accortezza di dimenticarlo quando lo
  schema viene cancellato o ripristinato).
- **I nomi dei PDF non si sovrascrivono.** Due destinatari con lo stesso slug («Città» e
  «Citta») producevano lo stesso nome file e il secondo download sovrascriveva il primo: la
  versione del documento ora chiude il nome.
- **Test nuovi** sul filtro delle posizioni sospese, sul periodo, sul raggruppamento condiviso,
  sulle cause di «superato», sulla chiave esterna eseguita davvero su PGlite e sulle guardie
  di sola lettura delle due server action (che prima erano protette solo dalla lettura del
  codice).

**Ancora aperto, per scelta:** riaprire la configurazione resta un intervento sul codice
(`LAVORAZIONI_TIPO_DEBITO_SOLA_LETTURA`) e non un permesso; e il destinatario continua a
essere configurato per categoria, mentre le lavorazioni della materia lo configurano per
materia. Entrambe sono decisioni di prodotto, non difetti: il fascicolo le tiene aperte.

---

## 0.138.3 — 2026-10-25

**Triage, scheda dei reparti: una spiegazione sola quando la configurazione è vuota**

- Senza lavorazioni configurate la scheda «Comunica ai reparti» mostrava lo stato
  vuoto e, subito sotto, l’avviso «N tipologie restano fuori dai documenti»: la
  stessa cosa detta due volte, con un rimando a un elenco che diceva già tutto.
  Ora l’avviso compare solo quando qualche lavorazione attiva esiste ma non copre
  tutte le tipologie — il caso in cui il conteggio di ciò che resta fuori serve
  davvero. A configurazione vuota resta la sola spiegazione, che dice anche che
  la tabella dei destinatari è in sola lettura.
- **Nota aperta — non è un difetto, è una decisione che spetta a chi usa la
  piattaforma.** Riaprire la configurazione oggi richiede un intervento sul
  codice: l’interruttore è la costante `LAVORAZIONI_TIPO_DEBITO_SOLA_LETTURA`
  (`src/lib/lavorazioni/solaLettura.ts`), non un permesso di spazio. Chi ha
  bisogno di indicare un nuovo destinatario non può farlo da solo. Resta da
  decidere se l’apertura debba essere un permesso dell’Admin di spazio, come si
  traccia chi modifica i destinatari, e come convivono questa tabella e le
  lavorazioni della materia. L’analisi completa, con i punti di caduta trovati
  nel percorso e le proposte, è in `docs/ANALISI-LAVORAZIONI-TIPO-DEBITO.md`.

## 0.138.2 — 2026-10-25

**Configurazione vuota nel triage: i messaggi non promettono più una modifica impossibile**

- Con la tabella dei destinatari in sola lettura, l’elenco «Tipologie senza
  lavorazione» sotto le comunicazioni ai colleghi diceva ancora che quelle
  posizioni sarebbero rimaste fuori «finché non configuri la lavorazione»:
  un invito a un’azione che la pagina non consente. Ora dice il motivo vero —
  nessuna riga della tabella riguarda quelle tipologie — e la frase di invito
  resta solo finché la configurazione è modificabile.
- Verificato il resto del percorso a configurazione vuota: senza lavorazioni
  non si produce né una comunicazione muta né un documento per reparto, le
  posizioni restano contate e visibili, e le due schede del triage spiegano già
  che non c’è un destinatario a cui indirizzarle (in sola lettura dichiarano
  anche perché). I test di `comunicazioni` e `reparti` coprono il caso: nessun
  documento, nessuna comunicazione, tutte le tipologie elencate come scoperte.

## 0.138.1 — 2026-10-24

**Lavorazioni per tipologia di debito in sola lettura: nessun dato perso, nessun destinatario cambiato**

- La tabella che dice, per ogni categoria di debito, quale lavorazione svolgere
  e a chi chiederla ora si consulta e non si modifica più. Non è una rimozione:
  quelle righe restano l’unica fonte dei destinatari delle **comunicazioni ai
  colleghi** e dei **documenti per reparto** del triage, quindi restano in vigore
  esattamente come sono. Congelarle evita che una configurazione superata
  continui a crescere, senza spegnere due funzioni che qualcuno sta usando.
- La pagina mostra l’elenco completo (tipologia, lavorazione, collega,
  attiva/disattivata) con l’avviso che la tabella è congelata; il modulo di
  inserimento e i comandi di modifica ed eliminazione non compaiono.
- Il blocco è anche nelle server action di salvataggio ed eliminazione: una
  scrittura inviata dal browser viene rifiutata con un messaggio esplicito,
  non soltanto nascosta dalla schermata.
- Nel triage i due ingressi dicono ora «Vedi le lavorazioni», e le schede delle
  comunicazioni e dei documenti per reparto spiegano che, senza una lavorazione
  configurata, non c’è un destinatario a cui indirizzare — senza rimandare a una
  modifica che non è più possibile.
- Per riaprire la configurazione basta riportare a `false` l’interruttore in
  `src/lib/lavorazioni/solaLettura.ts`: pagina e azioni tornano modificabili
  insieme, senza toccare il database.

## 0.138.0 — 2026-10-23

**Lavorazioni delle materie: la dipendenza e la procedura si scrivono una volta, sulla materia**

- La materia è la chiave dei titoli di credito («il titolo di una partita è
  quello della sua materia»), ma dipendenza e procedura si scrivevano codice per
  codice: lo stesso testo ripetuto su ogni riga, e una correzione da fare dieci
  volte. Nei Parametri di Spazio c’è ora **Lavorazioni delle materie**: la
  materia porta con sé la **dipendenza** (l’ufficio a cui indirizzare la
  comunicazione di pagamento), la **procedura** (i passi, uno per riga) e
  l’**esito** della lavorazione («diffida notificata», «procedura di recupero»).
- Una materia può avere **più lavorazioni**, perché un processo ne prevede
  diverse — verifica del messaggio, emissione della diffida, contabilizzazione —
  che portano allo stesso esito. La prima dell’elenco è quella che il titolo
  eredita. Può averne anche zero: in quel caso la pagina dice quali materie
  restano senza dipendenza e senza procedura.
- **Il riporto nei titoli di credito dell’ente è automatico**: ogni codice legge
  dipendenza e procedura della sua materia, e la riga dice quando il valore
  arriva da lì. Il valore scritto sul singolo codice ha la precedenza, così una
  posizione particolare resta eccezione senza costringere a scollegarla dalla
  materia. Nella scheda del codice, se la procedura è vuota, si vede che arriva
  dalla materia e che scriverci sopra crea una versione solo per quel codice.
- **Perché una tabella nuova e non le direttrici dello screening**: le direttrici
  sono il questionario, questa è l’esecuzione. Aggiungere un campo di
  qualificazione alla lavorazione non deve toccare né il questionario né i
  titoli. Tabella `materie_lavorazione` con indice su materia e ordine, creata in
  modo idempotente su ogni spazio; cancellare una materia porta via le sue
  lavorazioni.
- **La configurazione di spazio la esporta e la ripristina** come le altre
  tabelle, dopo le materie e prima dei titoli: un file esportato prima di questa
  release continua a caricarsi (la tabella mancante viene ignorata e dichiarata),
  e uno esportato dopo riporta le associazioni senza lasciare riferimenti a
  materie che non esistono più.
- Le regole di ereditarietà sono una funzione pura con i suoi test
  (`src/lib/titoliEnte/lavorazioniMateria.ts`): il codice vince sulla materia, la
  prima lavorazione dell’ordine vince sulle altre, un codice senza materia non
  eredita nulla.

## 0.137.0 — 2026-10-22

**Disco Archil: i file che devono sopravvivere al processo hanno un posto dove stare**

- `disk` 1.8.0 fra le dipendenze e un modulo server (`src/lib/archil.ts`) che configura
  l'SDK da `ARCHIL_API_KEY`/`ARCHIL_REGION`, prende il disco indicato da `ARCHIL_DISK_ID`,
  esegue un comando, scrive e rilegge un file. È codice solo server: la chiave non può
  finire nel bundle del browser.
- `npm run check:archil` verifica la persistenza per davvero: scrive una riga univoca in
  una sottocartella nuova con un exec e la rilegge con un secondo exec separato — due
  container diversi — ed esce 0 solo se la riga torna; se non torna dice cosa ha scritto
  e cosa ha letto. Senza `ARCHIL_DISK_ID` crea il disco e ne salva l'id in `.env.local`,
  senza mai stampare il mount token; con una chiave assente, o che non inizia per `key-`,
  si ferma subito spiegando cosa manca.
- `engines.node` passa a 22.19: è il minimo dichiarato dall'SDK `disk` ed è anche la
  versione da cui Node importa direttamente il modulo TypeScript condiviso. CI e
  immagine del server usano già Node 22.
- `.env.example` elenca anche le variabili della piattaforma (database, Anthropic,
  superadmin, Blob), così un `.env.local` copiato da lì parte completo.

## 0.136.0 — 2026-10-22

**Conferma d'invio: il registro delle consegne passa da «scaricato» a «spedito»**

- Chi scarica il PDF di un reparto ora può **dichiarare l'invio**: data, mezzo (PEC,
  email, protocollo interno, consegna a mano, posta, altro) e note facoltative. La riga
  del registro smette di dire solo che il documento è uscito dalla piattaforma e dice
  anche che è arrivato al reparto, quando e come.
- La dichiarazione porta la firma: il registro conserva chi l'ha fatta e l'istante in cui
  è stata scritta. Si scrive **una volta sola** — due clic, o due schede aperte, non
  sovrascrivono la prima dichiarazione, e chi arriva dopo se la trova già lì invece di
  correggerla a sua insaputa.
- Il modulo si apre da solo sotto il reparto appena scaricato, con la data di oggi già
  dentro: chi scarica per archiviare lo lascia chiuso, chi scarica per spedire ha un
  passo in meno. La data non può essere nel futuro (si tollera domani, per il fuso del
  server) e il mezzo deve essere uno di quelli previsti: un registro con dentro una data
  impossibile non serve più a ricostruire niente.
- Accanto al reparto la scheda mostra «Inviato il 21/10/2026 via PEC — dichiarato da
  mario.rossi@ente.it, registrato il 21/10/2026, 15:42» e le eventuali note. Senza
  conferma si legge **«invio non confermato»**, non «non inviato»: la prima è un fatto
  registrato, la seconda sarebbe una supposizione — la piattaforma non manda nulla e non
  può saperlo da sola.
- La conferma resta legata alla consegna che la riceve, e non alla versione: se il
  documento cambia dopo, l'avviso in ambra continua a chiedere di riscaricare e
  reinviare, mentre la dichiarazione precedente resta nello storico con la sua data.
- Le colonne nuove (`inviata_il`, `mezzo_invio`, `note_invio`, `invio_confermato_il`,
  `invio_confermato_da`) si aggiungono da sole agli spazi già attivi, senza toccare le
  righe esistenti.

## 0.135.0 — 2026-10-21

**La consegna ai reparti lascia traccia: chi ha ricevuto quale documento, e in quale versione**

- Ogni volta che si scarica un PDF da «Comunica ai reparti» resta una riga nel registro
  `consegne_reparti`: reparto, data della verifica, versione del documento, numero di
  posizioni, totale, quante restano da contabilizzare, chi lo ha scaricato e quando. Due
  scaricamenti sono due righe: è un diario, non uno stato.
- Accanto a ogni reparto la scheda mostra l'ultima consegna («Consegnato il 21/10/2026,
  15:42 da mario.rossi@ente.it — versione 1-3f9a1c2b · 2 scaricamenti»), oppure che il
  documento non è mai stato scaricato.
- Il PDF porta stampata la sua **versione** (impronta del contenuto: cambia quando
  cambiano posizioni, attività, totali o reparto, non quando cambia l'ora). Se dopo
  l'ultima consegna il documento è cambiato, la scheda lo segnala in ambra e chiede di
  riscaricarlo e reinviarlo: non si scambia per «già consegnato» un riepilogo vecchio.
- La registrazione avviene **dopo** il salvataggio del file e non può impedirlo: se il
  registro non risponde, il PDF è già scaricato e la pagina lo dichiara. La scrittura non
  richiede il permesso di scrittura, perché è il diario di un'esportazione: chi può leggere
  il triage di un'azienda deve poter scaricare il documento e lasciarne traccia.
- La scheda elenca anche le consegne di reparti che oggi non ricevono più posizioni: se la
  lavorazione è stata cambiata o spenta, lo storico resta leggibile.

## 0.134.0 — 2026-10-21

**«Comunica ai reparti»: i debiti del triage arrivano al reparto che li deve contabilizzare**

- Alla fine del triage, sopra la presa in carico, c'è un nuovo passo: un PDF per
  **reparto** (il destinatario configurato per la tipologia di debito) con l'elenco dei
  debiti da lavorare, le attività di contabilizzazione e i totali. Stessa
  configurazione delle comunicazioni ai colleghi — sono la stessa verità su chi segue
  cosa.
- Il documento elenca, per ogni posizione, tipologia, sezione e voce V.E.R.A., periodo,
  natura e importo; per ogni reparto le attività configurate per le sue tipologie, quante
  posizioni non sono ancora contabilizzate e per quanto, e il totale dei debiti elencati,
  riferito alla data della verifica.
- I PDF si **scaricano** uno per reparto: la piattaforma non invia nulla, l'invio
  all'ufficio è a cura di chi li scarica. La funzione sta accanto al «Procedi con questa
  azienda», non lo sostituisce e non lo condiziona: anche chi decide di non procedere può
  consegnare i debiti ai reparti.
- Le posizioni senza categoria e le tipologie senza lavorazione configurata non finiscono
  in nessun documento, e la scheda lo dice: senza un destinatario non esiste un reparto.

## 0.133.7 — 2026-10-20

**La CI rossa dice da sé quale passo è caduto**

- Quando la CI del commit è rossa, `npm run consegna` legge i job della run e
  indica per ognuno il passo in cui si è fermato («type-check», «npm run
  build»…) con il link al job per il log: prima restava solo «CI: failure» e
  bisognava aprire GitHub per capire cosa correggere.
- Se il dettaglio non si legge — limite di richieste senza token, run che non
  riporta job — lo script lo dice e il verdetto resta rosso (uscita 1):
  l'assenza di spiegazione non diventa mai una consegna valida.

## 0.133.6 — 2026-10-20

**La versione online si controlla da sé, non a occhio**

- Il piè di pagina del login dichiara la versione anche in un attributo
  (`data-versione`): è la stessa che si legge a schermo, ma ora è leggibile
  senza aprire il browser.
- Su `main`, quando i deployment e la CI sono verdi, `npm run consegna` apre il
  sito di produzione, legge quella versione e la confronta con `APP_VERSION`
  del commit appena pushato: un deployment «Ready» non garantisce che l’alias
  serva già il commit giusto, quindi senza questo passo la verifica restava
  incompleta.
- Se l’alias mostra ancora la release precedente lo script lo dice e continua
  ad attendere fino al limite (la propagazione può richiedere qualche
  secondo); se il sito è protetto (401) o non risponde, la consegna resta
  valida e il limite viene dichiarato invece di bloccare il lavoro.
- Le tre versioni di riferimento (`package.json`, `APP_VERSION`, `CHANGELOG`)
  si leggono dal commit consegnato, non dal worktree: così il confronto vale
  anche per un commit che non è più `HEAD`.
- Il dominio proprio si indica con `--dominio=` o `CONSEGNA_DOMINIO`; per
  difetto si usa l’alias di produzione Vercel del primo progetto dichiarato.

## 0.133.5 — 2026-10-20

**Titoli di credito: la dipendenza a cui indirizzare la comunicazione**

- Accanto alla procedura di recupero c’è il campo **Dipendenza**: l’ufficio
  (sede, ufficio recupero crediti, ragioneria) a cui va indirizzata la
  comunicazione con cui si chiede all’azienda il pagamento del debito. La
  procedura dice come si incassa, la dipendenza a chi si scrive: senza il
  secondo la prima non si può eseguire.
- Il campo è nella scheda del codice — accanto all’attività di recupero — e
  nell’editor della sola parte operativa, dove si salvano insieme. Come la
  procedura, non passa dal riscontro sulle fonti: è un recapito, non una fonte
  da verificare, e correggerlo non fa ripartire nessuna ricerca.
- La tabella mostra per ogni codice la dipendenza sotto il numero di passi, e
  segnala «dipendenza da indicare» dove manca: è il caso che rende la
  comunicazione non spedibile, quindi va visto prima di lavorare la partita.
- Colonna `dipendenza` su `titoli_ente`, aggiunta in modo idempotente ai tenant
  esistenti; il testo è normalizzato su una riga (spazi e a capo compattati,
  massimo 200 caratteri) e la configurazione di spazio la esporta e la
  ripristina come le altre.

## 0.133.4 — 2026-10-20

**Titoli di credito: il riscontro sulle fonti non blocca più il salvataggio**

- Salvare un codice scrive la riga subito. La ricerca su Gazzetta Ufficiale,
  Normattiva e sul sito dell’ente parte **dopo** la risposta e chiude la riga
  quando la fonte risponde, anche se chi ha salvato ha già chiuso la pagina:
  prima il pulsante restava fermo su «Riscontro sulle fonti ufficiali in
  corso…» e un minuto di attesa — o un timeout — poteva far perdere il lavoro.
- Finché la fonte non risponde la riga porta lo stato **In verifica**; poi
  diventa Confermato, Da riscontrare o In contrasto. Se la ricerca viene
  interrotta (tempo della funzione esaurito, processo chiuso) la riga lo dice e
  si riprende con «Riprendi», che la esegue dentro la richiesta.
- La tabella ha una colonna **Riscontro sulle fonti** con i due esiti per riga
  e si aggiorna da sola ogni pochi secondi finché c’è qualcosa in verifica:
  l’esito compare dove serve, senza ricaricare la pagina. Un avviso in testa
  elenca i codici in contrasto, e la scheda mostra il passo trovato.
- Cambia una regola, e va detta: un riscontro **in contrasto** non impedisce
  più di salvare. Quando la risposta arriva dopo il salvataggio non c’è più un
  momento in cui bloccare, e non serve: la riga resta salvata e segnalata, con
  la fonte e il passo. Per la stessa ragione sparisce la conferma umana sul
  «da riscontrare» — la riga si salva già con quell’etichetta, e nessun esito
  viene nascosto.
- Le verifiche automatiche sulle fonti hanno un tetto d’uso proprio
  (`AI_RISCONTRI_PER_UTENTE_ORA`, predefinito 60, e
  `AI_RISCONTRI_PER_SPAZIO_GIORNO`, predefinito 600): ferma i cicli, non il
  lavoro di chi sistema l’anagrafica. Superato il tetto la riga resta «da
  riscontrare» e ne dice il motivo.

## 0.133.3 — 2026-10-19

**Titoli di credito: i riscontri archiviati si vedono prima di salvare**

- La scheda del codice mostra lo stato dei due riscontri già archiviati —
  norma e riferimento interno — con esito, motivo, passo trovato, fonte e data
  della verifica. Un «da riscontrare» che si ritrova lì viene da una ricerca
  precedente, non da un errore del salvataggio appena fatto.
- Se non c’è ancora nulla, la scheda lo dice: la ricerca parte al primo
  salvataggio della parte giuridica. La riga in fondo ricorda che quei
  riscontri restano com’erano finché atto, presupposto e riferimento non
  cambiano, così correggere la sola procedura non li tocca.
- Quando un salvataggio ha appena eseguito una ricerca, l’esito mostrato è
  quello nuovo ed è etichettato come tale, per non confonderlo con quello
  archiviato.

## 0.133.2 — 2026-10-19

**Titoli di credito: salvare la procedura non riapre il riscontro**

- Il campo «Attività di recupero» non ha bisogno di riscontro normativo. Il
  salvataggio della scheda riesegue la ricerca sulle fonti solo quando cambia
  davvero una delle voci che la riguardano — atto o flusso, presupposto
  giuridico, riferimento interno. Se cambia soltanto la procedura (o le note)
  si salva e basta: nessuna ricerca, nessuna richiesta di conferma.
- Sparisce il fastidio segnalato: una riga con un riferimento «da
  riscontrare» non chiede più il permesso a ogni salvataggio della procedura.
  L’esito già archiviato resta com’è, e un contrasto già archiviato non
  impedisce di correggere il testo.
- Il pulsante dice quello che fa: «Salva» quando c’è solo testo da salvare,
  «Salva e riscontra» quando cambia la parte giuridica; l’avviso sul minuto di
  attesa compare solo nel secondo caso. La decisione non dipende dal browser:
  il server confronta i dati salvati prima di qualunque chiamata all’AI.

## 0.133.1 — 2026-10-19

**Titoli di credito: il campo della procedura anche nella scheda del codice**

- La colonna «Attività di recupero» e il pulsante «Attività» c’erano, ma chi
  apriva «Modifica» su un codice non trovava dove scrivere i passi: la scheda
  mostrava solo codice, atto e note. Ora contiene la casella **Attività di
  recupero — un passo per riga**, con l’anteprima numerata di come la vedrà
  l’operatore e il contatore dei caratteri; si salva con «Salva e riscontra»
  insieme al resto della riga.
- L’editor rapido «Attività» in tabella resta, per completare più codici di
  seguito senza aprire ogni scheda. Scheda ed editor condividono lo stesso
  componente di anteprima, così la sequenza mostrata è identica.

## 0.133.0 — 2026-10-19

**Titoli di credito: la procedura di recupero accanto al titolo**

- Nei Parametri di Spazio › Titoli di credito dell’ente, ogni codice porta ora
  le **attività necessarie e sufficienti per recuperare il credito**: un passo
  per riga, nell’ordine in cui l’ufficio li esegue (verificare la notifica,
  correggere il conto del lavoratore, controllare la proposta VIG su importo,
  periodo e codice fiscale, contabilizzare). È un testo libero, non un elenco
  chiuso di passi: le procedure degli enti non stanno in uno schema.
- La procedura si salva da sola, con un’azione dedicata: non passa dal
  riscontro sulle fonti ufficiali, che riguarda presupposto, atto e
  riferimento interno, né chiede conferme quando un riscontro è ancora «da
  riscontrare». Scrivere i passi operativi non tocca la parte giuridica.
- L’editor mostra in anteprima l’elenco numerato che vedrà l’operatore, così
  il testo si controlla mentre lo si scrive. La tabella indica per ogni codice
  se la procedura c’è e da quanti passi è fatta.
- Le nuove funzioni pure di `src/lib/titoliEnte/recupero.ts` leggono il testo
  (righe, numerazione «1.»/«1)»/«-», CR di Windows, righe vuote) e sono
  coperte da test, compresa la procedura della diffida indicata dall’ente:
  è l’interfaccia che la fase successiva al triage userà per mostrare i passi
  partita per partita.
- Colonna `attivita_recupero` su `titoli_ente`, aggiunta in modo idempotente;
  la configurazione di spazio la esporta e la ripristina come le altre.

## 0.132.0 — 2026-10-19

**V.E.R.A.: contributi, sanzioni e cartelle dell’Agente su basi distinte**

- Collaudato il lettore sul file V.E.R.A. reale (export «DettaglioRichiesta»,
  fogli «Esito Verifica» e «Dettaglio Verifica»): le sezioni vengono
  riconosciute, la sezione F24 dei versamenti è esclusa, i totali di dettaglio
  coincidono con i «Totale gestione» del file.
- Le righe V.E.R.A. conservano ora il riparto **contributi / sanzioni** e
  l’**ambito** della sezione. Con il solo importo complessivo un’impresa con
  contributi sotto soglia ma cartelle già a ruolo risultava sopra la soglia
  INPS per un debito che non è più dell’Istituto.
- La soglia INPS (art. 25-novies, comma 1, lett. a) usa i contributi della
  sezione, al netto delle sanzioni presunte; la soglia dell’Agente della
  Riscossione (lett. d) usa i crediti delle cartelle, al netto delle partite
  sospese. Le sanzioni restano visibili nella riconciliazione, mai nel test.
- Il totale di sezione non comprende più le partite sospese, come il file
  stesso dichiara nel proprio «Totale gestione».
- Nell’esito del triage due note dichiarano le poste escluse dalla soglia
  INPS e la base effettivamente confrontata.
- Nuova `totaliVera` in `src/lib/debitiEnte/veraImport.ts`, con test sul file
  reale conservato come fixture.
- Le posizioni V.E.R.A. già salvate prima di questa versione vengono
  riclassificate una volta sola al primo avvio: le sezioni riconoscibili come
  cartelle dell’Agente (titolo o voce «ADR») escono dalla base INPS e passano
  alla lett. d). Il riparto contributi/sanzioni di quelle righe resta ignoto
  (si usa l’importo intero) finché il file non viene ricaricato.

## 0.131.0 — 2026-10-19

**Triage: V.E.R.A. obbligatorio e comunicazioni ai colleghi dalle lavorazioni**

- Il file V.E.R.A. diventa presupposto del triage: senza un file riconosciuto e
  leggibile «Conferma e valuta» non parte. Il controllo è ripetuto prima di
  creare l'azienda, non solo disabilitando il pulsante, così un triage senza
  V.E.R.A. non lascia una pratica a metà.
- Nuova tabella di spazio «Lavorazioni per tipo di debito» (Parametri ›
  Lavorazioni): per ogni categoria di debito, la lavorazione da svolgere e il
  collega che la riceve.
- Nell'esito del triage vengono preparate comunicazioni standard, una per
  collega, con oggetto e testo pronti da copiare. Il testo è composto dai dati
  V.E.R.A. (sezione, natura, periodo, importo, stato, trattamento) e dalla
  lavorazione configurata; nessun invio automatico.
- Le posizioni con tipologia senza lavorazione e le sezioni V.E.R.A. non
  mappate sono dichiarate a parte, non attribuite d'ufficio.
- La mappatura delle sezioni V.E.R.A. già configurata viene applicata anche in
  triage, così le righe salvate hanno la categoria quando esiste.
- Nuova logica pura componiComunicazioniVera (src/lib/lavorazioni/comunicazioni.ts)
  con i suoi test; la tabella entra nella configurazione esportabile dello spazio.

## 0.130.0 — 2026-10-19

**Triage: le soglie di segnalazione entrano nell'esito, prima della presa in carico**

- Alla fine della Verifica salute azienda, dopo l'indicatore di attenzione e
  prima di «Procedi con questa azienda», si valutano le soglie dell'art.
  25-novies sui valori appena salvati dal triage (`valutaSoglieAction`). Prima
  quel controllo esisteva solo nella scheda «Soglie di segnalazione», che si
  apre se qualcuno la cerca.
- L'esito distingue quattro situazioni: almeno un parametro oltre soglia,
  nessun superamento, soglie applicabili ma non determinabili per dati
  mancanti, nessuna soglia applicabile (es. forma giuridica non riconosciuta).
  Un superamento resta un fatto anche quando un'altra riga non è calcolabile.
- Il testo non parla di «segnalazione dovuta»: il requisito del ritardo di
  oltre 90 giorni va accertato a parte, e la decisione resta all'ente.
- Il superamento **non** blocca «Procedi»: la decisione resta all'operatore.
  Il collegamento nell'esito apre direttamente la scheda «Soglie di
  segnalazione» (`?scheda=soglie`) invece di lasciarla da cercare.
- Se la valutazione fallisce, il triage resta valido e il motivo è dichiarato
  a schermo, non taciuto.
- Nuova logica pura `riepilogaSoglieTriage` (`src/lib/soglie25novies/triage.ts`)
  con i suoi test.

## 0.69.0 — 2026-08-05 (centoduesima consegna)

**Screening dell'Azienda — release di prova, dal disegno discusso alla prima versione testabile**

Nuovo, esclusivo degli spazi ENTE, a livello di Azienda (non di
Scenario) — prima che arrivi una proposta.

- **Direttrici dell'ente**: nuova sezione in Parametri di Spazio
  (visibile solo per ENTE) — testo libero, es. "Vigilanza documentale,
  Gestione del credito, Contenzioso amministrativo, Contenzioso
  giudiziario". Determina lungo quali aree lo Screening genera le
  domande.
- **Nuova scheda "Screening"** nella pagina di ciascuna Azienda (visibile
  solo per ENTE, accanto ad Anagrafica/XBRL/Indici/Operatori): carichi
  la visura camerale (PDF) — il bilancio XBRL lo riusa da quello già
  configurato nella scheda XBRL, nessun doppio caricamento.
- **Da un solo caricamento, due output**, entrambi generati dall'AI:
  - un **questionario Sì/No** organizzato per sezione (una per
    direttrice), con domande mirate a fatti verificabili nei sistemi
    interni dell'ente per quella specifica azienda — mai giudizi
    generici che un funzionario non potrebbe conoscere senza
    interazione diretta con l'azienda;
  - una **relazione di analisi preliminare**, in prosa, dal punto di
    vista dell'ente creditore — identikit dalla visura, posizione
    economico-patrimoniale dal bilancio, scenario liquidatorio come
    ancoraggio del test di convenienza, eventuali segnali di
    incoerenza, e cosa manca prima di poter valutare una proposta.
- Le risposte al questionario producono un **esito permanente
  sull'azienda** (Solido/Da rafforzare/Critico) — stesso motore di
  punteggio già in uso per la Check List, non un calcolo nuovo.
  Rigenerare lo screening (nuova visura) azzera le risposte precedenti,
  coerente con il fatto che un questionario diverso non deve ereditare
  risposte a domande che potrebbero non esistere più.

**Cosa manca ancora, dichiarato esplicitamente**: l'esito non è ancora
mostrato come etichetta ereditata nella Panoramica/Brogliaccio degli
Scenari (previsto, non incluso in questa prima release di prova) — e il
PDF scaricabile della relazione (oggi solo testo in pagina, coerente col
resto della piattaforma) resta il passo successivo, non affrontato qui.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — nuove rotte confermate esplicitamente nel bundle
(`/aziende/[aziendaId]/screening`, `/parametri/direttrici`).

## 0.70.1 — 2026-08-05 (centosesta consegna)

**Impossibile creare uno scenario in uno spazio ENTE — "Origine della proposta non valida"**

Il primo test reale dello Screening con documenti veri ha funzionato
(relazione e questionario generati correttamente) — il vero bug era
un passo indietro, nella creazione dello scenario stesso.

Quando avevo bloccato il Tipo Proposta a "Ricevuta" per gli spazi ENTE
(punto 8, qualche consegna fa), avevo aggiornato lo stato di default
del **tipo**, ma non quello dell'**origine** — che restava sempre
`'Studio'`, un valore mai valido per "Ricevuta" (le origini ammesse lì
sono solo Ente/Tribunale). Il menu a tendina _mostrava_ "Ente" perché
il browser, quando il valore reale non corrisponde a nessuna opzione
disponibile nella lista, visualizza la prima — ma lo stato interno
restava ancora "Studio", ed era quello inviato al server alla
creazione. Corretto in entrambi i punti dove l'origine viene
inizializzata (all'apertura del form e dopo ogni creazione), coerente
con il tipo di spazio.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.129.0 — 2026-10-05 (Portable 1.2.16)

**Piano del Ricevente: invertito l'ordine dei fattori**, come chiesto da
Ercole («si parte dal piano di impresa»). Il Redigente resta com'è.

1. **Piano dell'azienda sulle manopole, con i colori.** A manopole ferme il
   cruscotto è il piano presentato dall'azienda. Sotto ogni manopola una
   fascia «azienda» dice quanto la voce si discosta dal riferimento di
   settore, con le soglie dell'ente (verde / giallo / rosso). Oltre l'ultimo
   anno dichiarato, ricavi, costi, crediti e fornitori proseguono con la
   crescita di settore.
2. **Variante di sistema** («Sì, affianca il piano di sistema»): il
   riferimento di settore calcolato dal motore si mette sotto i dati
   dell'azienda, riga per riga nella tabella dei risultati. Le manopole
   rettificano entrambe le serie e mostrano due fasce, azienda e sistema.
3. **Piano di rientro nell'arco del piano.** Domande che il piano non dice:
   unica soluzione o rate, quanti mesi, quota subito, sul totale offerto a
   tutti i creditori (non sul solo debito verso l'ente). Se la proposta non
   indica il totale si scrive lì. Se l'ammortamento esce dall'orizzonte, ci
   si ferma e si sceglie: ammortamento adeguato al piano o piano allungato
   (orizzonte ora fino a 10 anni).
4. **Soluzione verde.** Il motore cerca la combinazione di manopole più
   vicina al piano dell'azienda con cui la cassa non va mai sotto zero, le
   rate sono coperte dal flusso di gestione e il patrimonio netto non è
   negativo. Posiziona le manopole e indica, per ogni voce mossa, la
   differenza dal piano dell'azienda e dal piano di sistema, con cassa
   minima, patrimonio netto finale e copertura delle rate dei tre piani. Se il
   verde non si raggiunge entro ±50% per voce, lo dice e mostra i vincoli che
   restano. L'AI scrive la lettura della soluzione (lessico della
   piattaforma) senza spostare numeri.

- La soluzione salvata con la variante entra nella Relazione di chiusura.
- Logica pura in `src/lib/piano/ricevente.ts` e
  `src/lib/piano/riceventeSalvataggio.ts`, con i test; colonne
  `piano_sviluppo.piano_rientro`, `serie_sistema`, `soluzione`.
- Corretto: una rettifica percentuale non moltiplica più le crescite in % degli
  anni estesi (contava due volte).
- Sul Ricevente con il piano dell'azienda il vecchio pulsante «L'AI rettifica
  il piano dell'azienda» lascia il posto al passo 4.

## 0.128.0 — 2026-10-05 (Portable 1.2.15)

**Nuovo triage = nuova istruttoria.** Rifacendo il triage su un'azienda già
nota (stessa P.IVA o codice fiscale) lo screening si presentava già pronto,
con la Check List compilata, e la nuova verifica leggeva dati vecchi. Ora il
lavoro precedente va in archivio e si riparte da zero (scelta di Ercole:
archivio e ripartenza vuota).

- Vanno in archivio e si azzerano: lo screening (relazione, sezioni, fatti
  della visura) e le risposte alla sua Check List, la Check List ministeriale
  dell'azienda, le posizioni debitorie del triage, il V.E.R.A. e i valori della
  scheda Soglie di segnalazione.
- Restano: l'anagrafica dell'azienda e quella presso l'ente, i bilanci XBRL
  (fatti per esercizio), gli scenari già aperti, lo storico delle generazioni.
- Il triage avvisa quando succede. Il lavoro archiviato si consulta in sola
  lettura nello Screening, riquadro «Istruttorie precedenti»
  (`azienda_cicli_archivio`, logica in `src/lib/cicloAzienda.ts` con i suoi
  test). L'archiviazione avviene in una sola transazione.

## 0.127.0 — 2026-10-04 (Portable 1.2.14)

Prime correzioni dalla prova di Ercole sul percorso Ricevente.

- **Analisi Bilancio si apre sugli indici.** Il passo della scheda azienda
  porta direttamente agli indici calcolati dai bilanci caricati; la
  configurazione delle schede XBRL diventa la seconda sotto-scheda.
- **L'elenco dei documenti resta dopo la valutazione.** I file si eliminano
  come prima, ma nome e tipo riconosciuto si conservano
  (`simulazione_ricevente.documenti_esaminati`) e la fase 1 li mostra, con
  «Carica nuovi documenti e rifai la valutazione». Prima la fase 1 tornava
  vuota e dell'elenco restava solo una riga in fondo.
- **Lettura critica dei documenti**: dichiara che non ha una stampa propria e
  che confluisce, in sintesi, nella Relazione di chiusura, l'unico documento
  dell'istruttoria.

## 0.126.2 — 2026-10-04 (Portable 1.2.13)

Scheda **Soglie di segnalazione** dell'azienda: ora dice quale valore usa il
calcolo e da dove viene, dopo la segnalazione di Ercole (campo «Contributi
scaduti e non versati» vuoto con il V.E.R.A. caricato).

- Con il campo vuoto il calcolo usava già il totale del V.E.R.A. caricato
  (partite contabilizzate e da contabilizzare), ma la scheda non lo diceva e
  il campo sembrava un dato mancante. Ora sotto il campo compare «Campo
  vuoto: il calcolo usa … dal V.E.R.A. caricato».
- Le posizioni caricate nel triage prevalgono sul valore scritto a mano: ora
  la scheda lo dichiara («Il valore scritto qui non viene usato: prevale …»).
  Vale per contributi scaduti, contributi dovuti nell'anno precedente, premi
  INAIL, IVA scaduta e volume d'affari.
- Sanzioni presunte: la nota chiarisce che vanno lette nel file V.E.R.A. e
  scritte a mano; la piattaforma non le ricava da sola.
- L'ordine di precedenza (triage, valore della scheda, V.E.R.A.) sta in un
  solo punto, `src/lib/soglie25novies/fonti.ts`, con i suoi test. Il calcolo
  non cambia.

## 0.126.1 — 2026-10-04 (Portable 1.2.12)

Allineamenti emersi scrivendo la guida operativa del Ricevente.

- **Lista di controllo della valutazione**: i suggerimenti indicavano passi
  che nell'istruttoria su una sola pagina non esistono più («Proposta di cram
  down › Scegli file», passo «Posizione Aggiornata» degli scenari). Ora
  rimandano alle fasi della pagina: «Documenti ricevuti», «Posizione contabile
  aggiornata», «Documenti non pervenuti».
- **Utenti**: il permesso del modulo Piano di sviluppo compariva senza nome;
  ora si chiama «Piano di sviluppo».

## 0.126.0 — 2026-10-04 (Portable 1.2.11)

Verifica di sicurezza di server e software, chiesta da Ercole prima di aprire
un sito pubblico con il collegamento all'area riservata. Il modello di fondo
regge (ogni server action verifica il chiamante, nomi di schema validati,
nessun segreto nel repository); queste sono le correzioni.

- **Intestazioni di sicurezza su ogni risposta**, nelle tre edizioni:
  Content-Security-Policy restrittiva (tutto da `'self'`, nessun dominio
  esterno, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS;
  tolto `X-Powered-By`. Provato nel browser: login, istruttoria, piano,
  stampa e caricamento senza alcuna violazione della policy.
- **MFA: limite dei tentativi per identità**, non più solo per challenge.
  Prima chi conosceva la password poteva aprire challenge nuove a volontà, e
  richieste parallele sulla stessa challenge venivano confrontate tutte prima
  che il contatore salisse. Ora ogni verifica prenota il tentativo in modo
  atomico nel database, prima del confronto; dopo 5 errori l'identità è
  bloccata 15 minuti, anche rifacendo il login.
- **MFA: un codice dell'app authenticator vale una volta sola** (si registra
  l'ultimo intervallo accettato).
- **PIN nuovi di 6 cifre.** I PIN già impostati a 4 o 5 cifre restano validi.
- **Sessioni: nel database solo l'impronta SHA-256 del token.** Una copia del
  database o di un backup non contiene sessioni riutilizzabili. Effetto
  dell'aggiornamento: le sessioni aperte si chiudono e serve un nuovo accesso.
- **Logo di stampa**: accettato solo un data URL d'immagine in base64 puro,
  verificato anche alla stampa (un valore costruito ad arte poteva eseguire
  codice nella finestra di stampa).
- **Lettura del piano aziendale da PDF**: il file passato dal browser deve
  appartenere allo spazio del chiamante prima di essere letto o cancellato.
- **Caricamenti**: sessione e dimensione dichiarata verificate prima di
  leggere il corpo della richiesta; un PDF deve cominciare con `%PDF-`; limite
  di 15MB sul file XBRL.
- **Login**: stesso messaggio e stesso tempo di risposta per utenti esistenti
  e non (confronto bcrypt anche per i nomi inesistenti); «utente disabilitato»
  solo dopo la password corretta; la scansione degli spazi per un nome
  sconosciuto non si ripete per 10 minuti; gli errori interni non mostrano più
  il dettaglio tecnico (resta nel log del server).
- Eliminando uno spazio si eliminano anche le credenziali MFA dei suoi utenti.
- Stampa del piano di sviluppo: tutti i testi passano dall'escape HTML.

Test: 915 (nuovi: impronta del token, step TOTP, logo di stampa).

## 0.125.0 — 2026-10-02 (Portable 1.2.10)

Correttivi sul piano di sviluppo, dopo la prova di Ercole sulla demo
(«l'AI non interviene e due schemi che dicono cose diverse non aiutano»).

- **Ricevente: si parte dal piano dell'azienda.** Chi riceve la proposta non
  costruisce un piano suo, mette alla prova quello ricevuto. Con il piano
  dell'azienda caricato, a manopole ferme il cruscotto mostra esattamente
  quel piano (proiettato dallo stato attuale) e ogni manopola lo
  **rettifica** in percentuale, uguale per tutti gli anni: −10 sui ricavi =
  ogni anno il 10% in meno di quanto dichiarato. Le righe che il piano
  dell'azienda non contiene restano sulle manopole ordinarie.
- **Un solo schema.** Per il Ricevente il confronto con il riferimento di
  settore (dove l'azienda è ottimista) sta sopra, il cruscotto sotto: a
  manopole ferme i numeri coincidono con la colonna «azienda» del confronto.
  Sparisce «Copia nella variante azienda», non serve più. Il Redigente resta
  com'era: parte dallo stato attuale e costruisce il proprio piano.
- **L'AI torna a intervenire.** La risposta chiesta all'AI era troppo lunga
  (ogni riga per ogni anno con la motivazione) e si troncava: ora l'AI
  imposta **una manopola per riga** con la motivazione — per il Ricevente
  le rettifiche sul piano dell'azienda — e la piattaforma la estende a tutti
  gli anni.
- **Rate del Ricevente nel piano.** Le rate vengono dalla lettura della
  proposta ricevuta (la posizione dell'ente), non solo dalle righe scritte a
  mano; si calcolano sull'orizzonte massimo, così allungandolo non spariscono.

## 0.124.0 — 2026-10-02 (Portable 1.2.9)

Quarta consegna della rielaborazione del percorso dopo lo screening:
**la lavorazione della proposta (Redigente) è una pagina sola**, specchio
dell'istruttoria del Ricevente. Prima erano nove passi in pagine diverse
(XBRL, Posizione aggiornata, Indici, Check List, Settore, Piano, Brogliaccio,
Proposta, Relazione), con un giro dalla sidebar per ognuno.

- **1. Stato attuale dell'azienda**: cosa c'è e cosa manca (bilanci XBRL,
  posizione aggiornata, Test pratico, Check List Ministeriale), ognuno con il
  pulsante per completarlo; crescita del settore contro quella dell'azienda
  (aggiornata da sola); indici in tabella per periodo.
- **2. La proposta**: inquadramento e righe del piano di rientro.
- **3. Il piano di sviluppo con le manopole**, sulla stessa pagina: quando
  cambiano le righe della proposta il piano rilegge le rate e dice subito se
  reggono.
- **4. Documenti di corredo e Relazione**: l'unico momento in cui si produce
  un documento formale.
- **Il Brogliaccio del Redigente non c'è più.** La sintesi dello scenario la
  compone la piattaforma quando servono i documenti di corredo, aggiornata,
  senza un passo dell'utente; il confronto con lo scenario liquidatorio si
  prepara alla Relazione se manca.
- **Rientro al punto di partenza** anche per bilanci, Check List e Test
  pratico (oltre alla posizione aggiornata): la pagina di servizio mostra «Sei
  qui dalla lavorazione della proposta» e il pulsante per tornare all'altezza
  da cui si era partiti.
- La panoramica dei passi dello scenario non esiste più: lo scenario si apre
  direttamente sulla sua pagina, per entrambi i percorsi.

## 0.123.0 — 2026-10-02 (Portable 1.2.8)

Terza consegna della rielaborazione del percorso dopo lo screening:
**torna il cruscotto, a manopole, sul piano di sviluppo.**

- **Si parte dallo stato attuale.** Il punto di partenza del piano è la
  posizione aggiornata più recente, se è successiva all'ultimo bilancio
  depositato; altrimenti l'ultimo bilancio. Una posizione infrannuale (es. al
  30/06) porta il conto economico a dodici mesi in proporzione; se contiene
  solo lo stato patrimoniale, il conto economico è quello dell'ultimo
  bilancio. Il passato non si modifica.
- **Orizzonte di 3, 4 o 5 anni**, a scelta. Allungandolo, ogni ipotesi
  prosegue con l'ultimo valore.
- **Una manopola per macro-voce** (ricavi, altri ricavi, costi operativi,
  ammortamenti, oneri finanziari, aliquota, crediti clienti, debiti
  fornitori, debiti bancari, investimenti, apporti dei soci), raggruppate per
  Ricavi / Costi / Circolante / Finanza. Ogni manopola vale per tutti gli anni
  del piano. Si gira trascinando, con le frecce o scrivendo il valore; doppio
  clic la riporta a riposo. Il risultato si ricalcola subito: quattro spie
  (EBITDA dell'ultimo anno, cassa minima, copertura minima delle rate,
  patrimonio netto finale) e una tabella dei risultati. L'arco delle manopole
  prende il colore dello stato del piano.
- **L'AI gira le manopole.** Le ipotesi scritte dall'AI si leggono sulle
  manopole (con la media e l'avviso «diversa per anno» quando variano).
- **Niente più celle vuote nel piano dell'AI.** Il modello deve compilare
  tutte le righe e tutti gli anni; le celle che lascia comunque vuote si
  riempiono con «come l'anno prima» e le righe che non tocca risultano
  invariate in modo esplicito.
- La tabella anno per anno resta, chiusa sotto il cruscotto, per ritoccare un
  singolo anno.
- Gli «altri ricavi» seguono lo storico anche quando il valore della
  produzione è inferiore ai ricavi (variazioni negative delle rimanenze): il
  primo anno del piano non salta più rispetto al bilancio.

## 0.122.0 — 2026-10-02 (Portable 1.2.7)

Seconda consegna della rielaborazione del percorso dopo lo screening:
**l'istruttoria della proposta ricevuta è una pagina sola.** Prima erano
sette passi in pagine diverse (Proposta, Situazione Debitoria, Posizione
Aggiornata, Indici, Settore, Brogliaccio, Relazione), con quattro
caricamenti, tre stampe e un giro dalla sidebar per ogni passo.

- **Lo scenario si apre sull'istruttoria.** Per una proposta ricevuta non
  c'è più la panoramica dei passi: si entra direttamente nella pagina, che
  procede in fasi.
- **1 · Documenti ricevuti — un solo caricamento.** Si caricano insieme
  tutti i PDF arrivati dall'azienda. La prima lettura riconosce che cos'è
  ciascuno (proposta, attestazione, piano, situazione contabile, altro;
  correggibile) e dalla situazione contabile ricava i valori della
  Posizione Aggiornata: niente secondo caricamento. Tutti i documenti,
  lettere comprese, entrano nella valutazione.
- **2 · Conferme.** Inquadramento precompilato; valori della posizione
  aggiornata da confermare con un clic; posizione dell'ente ripresa dallo
  screening (V.E.R.A.), da aggiornare solo con un file più recente;
  documenti non pervenuti. I dati ISTAT di settore si aggiornano da soli.
- **3 · Valutazione, a video.** Esito e lettura critica sulla pagina; non
  c'è più la stampa separata dell'«Analisi Proposta». Il confronto con la
  liquidazione si prepara in sottofondo.
- **Indici in tabella**, anche nello scenario: una riga per indice, una
  colonna per periodo, con la Posizione aggiornata e la PFN in fondo. Le
  schede una per indice sono eliminate.
- **Una domanda, poi la chiusura.** «Vuoi mettere alla prova il piano
  dell'azienda prima di chiudere?» (il piano si attiva anche a scenario
  già creato), poi **4 · Chiusura**: la Relazione sulla stessa pagina.
- **Relazione di chiusura rifatta per il Ricevente.** Non ripete lo
  screening né l'elenco degli indici: esito e proposta di intenzione di
  voto; che cosa è cambiato dallo screening (posizione aggiornata contro
  l'ultimo bilancio, indici che cambiano esito, debito verso l'ente);
  credibilità della proposta (lettura critica, settore, piano se messo
  alla prova); confronto con la liquidazione; al massimo cinque
  raccomandazioni.
- **Brogliaccio del Ricevente eliminato.** Il confronto con la
  liquidazione, che dipendeva da lui, si prepara a fine valutazione o alla
  generazione della Relazione. Il Brogliaccio del Redigente resta, per ora.

## 0.121.0 — 2026-10-02 (Portable 1.2.6)

Prima consegna della rielaborazione del percorso dopo lo screening:
correzioni di sostanza della valutazione e della Relazione.

- **Base dell'art. 63 nel riscontro.** La percentuale minima dell'ente si
  misura ora sul capitale — il credito al netto di sanzioni, interessi e
  somme aggiuntive — come le soglie dell'art. 63. Prima si misurava sul
  totale: un'offerta del 100% dei contributi con il 30% delle somme
  aggiuntive risultava «93,8%, non coerente» con un minimo del 100%. La
  lettura dei documenti estrae anche capitale e percentuale sul capitale;
  se il documento non li distingue, il riscontro resta sul totale e lo
  dichiara.
- **Lo strumento con il suo nome.** Relazione e analisi della proposta
  leggono l'inquadramento confermato: niente più «composizione negoziata»
  per una proposta di accordo ex art. 57.
- **La Check List giusta.** Per l'ente il quadro qualitativo della Relazione
  è la Check List dello Screening (direttrici dell'ente), non la Check List
  Ministeriale.
- **Tabelle vere in stampa.** I testi dell'AI (Relazione, analisi della
  proposta, Screening, brogliacci) sono Markdown: in stampa diventano
  titoli, elenchi e tabelle con le colonne numeriche allineate, invece di
  barre verticali, «##» e «**» in chiaro.

## 0.120.2 — 2026-10-02 (Portable 1.2.5)

- **Ritorno al punto di partenza.** Aperta dalla lista di controllo della
  valutazione, la Posizione Aggiornata mostra «← Torna alla valutazione» e,
  al salvataggio, riporta direttamente al passo 4 della Proposta (non in
  cima alla scheda né nei menù), con documenti, prima lettura e scelte già
  al loro posto. La destinazione del ritorno è costruita dal server, mai
  presa dall'indirizzo.

## 0.120.1 — 2026-10-02 (Portable 1.2.4)

- **Posizione Aggiornata anche da PDF.** La situazione contabile infrannuale
  arriva spesso in PDF (situazione patrimoniale, conto economico di periodo,
  elenco creditori), ma il passo accettava solo Excel, CSV e ODS: il
  documento ricevuto non si poteva caricare. Nuovo pulsante «Leggi
  situazione contabile (PDF)»: la piattaforma legge il documento e porta i
  valori e la data di riferimento nel prospetto; ciò che il documento non
  espone resta a zero ed è elencato. Si salva con «Salva» dopo il
  controllo; il file non si conserva. Provenienza registrata «Da documento
  PDF».
- **Dalla lista di controllo al caricamento in un clic.** Nella valutazione
  della proposta, la voce «Posizione contabile aggiornata» porta
  direttamente al passo con «Carica la situazione contabile (anche PDF)».

## 0.120.0 — 2026-10-02 (Portable 1.2.3)

**Proposta ricevuta: prima si legge, poi si sceglie.** L'inquadramento
(strumento, data di deposito, quota degli altri aderenti) stava in testa
alla scheda, prima di qualunque documento: l'istruttore doveva sfogliare i
file, scegliere lo strumento e cercare la quota in un documento che non è
la proposta. Ora il percorso del Ricevente è in quattro passi:

1. **Documenti ricevuti** — si caricano così come li ha mandati l'azienda
   (proposta obbligatoria; asseverazione e piano, o «non pervenuto»).
2. **Prima lettura** — la piattaforma legge i documenti e propone lo
   strumento che sembra scelto, la data di deposito, la quota degli altri
   creditori aderenti (anche dall'attestazione) e il soddisfacimento
   offerto all'ente, ciascuno con il passo citato e il documento da cui
   viene. Ciò che non trova lo dice; non deduce.
3. **Le tue scelte** — l'inquadramento arriva precompilato come proposta,
   segnalata come tale; l'istruttore conferma o corregge e salva. Per una
   proposta ricevuta la quota non si «calcola dalle righe»: si legge.
4. **Valutazione** — parte solo con i documenti caricati e le scelte
   salvate (vincolo anche sul server); strumento, data e quota confermati
   entrano nel contesto dell'analisi. Il confronto con la Situazione
   Debitoria, che è un risultato, ora viene dopo.

I documenti restano disponibili fra la prima lettura e la valutazione (non
vanno ricaricati) e vengono eliminati a valutazione riuscita; se la
valutazione fallisce restano, per riprovare. Una nuova carica sostituisce
la precedente. Il percorso del Redigente non cambia.

## 0.119.0 — 2026-10-02 (Portable 1.2.2)

- **Impresa minore sui tre esercizi.** Il riscontro dell'art. 2, lett. d)
  legge tutti i bilanci caricati, non solo l'ultimo: attivo e ricavi sugli
  ultimi tre esercizi (si confronta il valore più alto, perché il requisito
  deve ricorrere in ciascuno), debiti sull'ultimo. L'avviso «il riscontro
  usa l'ultimo bilancio» compare solo se i bilanci sono meno di tre.
- **Analisi Bilancio › Indici affiancati.** I valori per anno a sinistra, le
  scelte degli indici a destra: niente più scorrimento.
- **Identificativi dell'ente ovunque.** Una volta salvati, matricola,
  posizioni e gli altri parametri dell'ente compaiono in evidenza — con
  P.IVA e C.F. dopo, in secondo piano — nella testata della scheda azienda,
  nella testata degli scenari, nell'elenco aziende (anche nella ricerca) e
  nel cruscotto dello spazio. Ogni stampa fatta dalla scheda azienda o da
  uno scenario riporta sotto il titolo denominazione e identificativi.
- **Salva e ricarica la configurazione dello spazio.** In Parametri di
  Spazio: «Salva la configurazione» scarica un file con tutte le pagine dei
  parametri, le direttrici, titoli e materie dell'ente, le etichette
  dell'Anagrafica Ente, le mappature V.E.R.A., le strutture dei prospetti e
  la stampa con il logo; «Ricarica da file» la sostituisce in una sola
  transazione (tutto o niente), conservando gli id e riallineando le
  sequenze. Aziende, scenari, utenti e licenze non sono nel file. Un file di
  uno spazio di tipo diverso richiede una conferma esplicita; i campi che la
  versione di arrivo non conosce vengono ignorati e dichiarati.

## 0.118.0 — 2026-10-02 (Portable 1.2.1)

Correttivi emersi caricando l'azienda demo ARETUSEA: triage, Screening,
Posizione Ente, Analisi Bilancio.

- **Triage — caricamento manuale solo su richiesta.** Scegliendo «Sì, ho
  dei prospetti» la riga vuota per l'inserimento a mano non compare più; si
  apre solo con «Voglio inserire una posizione a mano».
- **Triage — riepilogo in PDF.** Alla fine della verifica, «Stampa il
  riepilogo del triage (PDF)»: indicazione del triage (accertato e da
  accertare), valori misurati per le soglie, documenti caricati con l'uso
  che se n'è fatto, ciò che è stato letto, perimetro. È il documento da
  consegnare al responsabile.
- **Ritardo oltre 90 giorni.** Lo Screening, i Riscontri normativi e l'IAI
  leggono ora lo stesso dato del triage (`src/lib/soglie25novies/datiAzienda.ts`):
  prima la valutazione delle soglie lo fissava a «non determinabile» e
  ignorava le posizioni del triage. Quando mancano Lista Inadempienze ed
  Elenco Deleghe, il ritardo si misura sui periodi delle partite
  contabilizzate del V.E.R.A. (scadenza il 16 del mese successivo). L'esito
  dell'Elenco denunce si conserva anche quando non manca nulla, così l'IAI
  non segnala più «esito del triage sulle denunce non conservato».
- **V.E.R.A. — versamenti e cartelle sospese.** La «Sezione F24» (pagamenti)
  non è più letta come debito: niente più voci «7699999901» a importo
  ignoto. Una cartella sospesa dal giudice ha l'importo della colonna
  Sospeso ed è esclusa dalle somme, non «importo ignoto». Senza Situazione
  Debitoria caricata lo Screening non scrive più «contabilizzato 0 vs VERA»
  e non definisce il debito «non contabilizzato».
- **V.E.R.A. — materia e categoria.** Nuova colonna «Materia»: la riga
  «TS 27 flusso Uniemens non versato» si aggancia alla materia dell'ente
  (Flussi Uniemens) dal codice di partita, attraverso titoli e codici
  indicativi; senza codice si propone per descrizione (segnata con «?»). La
  categoria di calcolo resta quella del titolo di sezione: se la mappatura
  è fatta dopo il triage si applica anche alle righe già caricate, e finché
  manca la cella dice «titolo di sezione da mappare» invece di «Non
  classificato».
- **Composizione negoziata.** Non è una procedura concorsuale: dalla visura
  finisce fra gli atti rilevanti e non fa più scattare il vincolo IAI
  «procedura concorsuale pendente» (vale anche per gli screening già fatti).
- **Parametri dell'ente prima dello Screening.** Il vincolo ora è anche
  sul server: lo Screening non si elabora senza almeno un parametro
  dell'ente salvato. Il triage, in uno spazio ENTE, non genera più lo
  screening: conserva la visura e porta a Posizione Ente › Anagrafica. Al
  primo salvataggio dei parametri parte da sola la prima elaborazione, con
  avanzamento visibile. Nella scheda Screening, se la prima elaborazione è
  automatica, si avvisa che il PDF è già completo e si chiede «Vuoi
  rilanciare l'elaborazione dello screening? Sì / No»: No porta all'inizio
  dello screening, Sì riapre la scelta fra aggiornare i documenti o tenere
  quelli che ci sono. Spazi non ENTE invariati.
- **Identificativi dell'ente.** Matricola, posizioni e gli altri parametri
  salvati compaiono nella scheda Screening, nella copertina del PDF,
  nell'allegato «Riferimenti e metodo» e nel contesto passato all'AI.
- **Visura conservata.** La visura trattenuta resta come documento
  dell'azienda anche dopo lo screening riuscito; una visura nuova
  sostituisce la precedente, che viene eliminata.
- **Analisi Bilancio › Indici — i calcoli.** Sopra le scelte, la tabella dei
  valori di ogni indice abilitato per ciascun bilancio caricato, con soglia
  ed esito. Nello scenario gli stessi indici restano ricalcolati anche sulla
  Posizione Aggiornata.
- **Stampa.** Niente più pagine bianche: si protegge la riga, non la tabella
  intera, i titoli restano attaccati al loro contenuto, l'intestazione delle
  tabelle si ripete e la copertina dello Screening è più compatta.

## 0.117.0 — 2026-10-01 (Portable 1.2.0)

Riallineamento delle due linee di lavoro. Dalla 0.109.112 (24/09) il codice
era proseguito su due strade: nel repository le versioni 0.110.0–0.116.4
(sicurezza e permessi, edizione on-premise, portable in rete locale,
SheetJS, accesso con nome utente) e, nella sessione di sviluppo con
Ercole, le versioni 0.109.113–0.109.118 (valutazione della proposta
ricevuta, import del bilancino, piano dell'azienda con i semafori, AI sul
piano, eliminazione della simulazione a levette). Questa versione le unisce:
contiene tutto il contenuto di entrambe, descritto nelle voci qui sotto.

- Le azioni nuove della linea 0.109.113–118 passano dalla guardia centrale
  di autorizzazione (`src/lib/autorizzazione.ts`), come tutte le altre.
- Il riscontro con i parametri dell'ente, spostato in
  `src/lib/proposta/ricevibilita.ts`, distingue ancora «proposta non ancora
  analizzata» da «estrazione non riuscita».
- `simulazioneRedigente.ts` (che nel repository aveva ricevuto le guardie)
  resta eliminato con la vecchia simulazione.
- Portable 1.2.0: comprende il fuso orario UTC della 0.109.114.

## 0.116.4 — 2026-09-30

**Portable: si accede con il nome utente, non con l'email** (Portable 1.1.3)

- `README-PORTABLE.txt` e `config.bat` indicavano come credenziali le email
  (`redigente@locale`), che la pagina di accesso rifiuta con "Credenziali
  non valide": da tempo si accede con il **nome utente** `nome.cognome`
  dell'Admin (di default `admin.redigente` e `admin.ricevente`). Corretti
  entrambi, con la regola per ricavare lo username da nome e cognome.
- La finestra del launcher scrive **ad ogni avvio** gli username effettivi,
  letti dal database. Prima compariva solo al primo avvio una riga con i
  nomi predefiniti, anche quando in `config.bat` erano stati cambiati.
- Il README spiega la **verifica in due passaggi** chiesta al primo accesso
  di ogni Admin (app Authenticator sul telefono, funziona anche offline).

## 0.116.3 — 2026-09-29

**Portable: il launcher spiega perché manca server.js** (Portable 1.1.2)

- Se nella cartella non c'è `server.js`, `Avvia-CCII.bat` lo dice **subito**,
  prima di chiedere la passphrase, mostra la cartella da cui è stato
  avviato e indica la causa più probabile con il rimedio:
  - avviato **dall'interno di un file ZIP** senza estrarlo (Windows copia
    solo il launcher in una cartella temporanea): estrarre tutto l'archivio;
  - pacchetto costruito con una versione **precedente a Portable 1.1.1**
    (`server.js` finito in una sottocartella): ricostruirlo;
  - avviato dai **sorgenti** (`portable\template`): usare `portable-dist`;
  - pacchetto **incompleto** (copia interrotta o antivirus): ricopiarlo.
- I file `.bat` e `.txt` del pacchetto hanno ora le terminazioni di riga di
  Windows: `cmd.exe` legge in modo inaffidabile i `.bat` con le sole
  terminazioni Unix.

## 0.116.2 — 2026-09-29

**Portable: "server.js non trovato" all'avvio** (Portable 1.1.1)

- Il pacchetto portable poteva uscire dalla build senza `server.js` nella
  cartella principale, e il launcher si fermava subito dopo la passphrase
  con "ERRORE: server.js non trovato in questa cartella". Succedeva quando
  sul PC che costruisce il pacchetto c'era un altro `package-lock.json` in
  una cartella superiore (per esempio nella cartella utente): Next.js la
  prendeva come radice del progetto e metteva `server.js` in una
  sottocartella. Ora la radice è fissata nella configurazione (anche per la
  build Docker dell'edizione server).
- `npm run build:portable` si ferma con un messaggio chiaro se `server.js`
  non è dove deve essere, invece di produrre un pacchetto che non parte.
- Nessun intervento sui dati: basta ricostruire il pacchetto e sostituire i
  file del programma, lasciando la cartella `dati`.

## 0.116.1 — 2026-09-29

**Sicurezza: libreria Excel aggiornata**

- **Sostituita la libreria che legge e scrive i file Excel** (SheetJS
  `xlsx`): la versione 0.18.5 pubblicata su npm aveva vulnerabilità note
  (inquinamento del prototipo e blocco su file costruiti ad arte) che non
  verranno mai corrette lì. Ora si usa la build ufficiale 0.20.3 da
  cdn.sheetjs.com, con la stessa interfaccia: nessun cambiamento per gli
  utenti in import ed export di Check List, modello di Check List,
  Proposta, Posizione Aggiornata, Debiti verso l'ente (anche tracciati
  INPS con date), anagrafica titoli e report XBRL. Il pacchetto è
  conservato nel repository (`vendor/`), così l'installazione, la CI e
  l'immagine Docker dell'edizione server non dipendono dalla
  raggiungibilità di cdn.sheetjs.com.
- Nuovo test di andata e ritorno (export → file .xlsx → import) sui
  moduli principali e sulla lettura delle date, così un futuro cambio di
  versione che rompa i file Excel fa fallire la CI.

## 0.116.0 — 2026-09-29

**Sicurezza: password temporanee, tentativi di accesso, costi AI**

- **Password temporanee mai più in chiaro nel database.** Fino a oggi la
  password temporanea di Admin e utenti restava leggibile nel database (e
  nei backup) finché l'utente non la cambiava. Ora si salva solo
  l'indicazione "da cambiare al primo accesso"; la password viene mostrata
  una sola volta a chi la genera, come prima. Le password già salvate
  vengono cancellate automaticamente al primo accesso dopo
  l'aggiornamento, senza cambiare nulla per gli utenti.
- **Limite dei tentativi di accesso per tutti.** Prima valeva solo per il
  Superadmin: ora anche Admin di spazio e utenti vengono bloccati per 15
  minuti dopo 5 password errate. Il conteggio è salvato anche nel database,
  quindi vale su più server e non si azzera con un riavvio.
- **Tetto d'uso dell'estrazione AI dalle visure**: 30 all'ora per utente e
  300 al giorno per spazio (modificabili con `AI_VISURE_PER_UTENTE_ORA` e
  `AI_VISURE_PER_SPAZIO_GIORNO`). Oltre il tetto compare un messaggio e i
  campi si compilano a mano.

Verificato: type-check, lint, test, build cloud; edizione server avviata da
zero: password temporanea non presente nel database, blocco dopo 5
tentativi errati mantenuto dopo il riavvio della piattaforma, accessi
corretti non toccati.

## 0.115.0 — 2026-09-29

**Edizione server on-premise**

- La piattaforma completa (multi-spazio, superadmin, licenze) si può
  installare sul **server dell'ente** con Docker Compose (`server/`):
  PostgreSQL 16, la piattaforma, **HTTPS** con Caddy (certificato della CA
  locale o fornito dall'IT) e **backup giornaliero** del database con
  conservazione configurabile. Script di ripristino che salva prima lo stato
  attuale. Guida: `docs/INSTALLAZIONE-SERVER.md`.
- File caricati salvati su disco (`ARCHIVIO_FILE_DIR`) invece che su Vercel
  Blob; in questo caso il limite dei PDF caricati sale da 4MB a 20MB.
- Connessione al database senza TLS configurabile (`DATABASE_SSL=0`) per
  Postgres nella rete interna; nel cloud nulla cambia.
- Il backup generato dal pannello Superadmin viene salvato anche sul server
  (`BACKUP_DIR`), oltre che scaricato.
- All'avvio dell'edizione server le tabelle di sistema vengono create su un
  database nuovo, attendendo che Postgres sia pronto.
- CI: la costruzione dell'immagine Docker viene verificata a ogni modifica.

Verificato: type-check, lint, test, build cloud; stack Docker avviato da zero:
primo accesso Superadmin con PIN, creazione licenza e spazio, primo accesso
dell'Admin di spazio (MFA e cambio password), 14 pagine senza errori, cookie
`Secure`, PDF caricato nella cartella del server, backup dal pannello e
pianificato, ripristino da backup, certificato HTTPS verificato con la CA
locale.

## 0.114.0 — 2026-09-29

**Edizione portable in rete locale** (Portable 1.1.0)

- Nuova modalità **rete locale** dell'edizione portable: un PC fa da server e
  gli altri PC dell'ufficio usano la piattaforma dal browser, in **HTTPS**.
  Si attiva con `PORTABLE_LAN=1` in `config.bat`; all'avvio sono mostrati gli
  indirizzi da aprire. Il server interno resta su 127.0.0.1; un proxy HTTPS
  (`lan-https.mjs`) espone solo la porta cifrata (predefinita 4443), con
  certificato autofirmato creato al primo avvio o fornito dall'IT
  (`dati\tls\cert.pem` + `key.pem`). Il launcher prova ad aprire la porta
  nel firewall di Windows (reti private e di dominio).
- Cookie di sessione `Secure` anche nella portable quando è in HTTPS.
- Funzioni AI e dati ISTAT: senza internet, con chiave API assente o non
  valida, o con servizio sovraccarico compare un messaggio chiaro invece di
  un errore tecnico; il resto della piattaforma funziona normalmente.
- README della portable: istruzioni per l'uso in rete locale.

Verificato: type-check, lint, test (815), build cloud e portable; portable in
modalità rete locale provata dall'indirizzo di rete della macchina: due
utenti contemporanei (54 pagine), Operatore con cookie Secure e chiusura
della sessione al cambio password; porta interna non raggiungibile dalla
rete, HTTP semplice rifiutato.

## 0.113.0 — 2026-09-28

**Correzioni emerse dai test e pulizia**

- **Parametri → Ricevibilità: il salvataggio di un limite non funzionava
  mai** (errore del database per un parametro sbagliato nella query). Ora
  salva, con test su database reale.
- **Import Excel dei debiti**: gli importi illeggibili ('n.d.', vuoti,
  testo) scartano la riga invece di importarla a 0; letti i negativi tra
  parentesi e i formati '1,234.56'; righe di totale riconosciute in
  qualunque colonna; colonna "versato" vuota lasciata vuota; suggerimenti
  di colonna corretti ('Importo versato', 'Data versamento', 'Annotazioni').
- **Saldo di una riga di debito mai negativo** (versato oltre il dovuto non
  riduce più i totali): tabella, export Excel, screening, fascicolo.
- **Check List**: i pesi delle direttrici si ripartiscono sempre su 100
  (prima potevano sommare 25 o 75 quando l'AI generava meno sezioni); id di
  domanda duplicati o vuoti rifiutati con messaggio preciso.
- Ricevibilità: il messaggio indica la soglia trovata tramite alias (verdetto
  invariato). Ranghi legali sconosciuti in fondo all'elenco.
- Errori sporadici "già esistente" / "chiave duplicata" all'apertura
  contemporanea di più pagine (creazione tabelle) eliminati; tabella della
  simulazione creata prima della lettura.
- Sicurezza: titolo e sottotitolo delle finestre di stampa escapati (la
  ragione sociale poteva iniettare HTML); dopo un cambio o una rigenerazione
  della password, o la disattivazione di un utente, le sessioni aperte si
  chiudono; segreto TOTP con caratteri non validi rifiutato.
- Pulizia: rimossi file e 10 server action mai usati, lo script db:seed
  rotto; knip configurato per Next.js.

## 0.112.0 — 2026-09-28

**Dipendenze: vulnerabilità corrette e pacchetti inutilizzati rimossi**

- `jspdf` 2.5 → 4.2 e `jspdf-autotable` 3.8 → 5.0: eliminata la
  vulnerabilità critica (tramite dompurify) nella generazione dei PDF. Nessuna
  modifica al codice; nuovo test che genera davvero il PDF della Proposta, e
  verificato il download "Genera documento (PDF) da inviare" nel browser.
- `postcss` → 8.5.28 (vulnerabilità alta).
- Rimossi 11 pacchetti mai usati: `openai`, `@google/genai`, `jose`,
  `@vercel/postgres` (deprecato), `@dhiwise/component-tagger`,
  `@heroicons/react`, `react-hook-form`, `@tailwindcss/forms`,
  `@tailwindcss/typography`, `tailwindcss-animate`, `@netlify/plugin-nextjs`.
- Resta da aggiornare `xlsx` (vulnerabilità alta, nessuna correzione su npm):
  la versione corretta è pubblicata solo su cdn.sheetjs.com.

## 0.111.0 — 2026-09-27

**Sicurezza: permessi degli Operatori applicati anche sul server**

Finora i permessi per modulo (Nessun accesso / Sola lettura / Lettura e
scrittura) e le aziende assegnate valevano solo per ciò che la sidebar e le
pagine mostravano: chiamando direttamente le azioni, un Operatore poteva
scrivere dove aveva la sola lettura e vedere aziende non sue.

- Un Operatore legge e modifica solo le aziende assegnate (e i loro scenari,
  debiti, righe di proposta, posizioni aggiornate, bilanci XBRL); gli elenchi
  mostrano solo quelle.
- Le scritture richiedono "Lettura e scrittura" sul modulo della pagina: ad
  esempio con la Proposta in sola lettura non si aggiungono né modificano
  righe (messaggio chiaro). Aprire una pagina non richiede mai la scrittura.
- Le funzioni delle pagine di gestione (parametri, utenti, aziende, verifica
  salute) sono riservate all'Admin di Spazio anche in lettura; modificare o
  eliminare un tracciato di importazione (tocca i debiti di tutte le
  aziende) è riservato all'Admin.
- File caricati: il nome porta lo spazio che li carica e le azioni
  rifiutano file di altri spazi; nella portable nessun accesso a file fuori
  dalla cartella dei documenti.
- Sblocco scenario: nello storico l'autore è preso dalla sessione, non dal
  browser.

Verificato: type-check, lint, test (20 sulla guardia), build cloud e
portable; nella portable Admin dei due spazi (54 pagine) e un Operatore
creato da interfaccia con i permessi di default (cambio password al primo
accesso, 13 e 15 pagine) senza alcun blocco improprio; le pagine di
gestione lo rimandano alla dashboard.

## 0.110.0 — 2026-09-27

**Sicurezza: ogni azione verifica chi la chiama**

Correzione delle falle critiche emerse dall'audit di sicurezza. Le server
action sono endpoint pubblici: fino a oggi quasi nessuna verificava la
sessione, per cui bastava conoscerne l'identificativo (presente nel codice
scaricato dal browser) per leggere o modificare i dati di qualunque spazio,
entrare come amministratore o azzerare il database.

- Nuovo modulo unico `src/lib/autorizzazione.ts`: l'identità arriva solo
  dalla sessione; lo spazio passato dal browser è accettato solo se coincide
  con quello dell'utente (il Superadmin opera su tutti).
- Guardia su tutte le 251 azioni non pubbliche; le funzioni di gestione
  (parametri, utenti, permessi, configurazioni) sono riservate all'Admin di
  Spazio; licenze, spazi, backup, ripristino, dump e azzeramento al
  Superadmin. Le route API richiedono la sessione.
- Modalità salvagente: il cookie di ispezione contiene solo l'id dello spazio
  e vale solo con una sessione Superadmin attiva.
- La console `/superadmin` si apre solo al Superadmin.
- MFA: l'avvio della verifica non è più invocabile dall'esterno; al quinto
  codice o PIN errato bisogna rifare il login.
- Un utente disabilitato perde subito l'accesso anche con sessione aperta.
- Aggiornati `next` (15.5.26) e `drizzle-orm` (0.45) per vulnerabilità note.
- Nuovo controllo `npm run check:autorizzazione` (in type-check e CI): fallisce
  se un'azione nuova non verifica il chiamante.

Verificato: type-check, lint, test (inclusi 14 nuovi sulla guardia), build
cloud e portable; login e navigazione di tutte le pagine dei due spazi
dell'edizione portable.

## 0.109.118 — 2026-10-01

Chiusura del Piano di sviluppo: Brogliaccio e Relazione leggono il nuovo
piano, la vecchia simulazione a levette è eliminata.

- Nuova sintesi unica del piano per i testi (`sintesiPianoScenarioAction`),
  per entrambi i lati, con gli stessi calcoli che l'operatore vede nel passo
  «Piano di sviluppo»: esito e vincoli della variante «base», riferimento
  di settore, autoverifica (Redigente) o confronto con il piano
  dell'azienda (Ricevente), variante «elaborazione-ai» se presente, rate
  della proposta.
- **Brogliaccio Redigente**: il paragrafo «Simulazione» (che leggeva ancora
  la vecchia simulazione, non più compilabile dalla 0.109.113) diventa
  «Piano di sviluppo».
- **Brogliaccio Ricevente**: se il flag dello scenario è acceso, il livello
  3 riporta anche il piano e il confronto con il piano dell'azienda.
- **Relazione del Redigente**: le raccomandazioni operative si basano sui
  vincoli del piano e sulle ipotesi da documentare segnalate
  dall'autoverifica, da riportare fedelmente; non più sulle leve della
  vecchia simulazione.
- Dati di settore letti una volta sola: chi li ha già (Brogliaccio) li passa
  alla sintesi.
- Eliminati `lib/simulazione/*`, `actions/simulazioneRedigente.ts`,
  `SimulazioneRedigenteScenario.tsx` (non più montato) e le tabelle
  `simulazione_scenario` e `simulazione_redigente` (eliminate
  all'avvio). Restano `simulazione_ricevente` (analisi dei documenti del
  Ricevente, altra cosa) e il nome della route `simulazione`.
- Test: 451 (43 erano della vecchia simulazione).

## 0.109.117 — 2026-10-01

Valutazione della proposta, quarto passo: il terzo livello dell'AI sul piano
di sviluppo, per Ricevente e Redigente, e l'autoverifica con i semafori per
il Redigente.

- Nel passo «Piano di sviluppo», pulsante «Elabora le ipotesi con l'AI»
  (entrambi i lati). L'AI scrive solo le ipotesi d'ingresso, cella per
  cella, ciascuna con una motivazione di una frase che richiama il dato da
  cui viene; i risultati (EBITDA, utile, cassa, copertura delle rate) li
  calcola il motore della piattaforma. Il risultato si salva come variante
  «elaborazione-ai»: le varianti dell'operatore restano come sono.
  - Ricevente: parte dal piano dell'azienda e lo riconduce al riferimento
    di settore e allo storico dove l'azienda è più ottimista.
  - Redigente: cerca un piano che generi la cassa per le rate della
    proposta, dicendo su quali leve agisce; se non è possibile con ipotesi
    plausibili, lo dice nella sintesi.
- Velocità: una sola chiamata all'AI, con i dati già caricati nella pagina
  (nessuna nuova lettura dal database); risposta breve in JSON, validata
  senza seconde chiamate: righe, tipi e intervalli fuori regola si
  scartano e si elencano nelle note della variante. Le motivazioni passano
  dal lessico (sostituzioni deterministiche dei termini non ammessi).
- Le motivazioni si leggono sotto ogni cella e nella stampa del piano;
  modificando una cella a mano, la motivazione dell'AI su quella cella
  sparisce (non è più l'ipotesi dell'AI).
- **Autoverifica del Redigente**: lo stesso riquadro dei semafori confronta
  la variante sullo schermo con il piano automatico di settore, voce per
  voce e anno per anno, prima del deposito.
- Soglie dei semafori in Parametri di Spazio per entrambi i tipi di
  spazio («Confronto con il piano di settore»).

## 0.109.116 — 2026-10-01

Valutazione della proposta ricevuta, terzo passo: il piano dell'azienda a
confronto con il piano automatico di settore, con i semafori.

- Nel passo «Piano di sviluppo» dello scenario ricevuto (solo se il flag
  dello scenario lo attiva: resta l'ultima attività) compare il riquadro
  «Confronto con il piano dell'azienda».
- **Piano automatico** (il riferimento): ricavi che crescono come il
  settore (tasso annuo composto della serie ISTAT del gruppo ATECO; se
  manca, come l'azienda negli ultimi bilanci; se manca anche quella,
  invariati), margini costanti, crediti e fornitori proporzionali ai
  ricavi, investimenti pari agli ammortamenti. Tasso limitato a ±20%.
- **Piano dell'azienda** da Excel in qualsiasi formato (voci in righe,
  anni in colonne, unità in euro, migliaia o milioni riconosciuta
  dall'intestazione; più voci sulla stessa riga si sommano; le voci
  calcolate come EBITDA e utile non si importano) oppure da **PDF letto
  dall'AI**, con la fonte di ogni riga. In entrambi i casi la tabella
  normalizzata si controlla e si corregge prima del salvataggio, con
  conferma. L'abbinamento delle voci resta memorizzato per azienda.
  «Modello Excel» per chi vuole compilare direttamente.
- Il piano dell'azienda passa nello **stesso motore** del piano
  automatico: si confrontano grandezze calcolate allo stesso modo (ricavi,
  valore della produzione, costi, EBITDA, oneri finanziari, risultato,
  flusso di gestione, crediti, fornitori, cassa).
- **Semafori per direzione**: lo scostamento prudente è sempre verde;
  quello favorevole all'azienda è verde fino al 10%, giallo fino al 25%,
  rosso oltre. Soglie dell'ente in Parametri di Spazio › «Confronto con il
  piano dell'azienda». Anni e righe che l'azienda non indica: «non
  confrontabile», mai verdi per difetto.
- Sintesi delle voci da approfondire, vincoli che scattano con le ipotesi
  dell'azienda, stampa del confronto, «Copia nella variante azienda» per
  mettere alla prova le ipotesi nel piano.
- Il flag alla creazione dello scenario ricevuto si chiama ora «Attiva
  l'analisi del piano aziendale» e descrive il nuovo passo (il vecchio
  testo parlava ancora delle «levette»).

## 0.109.115 — 2026-09-30

Valutazione della proposta ricevuta, secondo passo: import del bilancino in
qualsiasi formato nei dati attualizzati (Posizione Aggiornata).

- Nuovo pulsante «Importa bilancino (qualsiasi formato)»: .xlsx, .xls,
  .ods, .csv. Il file resta nel browser; al server arrivano solo le
  macro-voci, il nome del file e la sua impronta.
- Colonne riconosciute da sole (riga di intestazione, codice, descrizione,
  Dare e Avere oppure saldo), tutte correggibili. Quattro modi di leggere
  gli importi: Dare/Avere separati, saldo con segno (positivo = dare o
  positivo = avere), importi senza segno. Numeri in formato italiano,
  anglosassone, tra parentesi o con suffisso D/A.
- Ogni conto riceve una categoria proposta dalla descrizione (30
  categorie, compresi i rettificativi e i conti «a doppia natura»: banca,
  Erario, enti previdenziali cambiano lato secondo il saldo). Totali e
  risultato del periodo si escludono per evitare doppi conteggi. Filtro «Da
  controllare» per i conti senza proposta o con proposta incerta.
- Riepilogo nelle macro-voci del prospetto e **controllo di quadratura**:
  attivo = passivo + netto, compreso il risultato del periodo. Se non
  quadra lo dice, con la differenza e i conti senza categoria.
- Conferma in finestra dell'applicativo prima di portare i valori nel
  prospetto; poi resta il «Salva» del prospetto (doppia conferma).
- **Tracciato memorizzato** per azienda e formato del file: al caricamento
  successivo colonne e classificazione si riprendono e restano da
  controllare solo i conti nuovi. Stesso formato su un'altra azienda:
  si riprendono solo le colonne.
- Data di riferimento proposta dal titolo del foglio o dal nome del file.
- Provenienza registrata: il caricamento salvato porta «Da bilancino» e il
  collegamento al documento d'origine (impronta SHA-256), come Situazione
  debitoria e V.E.R.A. per il fascicolo di evidenza.
- Il vecchio «Importa compilato» sul nostro modello resta.

## 0.109.114 — 2026-09-30

Valutazione della proposta ricevuta, primo passo: lista di controllo e avvio.

- Nel passo Proposta (percorso Ricevente), sopra il pulsante compare la
  lista «Prima di avviare la valutazione»: proposta di cram down scelta;
  asseverazione e piano aziendale caricati oppure dichiarati «Non
  pervenuto»; almeno una posizione aggiornata caricata oppure dichiarata
  non pervenuta; dati ISTAT di settore aggiornati da non più di 30 giorni,
  con il pulsante «Aggiorna ora» direttamente nella lista.
- La voce «Analisi del piano di sviluppo» è solo informativa: dice se il
  flag dello scenario la attiva e ricorda che è l'ultima attività, dopo la
  valutazione. Non blocca mai l'avvio.
- Ogni voce mancante indica dove si trova nell'applicativo.
- Il pulsante «Analizza» diventa «Avvia la valutazione» ed è attivo solo a
  lista completa.
- Le dichiarazioni «non pervenuto» restano salvate sullo scenario (nuova
  colonna `dichiarazioni` di `simulazione_ricevente`).
- Una riga con le sole dichiarazioni non viene più letta come «estrazione
  dell'importo fallita».
- Nel riquadro «Confronto con la Situazione Debitoria dell'Ente», prima
  di qualsiasi analisi, il messaggio diceva «L'analisi è stata fatta, ma
  non ha trovato un importo chiaro». Ora distingue «non ancora analizzata»
  da «estrazione non riuscita».
- **Portable, accesso impossibile su un PC con fuso italiano**: PGlite
  scrive le date in UTC ma rilegge le colonne TIMESTAMP come ora locale, e
  fissa all'avvio un fuso a scarto fisso senza ora legale. La sfida MFA
  risultava scaduta appena creata e il login tornava alla schermata
  iniziale senza messaggi. Riprodotto in sandbox con fuso Europe/Rome.
  Ora il server portable lavora in UTC (in `portableDb.ts` e in
  `Avvia-CCII.bat`), e la sessione del database è sempre in UTC. Le date
  si mostrano nel fuso del browser.

## 0.109.113 — 2026-09-25

**Piano di sviluppo sulle macro-voci del bilancio: sostituisce la simulazione a leve**

Decisioni di Ercole: (1) niente dettaglio del personale per categoria —
lavoriamo su medie e la scelta fra due operai e un quadro e' qualitativa: la
leva agisce sul cumulato, dentro i costi della produzione; (2) il modello si
costruisce sulle macro-voci gia' lette dal parser XBRL, cosi' ogni ipotesi ha
di fronte il dato storico; (3) orizzonte fino a cinque anni, per scenario;
(4) stesso modello per Redigente e Ricevente; (5) la simulazione a leve va
cestinata.

- **Motore puro** `lib/piano/piano.ts`: righe di ipotesi (ricavi, altri
  ricavi, costi operativi senza ammortamenti, ammortamenti, oneri finanziari,
  aliquota d'imposta, investimenti, crediti verso clienti, debiti verso
  fornitori, debiti verso banche, apporti dei soci), ciascuna per anno in %
  sull'anno prima o in valore assoluto; righe derivate (valore della
  produzione, EBITDA, EBIT, imposte, risultato, flussi di cassa, disponibilita',
  patrimonio netto, debiti previdenziali al netto delle rate, totali).
  **Rate del piano di rientro dalla proposta**, ente separato dagli altri
  creditori, distribuite per anno sui mesi delle rate. Copertura delle rate =
  flusso di gestione / (rate + rimborsi bancari). Vincoli: cassa negativa,
  rate non coperte, patrimonio netto negativo o sotto il capitale, perdita.
  Sintesi in due righe. Deterministico.
- **Tabella** `PianoSviluppoScenario.tsx` (scheda «Piano di sviluppo», ex
  Simulazione, stesso indirizzo): colonne dello storico (fino a tre bilanci) e
  degli anni del piano; celle di ipotesi con alternanza % / €; righe derivate
  in grassetto; copertura delle rate in rosso sotto 1; esito e vincoli; note
  sulle ipotesi; **varianti** (base + copie per «giocare con gli scenari»);
  stampa del piano.
- Tabella `piano_sviluppo` (scenario, variante, orizzonte, ipotesi, note).
- La vecchia simulazione (leve, categorie di personale, tre scenari) non e'
  piu' raggiungibile dall'interfaccia. I suoi file e le sue tabelle restano
  nel repository finche' il Brogliaccio e l'analisi della proposta, che oggi
  li leggono, non passano al piano: prossima tappa.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (avviso «serve un bilancio XBRL»
sullo scenario demo; il motore e' coperto dai test con il caso DEO GRIFO).

## 0.109.112 — 2026-09-24

**Impaginazione della stampa riequilibrata**

Ercole: «dobbiamo trovare un equilibrio nell'impaginazione». Dall'anteprima:
intestazione compressa, logo minuscolo, pie' dell'ente attaccato al contenuto,
mezza pagina vuota.

- In stampa la **testata dell'ente si ripete su ogni pagina** e il **pie'
  dell'ente sta in fondo alla pagina** (posizione fissa; il corpo riserva lo
  spazio). A schermo, nell'anteprima della finestra, restano nel flusso.
- Logo fino a 72 px di altezza e 220 px di larghezza; intestazione a 13 px
  con interlinea; pie' centrato.
- Tipografia di base: corpo 13 px, interlinea 1,55, titolo 20 px, celle con
  piu' aria; titoli e righe di tabella non si spezzano fra due pagine.
- I margini di @page restano quelli dell'ente.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable. L'effetto va giudicato in cloud con «Anteprima di stampa».

## 0.109.111 — 2026-09-24

**Parametri di stampa: margini, intestazione, pie' di pagina e logo dell'ente**

Ercole: per non mettere mano al codice ogni volta. Parametri di Spazio ›
Stampa (`ParametriStampaManager.tsx`, tabella `parametri_stampa`):

- margini in millimetri (5-40) applicati con `@page`;
- intestazione su piu' righe e pie' di pagina dell'ente;
- logo (PNG, JPEG, SVG, WEBP, fino a 300 KB), conservato come data URL, in
  testa accanto all'intestazione;
- «Anteprima di stampa» per vedere l'effetto senza un documento.
  I parametri si caricano una volta per spazio (`ParametriStampaLoader` nel
  layout) e valgono per ogni stampa: Screening, relazioni, riscontri,
  prospetti, note. Il piede tecnico con versione e impronta resta, dopo il pie'
  di pagina dell'ente.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (salvataggio dei parametri con
logo; anteprima con intestazione, logo e pie' di pagina).

## 0.109.110 — 2026-09-24

**Mai piu' bianco su bianco: regola globale**

Rilievo ricorrente di Ercole (da ultimo nella pagina dei parametri
dell'IAI). Il corpo dell'applicativo e' scuro con testo bianco: ogni
riquadro chiaro che non dichiara il proprio colore del testo lo eredita
bianco. Regola in `globals.css` con `:where()` (specificita' zero, le
classi `text-*` di Tailwind vincono comunque): dentro `.bg-white`,
`.bg-slate-50/100`, `.bg-blue-50`, `.bg-amber-50`, `.bg-emerald-50`,
`.bg-red-50` il testo e' slate-900, compresi input, select e textarea.
Vale per tutto l'applicativo, anche per i riquadri futuri.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (colore calcolato del testo nella
pagina dei parametri: scuro).

## 0.109.109 — 2026-09-24

**Quattro interventi dalla valutazione giuridica dell'analisi comparativa di Libra**

Claude, come giurista, ha valutato l'analisi comparativa di Libra fra le
versioni 0.109.106 e 0.109.108: corretta nell'impianto; due errori (art. 118
l.fall. al posto degli artt. 185-186; il rilievo REV-003 «eliminato con
riscrittura» nella 106, dove in realta' il controllo non esisteva); due punti
da riscontrare (art. 23 c. 2-bis; responsabilita' dell'amministratore, che e'
livello 4). Ercole ha confermato i quattro interventi:

1. **Riconciliazione dell'importo dell'art. 25-novies** (motore delle soglie,
   riga INPS con lavoratori): il motivo dice quale importo e' stato confrontato
   (contributi scaduti dai valori per le soglie, al netto di sanzioni e
   interessi che non concorrono alla soglia) e come si rapporta
   all'esposizione V.E.R.A. quantificata, con le sanzioni presunte; se i due
   importi non coincidono, lo dice e chiede la riconciliazione.
2. **Formula condizionata sugli strumenti** nel punto 6 della relazione di
   Screening, riportata fedelmente dal prompt: composizione negoziata (art.
   23 c. 2-bis: solo tributi e carichi dell'Agente, non contributi — dal
   registro), accordo di ristrutturazione (art. 63, convenienza/trattamento
   non deteriore), concordato (art. 88); concordato anteriore al 15/07/2022 →
   legge fallimentare (artt. 185-186) per l'art. 390 CCII.
3. **Avviso della visura**: artt. 185 e 186 l.fall. accanto all'art. 390 CCII.
4. **Patrimonio netto negativo**: rilevano gli artt. 2485 e 2486 c.c. e, in
   composizione negoziata, l'art. 20 CCII; «norme che rilevano, non conclusioni
   su alcun soggetto».

Registro delle fonti: tre voci nuove con stato «da verificare», in attesa del
riscontro di Ercole (`CCII-20`, `CC-2485-2486`, `LF-185-186`); il revisore le
segnala nei testi finche' restano tali. L'estrazione delle citazioni
riconosce ora «art. 186 l.fall.» / «legge fallimentare».

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable.

## 0.109.108 — 2026-09-24

**Cinque correttivi dall'analisi di Libra sulla Relazione di Screening con copertina (DEO GRIFO)**

Giudizio di Libra: impianto corretto (pre-istruttoria interna, nessun
accertamento, IAI dichiarato come non probatorio). Cinque precisazioni,
tutte accolte:

1. **IAI**: la dichiarazione dice ora che l'indice rileva soltanto come
   criterio di priorita' del fascicolo, senza valore probatorio autonomo
   (art. 3 CCII impone la rilevazione tempestiva, non attribuisce prova a un
   punteggio), e che i vincoli di non compensabilita' sono regole
   metodologiche interne, non presunzioni normative.
2. **Art. 25-novies, imprese con lavoratori**: con partite V.E.R.A. a importo
   non noto, «sotto soglia» vale solo sui dati quantificati e l'esito diventa
   «non determinabile» con la frase: soglia non raggiunta sui dati
   quantificati, verifica sospesa sul perimetro contributivo complessivo
   (`vociImportoIgnoto` nel motore delle soglie).
3. **Concordato anteriore al CCII**: l'avviso della visura, per un
   procedimento aperto prima del 15/07/2022, aggiunge la disciplina della
   legge fallimentare (art. 390 CCII) e la necessita' di ricostruire il
   rapporto fra debito attuale, passivo concordatario e debiti successivi
   all'omologazione. Il prompt vieta il rinvio cumulativo «artt. 63 e 88»
   (contesti diversi; formula condizionata allo strumento; per l'art. 63
   liquidatorio/continuita'); REV-003 lo segnala nei testi.
4. **Patrimonio netto negativo**: l'avviso precisa che la sospensione
   2020-2022 non e' automatica (esercizio della perdita, delibere, rinvio
   formalizzato; doveri di conservazione del patrimonio invariati) e che la
   perdita si determina sulla reale consistenza patrimoniale.
5. **Scenario liquidatorio**: il prompt chiede di dichiararlo ancoraggio
   grezzo e di elencare cio' che una comparazione utilizzabile richiede.

Non accolto in forma di citazione: Cass. 6893/2023 e Cass. 2044/2026, citate
da Libra, non entrano nel registro finche' non riscontrate sul testo.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable.

## 0.109.107 — 2026-09-24

**Una sola stampa dello Screening**

Ercole: tre punti di stampa creano confusione; il documento e' uno, con la
copertina come suo elemento.

- **«Stampa lo Screening (PDF)»**, unico pulsante, nel riquadro
  dell'indice: apre una piccola finestra che elenca il contenuto (copertina
  con l'indice, relazione di Screening, riscontri normativi) e il flag
  dell'allegato «Riferimenti e metodo», gia' impostato dai Parametri
  dell'ente e spegnibile al lancio.
- Tolti «Stampa copertina» e il «Stampa / PDF» dei Riscontri normativi e
  della relazione. Il corpo dei Riscontri e' ora una funzione
  (`corpoRiscontriHtml`) usata dalla stampa unica.
- Senza allegato i rilievi residui restano in calce alla relazione; con
  l'allegato stanno nella sua sezione 6.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable. Il documento stampato richiede uno Screening generato: da vedere in
cloud.

## 0.109.106 — 2026-09-24

**«Riferimenti e metodo»: l'allegato unico in coda al PDF dello Screening**

Ercole: «perche' nella nota non riportiamo tutti i riferimenti del report?».
Fatto: la nota metodologica diventa l'allegato unico dei riferimenti
(`lib/iai/riferimentiHtml.ts`, dati da `datiRiferimentiAction`):

1. perimetro e destinazione per esteso;
2. documenti di origine con impronta abbreviata (dodici cifre, l'intera
   nell'applicativo) e data di caricamento;
3. fonti normative: le voci del registro usate dal motore (soglie) e citate
   nel testo, con stato e nota di verifica; i riferimenti per dimensione
   dell'indice; a parte, le citazioni del testo non presenti nel registro;
4. titoli di credito dell'ente: materie con presupposto, riferimenti, codici e
   conferma;
5. parametri e metodo dell'indice (pesi con quota, vincoli, fasce, basi);
6. revisione automatica: controlli eseguiti e rilievi residui, che con
   l'allegato non stanno piu' in calce al testo della relazione.
   La copertina perde il blocco dei riferimenti e rimanda all'allegato. Il flag
   nei Parametri dell'indice si chiama ora «Allega Riferimenti e metodo»,
   attivo per default.

Da estendere a Relazione dello scenario e documenti di corredo con la stessa
funzione.

Verificato: type-check (entrambi i controlli), lint, test (allegato sul caso
con citazione fuori registro), build cloud e portable. La coda del PDF
richiede uno Screening generato: da vedere in cloud.

## 0.109.105 — 2026-09-24

**La nota metodologica dell'IAI e' l'ultima sezione del PDF dello Screening, per default**

Variante di Ercole: la nota si stampa nel report con un flag attivo per
default; togliendo la spunta il PDF esce senza. Cosi' i pesi non stanno in
copertina, dove distraggono, ma in fondo, dove chi vuole capire il numero li
trova, e non vanno chiesti.

- `lib/iai/notaHtml.ts`: una sola funzione per la nota (pesi con quota,
  vincoli, fasce, basi), usata dalla stampa a parte nei Parametri e
  dall'allegato in coda al PDF dello Screening (dopo la relazione, su pagina
  nuova).
- Flag «Allega la nota metodologica in coda al PDF dello Screening» nei
  Parametri dell'indice (`parametri_iai.notaNelReport`, default attivo).
- `stampaConCopertina` accetta un allegato in coda.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (flag nei Parametri; la coda del PDF
dello Screening richiede uno Screening generato: da vedere in cloud).

## 0.109.104 — 2026-09-24

**Pesi e vincoli dell'IAI nei Parametri di Spazio; i pesi non compaiono in copertina**

Ercole: i pesi delle dimensioni devono essere modificabili dall'ente e non
devono comparire nella stampa. Risposta: si', con una sfumatura — il metodo
OCSE-JRC chiede pesi dichiarati, quindi restano dichiarati nella pagina dei
parametri e stampabili a parte come nota metodologica.

- **Parametri di Spazio › Indice di Attenzione Istruttoria**
  (`ParametriIaiManager.tsx`, tabella `parametri_iai`): pesi delle cinque
  dimensioni (relativi: conta il rapporto), minimi dei tre vincoli, «Predefiniti»
  per tornare ai valori proposti, «Stampa nota metodologica» (pesi con quota,
  vincoli, fasce, basi metodologiche).
- I valori dell'ente sono validati (`parametriDaEnte`): fuori scala si
  riportano nei limiti, mancanti = predefiniti, tutti a zero = predefiniti.
- **Copertina e riquadro senza pesi**: restano dimensione e punteggio.
- Il calcolo dell'indice legge i parametri dell'ente, se ci sono.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (pagina dei parametri, salvataggio,
ritorno ai predefiniti).

## 0.109.103 — 2026-09-23

**La copertina si stampa, e porta i riferimenti**

Ercole: «e non la stampi? non metti i riferimenti?». Fatto.

- **«Stampa copertina»** sul riquadro dell'IAI: quadrante, barre, vincoli,
  sintesi, determinanti e lacune per dimensione, **riferimenti normativi per
  dimensione** (art. 25-novies; D.L. 269/2003 art. 44 c. 9; CCII artt. 2 e 3;
  c.c. 2482-bis/ter e 2446/2447 con D.L. 23/2020 art. 6; CCII art. 390) e
  **basi metodologiche** (OECD/JRC Handbook 2008; Altman 1968/1995; Munda
  2005/2008; Saaty 1980; CNDCEC 2019), con la dichiarazione in calce, il
  piede con versione e impronta.
- **Il PDF della relazione di Screening ha la copertina come prima pagina**:
  copertina, salto pagina, relazione rivista con i rilievi in calce.
- A schermo: «Mostra riferimenti normativi e basi metodologiche» sotto il
  riquadro. L'intestazione della copertina prende denominazione e codice
  fiscale dai fatti della visura.
- Cio' che si stampa e' cio' che si vede: stesso motore, stessa HTML.

Verificato: type-check (entrambi i controlli), lint, test (copertina HTML
sul caso DEO GRIFO), build cloud e portable.

## 0.109.102 — 2026-09-23

**Indice di Attenzione Istruttoria (IAI): la copertina dello Screening**

Ercole: «una domanda e una risposta in cinque minuti» — la relazione di sette
pagine va bene, ma prima serve una pagina che dica chi e' l'assassino.

- **Motore puro** (`src/lib/iai/indice.ts`): indice composito 0-100 secondo
  la metodologia OCSE-JRC per gli indicatori compositi (Nardo et al. 2005/08):
  normalizzazione per distanza dall'obiettivo (0 all'obiettivo, 100 alla
  saturazione, lineare in mezzo), ponderazione dichiarata, aggregazione con
  VINCOLI di non compensabilita' (Munda 2005). Struttura di bilancio con lo
  Z''-score di Altman (1995, societa' non quotate e non manifatturiere).
- **Cinque dimensioni**: A esposizione verso l'ente (30), B struttura
  patrimoniale e finanziaria (25), C dinamica (15), D affidabilita' dei dati
  (15), E quadro procedurale (15). Vincoli: procedura concorsuale pendente
  (minimo 70), denunce Uniemens assenti con addetti (75), presupposti dell'art.
  25-novies rilevati (56).
- **Quattro fasce** con la lettura decisionale: attenzione contenuta (0-30),
  da monitorare (31-55), da sottoporre al dirigente (56-75), da sottoporre con
  urgenza (76-100). Lessico di Libra: niente crisi/insolvenza come esito.
- **Copertina** (`CopertinaIai.tsx`, in testa allo Screening): quadrante,
  cinque barre con peso, vincoli scattati, TRE RIGHE DI SINTESI generate dai
  numeri (non dall'AI): indice e fascia, determinanti, limiti della misura.
  Determinanti e lacune per dimensione a richiesta. Dichiarazione
  metodologica in calce.
- **Dati** (`app/actions/iai.ts`): soglie dell'ente, fascicolo, due bilanci,
  fatti della visura. Nessuna AI. Deterministico: stessi dati, stesso numero.
- Il caso DEO GRIFO (dalla relazione del 21/09) e' un test: fascia urgente
  per A, B ed E, con due vincoli.

Limiti dichiarati: l'esito del triage sulle denunce non e' conservato, quindi
il vincolo «Uniemens assenti» oggi non scatta in produzione (da conservare
nella prossima versione); pesi, obiettivi e saturazioni sono i default proposti
da Claude, da portare nei Parametri di Spazio e da tarare con Ercole (confronto
a coppie); l'analisi di sensibilita' sull'Azienda Demo e' da fare.

Verificato: type-check (entrambi i controlli), lint, test (motore con il caso
DEO GRIFO), build cloud e portable. La copertina compare solo con uno Screening
esistente: non vista a schermo nel sandbox, da guardare in cloud.

## 0.109.101 — 2026-09-23

**Ricerca delle materie: costo dimezzato, dichiarato prima del clic, e canale in differita a meta' prezzo**

Ercole: cinque euro per la ricerca dei riferimenti sono troppi. La spesa
viene soprattutto dalle pagine lette, che entrano nel contesto del modello.

- **Da otto a quattro ricerche per materia**, con l'istruzione di aprire
  solo le pagine che servono.
- **La spesa stimata compare prima del clic**: nella finestra di avvio, in
  «Cerca di nuovo» e nella ricerca in differita (stima indicativa per
  materia, `COSTO_STIMATO_MATERIA_EUR`).
- **Ricerca in differita** (Message Batches, meta' prezzo): un lotto con
  tutte le materie da ricercare; l'esito arriva entro qualche ora e si applica
  con «Verifica l'esito della ricerca in differita». Il lotto in corso e'
  registrato (`titoli_ente_config.lotto_ricerca_id`); una sola alla volta.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable. Il canale in differita con ricerca web nel lotto e' da provare in
cloud: se il servizio non accettasse la ricerca web nei lotti, l'errore lo
dira' in chiaro.

## 0.109.100 — 2026-09-23

**Correzione della 0.109.99 (parte a schermo mancante) e due presidi sul modulo delle materie**

- La 0.109.99 aveva portato in produzione la registrazione dell'esito della
  ricerca ma NON la parte a schermo: lo script di modifica si era fermato
  prima del componente, e la verifica non l'aveva colto. Ora sotto ogni
  materia senza proposta compaiono l'esito dell'ultima ricerca, «Cerca di
  nuovo» e «Compila a mano».
- **Virgole nel nome**: «Durc, Avviso di addebito, Diffide amministrative»
  non diventa una materia sola; la piattaforma chiede se creare tre materie
  distinte (i codici indicativi vanno alla prima).
- **Nome già esistente**: avviso esplicito, nessun aggiornamento silenzioso.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (pulsanti sotto la materia; virgole
nel nome).

## 0.109.99 — 2026-09-23

**Ricerca delle materie: anche «nulla trovato» e' un esito, e si vede**

Dal primo giro in cloud di Ercole: su tre materie, due restavano «in attesa
della ricerca» benche' la ricerca fosse partita su tutte. Il modello non aveva
restituito nulla di utilizzabile e il codice taceva. Ora:

- l'esito dell'ultima ricerca resta sulla materia (`esito_ricerca`) e si
  legge: «nessuna circolare o norma trovata», oppure «risposta non nel
  formato atteso» con l'inizio della risposta, oppure «rifiutata dal servizio
  AI» con il motivo;
- ogni materia senza proposta ha «Cerca di nuovo» e «Compila a mano»
  (presupposto e riferimenti a mano, poi conferma);
- il prompt chiede al modello di provare piu' formulazioni prima di
  rispondere a vuoto;
- «Avvia la ricerca» riparte su tutte le materie non confermate e senza
  proposta, quindi anche su quelle andate a vuoto.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable.

## 0.109.98 — 2026-09-23

**La mappa giuridica ricostruita: materie, non codici; ricerca dell'AI in blocco; conferma umana**

Ercole: la chiave non e' il codice ma la MATERIA. Flusso: (1) il sito
istituzionale; (2) l'elenco delle materie da riscontrare, che l'ente carica a
campi (materia, codici indicativi facoltativi e non vincolanti); (3) quando
l'ente dichiara di averle caricate tutte, la ricerca dell'AI parte in blocco
(un clic, avanzamento a schermo, una chiamata per materia per non incorrere
nei limiti di tempo del server); (4) i codici dell'anagrafica cadono nella
generalita' della materia.

- **`materie_ente`** (`lib/titoliEnte/materie.ts`, `MaterieEnteManager.tsx`):
  nome, codici indicativi, proposta dell'AI (presupposti con estratto e link,
  circolari e messaggi con link, sintesi, se c'e' almeno una fonte ufficiale),
  stato «da ricercare / proposta / confermata», chi e quando ha confermato.
- **Ricerca sul sito dell'ente** piu' Normattiva e Gazzetta (`web_search` con
  domini ammessi): dalle circolari si risale alla norma. La proposta e' tale
  finche' una persona la rivede, la corregge se serve e conferma. Se la
  ricerca viene rifiutata dal servizio, l'errore mostra il motivo vero.
- **I codici cadono nella materia**: colonna «Materia» al posto di presupposto
  e riferimento nella tabella dei codici; «Proponi la materia dei codici senza
  materia» li assegna dalla descrizione ufficiale (27 → denunce, 25 → note di
  rettifica, 28/44 → dilazioni, 30/31/24 → verbali…), l'ente sposta quelli che
  non tornano; un codice senza materia e' «da assegnare».
- **Fascicolo**: il titolo presunto di una partita e' la sua materia (con
  presupposto e riferimenti confermati); se la materia non e' confermata o il
  codice e' senza materia, lo dice.
- Le colonne presupposto/riferimento dei singoli codici e i loro riscontri
  restano nel database (compilazioni gia' fatte), ma non compaiono piu'.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (materie, assegnazione dei codici;
la ricerca AI richiede la chiave: da provare in cloud).

## 0.109.97 — 2026-09-23

**Anagrafica dei codici dell'ente, codice sempre scelto, conferma con plausibilita' prima di salvare; via effetti sul calcolo, categorie e etichette del tipo di debito**

Tre precisazioni di Ercole, in sequenza: (1) l'ente carica la propria
anagrafica dei codici e la gestisce nella tabella dei titoli: nessun
precaricamento; (2) l'elenco delle partite che l'ente carica e' gia' al netto
delle partite chiuse (infasamento all'Agente, pagamento tardivo, cassa
dell'azienda, compensazione): il perfezionamento di una dilazione non e' un
dato, e' una lavorazione della sede; ogni partita presente conta, e il codice
dice solo il titolo; (3) la piattaforma non verifica se il funzionario ha
fatto la lavorazione: lo dichiara nel perimetro e basta.

- **Importa anagrafica dei codici (Excel «Codice, Descrizione»)** nei Titoli
  di credito dell'ente: crea le righe con la descrizione ufficiale come atto,
  non tocca presupposto, riferimento e riscontri gia' fatti. Tolto «Precarica».
- **Il codice si sceglie, non si scrive**: nell'imputazione manuale di una
  partita al posto della categoria c'e' l'elenco dei codici dell'anagrafica;
  all'importazione dei tracciati un codice fuori anagrafica viene segnalato
  («il 54 al posto del 44»). La modifica di una partita conserva il codice.
- **Conferma prima di salvare** (`lib/plausibilita/partita.ts`): «Verifica e
  aggiungi riga» mostra un riepilogo con gli avvisi — importo dieci volte piu'
  grande o piu' piccolo della mediana delle partite con lo stesso codice
  (123.000 per 12.300, 500 per 5.000), versato maggiore del dovuto, data
  futura o molto lontana, codice fuori anagrafica o assente, doppione — e solo
  «Conferma e salva» scrive; «Torna al modulo» conserva i valori. Ogni
  modifica al modulo azzera il riepilogo.
- **Via l'«effetto sul calcolo»** dalla tabella dei titoli (colonna nel
  database mantenuta, ignorata). Nessuna regola sulla dilazione.
- **Ritirate dal menu** «Categorie tipo debito» e «Tipo debito — etichette»:
  il significato lo porta il codice. Le tabelle sotto restano per gli spazi
  esistenti; la categoria della partita si valorizza in silenzio con la prima
  attiva.
- **Dichiarazione di perimetro**: aggiunta la frase sull'elenco al netto delle
  partite chiuse.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (importazione dell'anagrafica dal
file di Ercole; conferma con avvisi su una partita 123.000).

## 0.109.96 — 2026-09-23

**Titoli di credito dell'ente: la tabella giuridica nei Parametri di Spazio, con riscontro sulle sole fonti ufficiali; il fascicolo passa dal file di origine al titolo**

Riflessione di Ercole: il credito di un ente pubblico non nasce da un numero
ma da un atto (denuncia obbligatoria non versata, nota di rettifica, verbale
ispettivo, diffida, cartella), notificato e impugnabile; se non impugnato, il
credito e' certo, liquido ed esigibile. Il codice della partita porta gia' il
titolo. L'onere di dimostrarlo resta all'ente, come in sede amministrativa e
giudiziaria: la piattaforma acquisisce, non verifica, e lo dichiara.

**1. Tabella «Titoli di credito dell'ente»** (`lib/titoliEnte/`,
`app/actions/titoliEnte.ts`, `TitoliEnteManager.tsx`, Parametri di Spazio,
solo spazi ENTE): una riga per codice di partita — atto o flusso,
presupposto giuridico, riferimento interno (la circolare con cui l'ente
traduce la norma in prassi), effetto sul calcolo (es. dilazione: interrompe
il ritardo), note. Sito ufficiale dell'ente configurabile. Precaricamento dei
sei codici INPS indicati da Ercole (27, 25, 34, 44, 81, 74; gli ultimi due da
precisare), modificabili.

**2. Riscontro doppio al salvataggio**, con ricerca limitata alle fonti
ufficiali: la norma su gazzettaufficiale.it e normattiva.it, il riferimento
interno sul sito dell'ente. Tre esiti: CONFERMATO (si salva, con estratto,
link e nome di chi ha confermato), IN CONTRASTO (non si salva; a schermo il
passo trovato), NON VERIFICABILE (si salva solo con conferma esplicita,
etichetta «da riscontrare»). Un «confermato» senza fonte ufficiale non vale.
Si riscontra solo cio' che e' cambiato. Senza chiave AI o senza rete
(portable) l'esito e' «da riscontrare».

**3. Fascicolo di evidenza per titolo**: gli stati diventano «titolo
dell'ente» (con l'atto presunto dal codice; un codice non configurato lo
dice, con il percorso), «dichiarato dall'azienda», «importo non noto»,
«calcolato». Il documento di origine resta come traccia. Sparisce
«provenienza non registrata».

**4. Dichiarazione di perimetro**: in testa a Screening e Relazione la frase
concordata — i crediti dell'ente sono acquisiti come certi, liquidi ed
esigibili sul presupposto degli atti che li fondano; l'elaborato indica il
titolo presunto per codice; la verifica degli atti, della notifica e dei
termini resta all'ente.

Prossima tappa: le fonti confermate entrano nel registro delle fonti;
l'elenco dei titoli presunti nel report.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (tabella, precaricamento, salvataggio
«da riscontrare», fascicolo per titolo).

## 0.109.95 — 2026-09-22

**Dichiarazione di perimetro al posto dell'inventario delle provenienze**

Scelta di Ercole: elencare uno per uno gli importi «senza evidenza» non
serve a chi legge. I dati di provenienza aziendale non hanno valenza legale
ai fini della valutazione: si dichiara una volta, in testa, con la
terminologia di Libra, e le indicazioni si sviluppano su quei dati cosi'
come proposti.

- **`lib/revisore/perimetro.ts`**: un solo testo, con una variabile — il
  livello degli occhi che leggono. Il pubblico e' sempre l'ente, ma cambia il
  livello: TRIAGE (chi immette i file: esito di verifica), SCREENING (primo
  livello decisionale: se sottoporre il caso al dirigente per un confronto
  con l'azienda o per la richiesta di liquidazione giudiziale), RELAZIONE
  (livello dirigenziale: dati storici + valutazione attuale + dati di settore
  - scenari, a supporto della valutazione della proposta e dell'intenzione
    di voto), CORREDO (bozze per il professionista). La dichiarazione dice da
    dove vengono i dati e che valore hanno, a che cosa serve l'elaborato, che
    cosa NON e'.
- **Inserita prima della generazione** nei prompt di Screening, Relazione e
  documenti di corredo («scrivi per questo livello di lettura e non oltre»)
  e **in testa a ogni elaborato** (sostituisce l'intestazione di livello;
  REV-024 la garantisce). Mostrata anche nell'esito del triage.
- **REV-010 non elenca piu'**: un solo rilievo di conteggio («n importi su m
  non presenti nel fascicolo: dati riportati come proposti, coperti dalla
  dichiarazione di perimetro»), che non va in calce al PDF ne' alla passata
  correttiva. L'elenco puntuale resta per gli errori: citazioni fuori
  registro (REV-001) e, prossimamente, contraddizioni numeriche (REV-013).

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (dichiarazione in testa al PDF).

## 0.109.94 — 2026-09-22

**Il revisore non blocca piu': corregge, e cio' che resta va dentro il documento**

Regola di Ercole: un rilievo su un testo che l'utente non puo' modificare e'
lavoro sprecato («in che modo puo' intervenire sui blocchi? nessuno»). Le
informazioni elaborate dal revisore vanno rimesse DENTRO il documento.

**1. Passata correttiva** (`lib/revisore/correzione.ts`,
`correzioneServer.ts`), in tutte e tre le generazioni — Screening, Relazione
dello scenario, documenti di corredo: il testo generato passa dal revisore; se
ci sono rilievi bloccanti, testo e rilievi tornano al modello con
l'istruzione di riscrivere SOLO le frasi segnalate, senza cambiare numeri,
fatti, struttura; il testo corretto ripassa dal revisore e si adotta solo se
ha meno blocchi e lunghezza compatibile (mai una riscrittura peggiore
dell'originale, mai un commento al posto del testo). Una riga in testa
dichiara la correzione. Primo passo concreto della fase 5 (agente revisore),
con il revisore a regole come giudice.

**2. Esportazione mai bloccata**: il PDF esce sempre, nella versione rivista
e, in calce, con i rilievi rimasti («Rilievi del revisore automatico non
risolti: parte integrante del documento»). Il pannello Revisione passa da
rosso ad ambra e lo dice; la finestra «Esportazione non disponibile» non
serve piu'.

**3. Tre falsi rilievi del giro di Ercole**: REV-001 riconosce «art. 44,
comma 9, del D.L. 30 settembre 2003, n. 269» (forma datata con numero, e
l'articolo che la precede) e un atto citato senza articolo; REV-003 non trova
piu' «indice VIOLATO» nella relazione perche' il contesto passato al modello
ora dice «oltre la soglia di riferimento», non «VIOLATO».

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (esportazione con rilievi in calce).
La passata correttiva richiede la chiave AI: da provare in cloud.

## 0.109.93 — 2026-09-22

**Fascicolo di evidenza: i bilanci XBRL entrano con il loro file di origine**

- **Il file XBRL e' un documento di origine**: registrato con impronta
  SHA-256 nei tre punti in cui si carica (Verifica salute azienda, Screening,
  scheda Bilanci dello scenario); `xbrl_storico_azienda.documento_id` lo lega
  a ogni annualita', compreso l'anno comparativo dedotto dallo stesso file.
- **Le voci di bilancio sono evidenze** (`EV-BIL-<anno>-<voce>`): ricavi,
  valore e costi della produzione, EBITDA, oneri finanziari, utile, totale
  attivo, attivo circolante, liquidita', patrimonio netto, debiti totali e per
  natura. Con il file registrato risultano «Documentato»; i bilanci caricati
  prima di questa versione restano «provenienza non registrata». I debiti
  previdenziali e tributari di bilancio portano l'avvertenza: aggregato di
  bilancio, non si usa per le soglie.
- Il revisore (REV-010) riconcilia cosi' anche i numeri di bilancio citati
  nelle relazioni: un patrimonio netto di «€ 504.146» trova la sua evidenza.

File del triage: Elenco denunce e Lista inadempienze producono un esito di
verifica, non righe salvate; non hanno quindi un documento da legare. I file
V.E.R.A. e XBRL del triage sono coperti.

Il fascicolo copre ora proposta, posizione dell'ente, V.E.R.A., visura e
bilanci. Restano REV-005 e REV-013 (valori di legge e ricalcoli).

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable.

## 0.109.92 — 2026-09-22

**Impronta e versione su ogni PDF esportato; l'Excel della proposta come documento di origine**

**1. Piede di ogni documento esportato** (`lib/stampaTesto.ts`, quindi tutti
gli output: Relazione, Screening, documenti di corredo, Brogliaccio, analisi
della proposta, Riscontri normativi, prospetto V.E.R.A.): versione della
piattaforma, data di esportazione, data di generazione del contenuto e
impronta SHA-256 del contenuto, calcolata nel browser. Due documenti con
impronta diversa differiscono nel contenuto; con versione diversa puo' essere
cambiato il motore a parita' di dati; l'impronta e' anche la prova che il
documento non e' stato modificato dopo l'esportazione. La finestra di stampa
si apre nel gesto dell'utente (altrimenti il browser la blocca) e il
contenuto si scrive dopo il calcolo dell'impronta. Tolto il piede manuale che
i Riscontri normativi avevano dalla 0.109.84.

**2. Excel della proposta nel fascicolo di evidenza**: l'importazione
registra il file (impronta SHA-256) e ogni riga importata porta
`documento_id`; nel fascicolo le righe risultano «Documentato» con nome del
file e impronta. Le righe inserite a mano restano «provenienza non
registrata». Il fascicolo copre ora proposta, posizione dell'ente, V.E.R.A. e
visura.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (importazione Excel: 5 righe «Documentato»); il piede e' coperto da un test unitario perche' la demo non ha output stampabili.

## 0.109.91 — 2026-09-22

**REV-010 su Screening e documenti di corredo; via tutti gli avvisi nativi del browser**

**1. Il fascicolo di evidenza arriva anche a Screening e documenti di corredo.**
Lo Screening usa il fascicolo dell'azienda (posizione dell'ente e V.E.R.A.,
senza righe di proposta); i documenti di corredo quello dello scenario, un
solo pannello sopra le tre bozze. Il revisore esegue REV-010 (importi del testo
riconciliati con il fascicolo) su tutti gli output coperti; l'esportazione usa
lo stesso fascicolo. Lo storico dello Screening resta senza fascicolo: le
generazioni passate vanno lette con il fascicolo di allora, che non esiste.

**2. Nessun alert() o confirm() del browser** (regola di Ercole, 0.109.86):
`components/FinestreApp.tsx`, montato nel layout radice, offre `avvisoApp()` e
`await confermaApp()` con la stessa forma delle funzioni native. Sostituite 22
chiamate in 12 file; le 8 conferme di eliminazione o cessazione hanno il
pulsante rosso «Procedi». Escape annulla.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (finestra di conferma).

## 0.109.90 — 2026-09-22

**Screening: storico delle generazioni, fatti della visura come dati, visura non piu' persa, segnali all'utente; due tarature del revisore**

Dal giro di Screening fatto da Ercole con la 0.109.88 e dai suoi rilievi.

**1. Storico delle generazioni** — tabella `azienda_screening_storico`: ogni
generazione resta con data, versione della piattaforma, impronta della visura
e fatti estratti. Pannello «Generazioni precedenti» nella scheda Screening,
con revisore ed esportazione per ciascuna. Tre PDF prodotti da tre versioni
non sono piu' «versioni parallele» indistinguibili.

**2. I fatti della visura arrivano alla relazione come dati**: l'estrazione
(chiamata breve) ora precede la relazione, che li riceve nel prompt; ogni
generazione parte dagli stessi fatti. Costo: qualche secondo in piu'.

**3. La visura caricata direttamente nello Screening non si perde piu'**
(rilievo di Ercole): e' trattenuta come quella del triage, quindi una
generazione fallita (crediti, AI non raggiungibile, tempo scaduto) non la
distrugge. Alla generazione riuscita viene eliminata come sempre.

**4. Si capisce se parte** (rilievo di Ercole): l'etichetta del fascicolo
storico non fa piu' credere che la visura dell'ultimo Screening sia ancora
disponibile («usata nell'ultimo screening — non conservata: per rigenerare va
ricaricata»); senza visura il pulsante e' disabilitato e dice perche', con un
avviso che indica «Scegli file»; durante la generazione un riquadro mostra i
secondi trascorsi, la fase e il tempo massimo; l'errore compare accanto al
pulsante, non solo in cima alla pagina.

**5. Revisore**: una fonte abrogata citata COME abrogata («il sistema
dell'originario art. 13 CCII e' stato abrogato») non e' piu' segnalata da
REV-001; il messaggio di una segnalazione non dice piu' «Testo bloccato».
REV-035 riconosce «vigente / in vigore / testo attuale» come indicazione della
versione e, nella relazione di Screening — dove una proposta ancora non c'e' —
la lacuna e' segnalata, non bloccata.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable (segnali del pulsante; storico e
fatti richiedono la chiave AI).

## 0.109.89 — 2026-09-22

**Fascicolo di evidenza, terza tappa: i fatti della visura estratti una volta e salvati; avviso sulla procedura concorsuale pendente**

Rilievo di Libra: fra una generazione e l'altra della relazione di Screening
l'affitto d'azienda, il trasferimento di sede e gli addetti comparivano e
scomparivano, perche' l'AI rileggeva la visura ogni volta.

- **Estrazione con contratto chiuso** (`src/lib/visura/fatti.ts`): nella
  generazione dello Screening una terza chiamata, in parallelo, estrae dalla
  visura un JSON a campi fissi (anagrafica, stato, capitale, addetti, organi,
  procedure concorsuali con tipo/data/stato/tribunale, trasferimenti di sede,
  atti rilevanti, data della visura). «null» dove il dato non c'e', mai
  inventato. Il JSON e' normalizzato senza eccezioni (date italiane, importi
  con separatori, campi mancanti).
- **Salvati con l'impronta SHA-256 della visura** (`azienda_screening.
visura_fatti`, `visura_impronta`); la visura entra nel fascicolo come
  documento di origine (`documenti_origine`, tipo VISURA).
- **Avvisi deterministici**, in testa alla relazione e nel nuovo pannello
  «Fatti della visura»: procedura concorsuale risultante dalla visura e non
  chiusa (richiesta di Ercole), stato dell'attivita' anomalo, visura piu'
  vecchia di 90 giorni. Formula: «rilevato, non accertato»; la coesistenza con
  lo strumento in esame e' valutazione di livello 4.
- Se l'estrazione fallisce si salva null, mai un oggetto vuoto spacciato per
  «nessun fatto».

Limite dichiarato: in questa versione la relazione di Screening legge ancora
la visura per conto proprio (le due chiamate sono parallele); la tappa
successiva le passera' i fatti salvati come dati, cosi' ogni generazione
parte dagli stessi fatti.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable. Nessun lancio di prova: la portable di prova non ha la chiave AI e
il pannello compare solo dopo uno Screening generato.

## 0.109.88 — 2026-09-22

**Fascicolo di evidenza, seconda tappa: impronta dei file e documento di origine riga per riga**

Le righe importate dai file INPS sapevano da quale tracciato venivano, non da
quale FILE. Ora lo sanno.

- **Impronta SHA-256 calcolata nel browser** (`src/lib/fascicolo/impronta.ts`,
  `crypto.subtle`): il file non viene inviato ne' conservato; al server arrivano
  nome, dimensione e impronta.
- **Tabella `documenti_origine`** (un record per file e azienda; stessa
  impronta = stesso documento, anche se ricaricato) e colonna `documento_id` su
  `debiti_ente` e `debiti_vera`. Migrazione idempotente; le righe gia' presenti
  restano senza documento e il fascicolo lo dice.
- **Tre flussi di importazione registrano il documento**: Situazione debitoria
  dell'ente (file dei tracciati), Posizione V.E.R.A. nello scenario, V.E.R.A.
  nella Verifica salute azienda. La ripresa della posizione dell'azienda in uno
  scenario porta con se' il documento.
- **Il fascicolo mostra il documento** (nome e impronta breve; l'impronta
  intera al passaggio del mouse) e la riga diventa «Documentato». Prima tappa
  che porta evidenze allo stato DOCUMENTATO.

Non ancora coperti: righe della proposta (Excel della proposta), visura, XBRL.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable.

## 0.109.87 — 2026-09-22

**Registro delle fonti: chiuse le due fonti civilistiche sulle perdite di capitale**

Riscontro di Ercole su fonti notarili e dottrinali (Comitato Triveneto,
massime T.A.1 e T.A.4; CNN Studio 88-2021/I; Federnotizie; FNC):

- `CC-2482bis-ter` → **vigente**: artt. 2446/2447 e 2482-bis/ter c.c., con la
  causa di scioglimento dell'art. 2484 n. 4.
- `DL23-2020-6` → **vigente**: art. 6 del D.L. 23/2020 come sostituito dalla
  L. 178/2020 (art. 1, c. 266) ed esteso alle perdite 2021 (D.L. 228/2021) e
  2022 (D.L. 198/2022). Il quinquennio per le perdite 2020 scade con
  l'approvazione del bilancio 2025, cioe' nel 2026: e' il momento in cui il
  riscontro sul patrimonio netto negativo torna rilevante. Registrato il
  CONTRASTO INTERPRETATIVO non consolidato sull'ampiezza della sospensione
  (Triveneto: intera perdita d'esercizio; CNN: solo la parte che incide sul
  capitale al netto delle riserve), da riportare come tale (Libra REV-007).
- Corretto il riscontro sul patrimonio netto negativo dei Riscontri normativi:
  rimanda alla sospensione e alla scadenza 2026, non accerta obblighi.
  Il materiale di riscontro attribuiva la proroga al «D.L. 69/2023»: e' un
  errore (quel decreto riguarda il regime transitorio del cram down); le proroghe
  sono nei decreti 228/2021 e 198/2022. `DL69-2023-1bis` resta «da verificare».

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable.

## 0.109.86 — 2026-09-22

**L'avviso di esportazione bloccata diventa una finestra dell'applicativo, con il percorso**

Richiesta di Ercole: l'avviso usava `window.alert`, che mostra l'intestazione
tecnica del browser («… vercel.app dice») e non puo' indicare la strada. Ora e'
una finestra dell'applicativo (`RevisioneTesto.tsx`), aperta dal pannello
Revisione del testo interessato:

- dice che il PDF non puo' uscire e perche' (quanti controlli «Bloccato»);
- elenca che cosa fare in tre passi, con il PERCORSO nelle parole
  dell'interfaccia (es. «Scenari › apri lo scenario › scheda "Relazione" ›
  riquadro "Revisione"») — chi conosce l'applicativo va a occhi chiusi, chi e'
  alle prime armi ha i riferimenti;
- il pulsante «Vai ai rilievi» apre il dettaglio dei controlli e porta il
  riquadro a schermo.
  Il meccanismo e' un evento del browser: chi chiama l'esportazione non cambia.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable.

## 0.109.85 — 2026-09-22

**Citazioni normative riscontrate sul registro delle fonti (REV-001 deterministico); «indici CCII» → indici diagnostici**

**1. La fonte dell'obbligo Uniemens** (indicata da Ercole): D.L. 30 settembre
2003, n. 269, art. 44, comma 9, convertito con modificazioni dalla L. 24
novembre 2003, n. 326. Entra nel registro (`DL269-2003-44-c9`). Nelle relazioni
di Screening l'AI aveva citato a memoria «D.M. 26/10/2009» e «D.M. 26/10/2011»:
riferimenti da non usare. Nel registro anche, come «da verificare», gli artt.
2482-bis/ter e 2446/2447 c.c. e il D.L. 23/2020, art. 6, richiamati dal
riscontro sul patrimonio netto della 0.109.84.

**2. Citazioni normative nel testo** — `src/lib/registroFonti/citazioni.ts`:
il revisore estrae ogni riferimento a una norma (art. … CCII; art. …, comma …,
del D.Lgs. …/…; D.L. …/…, art. …; D.M. con data; artt. … c.c.; circolari) e lo
riscontra sul registro. **REV-001 diventa deterministico**: norma assente dal
registro = BLOCCO (nessuno l'ha verificata); presente ma abrogata o da
verificare = SEGNALAZIONE, con la nota di verifica del registro. Controlli
eseguiti: 12 su 28.

**3. I prompt elencano le fonti citabili**: le istruzioni accodate ai prompt di
Relazione, Screening e documenti di corredo contengono l'elenco delle fonti
verificate del registro, con i loro estremi, e vietano di citare altro; per una
norma mancante l'AI scrive «[fonte da inserire nel registro]».

**4. «Indici CCII» / «violato» → «indici diagnostici di bilancio oltre la soglia
di riferimento»** (rilievo di Libra): il sistema degli indici dell'originario
art. 13 CCII e' abrogato e quei valori non sono parametri normativi. Cambiati
motore dell'indicatore di Screening, prompt, etichette a schermo (Scenario,
Superadmin XBRL, parificazione tag, Brogliaccio). REV-003 intercetta anche
«indici CCII» e «test violati» presentati come diritto vigente. I nomi interni
(`VIOLATO`, `indiciViolati`) restano.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable.

## 0.109.84 — 2026-09-21

**Un solo motore per l'art. 25-novies; prima tappa del fascicolo di evidenza**

Nasce dall'analisi di Libra su sei documenti prodotti dalle versioni 0.109.77,
79 e 82. Libra notava che i tre PDF dei «Riscontri normativi» erano identici e
li leggeva come ridondanza. Erano tre versioni diverse della piattaforma, con in
mezzo la riscrittura del motore delle soglie: il PDF non cambiava perche' **non
usava quel motore**.

**1. Rimosso il secondo motore dell'art. 25-novies** —
`lib/normativa/riscontri.ts` (0.109.29) confrontava con le soglie i debiti
previdenziali e tributari del BILANCIO e l'esposizione V.E.R.A., e non aveva
ricevuto nessuna delle regole della 0.109.78-79. Violava due principi di Ercole:
l'XBRL serve solo al quadro generale (la voce D.13 somma INPS e INAIL), e un
credito a ruolo esce dalla lettera a). Ora il pannello e il PDF dei Riscontri
prendono l'art. 25-novies dall'unico motore (`lib/soglie25novies`), con le
formule di Libra: «presupposti oggettivi rilevati / non rilevati», «esito non
esprimibile» con il motivo. Eliminate anche le costanti di soglia duplicate.
Tolta la dicitura che dava per «applicabile» il cram down; aggiunto che nella
composizione negoziata INPS e INAIL sono fuori dalla transazione dell'art. 23,
comma 2-bis. «Indicatori di crisi» diventa «Segnali e squilibri rilevati».

**2. Ogni PDF dei Riscontri porta versione e data di elaborazione**: due
documenti con versione diversa possono differire perche' e' cambiato il motore,
non i dati.

**3. Fascicolo di evidenza, prima tappa** — `src/lib/fascicolo/evidenza.ts`,
pannello `FascicoloEvidenza.tsx`. Ogni importo diventa un'evidenza con
identificativo stabile (`EV-PRO-…`, `EV-ENT-…`, `EV-VER-…`, `EV-CAL-…`), ente,
natura, rango, data e stato. Si compone AL VOLO da proposta, posizione debitoria
dell'ente e V.E.R.A.: nessuna tabella nuova, sempre coerente con i dati.

- Una voce V.E.R.A. «potenziale» ha importo NON NOTO, mai zero: il totale e'
  dichiarato come minimo (e' il caso dei 14.914 € contro la soglia di 15.000 €).
- I valori calcolati (offerto, saldo, totali) dichiarano da che cosa derivano.
- Di quasi tutte le righe la piattaforma non ha mai registrato il documento di
  origine: il fascicolo lo dice («provenienza non registrata») invece di tacerlo.

**4. Il revisore esegue REV-010** — ogni importo in euro del testo deve avere la
sua evidenza (scarto massimo 1 €; le soglie di legge non sono dati). Scostamento
da Libra, dichiarato: finche' il fascicolo non copre tutte le fonti, un importo
non riconciliato e' SEGNALATO, non bloccato. Attivo sulla Relazione dello
scenario; senza fascicolo il controllo resta «non verificato». Controlli
eseguiti: 11 su 28.

**5. Riscontro civilistico sul patrimonio netto negativo** (spunto di Libra):
richiama gli artt. 2482-bis/ter e 2446/2447 c.c. come dato da verificare, con
l'avvertenza sulla sospensione delle perdite 2020-2022. Rileva, non accerta.

Prossime tappe del fascicolo: impronta SHA-256 dei file al caricamento e
registrazione del documento di origine riga per riga (file INPS, visura, XBRL);
fatti della visura estratti una volta e salvati (compreso l'avviso «procedura
concorsuale pendente»); citazioni normative del testo riscontrate sul registro
delle fonti; storico delle relazioni di Screening; REV-010 su Screening e
documenti di corredo.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable.

## 0.109.83 — 2026-09-21

**Fase 4: il revisore a regole e i quattro livelli di output (Libra, parti D ed E)**

**1. Il catalogo dei controlli** — `src/lib/revisore/catalogo.ts`: i 28
controlli della parte E di Libra (erano stati ricordati come 25), nei quattro
gruppi: fonti e vigenza, dati e calcoli, linguaggio e perimetro, strumenti e
creditori pubblici. Ciascuno con verifica, azione e messaggio standard.

**2. Il revisore** — `src/lib/revisore/revisore.ts`, logica pura e
deterministica: stesso testo, stesso esito, nessuna AI. Esiti di Libra: superato,
bloccato, segnalato, corretto. **La piattaforma ne aggiunge un quinto, «non
verificato»**: dei 28 controlli, 10 sono oggi eseguibili come regole sul testo;
gli altri 18 richiedono il senso della frase (revisore AI, fase 5), il fascicolo
di evidenza (ogni dato con la propria provenienza: non ancora costruito) oppure
sono garantiti a monte dal motore. Dichiararli «superati» sarebbe una falsa
assicurazione: compaiono come non verificati, con il motivo, e restano a carico
della revisione professionale.
Controlli eseguiti: REV-003 (fonte abrogata presentata come vigente), REV-012
(dato assente trattato come zero), REV-020 (termini vietati: sostituzione dove e'
sicura, blocco nella conclusione o dove non lo e'; «crisi», «insolvenza»,
«sostenibile» bloccati solo come ACCERTAMENTO, ammessi come citazione), REV-021
(qualificazione mancante aggiunta in calce), REV-022 (il riscontro di soglia non
diventa obbligo di segnalazione), REV-023 (un indicatore non dimostra), REV-024
(intestazione di livello), REV-025 (la piattaforma non attesta), REV-035 e
REV-036 (cram down richiamato con norma, versione e adesioni).

**3. I quattro livelli di output** — `src/lib/revisore/livelli.ts` (Libra D.9):
riscontro documentale, esito istruttorio, bozza professionale, conclusione
attestativa o giuridica. Il quarto non e' mai emesso dal software. Relazione
dello scenario e documenti di corredo sono di livello 3; relazione di Screening
di livello 2. Ogni testo esportato porta in testa la dichiarazione del proprio
limite. Ci sono anche le sei formule obbligatorie per le lacune (D.2), pronte
per gli esiti.

**4. Pannello «Revisione» e blocco dell'esportazione** — `RevisioneTesto.tsx`,
sopra Relazione dello scenario, relazione di Screening e documenti di corredo.
Regola di consegna di Libra (E.1): un testo con anche un solo controllo bloccato
**non si esporta in PDF**. Resta leggibile a schermo, con i rilievi in evidenza,
perche' chi lavora deve vedere che cosa non va per rigenerarlo o correggerlo. Il
PDF esce nella versione rivista: intestazione di livello, sostituzioni,
qualificazioni in calce. Il revisore gira nel browser: vale anche per i testi
generati prima che esistesse.

**5. Prevenire prima di bloccare** — le istruzioni di lessico
(`istruzioniLessicoPerPrompt()`) sono accodate ai prompt di Relazione, relazione
di Screening e documenti di corredo.

Scostamento da Libra, dichiarato: per REV-024 Libra prevede il blocco; la
piattaforma antepone da se' l'intestazione e registra la correzione.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable.

## 0.109.82 — 2026-09-21

**Fase 3: il lessico controllato di Libra diventa un dato del sistema**

**1. Il lessico come dati** — `src/lib/lessico/lessico.ts`: i 19 termini della
parte C di Libra, nelle quattro classi (vietato in automatico, consentito con
qualificazione, consentito tecnico, riservato al professionista), ciascuno con
il modello che ne riconosce le flessioni, la formula sostitutiva e la
qualificazione obbligatoria. `cercaTerminiLessico()` li trova in un testo: e' il
primo controllo del revisore a regole (fase 4).

**2. Un test sorveglia i testi dell'applicativo** —
`lessico.sorgenti.test.ts` fallisce se uno dei sei termini senza usi innocenti
(ricevibile, ammissibile, solido, pavimento minimo, omologabile, segnalazione
dovuta) ricompare in un testo a schermo, in un prompt per l'AI o in un PDF.
Commenti e nomi interni (tabelle, tipi, proprieta') non contano: nessun utente
li legge, e rinominarli sarebbe una migrazione senza beneficio. Gli altri
termini dipendono dal contesto («crisi» in «composizione negoziata della crisi»
e' una citazione) e li esaminera' il revisore sugli output generati.

**3. Nuova nomenclatura (scelta di Ercole).** La verifica della piattaforma
confronta l'offerta con i parametri dell'ente, non la completezza dei
documenti: vale la formula che Libra da' per «conforme».

- «Limiti di ricevibilita'» → **«Parametri di riscontro della proposta»**
- «Esito ricevibilita'» → **«Riscontro con i parametri dell'ente»**
- «Ricevibile / Non ricevibile» → **«Coerente / Non coerente con i parametri
  configurati»**, con la qualificazione obbligatoria accanto
- Giudizio finale del Ricevente: «Coerente con i parametri — documentazione
  completa / incompleta / documenti di supporto assenti», «Non coerente con i
  parametri configurati»
- Check List: «Piano solido…» → «Criticita' contenute, alcune aree di
  attenzione»; «Quadro solido» → «Nessuna criticita' netta rilevata»
- «pavimento minimo» → «termine di confronto (valore stimato, non soglia
  legale)»; indici: «Solidita' patrimoniale» → «Struttura patrimoniale»
  Toccati 27 file, prompt compresi. Le note predefinite dei
  parametri gia' salvate negli spazi esistenti si aggiornano da sole, ma solo se
  identiche al testo originale: una nota riscritta dall'ente non si tocca.

**4. Intenzioni di voto (precisazione di Ercole).** L'adesione e' un'intenzione
di voto sulla proposta nel suo insieme, con due momenti a specchio.

- Ricevente: la tabella diventa un promemoria facoltativo; la quota si ricava
  dall'attestazione e si inserisce a mano; l'ente non si esprime sul voto altrui.
- Redigente: «intenzioni di voto raccolte». Con voti incompleti il pannello
  mostra i favorevoli certi e quelli ancora possibili: se stanno dallo stesso
  lato del 25% la soglia e' gia' determinata, senza presumere nulla; se stanno
  ai due lati, la regola si ferma e lo dice.

Limiti noti: l'AI puo' ancora scrivere un termine vietato nei testi che genera
— lo intercettera' il revisore (fase 4); «sostenibile» resta nel nome della
Simulazione e in 21 file, da rivedere etichetta per etichetta.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable, lancio di prova sulla portable.

## 0.109.81 — 2026-09-21

**Fase 2, secondo passo: le regole del registro delle fonti arrivano nella scheda Proposta**

Le due regole collaudate nella 0.109.80 non erano collegate all'interfaccia
perche' alla proposta mancavano i dati da cui dipendono. Ora ci sono.

**1. Inquadramento della proposta** — nuovo pannello in testa alla scheda
Proposta, per entrambi i percorsi (`InquadramentoProposta.tsx`). Tre dati nuovi
sullo scenario, tutti facoltativi e senza default: uno scenario esistente resta
"da compilare".

- **Strumento scelto**: elenco completo — accordi degli artt. 57, 60 e 61 (con
  transazione ex art. 63), accordo transattivo in composizione negoziata
  (art. 23, c. 2-bis), concordato preventivo, piano di ristrutturazione soggetto
  a omologazione, altro. Dove non c'e' una regola collaudata il pannello mostra
  «Regola non ancora nel registro delle fonti» e nessun parametro.
- **Data di deposito**: decide la versione dell'art. 63 (dal 28/09/2024: 50/60;
  prima: 30/40). Conta la data della proposta, non quella di oggi.
- **Quota degli altri aderenti**: calcolata dalle righe, correggibile a mano. Se
  il valore a mano e quello calcolato stanno ai due lati del 25% — cioe' se la
  correzione cambia la soglia — compare un avviso esplicito.

**2. Adesione riga per riga.** Per calcolare la quota serviva un dato che la
proposta non aveva. Ogni riga si classifica come creditore pubblico (conta
nell'indebitamento, mai fra gli "altri"), altro creditore che aderisce (anche
per un importo parziale: una riga e' una categoria) o che non aderisce. Basta
una riga non indicata e il calcolo si ferma dicendo quale: nessun default
silenzioso. La piattaforma PROPONE "pubblico" — dalla mappatura dei Limiti di
Ricevibilita', dalla riga rilevante per l'ente o dal nome della categoria — ma
la proposta compare evidenziata e vale solo se confermata salvando.

**3. Due formule.** La formula mostrata e' quella del percorso: Ricevente per
una proposta ricevuta, Redigente per una da definire. In composizione negoziata
il Ricevente vede il perimetro per l'ente del proprio spazio (per uno spazio
INPS: fuori perimetro, non va istruita come transazione contributiva); il
Redigente lo vede per i quattro enti.

**4. Fonti in chiaro.** Ogni esito elenca le voci del registro che lo
sostengono. Il regime transitorio del D.L. 69/2023 compare con il parametro ma
marcato «non ancora riscontrata», con l'avviso sulla decorrenza da verificare.
Per gli accordi resta l'avviso che le percentuali di adesione degli artt. 57,
60 e 61 non sono ancora nel registro.

**5. Riscontro numerico, non giudizio.** Per le righe dei creditori pubblici il
pannello affianca la percentuale offerta al parametro («inferiore» / «non
inferiore»), ricordando che l'art. 63 si misura al netto di sanzioni e
interessi e che il riscontro non dice se l'omologazione forzosa sia
applicabile.

Tecnica: logica pura in `src/lib/proposta/inquadramento.ts` (19 test), azioni
in `src/app/actions/inquadramentoProposta.ts`; colonne nuove
`scenari.strumento_proposta`, `data_deposito_proposta`,
`quota_altri_aderenti_manuale` e `proposta_creditori.adesione`,
`importo_aderente`, con migrazione idempotente (cloud e portable). Il pannello
resta montato durante la rilettura delle righe, per non perdere cio' che si sta
compilando.

Limiti noti: l'importazione da Excel sostituisce le righe e quindi azzera le
adesioni; inquadramento e adesioni non entrano ancora nel PDF della proposta
ne' nella Relazione AI. `prettier --check` fallisce su
`src/lib/constants/ccii-thresholds.json`, che contiene TypeScript e non JSON:
preesistente, non toccato.

Verificato: type-check (entrambi i controlli), lint, test, build cloud e
portable; lancio di prova sulla portable nei due spazi, Ricevente e Redigente.

## 0.109.80 — 2026-09-21

**Fase 2: il registro delle fonti, e le prime regole di decisione**

Porta nella piattaforma le indicazioni di Libra verificate. Solo cio' che e'
confermato e deterministico: cio' che richiede campi nuovi nella scheda
Proposta o scelte di lessico resta per le versioni successive.

**1. Registro delle fonti come dati** (`src/lib/registroFonti/fonti.ts`).
Ogni voce ha identificativo stabile, atto, data di efficacia, stato (vigente,
transitorio, abrogato, prassi, da verificare) e il modo in cui e' stata
verificata. Tre regole: una voce vigente deve avere l'atto; una data di
aggiornamento di una banca dati non e' una data di efficacia; cio' che non e'
riscontrato entra come "da verificare" e non puo' sostenere un esito. Non
sostituisce la sezione Normativa, che resta divulgativa: il registro e' la
fonte che il motore cita.

Correzioni verificate: l'art. 63 e' in vigore dal **28/09/2024** (D.Lgs.
136/2024, art. 16, comma 6); la vigenza "dal 12 agosto 2026", ripetuta da Libra
in quattro consegne e poi ritirata da Libra stesso, non esiste. La disciplina
transitoria del D.L. 69/2023 (30/40%) si chiude il 27/09/2024; resta da
verificare se il suo denominatore comprenda sanzioni e interessi. Gli accordi
degli artt. 57, 60 e 61 entrano come "da verificare": riportati da Libra, non
ancora riscontrati.

**2. Il motore delle soglie cita la sua fonte.** Ogni riga porta
l'identificativo della lettera dell'art. 25-novies che la sostiene. Un test
controlla che ogni fonte citata esista e possa sostenere un esito.

**3. Due regole di decisione, per Ricevente e Redigente**
(`src/lib/registroFonti/regole.ts`). Ogni regola restituisce due formule: la
stessa norma letta da chi riceve e da chi costruisce la proposta produce
messaggi diversi.

- **Parametri del cram down (art. 63)**: la soglia si sceglie in base alla
  data della PROPOSTA, non di oggi. Dal 28/09/2024: 50% con altri aderenti
  almeno al 25%, altrimenti 60% e dieci anni, esclusi sanzioni e interessi.
  Prima: 30% o 40%. Senza data o senza quota degli aderenti la regola si
  blocca invece di scegliere. Non dichiara mai il cram down "applicabile".
- **Perimetro della transazione in composizione negoziata (art. 23, c.
  2-bis)**: solo tributi e carichi dell'Agente della Riscossione; INPS e
  INAIL esclusi, senza omologazione forzosa. Al Ricevente: "non rientra nel
  perimetro, non va istruito come transazione ex art. 63". Al Redigente: "va
  trattato con un altro strumento: accordo con transazione ex art. 63, piano
  di ristrutturazione soggetto a omologazione, concordato".

Le due regole sono pronte e collaudate, ma non ancora collegate
all'interfaccia: servono i campi della scheda Proposta (data di deposito,
quota degli aderenti, strumento scelto), che sono il prossimo passo.

**4. Correzione nel changelog.** La voce che fondava il Test Pratico
sull'art. 13, comma 2 — norma abrogata dal D.Lgs. 83/2022 — dichiara ora
l'errore e il riferimento giusto, il decreto 23 aprile 2026. Primo rilievo
di Libra.

**Test**: 15 nuovi. **353 test** in tutto.

Verificato: type-check, lint, **353 test**, build cloud e portable complete.

## 0.109.79 — 2026-09-21

**Lettera a): importo e ritardo sullo stesso debito**

Chiude il punto aperto lasciato dichiarato nella 0.109.78. Regola fissata da
Ercole: il ritardo di oltre 90 giorni si misura solo sulle partite rimaste
all'INPS, cioe' non passate a ruolo — "reputo improcedibile pensare qualcosa
di diverso".

**Il difetto.** I requisiti della lettera a) sono congiunti, ma venivano
verificati su due debiti diversi: l'importo sulle partite non a ruolo, il
ritardo dalle deleghe su TUTTI i periodi non versati, compresi quelli gia'
consegnati all'Agente della Riscossione. Il ritardo poteva quindi risultare
integrato grazie a debito che per l'Istituto e' chiuso.

**La soluzione, piu' precisa della norma letta come "c'e' un ritardo".** La
lettera a) chiede un AMMONTARE in ritardo oltre 90 giorni superiore alle
soglie. Per le partite rimaste all'INPS il ritardo si ricava dalla partita
stessa: una partita in Lista Inadempienze e' per definizione non versata, e la
scadenza di versamento e' il 16 del mese successivo. Alla soglia INPS
concorrono quindi le sole partite non a ruolo **scadute da oltre 90 giorni**,
con la stessa regola di somma di prima; le piu' recenti si dichiarano ma non
entrano. Si usa la FINE del periodo, cioe' la scadenza piu' tarda, cosi' una
partita su piu' mesi non risulta piu' vecchia del vero. Un periodo
illeggibile non riceve un'anzianita' inventata: resta fuori dalla soglia.

Le deleghe restano utili quando la Lista Inadempienze non c'e'. Quando c'e',
non sovrascrivono piu' il ritardo, e la loro nota e' presentata come dato
complessivo.

**Sulla San Michele** l'esito non cambia, ma ora e' fondato: 8 partite rimaste
all'INPS, di cui 7 con importo, scadute da 705 a 979 giorni, per 92.026,30 EUR;
l'ottava e' del 2012 a saldo zero. Il ritardo risulta integrato su queste
stesse partite, non sui 141 periodi delle deleghe.

**Test**: 6 nuovi, fra cui quello sul file reale — 139 partite a ruolo, 7
scadute oltre 90 giorni per 92.026,30 EUR. **338 test** in tutto.

Verificato: type-check, lint, **338 test**, build cloud e portable complete,
lancio di prova sulla San Michele.

## 0.109.78 — 2026-09-21

**Fase 1 della reingegnerizzazione: il motore delle soglie allineato al
registro delle fonti**

Prima delle cinque fasi concordate con Ercole dopo le consegne di Libra
(registro delle fonti, informazioni decisive, lessico, revisore, mappa dei
percorsi). Tocca solo il motore dell'art. 25-novies e la lettura dei fogli.

**1. Il ritardo di oltre 90 giorni e' un requisito PER FATTISPECIE.** Era un
campo unico, ricavato dalle deleghe INPS e riportato come lacuna generale.
Ora e' verificato riga per riga: INPS con l'Elenco Deleghe, INAIL e Agente
della Riscossione con i propri dati — oggi assenti, quindi dichiarati non
verificati. **Non si applica all'IVA**, che ha una disciplina temporale propria
(verifica di Libra, parte B). Un importo oltre soglia non basta piu': senza
ritardo i presupposti non sono integrati, con ritardo non verificato l'esito
non e' determinabile. E se il ritardo e' assente la risposta e' negativa anche
quando manca il 30%, perche' i requisiti sono congiunti.

**2. I ruoli escono dalla soglia INPS.** Regola chiarita da Ercole: una volta
consegnata la partita all'Agente della Riscossione, per l'Istituto e' chiusa e
resta solo l'attesa del riversamento — come per l'INAIL secondo la circolare
n. 28/2023. Il credito resta dell'INPS, ma ai fini dell'art. 25-novies rileva
solo per la soglia dell'Agente (lettera d). Conseguenza piu' ampia del
previsto: le inadempienze iscritte a ruolo escono dalla lettera a) SEMPRE,
anche senza il file dei ruoli. Prima si escludevano solo per evitare il doppio
conteggio con quel file.

**3. Lettera d) con i suoi requisiti.** I residui dei ruoli vanno sulla soglia
dell'Agente della Riscossione **al netto della parte sospesa**: "Sospeso" e' il
debito congelato dal giudice in attesa del merito (chiarimento di Ercole), e
un debito sotto contenzioso non e' "definitivamente accertato" come la norma
richiede. Sul file reale il sospeso e' compreso nel residuo — una cartella con
45.434,52 EUR iscritti ha lo stesso importo come residuo e come sospeso — quindi
si sottrae. La rateizzazione interrompe il conteggio sul debito originario;
data di affidamento (dal 1° luglio 2022), scadenza e stato di rateizzazione
non sono in nessun file caricato, e l'esito sopra soglia si dichiara non
determinabile.

**4. L'IVA separata dagli altri tributi.** La soglia dell'Agenzia delle
Entrate riguarda solo il debito IVA da liquidazioni periodiche (LIPE). Con
un'unica categoria "Fiscale" anche IRES e IRAP finivano nella soglia IVA. Ora
ci sono due categorie: **"IVA da liquidazioni periodiche"**, qualificata, e
**"Altri tributi"**, fuori soglia salvo affidamento all'Agente. Modifica delle
categorie concordate: le posizioni gia' salvate come "Fiscale" non alimentano
piu' la soglia IVA e vanno ricategorizzate.

**5. Lessico e termini.** "Segnalazione dovuta" sparisce dal motore: il motivo
dell'IVA la scriveva trenta righe sotto la regola che la vieta. Al suo posto
"presupposti oggettivi rilevati". Ogni esito sopra soglia riporta il termine di
invio dell'ente: 60 giorni per INPS, INAIL e Agente della Riscossione, 150 per
l'IVA dalla scadenza della LIPE. L'applicabilita' nel tempo (comma 4) e'
dichiarata come non verificata.

**Lancio di prova sulla San Michele** (Lista Inadempienze, Ruoli, denunce e
deleghe del Cassetto): soglia INPS calcolata sulle sole 8 partite non a ruolo,
92.026 EUR; 139 partite escluse con il motivo; ruoli 70.099 EUR di residuo,
51.919 EUR sospesi ed esclusi, 18.180 EUR sulla soglia dell'Agente con i
requisiti non verificabili dichiarati.

**Punto aperto emerso dal lancio**: il ritardo oltre 90 giorni e' calcolato su
tutti i periodi non versati, compresi quelli gia' passati a ruolo. I requisiti
della lettera a) sono congiunti e dovrebbero riguardare lo stesso debito — le
sole partite non a ruolo. Sulla San Michele l'esito non cambia; su altri casi
potrebbe. Lasciato dichiarato invece di improvvisare un incrocio fra file.

**Test**: 11 test del motore aggiornati — verificavano soglie superate sul
solo importo — piu' 12 nuovi sulla regola temporale, sul lessico e sulla
separazione dell'IVA. **332 test** in tutto.

Verificato: type-check, lint, **332 test**, build cloud e portable complete.

## 0.109.77 — 2026-09-21

**Il V.E.R.A. non sparisce piu' in silenzio**

La 0.109.76 gestiva due sovrapposizioni — due saldi dello stesso ente,
tabella contro fogli — ma non la terza: il V.E.R.A. caricato insieme alla
Lista Inadempienze o ai Ruoli Esattoriali, con la tabella senza righe
previdenziali.

Verificato nel codice, il difetto non era un conteggio doppio ma una SCELTA
SILENZIOSA: gli elenchi finivano nel non versato, che l'indicatore legge
prima del V.E.R.A., e il V.E.R.A. veniva ignorato senza che nessuno lo
sapesse. E' il default silenzioso che la regola di Ercole vieta.

Ora e' la terza sovrapposizione (`vera:elenchi`): il V.E.R.A. comprende
inadempienze e ruoli, e la conferma resta bloccata finche' non si sceglie
quale fonte rappresenta il debito. La scelta arriva alla pagina, che la
applica: scelto il V.E.R.A., il non versato degli elenchi non si salva e
l'indicatore usa l'esposizione del V.E.R.A. Il riepilogo dichiara la fonte
scelta, e le note di inadempienze e ruoli lo rispettano invece di dire
"sommato" quando non lo sono.

**Nota non piu' fuorviante**: "Non versato certificato: 1.213.831 EUR"
compariva secca anche quando quella cifra non era la fonte usata, e chi si
fermava alla prima riga non arrivava alla nota che la correggeva.

**4 test nuovi** (322 in tutto): V.E.R.A. con inadempienze, V.E.R.A. con
ruoli, il solo V.E.R.A. senza scelte, inadempienze e ruoli senza V.E.R.A. che
si riconciliano da soli.

**Lancio di prova** con i tre file insieme: avviso comparso, conferma
bloccata, sbloccata dopo la scelta, fonte dichiarata nel riepilogo.

**Sull'ambiente di collaudo**, due scoperte. Ogni avvio del sandbox falliva
al primo colpo perche' il comando che fermava i server precedenti conteneva il
proprio stesso bersaglio e uccideva se' stesso: ora non succede piu'. E le
operazioni lunghe — build completa, test, lint insieme — superavano il tempo
massimo di un singolo comando e si interrompevano senza output: ora sono
spezzate, la build gira in background e se ne attende la fine.

Verificato: type-check, lint, **322 test**, build cloud e portable complete.

## 0.109.76 — 2026-09-21

**Ruoli esattoriali, forma "saldo", sovrapposizioni fermate — e l'elenco dei
file che non sparisce piu'**

Collaudo di Ercole: riconoscimento e mappatura funzionavano ("in estasi"),
poi tutto sembrava perso ("in depressione"). Tre problemi, piu' quattro
trovati dal lancio di prova.

**1. L'elenco dei file spariva.** "Prospetti" e "a mano" erano due viste
alternative: aggiungere le righe di un prospetto passava alla vista manuale e
NASCONDEVA l'elenco — i file c'erano ancora, ma non si vedevano, e il secondo
file da mappare diventava irraggiungibile. Ora convivono: sopra i file con il
loro stato, sotto la tabella che raccoglie tutto.

**2. I ruoli degli anni passati venivano scartati.** Trattata come
"dettaglio", la lista dei ruoli vedeva le cartelle notificate nel 2019, 2021
e 2022 come "fuori dal triage". Ma una cartella ancora aperta e' debito di
OGGI: la data dice solo quando e' nata. Movimenti e residui si somigliano
nella forma e sono opposti nel significato. Nuova forma **SALDO**: residui
aperti, tutti nell'anno del triage; gli altri anni restano vuoti, perche' una
fotografia di oggi non dice com'era il debito un anno fa.

I **Ruoli Esattoriali** sono ora un tipo riconosciuto, senza bisogno di
mappatura, e si leggono come saldo. Il credito resta dell'ente che l'ha
iscritto a ruolo — INPS se il ruolo e' INPS, mai commerciale: l'Agente della
Riscossione lo incassa, non ne e' titolare (regola fissata da Ercole).

**3. Inadempienze e ruoli contati due volte.** Scoperto sui dati: la Lista
Inadempienze ha una colonna "Fase di Lavorazione", e 139 righe su 147 sono
"INADEMPIENZA ISCRITTA A RUOLO" — cioe' gia' dentro i ruoli. Non si incrocia
per periodo e codice: i due file non parlano la stessa lingua (periodi contro
cartelle, importi con e senza sanzioni). Si usa il campo dell'istituto: con
i ruoli caricati, le partite gia' a ruolo si escludono e si dichiara quante e
per quanto. Una riga ha la fase vuota: senza l'informazione non si esclude.

**Rete di sicurezza per i casi senza regola** — "un warning grande come una
casa", nelle parole di Ercole. Due situazioni fermano la conferma finche' non
si sceglie:

- due SALDI dello stesso ente mappati a mano;
- posizioni previdenziali in tabella E fogli dell'istituto sullo stesso
  debito — la tabella avrebbe avuto la precedenza in silenzio.
  Nessun default silenzioso: il pulsante di conferma resta disabilitato.

**Trovati dal lancio di prova**, tutti prima della consegna:

**a. La categoria proposta dall'ente non veniva mai inserita.**
L'inserimento non era andato a segno, e un controllo superficiale l'aveva
scambiato per buono perche' la parola "Previdenziale" compariva comunque fra
le opzioni.

**b. Il pannello sceglieva da solo la modalita' "riga per riga"** trovando
una colonna tipo "Natura": la proposta dall'ente allora non contava, e il
risultato era zero posizioni. Ora si parte sempre da "tutto il file", con un
suggerimento se una colonna utilizzabile c'e'.

**c. Aggiornamenti da uno stato vecchio.** Cambiare l'ente e poi la forma
cancellava la categoria appena proposta. Tutti gli aggiornamenti della
mappatura partono ora dallo stato corrente.

**d. Ricaduta silenziosa.** In modalita' riga per riga, un valore non
tradotto ricadeva sulla categoria del file: un'IVA non tradotta finiva in
"previdenziale", mentre l'interfaccia diceva "non usare". Ora viene scartata
e dichiarata.

Correzione di un numero dato a Ercole durante l'analisi: le righe di dati
delle inadempienze sono 147 (non 148 — la 148a del foglio e' un'etichetta di
fondo pagina), di cui 139 a ruolo e 8 no.

**Test nuovi**: forma saldo, categoria dall'ente, ruoli riconosciuti e
sommati su tutte le date, esclusione delle 139 righe sul file reale,
sovrapposizioni (saldi dello stesso ente, enti diversi, tabella contro fogli,
tabella solo commerciale), nessuna ricaduta silenziosa. **318 test** in tutto.

**Lancio di prova sullo scenario di Ercole**: sei file caricati insieme, i
ruoli riconosciuti da soli, un prospetto sconosciuto mappato a saldo con
l'ente INPS, la categoria proposta; dopo "aggiungi alla tabella" l'elenco dei
file resta visibile, la tabella sotto, l'avviso di sovrapposizione compare e
la conferma e' bloccata.

Nota sull'ambiente: i collaudi si inceppavano a ogni giro sull'MFA gia'
registrato. Ora la chiave si conserva alla prima registrazione e i codici si
generano da li'.

Verificato: type-check, lint, **318 test**, build cloud e portable complete.

## 0.109.75 — 2026-09-21

**I file caricati in due tempi non si perdono piu'**

Segnalato da Ercole: caricato il bilancio 2022 e poi il 2021, il primo
spariva.

Causa: un campo di caricamento del browser SOSTITUISCE il proprio elenco a
ogni nuova scelta, e io lo prendevo cosi' com'era. Funzionava solo
selezionando tutti i file insieme nella finestra — cosa che nessuno fa. Lo
stesso difetto c'era nell'area dei prospetti, doppio: oltre all'elenco dei
file venivano sostituite anche le etichette di riconoscimento, quindi un
secondo caricamento cancellava l'esito del primo.

Ora i file si ACCUMULANO (`accumulaFile`), ciascuno con una × per toglierlo.
Lo stesso file scelto di nuovo non si duplica — stesso nome e stessa
dimensione — mentre due file omonimi ma diversi restano entrambi. Il campo si
svuota dopo ogni scelta: senza, riscegliere lo stesso file non produce alcun
evento e sembra che il clic non funzioni.

**4 test** sulla regola di accumulo.

**Lancio di prova** eseguito come lo aveva fatto Ercole, con scelte separate:
bilancio 22 poi 21 — entrambi presenti; 22 riscelto — una sola occorrenza; 21
tolto con la × — sparito; due prospetti caricati in due tempi — il primo resta
presente e riconosciuto.

Verificato: type-check, lint, **305 test**, build cloud e portable complete.

## 0.109.74 — 2026-09-21

**Mappatura dei prospetti liberi — e la tabella che finalmente alimenta il
semaforo**

Consegna richiesta pulita e completa. Contiene la mappatura, ma anche due
difetti trovati ripercorrendo il flusso, piu' gravi della funzione nuova.

**1. La tabella delle posizioni NON alimentava il semaforo.** Costruita nella
0.109.69 per raccogliere i numeri reali delle soglie, non era mai stata
collegata all'indicatore, che continuava a leggere solo il V.E.R.A. e i campi
dell'anagrafica. Chi inseriva le posizioni a mano non vedeva cambiare nulla.
Ora `valoriSoglieDaPosizioni` traduce la tabella nei valori del test — debito
dell'anno del triage per categoria, termine di paragone dalla colonna di
riferimento — e le posizioni hanno la PRECEDENZA sui campi dell'anagrafica,
che restano come ripiego per le aziende verificate prima. Una categoria senza
righe torna null, non zero: un'assenza non deve diventare un "debito zero".

**2. Le posizioni del triage restavano solo sullo schermo.** Il pulsante di
salvataggio della tabella diceva di confermare prima i dati anagrafici — e
alla conferma le posizioni non venivano salvate. Ora la tabella comunica le
proprie righe alla pagina, che le salva insieme all'azienda PRIMA di calcolare
l'indicatore. La tabella si salva per intero: e' l'unica superficie dove le
posizioni si vedono e si correggono, a mano e dai prospetti insieme.

**3. Importi divisi per mille.** Il test del riepilogo ha trovato che
"418.709" veniva letto come quattrocentodiciotto virgola settecentonove: il
separatore delle migliaia all'italiana scambiato per la virgola decimale
inglese, senza errori ne' avvisi. E il lettore dei fogli INPS aveva il difetto
opposto — toglieva sempre i punti, leggendo "35.25" come 3525. Due funzioni che
sbagliavano in direzioni opposte sono ora una sola regola,
`leggiImportoItaliano`, con **7 test** sui casi reali.

**La mappatura.** Un prospetto non riconosciuto non si scarta: si apre un
pannello con l'anteprima delle prime righe, e chi lo carica indica ente,
forma, colonne e categoria. Le due forme scelte da Ercole: RIEPILOGO (una
colonna per anno) e DETTAGLIO (una riga per movimento con una data, sommata
per anno — la forma degli estratti conto, dei partitari e degli stessi fogli
INPS). La categoria si da' per tutto il file, oppure da una colonna i cui
valori si traducono uno per uno.

La piattaforma PROPONE gli abbinamenti dai nomi delle intestazioni ma non li
applica da se', e nessun modello interpreta le colonne: la lettura del
documento resta di chi lo conosce. Prima di aggiungere, si mostra l'esito —
quante posizioni, quali righe scartate e perche', quali anni restano fuori
dai tre del triage.

**La firma del tracciato ignora gli anni.** Un riepilogo "2026|2025|2024"
diventa "2027|2026|2025" l'anno dopo: con gli anni dentro la firma, lo stesso
tracciato sembrerebbe diverso ogni anno e la mappatura salvata non servirebbe
mai. Salvata per ente e firma, al caricamento successivo lo stesso tracciato
dello stesso ente si riconosce e si applica da solo.

**25 test sulla mappatura**, fra cui: firma stabile fra un anno e l'altro;
anno letto da date in ogni forma, compreso il numero seriale di Excel che
letto come numero darebbe un anno di cinque cifre; somma per anno nel
dettaglio invece di una riga per movimento; anni fuori finestra dichiarati;
categoria da colonna. **3 test** sul collegamento fra tabella e soglie.

**Lancio di prova** su un partitario costruito apposta (fra i file reali
nessuno e' di struttura sconosciuta), con una riga-titolo prima
dell'intestazione e importi all'italiana: riconosciuto come sconosciuto,
intestazione individuata saltando il titolo, categoria tradotta dalla colonna
"Natura", esito mostrato ("si estraggono 3 posizioni — anni fuori: 2022"),
righe aggiunte alla tabella con i totali corretti.

Verificato: type-check, lint, **301 test**, build cloud e portable complete.

**Non verificato end-to-end**: il riconoscimento automatico al SECONDO
caricamento dello stesso tracciato. Richiede una conferma completa e un
secondo triage, che il sandbox non consente senza caricamento su Blob. La
logica e' coperta dai test della firma e dell'estrazione.

## 0.109.73 — 2026-09-21

**Il triage rimesso in ordine: due livelli, un solo punto di caricamento**

Rilievo di Ercole: la schermata mostrava due strade in parallelo — la tabella
a mano e, sotto, i campi fissi per V.E.R.A. e tre fogli INPS — contraddicendo
l'impianto concordato. E non si capiva che l'XBRL potesse essere piu' d'uno.

**Livello 1: solo visura e XBRL, e l'XBRL MULTIPLO.** Documenti pubblici,
recuperabili da chiunque, identici per Ricevente e Redigente. Ogni bilancio
porta due esercizi, quindi due bilanci danno tre anni di indici; il campo
singolo lo faceva sembrare impossibile. Servono al quadro d'insieme, mai al
test delle soglie. Il V.E.R.A. esce da qui: e' documentazione a corredo, non
presupposto del triage.

**Livello 2: una sola area di caricamento per la posizione debitoria.** Alla
domanda "hai prospetti?" si risponde caricando N file di qualunque natura, e la
piattaforma li riconosce da sola.

**Riconoscimento automatico** (`riconosciProspetto`): dalle INTESTAZIONI, mai
dal nome del file — lo stesso dato arriva con nomi diversi secondo il punto di
prelievo, e un nome non prova nulla sul contenuto. Riconosce V.E.R.A., denunce
nelle due varianti, deleghe per periodo, F24 aggregato e inadempienze.
L'ordine dei tentativi conta: l'F24 aggregato va riconosciuto PRIMA
dell'Elenco Deleghe, perche' condivide alcune intestazioni ma non porta il
dettaglio per periodo.

**6 test di riconoscimento sui file reali** di Ercole, entrambe le famiglie
(Cassetto e INPS-CPC): 6 su 6.

Il riconoscimento si mostra SUBITO, accanto a ogni file, prima della conferma:
chi carica deve sapere se la piattaforma ha capito, non scoprirlo dopo nel
riepilogo. I file non riconosciuti vengono dichiarati e non usati — la
mappatura manuale delle colonne non e' ancora disponibile.

**Difetto trovato guardando il lancio di prova.** Deleghe per periodo e F24
aggregato finivano nello stesso posto: caricandoli entrambi, vinceva il primo
arrivato — e se era l'aggregato, il ritardo diventava non calcolabile mentre il
file buono veniva scartato come duplicato. Ora il dettaglio prevale sempre,
e l'aggregato scartato viene dichiarato.

**Il campo manuale dei contributi dovuti e' eliminato.** E' la colonna di
riferimento della tabella delle posizioni. Resta la dichiarazione sui
lavoratori, che nessun documento riporta.

**Lancio di prova** eseguito: nessun campo V.E.R.A. fisso, nessun blocco
"Fogli INPS", XBRL multiplo presente, i cinque file caricati insieme
riconosciuti ciascuno con il proprio tipo.

Verificato: type-check, lint, **273 test**, build cloud e portable complete.

## 0.109.72 — 2026-09-20

**Cruscotto di sintesi in testata alla scheda azienda**

Idea di Ercole: chi torna su una posizione dopo settimane, o ne lavora molte,
non deve ricostruire a mente dove era rimasto. Una striscia compatta con
semaforo, fattore determinante, copertura informativa e data.

**In testata e non nella sola Anagrafica**: chi torna non entra sempre da li',
spesso apre direttamente lo Screening o la Posizione Ente.

**Il rischio che la componente evita.** Numeri di una verifica vecchia,
mostrati come se fossero di oggi, sono PEGGIO di nessun numero: chi apre la
scheda li legge come stato attuale e riparte da li'. La data e lo stato di
validita' stanno percio' accanto ai numeri, non sepolti altrove; oltre i sei
mesi i numeri restano leggibili ma attenuati, con l'avviso che una posizione
previdenziale cambia in quel tempo.

**I valori si RICALCOLANO, non si memorizzano.** L'indicatore e' costruito
cosi' di proposito: non essendo salvato non puo' divergere dai dati.
Conservarne una copia nel cruscotto avrebbe reintrodotto il problema che si
era evitato — un pannello che mostra numeri che il resto della piattaforma ha
gia' superato.

Se non c'e' mai stata una verifica non si mostra nulla: un cruscotto vuoto
occuperebbe spazio senza dire niente. E si mostrano POCHE cose — quindici
numeri non rinfrescano la memoria, la sovraccaricano.

Verificato: type-check, lint, **267 test**, build cloud e portable complete.

**Collaudo a schermo PARZIALE.** Il sandbox portable non arriva a una scheda
azienda con verifica completata: il caricamento su Blob non funziona li', e
il percorso si ferma alla schermata "presa in carico, con riserva" — che
peraltro funziona e dichiara il motivo ("Solo file PDF sono ammessi",
sollevato da un file di prova sbagliato). Il cruscotto e' verificato a
livello di compilazione e di innesto nel layout, non visto con dati reali.

## 0.109.71 — 2026-09-17

**Due famiglie di tracciati dello stesso ente, e un messaggio che mandava
nella direzione sbagliata**

Collaudo di Ercole con file prelevati da un punto diverso del sistema INPS.
Quattro difetti, in ordine di gravita'.

**1. Il messaggio nominava il dato sbagliato.** Il riquadro diceva "esposizione
previdenziale non disponibile: carica la Posizione V.E.R.A." mentre
l'esposizione era li', 1.213.831 EUR letti dalla Lista Inadempienze e scritti
due righe sopra. Mancavano i contributi DOVUTI, dalle denunce non riconosciute.

Il motore scrive gia', riga per riga, il motivo vero di ogni esito non
determinabile; l'indicatore lo buttava via e lo sostituiva con una frase
generica. E' la terza volta che lo stesso difetto si presenta: un messaggio
scritto a monte che ignora il motivo disponibile a valle. Ora si usa il
motivo del motore.

**2. La soglia assoluta veniva taciuta.** Con i contributi dovuti ignoti, il
concorso dei due requisiti non e' verificabile — formalmente corretto, ma
tacere che 1,2 milioni superano di settanta volte i 15.000 nasconde
l'informazione piu' rilevante dietro una formula. Ora il motivo dichiara il
superamento assoluto E la ragione per cui il 30% non e' calcolabile.

**3. Un anno senza denunce compariva come "0 EUR".** Sembra un dato rilevato ed
e' assenza di dato. Su un'azienda che non presenta denunce da due anni la
differenza e' tutto: ora si scrive che nel file non c'e' nessuna denuncia per
quell'anno, non che il dovuto e' zero.

**4. Varianti dello stesso tracciato.** Lo stesso dato esce dai sistemi
dell'Istituto con intestazioni diverse secondo il punto di prelievo: dal
Cassetto "Periodo comp." / "Data present.", da INPS-CPC "Periodo Competenza" /
"Data di Trasmissione". Il lettore ne riconosceva una sola e rifiutava un file
corretto dicendo che mancavano colonne che c'erano, con altro nome. Ora c'e' un
repertorio di varianti, e il periodo si legge in entrambi i versi (09/2024 e
2024/09).

**Il file F24 di INPS-CPC non e' una variante: e' un altro dato.** Porta anno,
posizione e importo pagato, senza periodo di competenza ne' data di
versamento — quindi il ritardo di oltre 90 giorni NON e' calcolabile, perche'
si misura sul singolo versamento. Viene riconosciuto e dichiarato come tale,
indicando che serve l'Elenco Deleghe del Cassetto: e' il massimo dettaglio
ottenibile senza passare dall'Agenzia delle Entrate, dove diventa mestiere di
altri.

**5 test nuovi** (267 in tutto), scritti sui file reali forniti da Ercole:
entrambe le famiglie di intestazioni, il periodo nei due versi, l'anno senza
denunce che non vale zero, i 19 periodi mancanti del caso reale, e la soglia
assoluta dichiarata sia quando e' superata sia quando non lo e'.

**Lancio di prova** con i file della famiglia INPS-CPC: il messaggio ora
riporta "Soglia assoluta di 15.000 EUR: 1.213.831 EUR — SUPERATA. Manca invece
il totale dei contributi dovuti...".

Verificato: type-check, lint, **267 test**, build cloud e portable complete.

## 0.109.70 — 2026-09-17

**Chi opera nello spazio si sceglie, e le strutture dei prospetti non si
mescolano fra enti**

Il canale con l'INPS resta preferenziale, ma non esclude gli altri enti ne' i
soggetti che devono valutare una proposta. Serviva dirlo esplicitamente,
invece di lasciarlo dedurre.

**Selezione dell'ente nei Limiti di Ricevibilita'.** Il campo `ente_25novies`
esisteva gia' come enum con vincolo, ma nessuna interfaccia lo faceva
scegliere: si valorizzava solo per riconoscimento automatico dagli alias, e
dove il nome era ambiguo restava vuoto — con l'effetto, gia' visto, di far
valutare tutte e quattro le soglie e renderle indeterminate. Ora e' una scelta
esplicita, con l'alias mantenuto come gancio.

**Agenzia delle Entrate e Agenzia Entrate-Riscossione restano DISTINTE**, non
accorpate in un flag solo: hanno soglie diverse — IVA e 10% del volume
d'affari la prima, carichi affidati con soglie per forma giuridica la seconda.
Unirle avrebbe significato non sapere quale applicare, e riprodurre il difetto
delle soglie altrui indeterminate corretto nella 0.109.68.

**Nuovo valore `NON_PUBBLICO`.** Non e' un creditore qualificato: e' chi
analizza la situazione in ottica CCII — il professionista che redige, o un
terzo che valuta l'impatto di una proposta. Per lui le soglie servono TUTTE, e
il motore non filtra. La ragione, scritta nel codice: un'azienda con
dipendenti e' obbligatoriamente in relazione con INPS, INAIL e Agenzia delle
Entrate, e li' si gioca la differenza fra uno stralcio commerciale — dove
nella peggiore ipotesi e' il creditore ad assorbire l'insussistenza — e una
posizione previdenziale, che ha risvolti su pensioni e sostegni al reddito e
richiede percentuali diverse.

**Strutture dei prospetti memorizzate per ENTE e firma.** Nuova tabella
`strutture_prospetto` con chiave unica (ente, firma). La firma delle
intestazioni da sola non basta: nello spazio di un soggetto non pubblico
arrivano prospetti di tutti e quattro gli enti, e due tracciati diversi
possono avere intestazioni simili. Senza l'ente nella chiave, un estratto
INAIL erediterebbe la mappatura di un tracciato INPS.

**1 test nuovo** (262 in tutto): NON_PUBBLICO non filtra e vede anche la riga
INAIL, mentre lo spazio INPS vede solo la propria.

**Lancio di prova** eseguito: il selettore compare nei Limiti di
Ricevibilita' con tutte e cinque le voci.

Verificato: type-check, lint, **262 test**, build cloud e portable complete.

**NON incluso**: il caricamento dei prospetti con riconoscimento della firma e
mappatura delle colonne. La tabella che lo sorregge c'e'; l'interfaccia no.

## 0.109.69 — 2026-09-16

**Le posizioni debitorie diventano la struttura; i fogli INPS una
scorciatoia**

Due correzioni di impianto volute da Ercole, entrambe strutturali.

**1. Il bilancio non regge il test delle soglie.** Regola fissata: l'XBRL
serve alla fotografia d'insieme, agli indici e alle rappresentazioni
grafiche; le soglie si calcolano SOLO su numeri reali caricati, riferiti a
tre anni — anno di elaborazione del triage, precedente e ancora precedente,
quest'ultimo per il trend.

Il motivo e' strutturale, non di qualita' dei dati: la voce D.13 dello schema
civilistico e' "debiti verso istituti di previdenza e di sicurezza sociale" e
mette INPS e INAIL nella stessa riga. Nessuna azienda li separa, perche' il
bilancio non glielo chiede. Un test che riguarda un ente solo non puo'
poggiare su un dato che ne contiene due.

**2. I tre fogli INPS non possono essere l'impianto portante.** Sono artefatti
di QUELL'ente: l'Agenzia delle Entrate ha il cassetto fiscale e le LIPE,
l'INAIL i propri estratti, un ente commerciale niente di simile. Costruirci
sopra avrebbe richiesto una variante per ogni ente nuovo.

La via generica diventa la struttura: **righe con categoria, tre anni e
provenienza**, senza presunzioni sull'ente. I fogli INPS compilano QUESTE
stesse righe piu' in fretta — stessa destinazione, percorso piu' breve — e
sono etichettati come scorciatoia valida per un ente solo. Il motore delle
soglie non sa da dove arrivino i numeri: e' cio' che rende l'aggiunta di un
ente una configurazione invece che uno sviluppo.

**Le soglie non hanno tutte la stessa forma.** INPS misura il 30% dei
contributi DOVUTI, l'Agenzia delle Entrate il 10% del VOLUME D'AFFARI, INAIL
e AER importi assoluti. La riga porta percio', accanto al debito, il termine
di paragone che quella categoria richiede — e solo dove serve: chiederlo su
una riga commerciale sarebbe chiedere un dato inutile.

**Cinque categorie**: previdenziale, assicurativo, fiscale (creditori pubblici
qualificati, concorrono al test) piu' commerciale e altri (fuori soglia, ma
necessari al totale, agli indici e al rapporto fra creditori privati e debito
complessivo degli artt. 63 e 88). Previdenziale e assicurativo restano
DISTINTI, proprio perche' il bilancio li accorpa.

**9 test sul modello**, fra cui: commerciali e altri non entrano nella soglia
ma restano nel totale; il termine di paragone si somma fra piu' posizioni
della stessa categoria e torna NULL se nessuna lo porta (zero darebbe una
soglia del 30% pari a zero, rendendo "oltre soglia" qualunque importo); la
variazione fra anni e' NULL senza anno precedente, perche' zero direbbe
"stabile" e qui non si sa.

**Lancio di prova** eseguito end-to-end: la domanda "hai prospetti?" compare,
la tabella mostra le cinque categorie e i tre anni ricavati dalla data di
verifica, la colonna del riferimento c'e', e il semaforo resta corretto.

Verificato: type-check, lint, **261 test**, build cloud e portable complete.

**NON incluso**: il caricamento dei prospetti liberi con mappatura delle
colonne. La scelta "Si, ho dei prospetti" lo dichiara apertamente e rimanda
all'inserimento manuale — sono le stesse righe, e quando i prospetti
arriveranno compileranno esattamente quella tabella. Consegnare meta' funzione
spacciandola per intera sarebbe stato peggio.

## 0.109.68 — 2026-09-16

**Il triage vale anche per il Redigente**

Analisi richiesta da Ercole: verificare se le implementazioni fatte per il
Ricevente siano mutuabili o richiedano una variante. Esito: **il triage e'
riusabile quasi per intero**, perche' il Redigente dispone degli stessi
documenti di partenza — visura, XBRL e V.E.R.A. direttamente, mentre deleghe
di pagamento, denunce mensili e debito contabilizzato si prelevano dal
Cassetto Previdenziale bidirezionale dell'azienda.

Nessuno dei componenti del triage distingueva i due percorsi. Da qui tre
difetti, tutti corretti.

**1. Il "Procedi" generava lo screening sbagliato.** Chiamava sempre
`generaScreeningAziendaAction` — la versione Ricevente, basata sulle
direttrici dell'ente. Un Redigente si ritrovava l'analisi dell'altro
percorso. Ora biforca come gia' fa la schermata Screening: per NON_ENTE la
pre-compilazione della Check List Ministeriale.

**2. Un fatto accertato si perdeva per una lacuna altrove.** Bastava UNA riga
di soglia non determinabile perche' l'intero esito diventasse indeterminato.
Per lo spazio ENTE, che valuta una sola soglia, era indifferente; per il
Redigente, che le valuta tutte e quattro — deve sapere se l'impresa rischia la
segnalazione da INPS, INAIL, Agenzia Entrate o Agente della Riscossione —
avrebbe prodotto "approfondimenti necessari" quasi sempre, **nascondendo una
soglia effettivamente superata dietro la mancanza di un dato che riguardava un
altro ente.**

La regola, ora isolata in `sintesi.ts` con **5 test**: una soglia superata e'
un FATTO e vale anche con lacune altrove; solo quando nessuna risulta superata
E qualcosa manca non si conclude, perche' la risposta potrebbe stare proprio
nel dato mancante.

**3. La provenienza dei fogli non era indicata.** Il Redigente ha accesso agli
stessi dati ma deve sapere dove prenderli: la schermata ora indica il Cassetto
Previdenziale bidirezionale per NON_ENTE.

Verificato: type-check, lint, **252 test**, build cloud completa.

**Resta da decidere**: la voce "Verifica salute azienda" e' oggi visibile a
entrambi i percorsi senza filtro. Ora e' una scelta coerente, ma era stata
presa per omissione.

## 0.109.67 — 2026-09-16

**Il ripristino falliva sui vincoli di nullabilita'**

Segnalato da Ercole sulla verifica di un backup di produzione (105 tabelle,
594 righe):

    cannot create not-null constraint "debiti_ente_id_not_null"
    on column "id" of table "debiti_ente_per_scenario_legacy"

Causa: da PostgreSQL 17 la nullabilita' di una colonna compare anche in
`pg_constraint`, come vincolo con un nome proprio. Il generatore del backup
raccoglieva TUTTI i vincoli e li riapplicava dopo i dati — quindi scriveva il
NOT NULL **due volte**: una nella definizione di colonna (da `is_nullable`) e
una come `ALTER TABLE ... ADD CONSTRAINT`. Sulla tabella di archivio la doppia
dichiarazione entrava in conflitto e faceva fallire l'intero ripristino.

I vincoli di tipo `n` sono ora esclusi dalla fase successiva ai dati. La
distinzione, scritta nel codice: la nullabilita' appartiene alla COLONNA;
quelli riapplicati dopo i dati servono per chiavi, unicita' e CHECK — vincoli
che il caricamento deve poter violare temporaneamente.

**2 test nuovi** (247 in tutto), scritti sul caso reale: il backup non emette
piu' NOT NULL fra i vincoli riapplicati, **e** il database ripristinato
conserva comunque la nullabilita' — perche' escludere il vincolo non deve
significare perderlo, altrimenti il ripristino accetterebbe righe che
l'originale rifiutava.

Verificato: type-check, lint, **247 test**, build cloud completa.

**Nota**: il difetto era nel GENERATORE, quindi i backup gia' prodotti lo
contengono. Vanno rigenerati con questa versione prima di poter essere
ripristinati.

## 0.109.66 — 2026-09-11

**La visura trattenuta veniva distrutta anche quando lo screening falliva**

Segnalato da Ercole: la visura non arrivava dal triage e ha dovuto
ricaricarla.

Causa: l'eliminazione del file stava in un blocco `finally` — "riuscita o
fallita che sia la generazione, il file non deve restare li'" — e nella
0.109.65 ho aggiunto la conservazione senza guardare in quale ramo avvenisse
la distruzione. Bastava una generazione non riuscita (crediti esauriti, AI non
raggiungibile) perche' la visura appena fornita venisse distrutta lo stesso:
**proprio il caso in cui la conservazione serviva.**

La regola corretta, ora esplicita: **si distrugge quando il documento ha
finito il suo lavoro, non quando il lavoro e' stato soltanto tentato.**

Resta fermo tutto il resto — un file caricato ORA per questa generazione si
elimina comunque, riuscita o fallita che sia: e' stato fornito per questa
operazione, non deve sopravviverle, e l'operatore ce l'ha ancora sul proprio
computer.

Estratta in `conservazioneVisura.ts` con **3 test** che coprono i tre casi
distinti. E' il secondo errore di fila sullo stesso punto — la prima volta non
avevo guardato dove avveniva l'eliminazione, la seconda l'avrei rifatto: una
condizione dentro un `finally` non e' raggiungibile da nessun test, e finche'
resta li' continuera' a sfuggire.

Verificato: type-check, lint, **245 test**, build cloud completa.

## 0.109.65 — 2026-09-11

**La visura resta fino allo screening, e i documenti si chiedono solo se
vanno aggiornati**

Rilievo di Ercole: lo Screening richiedeva file che l'azienda aveva gia'
fornito nel triage, poche schermate prima. E aveva ragione anche sulla forma:
non "carica i documenti", ma "vuoi aggiornarli?".

**La visura viene trattenuta.** La piattaforma elimina sempre i documenti dopo
l'elaborazione, e applicata alla lettera quella regola faceva distruggere la
visura subito dopo l'estrazione — per poi richiederla due schermate dopo.

Deroga circoscritta e dichiarata: riguarda SOLO la visura (atto pubblico del
Registro Imprese, non documento riservato), dura il tempo di un passaggio, e
l'eliminazione avviene DENTRO la generazione dello screening — non affidata a
una pulizia periodica che qualcuno puo' dimenticare di configurare. Insieme al
file si azzera il riferimento: un puntatore a un file eliminato e' peggio di
nessun puntatore, perche' la schermata direbbe "disponibile" e la generazione
fallirebbe.

**La domanda al posto della richiesta.** Se ci sono documenti pregressi, la
schermata li elenca e chiede se aggiornarli: al "si" compaiono i caricamenti,
al "no" si genera con quello che c'e'. Se non c'e' nulla di pregresso, si
torna alla richiesta normale — chiedere "vuoi aggiornare?" a chi non ha
caricato niente sarebbe peggio del problema che si voleva risolvere.

**La condizione e' stata estratta e coperta** (`documentiGiaPresenti.ts`,
**6 test**). Era una condizione dentro il JSX: nessun test poteva
raggiungerla, e verificarla richiedeva un'azienda con i documenti giusti — che
nel sandbox non si puo' costruire, perche' il caricamento su Blob non
funziona in portable. Estrarla ha trasformato una condizione non verificabile
in una regola dimostrata, incluso il caso di confine in cui i documenti
spariscono fra una schermata e l'altra.

**Lancio di prova** eseguito: su un'azienda senza documenti pregressi la
schermata si comporta come prima, senza regressioni. Il blocco della domanda
non e' verificabile in sandbox per il motivo detto sopra — e' coperto dai
test della regola, non dall'esecuzione.

Verificato: type-check, lint, **242 test**, build cloud e portable complete.

## 0.109.64 — 2026-09-11

**La colonna del ritardo non era nella SELECT**

Contraddizione segnalata da Ercole, e lampante: il riepilogo diceva "44
periodi oltre 90 giorni" e il semaforo, due centimetri sotto, chiedeva di
caricare l'Elenco Deleghe — che era gia' caricato, in un punto che avevo
costruito io.

Causa: nella 0.109.63 la colonna `ritardo_oltre_90_giorni` veniva LETTA dal
risultato della query ma non era stata aggiunta alla SELECT. Due sostituzioni
automatiche non erano andate a segno e non le avevo verificate: il valore
arrivava sempre `undefined`, cioe' "non accertato".

**Aggiunto il controllo sull'esito del salvataggio.** I valori letti dai fogli
venivano scritti senza guardare se la scrittura fosse riuscita: se fallisce,
l'indicatore non li vede e l'esito risulta incoerente con il riepilogo. Ora un
fallimento compare fra le note.

**Lancio di prova prima del rilascio** — richiesta esplicita di Ercole, e
avrebbe intercettato questo difetto da sola. Il triage e' stato eseguito
end-to-end nel sandbox con i tre file reali, e l'output verificato riga per
riga:

    ACCERTATO
      - Segnalazione INPS — imprese CON lavoratori — soglia > 30% dei
        contributi dovuti nell'anno precedente E > 15.000 EUR. Contributi
        496.544 EUR — 30% dei dovuti: 125.613 EUR (superato); 15.000 EUR
        (superato). Requisiti congiunti: entrambi superati.
      - Ritardo di oltre 90 giorni nel versamento, accertato su 44 periodi.
    DA ACCERTARE
      - Anno di costituzione non dichiarato.
      - Bilancio XBRL non caricato.

Verificato: type-check, lint, **236 test**, build cloud completa, piu' il
lancio di prova end-to-end con verifica dell'output.

## 0.109.63 — 2026-09-11

**Il semaforo dice QUALE soglia, e dichiara il ritardo accertato**

Rilievo di Ercole: "Almeno una soglia di segnalazione risulta superata" e'
vero e inutile. Il dato preciso lo abbiamo — quale ente, quale soglia, con
quali importi — e mostrarne un riassunto obbliga il valutatore a cercarlo
altrove. Un dato che costringe a cercarlo altrove e' un dato che non abbiamo
dato.

Ora l'elemento accertato riporta ambito, soglia di legge e il motivo gia'
composto dal motore riga per riga, con gli importi. La frase generica resta
solo come ripiego se il dettaglio manca: meglio dire poco che tacere.

**Il terzo requisito compare fra gli ACCERTATI.** Il ritardo di oltre 90
giorni, ora che l'Elenco Deleghe lo rende verificabile, e' un requisito
soddisfatto e va dichiarato come tale — con il numero di periodi. Finora
restava invisibile: la piattaforma lo dava per non accertabile e, diventato
accertabile, tacerlo sarebbe stato peggio.

Tre stati distinti, non due:

- **accertato e presente** -> fra gli elementi a carico, con i periodi;
- **non accertato** (manca l'Elenco Deleghe) -> fra le cose da accertare;
- **accertato e ASSENTE** -> ne' l'uno ne' l'altro: non e' una lacuna, e non
  e' un elemento a carico.

**6 test nuovi** (236 in tutto), fra cui quello sul terzo stato — il caso che
in questi giorni e' sfuggito piu' volte, perche' `false` e `null` si
somigliano finche' non si guarda cosa significano.

Verificato: type-check, lint, **236 test**, build cloud completa.

## 0.109.62 — 2026-09-11

**La vecchia migrazione ripartiva e faceva cadere tutto**

Con l'errore finalmente visibile (0.109.61) la causa e' emersa subito:

    relation "debiti_ente_per_scenario_legacy" already exists

**Difetto mio, e previsto da me stesso.** Nella 0.109.58 avevo scritto che
creare nuove tabelle avrebbe portato a migrazioni a catena, e avevo scelto di
aggiungere una colonna proprio per evitarlo. Poi non ho considerato che
`scenario_id` ERA il segnale che faceva scattare la vecchia migrazione
scenario -> azienda: rimettendo la colonna, su ogni database gia' migrato
quella migrazione ripartiva e tentava di rinominare `debiti_ente` in una
tabella di archivio che esiste gia'.

L'errore faceva cadere OGNI operazione che passa da `assicuraTabellaDebitiEnte`
— fra cui il calcolo dell'indicatore, che restava "non calcolabile" mentre la
lettura dei fogli funzionava perfettamente.

**La regola corretta**: la tabella legacy e' la prova che la migrazione e' gia'
avvenuta. Se c'e', non si tocca nulla. La presenza di `scenario_id` non e' piu'
un segnale valido, perche' dalla 0.109.58 la colonna esiste di nuovo per
disegno.

Estratta in `src/lib/migrazioni/debitiEnteLegacy.ts` con **4 test**: database
mai migrato (si rinomina), gia' migrato con scenario_id tornato (NON si
rinomina — il caso reale), nessuna colonna, e l'idempotenza. Non e' una
condizione da due righe: e' il punto in cui il progetto si e' gia' fatto male
una volta, e merita di essere isolato e coperto.

Verificato: type-check, lint, **230 test**, build cloud completa.

## 0.109.61 — 2026-09-11

**L'indicatore falliva in silenzio, e "Non procedo" era sparito**

Sul collaudo cloud di Ercole la lettura dei fogli funzionava perfettamente —
tutti i numeri estratti — ma sotto compariva "Indicatore non calcolabile con i
dati inseriti". Una frase che accusa i dati mentre il problema era un altro:
`ottieniAttenzioneScreeningAction` tornava un errore e il risultato veniva
**scartato senza leggerlo**. Stesso difetto gia' corretto due volte altrove.

Ora l'errore vero viene mostrato, e la frase di ripiego rimanda ad esso invece
di incolpare i dati, precisando che quanto letto dai fogli e' comunque stato
salvato.

**Difesa aggiunta**: l'action assicura ora anche la tabella `aziende`. Le
colonne delle soglie e del ritardo vengono aggiunte li', e questa action le
legge: se l'azienda arriva da un percorso che non le ha ancora create, la
SELECT fallisce e l'indicatore non si calcola. E' la causa piu' probabile del
caso cloud.

**Riprodotto in sandbox** con i tre file reali: lettura corretta (418.709 EUR
dovuti 2025, 496.544 EUR non versati, 44 periodi oltre 90 giorni, 17 righe
escluse) e indicatore calcolato. Il guasto cloud non si riproduce li', il che
conferma che dipende dallo stato di quel database — e ora l'errore lo dira'.

**"Non procedo" era sparito** dalla schermata di esito: perso in una delle
riscritture successive alla 0.109.57, che lo aveva introdotto insieme
all'archiviazione con motivo. Ripristinato.

Verificato: type-check, lint, **226 test**, build cloud e portable complete.

## 0.109.60 — 2026-09-11

**Data di verifica, e il dato manuale sparisce quando c'è il foglio**

Due rilievi di Ercole, collegati fra loro.

**La data di verifica mancava.** L'aveva chiesta e non l'avevo messa: usavo in
silenzio la data di sistema. Non e' un dettaglio di comodo — da quella data
discendono TRE cose: quali periodi sono gia' esigibili (un periodo scade
l'ultimo giorno del mese successivo), quale sia l'anno precedente per il 30%,
e da quanto tempo un versamento e' in ritardo. Con "oggi" implicito quei conti
si facevano alla cieca e non erano rifacibili: la stessa verifica, domani,
avrebbe dato numeri diversi senza che nulla lo dichiarasse.

Ora e' un campo, precompilato a oggi. Cambiandola i conti si rifanno su quella
data.

**Il campo manuale dei contributi dovuti compare solo se l'Elenco denunce non
c'e'.** Con quel foglio caricato il numero si legge da li' — dato dell'ente,
non trascrizione — e chiederlo comunque invitava a digitare un valore che
sarebbe stato poi ignorato. Resta invece la dichiarazione sulla presenza di
lavoratori: nessuno dei fogli la riporta.

**Nota di ambiente, non del progetto.** Durante il lavoro `npm install` non
aveva completato e `npx tsc` ha scaricato TypeScript 6 dal registro, facendo
fallire il type-check su una deprecazione di `tsconfig` (`baseUrl`). Il
progetto dichiara `^5` e usa 5.9.3: ho annullato la modifica al tsconfig che
avevo iniziato a fare, perche' correggeva un problema che non esisteva.

Verificato: type-check, lint, **226 test**, build cloud completa.

## 0.109.59 — 2026-09-11

**Triage completo: i tre fogli INPS, e il terzo requisito diventa accertabile**

**Blocco rimosso.** La Posizione Ente restava aperta in attesa della
posizione debitoria, che nella 0.109.58 si e' spostata nello scenario: il
vincolo era rimasto qui e teneva chiuso lo Screening con l'operatore che aveva
gia' fatto tutto. Ora basta l'Anagrafica Ente compilata.

**Tre fogli nuovi nel triage**, ciascuno con il flag "non disponibile" — un
documento che manca viene ESCLUSO dalle verifiche, non lasciato in attesa:

- **Elenco denunce (UNIEMENS)** -> contributi dovuti per anno e denunce non
  presentate;
- **Lista Inadempienze** -> il non versato certificato dall'istituto;
- **Elenco Deleghe (F24)** -> le date di versamento.

**Il terzo requisito dell'art. 25-novies era sempre "non verificabile".** Ora
non lo e' piu'. Ma attenzione alla distinzione che ha richiesto il terzo file:
l'Elenco denunce da' la data di PRESENTAZIONE del flusso, che misura la
condotta dichiarativa — un'azienda puo' presentare tutto puntualmente e non
versare un euro, ed e' esattamente il caso del campione reale (denunce a zero
giorni di ritardo, 496.544 EUR non versati). La norma parla di VERSAMENTO, e
il versamento sta nelle Deleghe.

Due scadenze diverse, ora distinte: **F24 il 16 del mese successivo**,
**denuncia l'ultimo giorno del mese successivo**.

**La finestra del dovuto.** A una data di verifica sono esigibili solo i
periodi la cui scadenza e' passata: all'11/09/2026 luglio si', agosto no.
Senza la finestra si sommavano periodi non ancora esigibili. E i periodi
mancanti DENTRO la finestra non valgono zero: sono denunce non presentate, un
segnale, elencate a parte.

**Un periodo mai versato conta come ritardo in corso.** Non ha "giorni di
ritardo" misurabili, ma il ritardo c'e': trattarlo come non calcolabile
avrebbe escluso proprio i casi peggiori. Sul campione reale sono 44 periodi
su 44.

**Esclusioni dichiarate, mai silenziose.** Si lavora solo su **DM10**: le
rettifiche DMR correggono i DM ma non sono versamenti della gestione. E si
escludono le righe stornate o ripartite su altre gestioni — nel campione 4
righe per 49.006 EUR, di cui 29.620 su un solo periodo, che contate facevano
risultare pagato cio' che pagato non era. Righe e importi esclusi compaiono a
video con il motivo.

**MAI NOSTRE ELABORAZIONI — principio fissato da Ercole.** La distinzione che
lo rende applicabile: AGGREGARE un dato ufficiale (sommare i saldi, calcolarne
il 30%) resta tracciabile riga per riga fino al file dell'ente; RICOSTRUIRE
una grandezza che l'ente non ha mai certificato produce una cifra che esiste
solo qui. Il residuo dovuto-meno-versato (793.762 EUR sul campione) e' percio'
uscito dal giudizio: il debito complessivo e' quello della Lista Inadempienze,
496.544 EUR, che l'INPS dichiara. Il residuo resta calcolato per il solo scopo
di rilevare uno scostamento, ed e' documentato come non utilizzabile. Anche
l'importo in ritardo aggrega ora il DOVUTO dichiarato, non la differenza.

**26 test nuovi** (226 in tutto), scritti sui file reali forniti da Ercole e
non su esempi inventati. Fra questi: che la media dei ritardi NON sostituisce
il test (undici periodi puntuali e uno a 300 giorni danno media 25, ma la
norma guarda il singolo versamento); che gli accrediti di un anno non
compensano i debiti di un altro; che i valori letti dai fogli hanno la
precedenza su quelli digitati.

Verificato: type-check, lint, **226 test**, build cloud completa.

## 0.109.58 — 2026-09-11

**La Situazione Debitoria torna nello scenario**

Il contabilizzato e' la base su cui si fanno i conti quando arriva una
proposta: e' legato a un evento e a una data, quindi appartiene allo
scenario. La fotografia stabile dell'esposizione resta la Posizione
V.E.R.A. — documento con cui l'istituto certifica lo stato del passivo,
comprese le partite in lavorazione e le sanzioni — che vive a livello
azienda e vale per tutti gli scenari.

**Nota per chi legge il codice fra sei mesi**: `provision.ts` contiene, poco
sopra, la migrazione OPPOSTA — da scenario ad azienda, con la motivazione "il
debito che l'ente dichiara non cambia da uno scenario all'altro". Non e'
un'oscillazione, e' cambiata la tesi: allora l'argomento era la STABILITA'
del dato, oggi e' la sua FUNZIONE. Entrambe le motivazioni sono scritte nel
file, accanto al codice che le applica.

**Nessuna tabella nuova: una colonna.** Creare una terza tabella avrebbe
lasciato in giro `debiti_ente_per_scenario_legacy`, `debiti_ente` e la nuova,
con dati in tutte e tre e nessuna certezza su quale valesse per una data
azienda — e un ripensamento futuro ne avrebbe prodotta una quarta. Si aggiunge
`scenario_id`, nullable.

**Le posizioni esistenti non vengono toccate.** Restano con `scenario_id`
NULL e continuano a essere leggibili. Ogni scenario che non ha ancora una
propria posizione mostra un avviso con quante righe e per quale importo sono
disponibili, e offre "Riprendi in questo scenario". Le righe vengono
**copiate**, non spostate: un secondo scenario sulla stessa azienda puo'
riprenderle a sua volta, e lanciare l'operazione due volte per errore non
produce danni.

**Cancellazione per ambito**: svuotare la posizione di uno scenario non tocca
quella dell'azienda ne' quella di un altro scenario.

**L'esposizione del triage passa al V.E.R.A.** L'indicatore di attenzione
leggeva la Situazione Debitoria: ora che si e' spostata, leggerla a livello
azienda significherebbe far dipendere il triage da un dato che appartiene a
un momento successivo. Il valore inserito a mano mantiene comunque la
precedenza: e' una dichiarazione esplicita dell'operatore, non una deduzione.

**Stepper del Ricevente**: nuovo passo "Situazione Debitoria" in posizione 1,
con i successivi rinumerati. La scheda sparisce dal livello azienda, dove
resta la Posizione V.E.R.A.

Verificato: type-check, lint, **206 test**, build cloud e portable complete,
piu' collaudo a schermo: la scheda non c'e' piu' sull'azienda, la V.E.R.A. c'e'
ancora, e il nuovo passo compare nello scenario.

## 0.109.57 — 2026-09-10

**Archiviazione con motivo e scadenza del giudizio**

**"Non procedo" con il motivo.** Decidere di non procedere e' una decisione
amministrativa quanto decidere di procedere, e finora non lasciava traccia:
la posizione restava nella coda per sempre, e fra sei mesi nessuno sapeva
perche' fosse stata lasciata andare. Ora si archivia indicando il motivo —
obbligatorio, perche' un'archiviazione senza spiegazione e' indistinguibile
da una dimenticanza. Le archiviate escono dalla coda ma restano nello storico
con il loro motivo, e si possono riaprire.

**Scadenza del giudizio** — nuovo `src/lib/screening/validitaVerifica.ts`,
**6 test**. Un'azienda sotto soglia a settembre puo' superarla a marzo:
l'esito registrato invecchiava in silenzio, e un elenco di verifiche vecchie
era indistinguibile da uno di verifiche fatte ieri.

Ogni verifica mostra ora la propria eta': _recente_, _in scadenza_
nell'ultimo mese di validita', _da rivedere_ oltre i sei mesi. L'avviso
arriva PRIMA della scadenza, non dopo: avvisare dopo e' inutile, serve il
tempo di rifarla. La soglia non e' una regola di legge ma una convenzione di
lavoro, ed e' scritto nel file.

Casi di confine coperti dai test: una data futura (fuso orario, orologio del
server) non produce numeri negativi, e "mai verificata" equivale a "da
rivedere" invece di passare per buona.

Verificato: type-check, lint, **206 test**, build cloud e portable complete,
piu' collaudo a schermo di pagina di triage e pannello di dashboard.

**Non incluso**: lo spostamento della posizione debitoria dall'azienda allo
scenario. E' un lavoro strutturale con una migrazione dei dati esistenti
dietro, e farlo a fine giornata sarebbe il modo migliore per romperlo.

## 0.109.56 — 2026-09-10

**Tre correzioni all'usabilità del triage**

**1. Le verifiche eseguite non comparivano in dashboard.** Il pannello
mostrava solo le posizioni in sospeso: appena una veniva presa in carico
spariva, e la traccia promessa a schermo non era da nessuna parte. Ora il
pannello elenca TUTTE le verifiche con il loro esito e il loro stato, mentre
il numero in testa resta il conteggio di quelle che aspettano una decisione —
è quello che serve come coda di lavoro.

**2. Le righe non erano cliccabili.** Un elenco di verifiche che non si
possono riaprire è di sola lettura, non una traccia consultabile. Ora ogni
riga porta alla scheda azienda, sia in dashboard sia nella pagina di triage.

**3. Mancava il tasto Indietro.** Aggiunto sia nella schermata di conferma
dei dati (si torna al caricamento della visura) sia in quella dell'esito (si
torna ai dati e ai documenti). Prima l'unica via d'uscita era ricominciare
da capo.

**Difetto trovato dal type-check.** Un import sostituito male in
`page.tsx` aveva fatto cadere l'inferenza dei tipi sull'intero file: otto
errori apparentemente scollegati, tutti figli di un unico simbolo non
risolto. Vale la pena ricordarlo: quando gli errori di tipo esplodono in
punti che non si sono toccati, la causa è quasi sempre un import rotto più in
alto.

Verificato: type-check, lint, **200 test**, build cloud completa.

## 0.109.55 — 2026-09-10

**Il "Procedi" falliva in silenzio, e la verifica non era consultabile**

Due rilievi dal collaudo di Ercole, entrambi miei.

**1. Fallimento silenzioso della preparazione automatica.** Nella 0.109.54
gestivo con un messaggio l'errore dello screening, ma NON quello del
caricamento della visura: se il caricamento falliva, si proseguiva, si
promuoveva l'azienda e si navigava via senza dire nulla. L'operatore si
ritrovava sulla scheda senza screening e senza sapere perché — ed e'
esattamente cosa e' successo: "passato subito", nessun avviso, nessun
report nuovo in dashboard.

Ora ogni esito e' visibile. Se qualcosa non riesce, l'azienda viene comunque
presa in carico ma **non si naviga via**: compare una schermata "Azienda
presa in carico, con riserva" che elenca cosa non e' riuscito, ricorda che
screening e check list restano generabili dalla scheda, e lascia all'operatore
il momento in cui spostarsi. Un fallimento che non lascia messaggio e' peggio
di un errore.

**2. "La verifica resta consultabile" non era vero.** Lo scrivevamo a
schermo, ma il pannello di dashboard mostra solo le posizioni in sospeso: una
verifica conclusa spariva. Esito e data erano nel database e non esistevano
per l'utente.

Nuova `ottieniStoricoVerificheAction` e un elenco "Verifiche gia' eseguite"
nella pagina di triage, con esito colorato, data e stato (presa in carico /
in sospeso). Il pannello di dashboard resta una coda di lavoro; lo storico e'
la traccia.

Verificato: type-check, lint, **200 test**, build cloud completa.

## 0.109.54 — 2026-09-10

**Dopo il triage: screening e check list gia' pronti**

Il triage non e' solo un filtro, e' istruttoria gia' avviata. Chi supera il
filtro arriva alla scheda azienda con l'analisi fatta, e gli resta solo cio'
che richiede il suo giudizio: caricare i debiti e rispondere alla check list.

Premendo "Procedi con questa azienda" la visura viene inviata alla
generazione dello screening, che produce **anche la check list** — le domande
nascono dallo screening, quindi sono gia' quelle giuste per quell'azienda
invece di un questionario generico.

**L'operatore non compie un passo in piu'**: non sceglie di generare, non
deve sapere cosa sia. Preme "Procedi" e trova tutto pronto. L'attesa —
un minuto circa — e' pero' DICHIARATA, non nascosta: nasconderla creerebbe il
caso peggiore, cioe' l'operatore che apre la scheda dopo dieci secondi, non
trova nulla, e non sa se stia arrivando o se sia andato storto qualcosa.

**Se la generazione fallisce, l'azienda viene promossa lo stesso.** Chiave API
assente, direttrici non configurate, visura illeggibile: il triage non deve
poter bloccare la presa in carico di una posizione. Il messaggio lo dice e
indica che screening e check list restano generabili dalla scheda azienda.

**Marcati come preliminari.** Nascono senza posizione debitoria e senza le
risposte della check list: sono una fotografia parziale per costruzione, e
l'interfaccia lo scrive. Il rischio da evitare e' che qualcuno li legga come
definitivi.

**Chi NON procede non consuma nulla**: nessuna generazione, nessuna chiamata
al modello. Solo per le posizioni che passano il filtro.

Verificato: type-check, lint, **200 test**, build completa.

**Prossimo passo concordato**: spostare la posizione debitoria dall'azienda
allo scenario. Il V.E.R.A. e' la fotografia dell'esposizione certificata
(comprese partite in lavorazione e sanzioni) e vale per tutti gli scenari; il
contabilizzato e' la base su cui si valuta una proposta specifica, e li'
appartiene. E' un lavoro strutturale con una migrazione dietro.

## 0.109.53 — 2026-09-10

**L'indicatore valutava TUTTE le soglie, non quella del proprio ente**

Questa era la causa vera, e le tre correzioni precedenti — pur risolvendo
difetti reali — non potevano toglierla.

`ottieniAttenzioneScreeningAction` chiamava `calcolaSoglie25Novies(dati,
undefined, ...)`: senza ente, il motore valuta tutte e quattro le righe —
INPS, INAIL, Agenzia delle Entrate, Agente della Riscossione. Per uno spazio
INPS le altre tre non hanno e non avranno mai dati: restano "non
determinabili", e **una sola basta** a rendere indeterminato l'esito
complessivo. L'esposizione INPS, anche caricata e corretta, non veniva mai
guardata.

E' la stessa regola che avevo scritto nel motore — "uno spazio ENTE valuta
SOLO la propria soglia" — e non applicata qui.

Ora l'ente si legge da `ente_25novies` sui Limiti di Ricevibilita': un solo
ente configurato significa spazio ENTE, e si valuta quella riga sola. Nessuno
o piu' d'uno significa spazio NON_ENTE o configurazione ambigua, e si valuta
tutto.

**3 test** che bloccano il ritorno del difetto: senza ente le righe altrui
restano non determinabili; con ente INPS l'esito e' netto e la soglia
risulta superata; uno spazio INAIL non guarda l'esposizione INPS e dichiara
la propria lacuna, non quella altrui.

**Messaggio piu' preciso.** "Manca l'esposizione" e "l'ente di riferimento
non e' configurato" sono due problemi diversi che si risolvono in due posti
diversi: ora l'indicatore dice quale dei due e', invece di mandare
l'operatore a cercare nel posto sbagliato — che e' gia' successo con i
Parametri di Spazio.

Verificato: type-check, lint, **200 test**, build cloud completa.

## 0.109.52 — 2026-09-10

**Il file V.E.R.A. veniva caricato e scartato per intero**

La 0.109.51 correggeva un difetto vero ma non quello decisivo — me ne mancava
uno sotto, e ne mancava un altro sotto ancora.

**1. `estraiRigheVera` senza mappature scartava TUTTO.** È il comportamento
corretto per l'istruttoria: una riga il cui titolo o la cui combinazione
natura/stato non è stata classificata non deve entrare in una posizione
debitoria a insaputa di nessuno. Ma nella Verifica salute azienda le
mappature sono vuote di proposito — non si chiede all'operatore di
classificare per fare un triage — quindi lo scarto era totale: **zero righe
prodotte**, file caricato e ignorato in silenzio.

Nuova modalità `triage`: le righe vengono conservate, la categoria resta
VUOTA (non si inventa una classificazione che nessuno ha dato) e il
trattamento è quello SUGGERITO dalla catena natura/stato, lo stesso che
l'interfaccia propone all'operatore. **5 test**, fra cui quello che dimostra
il difetto: senza mappature il comportamento normale restituisce 0 righe, in
triage ne restituisce 2 per 15.000 €.

**2. L'esposizione veniva calcolata solo dalla Situazione Debitoria.** Il
V.E.R.A. finisce in `debiti_vera`, ma la query leggeva `debiti_ente`. Ora
guarda entrambe, in ordine di attendibilità: la Situazione Debitoria vince
quando c'è (è il contabilizzato dell'ente), altrimenti si usa il V.E.R.A., che
nel triage è l'unica fonte disponibile.

Sul V.E.R.A. il join sulle categorie è volutamente permissivo — si escludono
solo quelle esplicitamente NON contributive — perché in triage la categoria è
assente: un join stretto avrebbe escluso l'intero file riportando zero, cioè
lo stesso guasto di prima con un'altra faccia.

Verificato: type-check, lint, **197 test**, build cloud completa.

## 0.109.51 — 2026-09-10

**Il file V.E.R.A. non arrivava mai al test delle soglie**

Segnalato da Ercole: soglie compilate correttamente nei Parametri di Spazio,
e l'indicatore che continuava a dire "valori non inseriti nella scheda
dedicata". Non era un fraintendimento suo — erano tre difetti sovrapposti,
tutti miei.

**1. Il V.E.R.A. caricato non veniva letto dal test.** La Posizione V.E.R.A.
finisce in `debiti_vera`, ma `calcolaSoglie25Novies` leggeva i contributi
scaduti SOLO dalla colonna manuale `contributi_scaduti` dell'anagrafica — che
la Verifica salute azienda lascia vuota, fidandosi del file. Risultato: chi
caricava il V.E.R.A. si sentiva dire che l'esposizione non era disponibile
pur avendola appena fornita. Ora, in mancanza del valore manuale, si usa
l'esposizione effettivamente caricata (Situazione Debitoria e V.E.R.A.).

**2. Il messaggio confondeva due cose che si somigliano solo nel nome.** Gli
IMPORTI DI LEGGE stanno nei Parametri di Spazio; i VALORI DELL'AZIENDA da
confrontare con quegli importi stanno altrove. Scrivere "valori non inseriti
nella scheda dedicata" mandava chi aveva appena compilato i Parametri a
cercare un errore che non c'era. Il messaggio ora dice esattamente cosa
manca, dove si inserisce, e che NON si tratta dei Parametri di Spazio.

**3. La Verifica salute azienda cancellava valori altrui.**
`salvaValoriSoglieAction` scrive tutti e nove i campi; la pagina di verifica
ne conosce due e passava `null` per gli altri, azzerando premi INAIL, IVA e
volume d'affari eventualmente inseriti in istruttoria. Nuova
`salvaValoriSoglieParzialeAction`: scrive solo ciò che riceve, e distingue
`undefined` ("non fornito, lascia com'è") da `null` ("cancella"). Una
funzione di triage non deve poter distruggere il lavoro di un'istruttoria.

Verificato: type-check, lint, **192 test**, build cloud completa.

## 0.109.50 — 2026-09-10

**Tre riscontri dal collaudo sul campo di Ercole**

**1. L'anno di costituzione veniva letto e poi buttato via.** La visura lo
riportava correttamente (2024), l'operatore lo confermava, e l'indicatore
continuava a dichiararlo mancante. Causa: il ramo "azienda gia' presente".
Se quella partita IVA era gia' stata verificata, il record veniva riusato
aggiornando SOLO la data della verifica; tutti i dati appena confermati
finivano nel nulla.

Ora i campi ancora vuoti vengono riempiti con quelli confermati, ma quelli
gia' valorizzati NON si sovrascrivono: una verifica di triage non deve poter
modificare l'anagrafica di una posizione in lavorazione, dove quei dati li ha
controllati qualcuno.

**2. Il quadro qualitativo non compare piu' fra le cose "da accertare".** E'
una dimensione accessoria — puo' solo peggiorare l'esito, mai migliorarlo — e
la Check List si compila DOPO, e' il passo successivo del percorso. Dirlo a
chi ha appena caricato i documenti e' un'ovvieta' che occupa spazio e
distrae dalle lacune che contano. Continua a incidere sulla copertura, che
resta dichiarata.

**3. Le soglie passano nei Parametri di Spazio.** Nuova sezione
"Soglie di segnalazione (art. 25-novies)" con tutti e undici i valori:
percentuale e importo INPS, INAIL, IVA (importo, percentuale del volume
d'affari, importo assoluto), le tre soglie AER per forma giuridica, e i
giorni di ritardo.

Gli importi sono di LEGGE, non nostri: sono modificabili perche' una riforma
non debba imporre un aggiornamento del programma, non perche' ogni ente
scelga le proprie soglie. L'interfaccia mostra percio' **sempre il valore di
legge accanto a quello impostato**, evidenzia gli scostamenti in ambra con un
avviso in testa, e consente di ripristinare il singolo valore o tutti
insieme: uno scostamento deve restare riconoscibile, non diventare la nuova
normalita' che nessuno ricorda di aver introdotto.

I parametri sono collegati alle due action che calcolano davvero — indicatore
di attenzione e valutazione delle soglie — altrimenti la pagina sarebbe una
configurazione senza effetto. **3 test nuovi** proprio su questo: senza
parametri valgono i valori di legge, un parametro modificato cambia davvero
l'esito, e i parametri non forniti restano quelli di legge.

Il salvataggio rifiuta valori negativi o non numerici: una soglia a zero
renderebbe "oltre soglia" qualunque esposizione, anche di un euro.

Verificato: type-check, lint, **192 test**, build cloud completa.

## 0.109.49 — 2026-09-10

**Verifica salute azienda: mancavano XBRL e V.E.R.A. — rosso perenne**

Segnalato da Ercole, ed e' una mancanza mia: la richiesta iniziale era
"visura, XBRL e V.E.R.A.", e la 0.109.48 chiedeva solo la visura. Con quella
sola l'indicatore non ha ne' bilancio ne' esposizione: le due dimensioni
PORTANTI mancano entrambe, e l'esito e' "approfondimenti necessari" per
forza. Un semaforo che dice sempre la stessa cosa non e' un semaforo.

Aggiunti alla schermata di conferma:

- **Bilancio XBRL** -> patrimonio netto e indici CCII. Analizzato via la
  rotta `/api/xbrl/parse` gia' esistente, non chiamando la libreria dal
  componente: `analizzaFileXbrl` legge le mappature dei tag dal database, e
  importarla in un client component trascina `pg` nel bundle del browser —
  la build fallisce con "Can't resolve 'fs'". Difetto trovato dalla build.
- **Posizione V.E.R.A.** -> l'esposizione. Le mappature di titoli e
  trattamenti restano vuote: in fase di triage non si chiede all'operatore
  di classificare, la classificazione fine si fa nella scheda dedicata se
  la posizione viene presa in carico.
- **Due valori per la soglia INPS**: presenza di lavoratori
  subordinati/parasubordinati e contributi DOVUTI nell'anno precedente.
  Nessun documento li porta — i contributi dovuti vengono dai flussi
  UNIEMENS, non dal file V.E.R.A.

Ogni caricamento e' indipendente e facoltativo: se uno fallisce, l'indicatore
registra quella dimensione come mancante e lo dichiara. Meglio un giudizio
parziale e onesto che nessun giudizio.

Verificato: type-check, lint, **189 test**, build cloud completa.

## 0.109.48 — 2026-09-10

**"Verifica salute azienda": il triage prima dell'istruttoria**

Il costo era invertito: bisognava codificare un'azienda — quindici campi
obbligatori — PRIMA di sapere se valesse la pena occuparsene. Per un ente che
riceve molte posizioni e ne analizza poche e' il contrario di come si lavora.

**Correzione dell'indicatore: lacune PORTANTI e ACCESSORIE.** Difetto vero,
emerso discutendo il nuovo flusso. La regola di copertura contava tutte le
dimensioni allo stesso modo, ma per costruzione non lo sono: il quadro
qualitativo puo' solo PEGGIORARE l'esito, mai migliorarlo, quindi la sua
assenza non puo' capovolgere un giudizio — al piu' lo lascia piu' mite del
vero. Contarla fra le lacune bloccanti mandava in rosso aziende che rosse non
erano, e su uno strumento di triage significa restituire sempre lo stesso
rosso, cioe' rumore.

Ora solo soglia del proprio ente e bilancio bloccano il giudizio. Il quadro
qualitativo resta dichiarato in "Da accertare" senza determinare l'esito.
(Nota emersa nella stessa discussione: uno spazio ENTE valuta SOLO la propria
soglia, quindi le righe degli altri enti non entrano nel calcolo e non
possono mancare — la copertura reale e' piu' alta di quanto sembrasse.)

**Nuova voce in sidebar** fra Utenti e Aziende. Si carica la visura camerale,
il modello estrae i quindici campi, l'operatore **conferma** — non si salva
nulla senza conferma, perche' su un'anagrafica un errore non resta isolato ma
si trascina in tutto il resto, a partire dalla soglia AER che dipende dalla
forma giuridica — e si ottiene subito l'indicatore.

**Perche' l'azienda viene comunque salvata**, invece di calcolare tutto al
volo senza scrivere nulla:

- decidere di NON procedere e' a sua volta una decisione amministrativa:
  senza traccia non resta memoria di chi ha verificato cosa, e in un ente
  e' la traccia che protegge chi decide;
- i documenti caricati vengono sempre eliminati dopo l'elaborazione: senza
  esito salvato, due funzionari sulla stessa azienda otterrebbero report
  diversi e nessuno ricostruibile;
- un secondo percorso che ricalcola esposizione, soglie e indici finirebbe
  per divergere da quello esistente — e' successo tre volte in questo
  progetto.

Il costo da abbattere non era il salvataggio: erano i quindici campi
digitati. Quelli ora arrivano dalla visura, e ne restano due o tre da
correggere.

Nuovo stato `in_verifica` sull'azienda, con esito e data. Un'impresa gia'
presente (per P.IVA o codice fiscale) viene riusata, non duplicata.
"Procedi con questa azienda" la promuove a posizione in lavorazione.

**In dashboard il pannello "Utenti / Admin" e' sostituito da "Aziende da
verificare"**, con l'esito colorato accanto a ciascuna: in dashboard serve
piu' sapere cosa aspetta una decisione che l'elenco degli utenti, che cambia
raramente e ha gia' la sua pagina.

Collaudato a schermo: pannello nuovo presente, vecchio rimosso, voce in
sidebar, pagina raggiungibile e funzionante. **L'estrazione dalla visura NON
e' collaudata**: richiede la chiave API, che il sandbox non ha. Se
l'estrazione non e' disponibile la pagina non si blocca — i campi restano
compilabili a mano.

Verificato: type-check, lint, **189 test**, build cloud e portable complete.

## 0.109.47 — 2026-09-10

**Il semaforo passa in testata allo SCREENING, non alla relazione**

L'indicatore si calcola dai dati — anagrafica, soglie, XBRL, quadro
qualitativo — e quindi esiste PRIMA di qualunque generazione AI. Legarlo alla
relazione lo rendeva visibile solo dopo aver speso una chiamata al modello,
per leggere un giudizio che era gia' li'. Ora e' il primo elemento della
pagina.

**Due difetti che solo il collaudo a schermo poteva trovare** — e che erano
la ragione per cui, nella 0.109.46, il semaforo non compariva affatto:

- la tabella dello storico XBRL si chiama `xbrl_storico_azienda`, non
  `xbrl_storico`;
- ogni lettura dell'indicatore e' OPZIONALE, perche' quelle tabelle
  nascono solo quando la rispettiva scheda viene usata la prima volta. Una
  tabella assente significa "dato non disponibile" — informazione
  legittima per l'indicatore — non un errore che debba far fallire il
  calcolo e sparire il semaforo dalla pagina.

**Collaudato a schermo** su un'azienda demo senza dati, dove restituisce
esattamente cio' che deve: rosso, "Approfondimenti necessari", "Perimetro non
circoscrivibile con i dati disponibili", copertura 0 su 4, colonna
ACCERTATO vuota e colonna DA ACCERTARE con i quattro elementi mancanti
elencati. Nessuna etichetta di colore nel testo.

Verificato anche l'effetto annunciato del campo obbligatorio: la scheda
Anagrafica risulta incompleta (arancione) sulle aziende gia' inserite finche'
l'anno di costituzione non viene compilato.

Verificato: type-check, lint, **187 test**, build completa.

## 0.109.46 — 2026-09-10

**Indicatore sintetico di attenzione, e il colore esce dal testo dello
Screening**

Il colore della valutazione veniva scritto DENTRO la relazione: il prompt
riceveva `Severità CCII: YELLOW` e l'AI se lo portava nel testo. Un dato
travestito da parola, per giunta in inglese.

**Nuovo `src/lib/screening/indicatore.ts`** — funzione pura, **19 test**.
Sintetizza copertura informativa, soglie di segnalazione, equilibrio
patrimoniale e finanziario, quadro qualitativo.

**Non e' una media ponderata**, e la scelta e' documentata nel file perche'
sopravviva a chi lo leggera' fra sei mesi:

1. NON C'E' UNA POPOLAZIONE DI RIFERIMENTO: si valuta un'azienda alla
   volta, quindi non esiste la distribuzione rispetto a cui standardizzare.
   Qualunque normalizzazione sarebbe una soglia decisa da noi e presentata
   come statistica.
2. LE GRANDEZZE NON SONO COMPENSABILI: una media direbbe che un buon
   patrimonio netto compensa il superamento della soglia dell'art.
   25-novies, che e' un fatto giuridico. Produrrebbe un verde su
   un'azienda che l'ente e' tenuto a segnalare.
3. I DATI MANCANO QUASI SEMPRE: in un indicatore compensatorio il dato
   mancante diventa implicitamente un valore favorevole — verde per
   assenza di prove.

Si adotta una regola GERARCHICA e NON COMPENSATORIA: ogni livello puo'
peggiorare l'esito, nessuno puo' migliorarlo.

**L'assenza di dati e' un segnale.** Se il perimetro non e' circoscrivibile
l'esito e' ROSSO — "approfondimenti necessari" — non uno stato grigio che
lascerebbe un fascicolo incompleto in silenzio.

**Anno di costituzione, nuovo campo OBBLIGATORIO in anagrafica.** Distingue
un bilancio assente perche' l'impresa e' giovane da uno assente perche' non
depositato: il secondo e' di per se' un segnale. Ma la giovane eta' NON
giustifica nulla quando l'esposizione supera la soglia di legge applicabile —
non un numero inventato, la soglia dell'art. 25-novies gia' configurata.
**Effetto immediato: l'anagrafica di ogni azienda gia' inserita risulta
incompleta finche' il campo non viene compilato**, con il semaforo in
arancione e gli step successivi bloccati. E' voluto.

**Non e' una probabilita' di default**, ed e' scritto anche a video: la
popolazione e' gia' il risultato di una selezione di aziende non virtuose, e
condizionare su quella selezione rende le frequenze non trasferibili. Misura
PRIORITA' DI ATTENZIONE. Per la stessa ragione l'esito migliore non e' un
verde pieno ma "nessuna criticita' rilevata con i dati disponibili".

**Due registri separati: gravita' e azione.** Il colore dice quanto e' grave;
l'ordine delle azioni direbbe cosa fare prima — ma se con un fascicolo
incompleto la comunicazione parta o si attenda dipende dall'ufficio e dal
dirigente. L'indicatore restituisce percio' due elenchi AFFIANCATI e senza
gerarchia, "Accertato" e "Da accertare", e l'etichetta li tiene insieme:
"Criticita' rilevante che potrebbe richiedere approfondimenti" quando
coesistono, "Criticita' rilevante" secca quando il quadro e' completo. Un
test verifica che in nessun caso compaiano imperativi procedurali.

**Nel prompt** il colore e' sostituito dai fatti ("Indici CCII oltre soglia:
2 (…)") e c'e' il divieto esplicito di usare etichette di colore.

Verificato: type-check, lint, **187 test**, build cloud e portable complete.

**NON collaudato a schermo**: il semaforo compare in testata alla relazione,
e la relazione esiste solo dopo una generazione AI — che il sandbox non puo'
fare senza chiave API. Il motore e' coperto dai test; la resa grafica no.

## 0.109.45 — 2026-09-08

**Colonne jsonb che contengono array: difetto del GENERATORE di backup**

Con la 0.109.44 il ripristino sul cloud e' finalmente arrivato in fondo alla
catena — file caricato in parti, ricomposto, decifrato, intestazione letta
(70 tabelle, 343 righe) — e ha prodotto un errore vero e specifico:

    column "direttrici_ente_strutturate" is of type jsonb
    but expression is of type jsonb[]

Il difetto non era nel ripristino ma nel BACKUP. `serializzaValore` decideva
in base al tipo del VALORE, non della COLONNA. Ma `spazi.direttrici_ente_strutturate`
e' una colonna `jsonb` che contiene un array JSON: il driver la restituisce
come array JavaScript, **indistinguibile da una colonna `text[]`**. Veniva
quindi riscritta come `ARRAY[...]`, cioe' `jsonb[]`, e il ripristino la
rifiutava.

Ogni backup generato finora contiene quell'errore: si rigenera, non si ripara.

**Corretto alla radice.** Il generatore raccoglie ora l'`udt_name` di ogni
colonna mentre costruisce la struttura, e lo passa al serializzatore:

- `udt_name` che comincia con `_` -> array Postgres vero, con il tipo
  dichiarato esplicitamente (`ARRAY[...]::text[]`);
- `json` / `jsonb` -> il valore INTERO serializzato come JSON, qualunque
  forma abbia;
- tutto il resto -> come prima.

**8 test nuovi** (168 in tutto), fra cui il ciclo completo su un database che
contiene proprio quella forma di dato: dopo il ripristino il contenuto e'
identico e la colonna e' ancora `jsonb`, non `jsonb[]`.

**Difetto trovato nei test stessi.** Aggiungendo una tabella in `public` al
banco di prova, tre test hanno iniziato a fallire con "duplicate key": il
loro azzeramento cancellava solo gli schemi tenant, non le tabelle globali —
mentre la Server Action le cancella entrambe. I test verificavano quindi meno
di quanto sembrava. Ora usano un azzeramento unico, identico a quello reale.

Verificato: type-check, lint, **168 test**, build completa.

## 0.109.44 — 2026-09-08

**Ripristino da backup: funzionante, riprodotto e collaudato end-to-end**

Sette versioni su questo errore. La svolta e' arrivata dal log di Vercel
fornito da Ercole: **500 in 514 ms, nessuna richiesta in uscita**. Non un
timeout, non memoria — un fallimento immediato, prima di toccare il database.
Con quel dato ho potuto RIPRODURRE il guasto in locale (backup gonfiato a
4,29 MB nel sandbox portable), e il messaggio vero e' comparso:

    Maximum array nesting exceeded. Large nested arrays can be dangerous.

E' il serializzatore delle Server Action, che non regge un argomento stringa
da 1,5 MB. Non c'entravano ne' il limite dei 4,5 MB, ne' `bodySizeLimit`, ne'
la durata: era la dimensione del singolo frammento.

**Frammenti portati da 1,5 MB a 250 KB.** Valore determinato per prova, non
per stima: a 250 KB il caricamento funziona. Un file da 4,3 MB viaggia in 19
parti.

**Due difetti trovati DAL collaudo, dopo la prima correzione:**

_Testo in chiaro scambiato per binario._ Il criterio era "ogni byte e' ASCII
stampabile", ma un backup in chiaro contiene accenti nei propri commenti:
veniva ricodificato in base64 e il server lo dichiarava cifrato, chiedendo
una passphrase inesistente. La domanda giusta e' "sono byte UTF-8 validi?",
posta con `TextDecoder` in modalita' `fatal`.

_Il pool portable avvelenava la transazione._ Su un testo multi-istruzione
tentava `query()`, falliva, e solo allora ripiegava su `exec()`. Ma dentro una
transazione quel primo tentativo la abortisce: ogni comando successivo
rispondeva "current transaction is aborted", nascondendo l'errore vero. Il
multi-istruzione si riconosce ora PRIMA di eseguire, con uno scanner che
ignora i punti e virgola dentro le stringhe (una ragione sociale come
"Alfa; Beta") e dentro i commenti. **7 test**, uno dei quali ha bocciato la
prima stesura della funzione.

**Collaudo end-to-end nel sandbox portable**, ciclo intero: backup generato,
gonfiato a 4,29 MB, caricato in 19 parti, ricomposto, validato, eseguito in
prova su transazione annullata ("il database reale non e' stato toccato"),
poi ripristinato davvero — 64 tabelle — con il backup di sicurezza scaricato
automaticamente. Nessun errore nei log del server.

Verificato: type-check, lint, **160 test**, build completa.

**Nota di metodo.** Le sei versioni precedenti hanno corretto difetti reali —
uno era un buco di sicurezza serio — ma nessuno era la causa del blocco,
perche' ho cercato di dedurla invece di riprodurla. Il log e' arrivato, e in
un'ora si e' chiuso tutto. La lezione: davanti a un errore opaco, riprodurlo
viene prima di correggerlo.

## 0.109.43 — 2026-09-08

**Difetto di SICUREZZA nel caricamento a frammenti, e eccezioni che
uscivano senza spiegazione**

**1. Il backup era scaricabile da chiunque.** In un file `'use server'` OGNI
funzione esportata diventa un endpoint richiamabile dal browser. Avevo
esportato `assemblaFrammenti` ed `eliminaFrammenti` da
`src/app/actions/frammentiBackup.ts`: la prima restituisce il backup
completo, cioe' **tutte le credenziali della piattaforma** — hash delle
password, segreti TOTP, hash dei PIN, sessioni di ogni spazio. Chiunque
avesse indovinato un identificativo di caricamento poteva ottenerle.

Spostate in `src/lib/backup/frammentiServer.ts`, fuori da `'use server'`:
restano funzioni di servizio del server, non raggiungibili da fuori.
Nel file delle action resta la sola `inviaFrammentoBackupAction`.

Il controllo `check:use-server` non poteva intercettarlo: verifica che non
vengano esportati valori NON-funzione, e queste erano funzioni async
regolari. E' un limite del controllo, che copre un errore diverso.

**2. Eccezioni fuori dal confine della Server Action.** `preparaScript` era
chiamata fuori da qualunque `try` in entrambe le action: un'eccezione li' —
memoria esaurita su un file grande, un'espressione regolare che esplode —
usciva dal confine, e in produzione Next nasconde il messaggio lasciando
solo un digest ("The specific message is omitted in production builds").
E' quello che si e' visto a schermo. Ora nessuna eccezione puo' uscire senza
una spiegazione leggibile in italiano.

**3. Testi a schermo rimasti indietro.** L'interfaccia parlava ancora di
"caricato direttamente sullo storage" e di "database temporaneo", entrambi
non piu' veri dopo le due riscritture precedenti. Una sostituzione di testo
non era andata a segno e non me ne ero accorto.

Verificato: type-check, lint, **153 test**, build cloud completa.

**Se l'errore persiste**, il digest mostrato a schermo compare nei log di
Vercel (Deployments -> Functions) accanto al messaggio vero: e' l'unica cosa
che manca per chiudere.

## 0.109.42 — 2026-09-08

**Caricamento del backup a frammenti: via la dipendenza dallo storage esterno**

Nella 0.109.41 il tetto di attesa ha fatto il suo lavoro e ha prodotto un
messaggio leggibile, ma il caricamento continuava a non concludersi. La
strada dello storage esterno porta con se' due dipendenze fuori dal nostro
controllo:

- una variabile d'ambiente (`BLOB_READ_WRITE_TOKEN`) da configurare sul
  progetto;
- una chiamata di conferma che arriva DAI server dello storage VERSO il
  deploy — e sulle anteprime la protezione degli accessi di Vercel la
  blocca, per cui il caricamento non risulta mai concluso.

**Rimossa del tutto.** Il file viene ora spezzato dal browser in parti da
1,5 MB e inviato con piu' Server Action normali; il server le ricompone.
Nessun servizio esterno, nessuna variabile d'ambiente, nessuna chiamata in
entrata: funziona ovunque funzioni l'applicazione, edizione portable
compresa. La rotta `/api/backup-upload` e' stata eliminata.

Le parti stanno in una tabella di appoggio (`public.backup_frammenti`) e
vengono eliminate appena il file e' ricomposto: contengono le credenziali
della piattaforma e non devono sopravvivere all'operazione. A ogni
caricamento vengono ripuliti anche i residui piu' vecchi di un'ora, cosi'
un'operazione interrotta non lascia nulla dietro di se'.

**La ricomposizione verifica di avere TUTTE le parti** — numero e sequenza —
e altrimenti si rifiuta con un messaggio esplicito. Un file ricomposto da
frammenti incompleti sarebbe indistinguibile da un backup corrotto, e su un
ripristino e' esattamente cio' che non deve accadere.

L'avanzamento e' visibile a schermo ("2 di 4 parti") invece di una attesa
muta.

**6 test** sulla divisione e ricomposizione: il file torna identico dopo il
giro, ogni parte resta sotto il limite, i casi di confine sulla dimensione
esatta, e la ricomposizione corretta anche se le chiamate si concludono in
ordine diverso da quello di invio.

Verificato: type-check, lint, **153 test**, build cloud completa.

## 0.109.41 — 2026-09-08

**Il caricamento diretto restava in attesa infinita**

Segnalato da Ercole: dopo la 0.109.40 la verifica si fermava su "Caricamento
del file in corso..." senza concludersi mai.

Causa: la rotta `/api/backup-upload` riceve **due chiamate diverse**, e io
avevo applicato lo stesso controllo a entrambe.

1. `blob.generate-client-token` — dal BROWSER, per chiedere il permesso di
   caricare. Porta i cookie di sessione.
2. `blob.upload-completed` — dai server dello storage, a caricamento
   concluso. E' macchina-a-macchina e NON porta alcun cookie.

Il controllo "sei il Superadmin?" respingeva la seconda con 403. Lo storage la
ritentava, il caricamento non veniva mai dato per concluso, e il browser
restava in attesa indefinita. Il controllo di ruolo si applica ora al solo
primo passo; l'autenticita' del secondo e' gia' verificata da `handleUpload`,
che ne controlla la firma.

**Tetto di attesa esplicito**, perche' nessuna attesa possa piu' essere
infinita qualunque ne sia la causa: dopo due minuti il caricamento si
interrompe con un messaggio leggibile, che indica anche la variabile
`BLOB_READ_WRITE_TOKEN` fra le cose da verificare. Meglio un errore
comprensibile che una rotella che gira per sempre.

Corretta anche la sovrapposizione dei due messaggi di attesa, che comparivano
insieme.

Verificato: type-check, lint, **147 test**, build cloud completa.

## 0.109.40 — 2026-09-08

**Ripristino: i file grandi non passano piu' dalla Server Action**

Dato decisivo fornito da Ercole: il suo backup pesa **4.370 KB**. In binario;
ricodificato per la spedizione diventa circa 5,8 MB. Vercel impone un limite
FISSO di circa 4,5 MB al corpo delle richieste verso le funzioni serverless —
dell'infrastruttura, non dell'applicazione — e agisce PRIMA che la richiesta
raggiunga il codice. La funzione non veniva nemmeno invocata, nei log non
compariva nulla, e il browser mostrava soltanto "An unexpected response was
received from the server". Nessuna delle correzioni precedenti poteva
cambiare questo, ed e' il motivo per cui sembravano tutte inefficaci.

**Caricamento diretto sullo storage.** Nuova rotta
`src/app/api/backup-upload/route.ts` che rilascia al browser il permesso di
caricare il file DIRETTAMENTE su Vercel Blob, senza attraversare la funzione.
Al server arriva poi solo l'indirizzo, e la lettura lato server non ha quel
limite.

L'instradamento e' automatico e invisibile: sotto i 3 MB il contenuto viaggia
come prima (piu' semplice, nessun file temporaneo); sopra, si passa dal
caricamento diretto, con l'indicazione a schermo di cosa sta accadendo.

**Sicurezza.** Il file contiene tutte le credenziali della piattaforma,
quindi: il permesso di caricare e' rilasciato SOLO a un Superadmin con
sessione valida (verificata sulla tabella `sessioni`); il nome del file lo
decide il server, non il browser; e il file viene ELIMINATO subito dopo
l'elaborazione, coerentemente con la regola della piattaforma — i file
caricati non si conservano mai.

Verificato: type-check, lint, **147 test**, build cloud completa con la nuova
rotta presente (`ƒ /api/backup-upload`).

**Nota.** La rotta richiede `BLOB_READ_WRITE_TOKEN` fra le variabili
d'ambiente. E' la stessa gia' usata dal resto della piattaforma per i
documenti caricati: se il caricamento dei PDF funziona, funziona anche questo.

## 0.109.39 — 2026-09-08

**Il giro di andata e ritorno dei backup CIFRATI era rotto**

Difetto certo, dimostrato in laboratorio, e riguarda esattamente i file
`.sql.enc`.

Il backup cifrato veniva SALVATO in binario: `atob()` decodificava il base64
prodotto dal server e il file finiva sul disco come byte grezzi. Al ripristino
lo stesso file veniva RILETTO con `f.text()`, cioe' decodificato come UTF-8.
I due passaggi non sono l'inverso l'uno dell'altro: ogni byte non valido in
UTF-8 diventa un carattere di sostituzione. Misurato su un caso di prova:
**metà dei byte perduti**. Il server riceveva rumore.

Corretto ai due capi. Il file cifrato viene ora salvato come TESTO base64,
cosi' che quel che si scarica sia esattamente quel che si ricarica. E la
lettura e' tollerante ai file gia' prodotti dalle versioni 0.109.34-0.109.38:
si legge sempre l'array di byte e si decide dal CONTENUTO, non dal nome — se
e' base64 stampabile lo si usa cosi' com'e', se sono byte grezzi li si
ricodifica.

**Guardia sulla dimensione allineata al limite VERO.** Era a 20 MB, tarata sul
`bodySizeLimit` di Next (25 MB). Ma Vercel impone un limite FISSO di circa
4,5 MB al corpo delle richieste verso le funzioni serverless: e'
dell'infrastruttura, non dell'applicazione, e agisce PRIMA che la richiesta
raggiunga il codice. Un file piu' grande viene respinto senza che la funzione
venga invocata e senza lasciare traccia nei log — con la stessa identica
firma degli altri guasti di questa serie. La guardia e' ora a 4 MB e spiega
che non e' aggirabile da li', indicando le alternative (psql, oppure
l'edizione portable, che non ha il limite).

Verificato: type-check, lint, **147 test**, build cloud completa.

**Se l'errore persiste**, la dimensione del file di backup e' l'informazione
che manca: sopra i ~4,5 MB serve un'altra strada per farlo arrivare al server
(caricamento diretto su Vercel Blob dal browser, che aggira il limite), ed e'
un lavoro a se'.

## 0.109.38 — 2026-09-08

**Il tetto di durata mancava sulla pagina Parametri di sistema**

Terzo tentativo su questo errore, e questa volta la causa e' fuori dal codice
del ripristino. Le Server Action ereditano il tetto di durata dalla PAGINA che
le invoca. `src/app/superadmin/Parametri/page.tsx` non dichiarava
`maxDuration`, quindi valeva il predefinito della piattaforma di hosting —
pochi secondi. Backup, verifica e ripristino di un database reale lo superano,
e una funzione che sfora non restituisce nulla: il browser mostra soltanto
"An unexpected response was received from the server".

E' la stessa firma degli altri due guasti, il che spiega perche' le correzioni
precedenti sembravano non avere effetto: erano corrette entrambe, ma sotto
c'era ancora questo.

Le altre pagine con operazioni lunghe (Screening, Proposta, Relazione,
Brogliaccio) dichiarano gia' `maxDuration`; questa era rimasta indietro.
Impostato a 300 secondi.

Aggiunto anche un avviso durante la verifica: su un database reale l'attesa e'
di qualche decina di secondi, e senza indicazioni il silenzio e'
indistinguibile da un blocco.

**Campi invisibili — bianco su bianco.** Il `body` ha `color: white` (serve
alla pagina di accesso, su fondo scuro), quindi ogni campo su fondo chiaro
deve dichiarare il proprio colore del testo. I campi introdotti con le Soglie
di segnalazione e con backup/ripristino non lo facevano: testo bianco su
bianco, leggibile solo mentre selezionato. Comprese le <option> dei menu a
tendina e il nome del file scelto, che risultava invisibile facendo sembrare
che nessun file fosse stato selezionato. Corretti 11 campi; i componenti piu'
vecchi usavano gia' `text-slate-900`.

Verificato: type-check, lint, **147 test**, build cloud completa.

## 0.109.37 — 2026-09-08

**La prova del ripristino non usa piu' un secondo motore di database**

La 0.109.36 non ha risolto: stesso errore "An unexpected response was
received from the server", verificato da Ercole sul deploy cloud della .36.
Il tracing degli asset era corretto (301 file di PGlite inclusi), ma il
problema era piu' a monte: **avviare un Postgres in WASM dentro una funzione
serverless non e' praticabile** — inizializzazione da secondi e memoria
significativa, contro un tetto di durata. Una funzione che sfora produce
esattamente quel messaggio.

**Non serviva un secondo motore.** PostgreSQL sa gia' fare le prove a vuoto,
perche' anche le istruzioni di struttura (CREATE, DROP, ALTER) sono
transazionali. La verifica preventiva ora apre una transazione sul database
REALE, esegue tutto — cancellazione dello schema esistente e ripristino
completo — conta le tabelle, e annulla con ROLLBACK. Il database torna
esattamente com'era.

Migliore su ogni fronte: nessun WASM da tracciare, nessuna inizializzazione
costosa, stesso codice nelle due edizioni, e una prova PIU' FEDELE — gira
sullo stesso motore e sulla stessa versione di Postgres che ospita i dati, e
verifica anche la cancellazione dello schema esistente, che sul database vuoto
di PGlite non poteva emergere.

**`rimuoviTransazione`** — il perno della sicurezza di questo meccanismo. Lo
script del backup contiene un proprio BEGIN/COMMIT: se restasse, quel COMMIT
chiuderebbe la NOSTRA transazione e la prova a vuoto diventerebbe una
cancellazione vera. Vengono rimossi BEGIN, COMMIT, ROLLBACK, START
TRANSACTION ed END ovunque compaiano, non solo in coda. **4 test**, fra cui
uno che verifica che una riga di dati contenente la parola "commit" non venga
toccata.

**Il ripristino vero e' ora ATOMICO.** Cancellazione ed esecuzione avvengono
in un'unica transazione: o riesce tutto, o il database resta com'era. Sparisce
lo stato intermedio "azzerato ma non ripristinato" della versione precedente,
e con esso il caso peggiore — un'interruzione a meta' che lasciava il
database svuotato. Anche la discrepanza nel conteggio finale delle tabelle ora
provoca un ROLLBACK invece di lasciare un database dubbio.

**3 test nuovi sul meccanismo** (7 in tutto sul ciclo): la prova esegue
davvero e poi annulla, lasciando i dati originali; un file difettoso lascia il
database intatto; e — a documentare perche' `rimuoviTransazione` esiste — che
senza di essa il COMMIT interno rende definitiva la cancellazione.

Verificato: type-check, lint, **147 test**, build cloud completa.

## 0.109.36 — 2026-09-07

**Correzione: la verifica del ripristino non funzionava sul cloud**

Segnalato da Ercole con l'errore "An unexpected response was received from
the server" sul pulsante "1. Verifica il file". Difetto mio, e con una causa
precisa: **la 0.109.35 era stata collaudata solo nell'edizione portable.**

In `next.config.mjs`, `serverExternalPackages: ['@electric-sql/pglite']` e
`outputFileTracingIncludes` erano dentro il ramo `PORTABLE`. Ma la verifica
preventiva del ripristino usa PGlite anche sul cloud, per eseguire il backup
su un database temporaneo prima di toccare quello vero. Nella build cloud il
pacchetto veniva inglobato da webpack, la risoluzione degli asset WASM si
rompeva, e l'import dinamico dentro la Server Action moriva a runtime: la
funzione non restituiva nulla e il browser mostrava un errore generico in
inglese — proprio sul pulsante che precede la cancellazione del database.

Le due direttive sono ora applicate a ENTRAMBE le edizioni. Verificato sul
build cloud: **301 file di PGlite tracciati** per la pagina Parametri,
`pglite.wasm`, `initdb.wasm` e `pglite.data` compresi. Prima: nessuno.

**Un errore non deve piu' poter uscire senza spiegazione.** Il caricamento di
PGlite e' ora separato dall'esecuzione della prova: se il motore non e'
disponibile, l'action lo dice in italiano, distingue "la piattaforma non puo'
eseguire la verifica" da "il file di backup e' difettoso" — confonderle
davanti a quel pulsante sarebbe grave — e dichiara che il database non e'
stato toccato.

**Guardia sulla dimensione del file.** Il backup viaggia come argomento di
una Server Action, che ha un tetto (25MB). Oltre quella soglia la chiamata
viene rifiutata dall'infrastruttura PRIMA di arrivare al codice, con lo stesso
errore generico e indistinguibile. Ora il file viene fermato lato interfaccia
sopra i 20MB, spiegando la causa e indicando le alternative (psql sul server,
oppure l'edizione portable, che non ha questo limite).

Verificato: type-check, lint, **140 test**, build cloud completa.

**Da provare per primo**: "1. Verifica il file" sul cloud, che e' il percorso
che falliva.

## 0.109.35 — 2026-09-07

**Ripristino da backup, nei Parametri di sistema del Superadmin**

Ieri e' arrivato il backup; mancava il pezzo che lo rende utile. Un backup che
non si sa rimettere dentro e' un file che rassicura senza proteggere — e
nell'edizione portable non c'e' nemmeno un `psql` a cui ricorrere, quindi
l'istruzione di ripristino scritta nell'intestazione del file li' non era
nemmeno eseguibile.

**L'ORDINE DEI PASSI e' la funzione.** Il ripristino cancella tutto e
riscrive: l'unica cosa che lo rende accettabile e' che si validi prima e si
cancelli dopo.

1. si decifra e si valida il file, senza toccare niente;
2. lo si ESEGUE su un database PGlite temporaneo — se non gira li', non
   girera' nemmeno in produzione, e ci si ferma con il database intatto;
3. si genera un backup di sicurezza dello stato corrente, **scaricato
   automaticamente**: e' l'unica via di ritorno, e nel momento in cui serve
   nessuno ha la lucidita' di ricordarsi di premere un pulsante;
4. SOLO ORA si azzera;
5. si esegue il ripristino;
6. si ricontano le tabelle.

Il passo 2 e' il motivo per cui questa funzione puo' essere messa in mano a
qualcuno: la prova che il file funzioni avviene su una copia usa-e-getta.
L'interfaccia tiene spento il pulsante definitivo finche' quella prova non e'
passata, e chiede poi una frase esatta ("RIPRISTINA E SOVRASCRIVI").

Ogni esito riporta `databaseIntatto`, cioe' se l'errore e' recuperabile: la
prima informazione che serve a chi legge un messaggio di errore in quel
momento.

**Validazione preventiva** — nuovo `src/lib/backup/leggi.ts` (**9 test**).
Riconosce da solo se il file e' cifrato; verifica la firma del backup;
intercetta il troncamento (un backup completo finisce sempre con COMMIT) e la
manomissione, confrontando cio' che l'intestazione dichiara con cio' che nel
file c'e' davvero. Una passphrase errata non produce testo plausibile: AES-GCM
ha un tag di autenticazione e fallisce prima.

**Ciclo completo verificato sui dati veri** — nuovo `ciclo.test.ts`
(**3 test**): si costruisce un database, si fa il backup, si AZZERA davvero,
si ripristina, e si controlla che tutto sia tornato — conteggi, contenuto
(apostrofi e array compresi) e operativita' (un INSERT dopo il ripristino
prende l'id giusto). Piu': un backup del database ripristinato e' identico al
primo, e un file troncato viene fermato prima che qualcosa venga cancellato.

**Collaudato a schermo, flusso reale nel sandbox portable**: accesso
Superadmin con password + PIN, generazione del backup (3 schemi, 64 tabelle,
66 righe, controllo d'integrita' superato, file scritto anche su disco),
ricaricamento dello stesso file, verifica preventiva superata ("il database
reale non e' stato toccato"), e infine ripristino completato con il backup di
sicurezza sceso da solo.

**Limite noto**: sul cloud le funzioni hanno un tetto di durata; su un
database molto grande il ripristino puo' interrompersi a meta'. In quel caso
l'esito lo dichiara e il backup di sicurezza e' gia' sul disco di chi opera.
Nel portable il limite non esiste.

Verificato: type-check (entrambi i controlli), lint, **140 test**, build
completa.

## 0.109.34 — 2026-09-07

**Backup vero del database, nei Parametri di sistema del Superadmin**

Fino a ieri esisteva solo `dumpDati.ts`: SOLI INSERT, nessuno schema, pensato
per migrare verso un database gia' inizializzato dal codice applicativo.
Quello e' un export. Un backup deve poter ricostruire il database da zero
SENZA il codice, perche' il giorno in cui serve un backup e' il giorno in cui
non si puo' dare per scontato di avere il resto.

**Contenuto**: CREATE SCHEMA, sequenze, CREATE TABLE con tipi/default/NOT
NULL, INSERT di ogni riga, vincoli (PK, FK, UNIQUE, CHECK), indici, e
`setval()` con i valori correnti delle sequenze.

`pg_dump` non e' utilizzabile: su Vercel non si installano binari a runtime.
Lo schema viene percio' ricostruito dal catalogo — ma non "a occhio": si usano
`pg_get_constraintdef` e `pg_indexes.indexdef`, cioe' le funzioni con cui
Postgres stampa le proprie definizioni.

**Due direttrici, come richiesto.** Scaricamento sul PC di chi opera —
l'unico "locale" possibile nell'edizione cloud, dove il filesystem del server
e' effimero e un file scritto li' sparirebbe. E, nell'edizione portable,
ANCHE scrittura su disco in `PORTABLE_BACKUP_DIR` (default: cartella `backup`
accanto al database), con scrittura atomica .tmp + rinomina.

**Cifratura AES-256-GCM** con passphrase, riusando `portableCrypto.ts`. Il
file contiene hash delle password, segreti TOTP, hash dei PIN e sessioni: e'
una copia dell'autenticazione a tre fattori, e l'interfaccia lo dice a chiare
lettere. La passphrase di cifratura del file e la password di accesso al
sistema sono cose distinte e separate: non si incontrano mai, ne' nel codice
ne' nell'interfaccia.

**Vincoli applicati DOPO i dati**: prima, una chiave esterna verso una tabella
non ancora popolata farebbe fallire il ripristino a meta'.

**Il backup e' verificato ripristinandolo davvero.** La generazione sta in
`src/lib/backup/genera.ts`, separata dal pool: la Server Action le passa il
database di produzione, i test le passano un PGlite temporaneo. Un solo
generatore, e quel generatore e' provato. I test creano un database con
dentro tutto cio' che di solito rompe un dump (SERIAL, FK, UNIQUE, CHECK,
colonna array, jsonb, testo con apostrofi), generano il backup, lo eseguono su
un database VUOTO e verificano che il secondo sia identico al primo.

**Due difetti trovati proprio da quel test, entrambi invisibili a occhio:**

1. _Le sequenze venivano create dopo le tabelle._ Ma i `DEFAULT nextval(...)`
   delle colonne SERIAL le referenziano: il ripristino falliva alla prima
   CREATE TABLE con "relation does not exist". Ora si creano prima e il valore
   corrente si imposta in fondo, a dati caricati.
2. _Un array vuoto produceva `ARRAY[]`_, che Postgres rifiuta ("cannot
   determine type of empty array"). Ora usa `'{}'`. Tocca direttamente la
   colonna `alias TEXT[]` dei Limiti di Ricevibilita': un'azienda senza alias
   avrebbe fatto fallire il ripristino dell'INTERO database.

**Controllo d'integrita'** a ogni generazione: confronta l'inventario del
catalogo con cio' che e' stato davvero scritto, tabella per tabella e riga per
riga, e lo mostra nell'interfaccia. Un dump troncato ha esattamente l'aspetto
di uno riuscito.

Verificato: type-check (entrambi i controlli), lint, **122 test** (di cui 20
sul backup, con ripristino reale su PGlite), build cloud completa.

**Non collaudato nell'interfaccia**: il pulsante nei Parametri di sistema non
e' stato provato a mano in sandbox. La generazione sottostante e' verificata
end-to-end dai test; l'involucro no.

### Superadmin: solo PIN come secondo fattore, e limitazione dei tentativi

**Il TOTP e' escluso per il solo ruolo SUPERADMIN.** Admin di Spazio e
Operatori restano invariati, con TOTP + PIN.

Il ragionamento, per non doverlo ricostruire fra sei mesi. Il Superadmin non
ha una riga nel database e la sua password vive nelle variabili d'ambiente:
e' quindi gia' immune a tutta la classe di minacce che passa dal database —
injection, dump rubato, backup smarrito. Nemmeno il backup completo introdotto
in questa stessa versione lo contiene.

Resta pero' esposto dalla porta d'ingresso, che e' pubblica: la sua password
e' una stringa statica, in chiaro nella configurazione, senza scadenza ne'
rotazione. Se finisce fuori — accesso al progetto di hosting, log di build,
uno screenshot durante una dimostrazione — chi la ottiene entra, e non resta
traccia di nulla.

Il secondo fattore serve a QUESTO, e il suo valore non sta nel meccanismo ma
nel fatto che il secondo segreto viva in un POSTO DIVERSO dal primo: la
password nell'ambiente, l'hash del PIN nel database. Due vie di
compromissione distinte, nessuna sufficiente da sola. Il TOTP aggiunge poco a
questa separazione (anche il suo segreto sta nel database) e costa molto in
attrito. Il PIN da solo copre quasi tutto il beneficio.

**Limitazione dei tentativi** — nuovo `src/lib/tentativiAccesso.ts`, 5
tentativi poi blocco di 15 minuti. Prima non esisteva alcun limite: si poteva
provare all'infinito, alla velocita' della rete. Il messaggio d'errore non
distingue "utente inesistente" da "password errata", per non confermare a chi
prova che il nome utente e' quello giusto. Lo stato sta su `globalThis`
(stessa ragione di portableDb.ts) e non nel database, per non regalare a chi
attacca una scrittura per ogni tentativo. **6 test.** Limite dichiarato nel
file: il conteggio e' per processo, quindi frena chi prova da un punto solo,
non un attacco distribuito.

**Etichetta dei passaggi corretta.** Diceva "Fattore 2 di 2" al Superadmin,
che di passaggi ne ha uno: il conteggio era cablato nel componente. Ora
`passo` e `totale` vengono dal server, con una colonna `fattori_totali` sulla
challenge — `fattori_rimasti` non basta, perche' si accorcia a ogni passo
superato.

**Collaudato in sandbox, ciclo completo:** Superadmin -> "Verifica di
sicurezza · Fattore 1 di 1", nessun QR, imposta il PIN ed entra alla scelta
della destinazione; alla riapertura il PIN viene RICHIESTO (non reimpostato) e
fa accedere. Admin di Spazio -> "Verifica in due passaggi · Fattore 1 di 2"
con l'app authenticator, invariato. Tentativi: quattro rifiuti normali, blocco
al quinto.

## 0.109.33 — 2026-08-27

Costruita sopra la 0.109.31 (quella con l'MFA a tre fattori). La 0.109.32 e'
saltata di proposito: era un ramo parallelo nato da un sorgente 0.109.30
privo di MFA, e il numero .31 vi era stato riusato per errore. Non va
installata. Questa e' la linea buona.

### Sicurezza dell'accesso — tre difetti, nessuno dei quali era nella .31

**1. Piu' istanze del database nello stesso processo.** Next.js compila
l'applicazione in PIU' GRAFI DI MODULI che convivono nello stesso processo:
instrumentation, Server Action e Server Component non condividono la stessa
copia di un modulo. Con lo stato di `portableDb.ts` in variabili di modulo
(`let pglite`), ognuno apriva la PROPRIA istanza di PGlite — misurate TRE
istanze distinte. Il login scriveva la sessione nella prima, il controllo
d'accesso la cercava nella terza: accesso impossibile, senza messaggi. Piu'
grave del login: tre istanze che salvano a turno lo stesso file cifrato si
sovrascrivono a vicenda, e l'ultimo salvataggio cancella in silenzio il
lavoro degli altri — perdita di dati su un'edizione che gira da chiavetta.
Rimedio: contenitore unico su `globalThis` con chiave `Symbol.for`, piu' la
guardia `autosaveAvviato` (ogni copia installava il proprio timer e i propri
handler di chiusura). 3 test sul meccanismo.

**2. Password temporanea a stringa vuota.** `portableBootstrap.ts` creava
l'Admin con `passwordTemporanea: ''` invece di NULL; il controllo
`!== null` leggeva la stringa vuota come "temporanea attiva" e rimandava al
cambio password un utente che una password definitiva ce l'aveva gia'.
Corretto sul dato e sulla regola: nuovo `src/lib/passwordTemporanea.ts`,
definizione unica usata da entrambi i punti di controllo accesso. 4 test.

**3. `middleware.ts` alla radice, rimosso.** Descriveva un'autenticazione che
non esiste piu' (cookie `auth_token` JWT, rotte `/login`, `/dashboard`,
`/smistamento`). Inerte solo perche', con la cartella `src/`, Next cerca
`src/middleware.ts`: bastava spostarlo dentro `src/` per dirottare ogni
richiesta su `/login`, che non esiste. Conservato in `docs/dismessi/`.

### Soglie di segnalazione art. 25-novies — tutte e sette le righe

Nuova scheda **"Soglie di segnalazione"** a livello AZIENDA, accanto alla
Posizione V.E.R.A. I valori stanno sull'azienda e non sullo scenario: il
debito e' il punto di partenza di ogni analisi e non cambia da uno scenario
all'altro. Si compilano una volta e vengono riportati in ogni scenario.

- `src/lib/soglie25novies/calcolo.ts` — funzione pura, nessuna AI, tutte e
  sette le righe verbatim dalla Sezione Normativa. **23 test.**
- `src/lib/soglie25novies/formaAER.ts` — forma giuridica -> fattispecie AER
  (100.000 / 200.000 / 500.000 €), letta dall'anagrafica: nessun campo nuovo.
  Deliberatamente conservativa, restituisce null sulle forme ambigue. **5 test.**
- Nove colonne facoltative su `aziende` per i valori a inserimento manuale.
  `con_lavoratori_subordinati` e' NULLABLE a TRE stati: un default FALSE
  avrebbe applicato la soglia dei 5.000 € invece del concorso 30% + 15.000 €
  a ogni azienda non ancora dichiarata, in silenzio.
- Ogni campo indica la FONTE DOCUMENTALE da cui si ricava: flussi UNIEMENS,
  file V.E.R.A. richiesto all'istituto, liquidazioni periodiche IVA, estratto
  di ruolo.

**Aperta a entrambi i percorsi, con rese diverse.** RICEVENTE: griglia della
sola soglia del proprio ente. REDIGENTE: paragrafo su tutte le soglie
insieme, perche' e' l'insieme a definire quanto tempo ha l'impresa; sette
righe in griglia sarebbero illeggibili. La pagina Posizione Ente, prima
riservata agli spazi ENTE, ora accoglie il Redigente mostrandogli la sola
scheda Soglie: quei valori il professionista li ha, dal file V.E.R.A.
richiesto all'istituto o dai flussi UNIEMENS inviati.

**`ente_25novies` sui Limiti di Ricevibilita'.** `categoria_creditore` e'
testo libero — ottimo per raggruppare i limiti, insufficiente a scegliere una
soglia di legge, dove serve corrispondenza esatta. Nuova colonna a elenco
chiuso (INPS / INAIL / AGENZIA_ENTRATE / AGENZIA_RISCOSSIONE) con vincolo
CHECK, e riconoscimento automatico da categoria e alias per gli spazi
esistenti, applicato SOLO ai casi inequivocabili. Dove resta NULL, nessuna
soglia viene applicata e lo si dichiara: mostrare le soglie INPS a un
valutatore INAIL sarebbe un dato sbagliato con l'aria di essere giusto.

**La percentuale e' 30%, non 15%.** Verificata alla fonte (testo dell'art.
25-novies, Sezione Normativa, Gazzetta Ufficiale) e confermata da Ercole. I
due requisiti sono CONGIUNTI: 30% dei contributi dovuti nell'anno precedente
E 15.000 €.

**Il test si misura sui soli CONTRIBUTI.** Il delta fra Posizione V.E.R.A. e
contabilizzato e', nella prassi, il calcolo delle SANZIONI: la contabilita'
dell'ente non le espone perche' si determinano al pagamento, VERA le propone
su una presunzione. Valgono il 40-60% del contributo: al numeratore, contro
un denominatore di soli contributi, farebbero scattare "oltre soglia" per
effetto di una presunzione nostra. Restano a video, dichiarate, fuori dal
test. Segnalato esplicitamente il caso in cui sono le sole sanzioni a
superare la soglia.

**"Oltre soglia" non e' mai "segnalazione dovuta".** Il ritardo di oltre 90
giorni non e' ricavabile dai dati: sempre dichiarato fra cio' che non e'
stato verificato, e la raccomandazione chiede di accertarlo PRIMA di
comunicare all'imprenditore e, ove esistente, all'organo di controllo.

Verificato: type-check (entrambi i controlli), lint, **102 test**, build
cloud completa, piu' collaudo end-to-end nel sandbox portable attraversando
davvero l'MFA (password, TOTP, PIN) su Ricevente e Redigente.

**Nota sul changelog.** Questo file si ferma alla 0.107.0 del 10 agosto: la
linea 0.108 -> 0.109.31 non e' tracciata qui. La ricostruzione delle voci
mancanti resta da fare.

## 0.107.0 — 2026-08-10 (centocinquantasettesima consegna)

**Cloud — la ricevibilità è solo dell'Ente: rimossa da tutto il percorso Redigente**

La ricevibilità di una proposta è un giudizio che spetta all'ente creditore
che la riceve (fissa lui le soglie e valuta): non ha senso nel percorso
Redigente, dove il professionista _predispone_ la proposta. Compariva invece
per errore anche lì, con esiti fuorvianti (righe tutte "RICEVIBILE" verdi
quando in realtà non c'era alcuna soglia da verificare, e messaggi
auto-contraddittori tipo "Nessuna soglia configurata dalla soglia
Generale…"). Rimossa da tutto il contesto Redigente, lasciata intatta per
l'Ente.

- **Tabella Proposta (Redigente)**: eliminata la colonna "Esito", i badge
  Ricevibile/Non ricevibile per riga e il banner "Esito complessivo:
  PROPOSTA RICEVIBILE". La verifica di ricevibilità non viene più nemmeno
  chiamata quando lo scenario non è RICEVUTA.
- **PDF della proposta (Redigente)**: tolta la sezione "Verifica automatica
  di ricevibilità".
- **Relazione AI (Redigente)**: il prompt non parla più di ricevibilità.
  La Sintesi Esecutiva ragiona su sostenibilità e convenienza del piano; la
  sezione per categoria/rango presenta la STRUTTURA della proposta (quanto
  offerto), non un verdetto RICEVIBILE/NON RICEVIBILE. Il percorso Ricevente
  mantiene invariata la verifica di ricevibilità.
- **Pulizia**: rimosso un `console.error` diagnostico "temporaneo" rimasto
  in produzione nel ramo Ente di `verificaRicevibilitaProposta` (loggava a
  ogni verifica gli importi estratti).
- Invariato e intatto il lato Ente: `verificaRicevibilitaProposta` ramo
  ENTE, giudizio finale, Brogliaccio, confronto liquidatorio ricevente,
  "Limiti di ricevibilità" in Parametri di Spazio (che restano ENTE-only).
  Per il Redigente resta la "Percentuale media di proposta", che è un'altra
  cosa (il punto di partenza per una nuova riga).

## 0.106.0 — 2026-08-10 (centocinquantaseiesima consegna)

**Cloud — l'orizzonte dello storico XBRL a video diventa un parametro di spazio**

Il tetto di 5 anni introdotto nella 0.105.0 era una costante di sistema;
ora è un **parametro per-spazio con default di sistema**, coerente con gli
altri parametri di spazio già esistenti.

- **Default di sistema** (5 anni) in un unico punto — `src/lib/parametriPeriodi.ts`
  — con intervallo consentito 1–10. È il fallback quando lo spazio non
  imposta nulla.
- **Override per-spazio**: nuova riga unica in `parametri_visualizzazione`
  (schema del tenant, `anni_storico_max`, NULL = usa il default). Letto e
  scritto da `ottieniAnniStoricoMax` / `aggiornaAnniStoricoMaxAction` con lo
  stesso pattern idempotente degli altri parametri di spazio.
- **Nuova sezione "Storico XBRL a video"** in Parametri di Spazio (Admin di
  Spazio, non Operatore): imposta quanti anni mostrare, oppure spunta "Usa il
  default di sistema" per tornare al valore di sistema. Non tocca
  l'archivio: `xbrl_storico_azienda` continua a conservare tutti gli anni,
  qui si governa solo quanti visualizzarne.
- **Indici multi-periodo e Posizione Aggiornata** leggono ora questo valore
  per-spazio invece della costante; i testi di intestazione riflettono il
  valore impostato e rimandano ai Parametri di Spazio.
- Verificato: type-check e build puliti, 67/67 test, e round-trip del nuovo
  parametro su PGlite (set, update, reset a default, vincolo di riga unica).

## 0.105.0 — 2026-08-10 (centocinquantacinquesima consegna)

**Cloud — storia XBRL fino a 5 anni negli Indici e nella Posizione Aggiornata, e correzione del contatore XBRL nello Screening**

Tre interventi collegati sulla gestione dello storico XBRL. L'archivio
(`xbrl_storico_azienda`, una riga per anno) già teneva N annualità: l'anno
è letto dal file, non digitato, e ogni anno diverso è una riga a sé. Erano
due punti a valle a fermarsi a 2 anni, più un contatore sbagliato.

- **Indici multi-periodo fino a 5 anni.** L'azione `ottieniIndiciMultiPeriodo`
  prendeva solo le ultime due annualità archiviate; ora ne sviluppa fino a
  **5** (le più recenti) più la Posizione Aggiornata, con lo stesso motore
  di calcolo e lo stesso trend (già generalizzato a N punti). Tetto a 5
  deliberato: oltre, la tabella diventa illeggibile a video. La UI degli
  Indici era già dinamica sul numero di periodi; aggiunto solo il ritorno a
  capo delle serie per gestire più colonne.
- **Posizione Aggiornata con tutti gli anni acquisiti (max 5).** Il prospetto
  mostrava due sole colonne di riferimento (penultimo + ultimo anno);
  adesso ne mostra fino a **5**, così si compila l'anno in corso avendo
  davanti l'intera storia disponibile. Export/import Excel adeguati: la
  colonna compilabile è sempre l'ultima e in import viene individuata per
  intestazione ("Posizione Aggiornata"), non più per indice fisso — così il
  numero di colonne di riferimento può variare senza rompere la rilettura
  (retro-compatibile col vecchio formato a 2 colonne, verificato).
- **Bug del contatore XBRL nello Screening.** Il badge "N caricato/i"
  incrementava di 1 a ogni upload (`prev + 1`), divergendo dal numero reale
  di annualità archiviate: ricaricare lo stesso anno lo faceva salire senza
  che nascesse una riga nuova (`DO UPDATE`), e un file nuovo che inserisce
  due righe (corrente + comparativo) lo faceva salire di 1 solo. Ora dopo
  ogni upload il contatore si riallinea alle annualità distinte effettive
  (`storico.length`).

## Portable 1.0.0 — 2026-08-09 (già numerata 0.104.0)

**Prima release completa dell'edizione portable — demo pre-caricata: la stessa azienda vista dai due lati**

_Da questa consegna la portable ha una numerazione propria, separata dal
cloud: questa build (due spazi + demo) è la 1.0.0. La versione cloud resta
ferma a 0.101.0._

Al primo avvio, oltre ai due spazi, l'edizione portable ora semina un caso
completo e già navigabile, così il pacchetto racconta il flusso end-to-end
senza dover inserire nulla a mano. La stessa azienda (**Meccanica Lombarda
S.r.l.**, manifatturiero) compare su entrambi i lati.

- **Lato Redigente**: l'azienda con uno scenario `DA_DEFINIRE` ("Piano di
  risanamento") e la proposta ai creditori già compilata (Banca ipotecaria,
  INPS, Erario, Fornitori — con importi, percentuali, modalità e rango
  legale).
- **Lato Ricevente (ENTE = INPS)**: la stessa azienda con l'intera "parte
  ente" alimentata —
  - **Anagrafica Ente** con etichette da ente previdenziale (Matricola INPS,
    Gestione Separata, CSC, CA, Sede) e i relativi valori;
  - **Posizione debitoria dell'ente**: quattro voci che coprono tutte le
    nature CLE/CEN/CEC/CEA, per un totale di 120.000 € — coerente con il
    "dovuto" INPS della proposta;
  - **Limite di ricevibilità** per l'INPS (valore di liquidazione stimato
    30.000 €): l'offerta ricevuta (40% di 120.000 = 48.000 €) lo supera, così
    la demo "torna" anche nel test di convenienza;
  - uno scenario `RICEVUTA` ("Proposta ricevuta") con la proposta e la riga
    INPS già segnata come **rilevante per l'ente**.
- **Idempotente e non bloccante**: la semina avviene solo su database nuovo
  e non si ripete ai riavvii; un eventuale errore viene loggato ma non
  impedisce l'avvio. Disattivabile con `PORTABLE_SEED_DEMO=0` in `config.bat`.
- Verificato end-to-end su Linux: primo avvio → entrambi gli spazi + demo
  seminata (HTTP 200), dati riletti dal DB cifrato e confermati riga per riga.

## Portable 0.2.0 — 2026-08-09 (già numerata 0.103.0)

**Portable — due spazi fissi (Redigente + Ricevente) per una distribuzione "chiavi in mano"**

Perché l'edizione portable sia davvero utile a mostrare l'applicativo, al
primo avvio ora crea DUE spazi di lavoro sulla stessa istanza locale invece
di uno solo: è lo stesso caso reale visto dai due lati — la stessa azienda
che da una parte è quella valutata, dall'altra è quella che predispone la
proposta.

- **Due spazi fissi**: un **Redigente** (NON_ENTE, chi predispone la
  proposta) e un **Ricevente** (ENTE, l'ente creditore che la valuta),
  ciascuno con il proprio schema tenant, la propria licenza tecnica LOCALE
  e il proprio Admin di Spazio.
- **Due login separati**, come nel cloud: si accede con l'uno o con l'altro
  e si esce/rientra per cambiare lato — nessun ruolo supervisore, nessun
  pannello di gestione multi-spazio. Le due email di accesso devono essere
  distinte (vincolo di unicità globale su `admin_spazio_index.email`); il
  bootstrap lo verifica e si ferma con un messaggio chiaro se coincidono.
- **`config.bat` con due set di credenziali** (`PORTABLE_RED_*` e
  `PORTABLE_ENTE_*`); default `redigente@locale` / `ricevente@locale`.
  Rimosso il segnaposto `SUPERADMIN_PASSWORD`: non serviva (il messaggio
  compare solo a un tentativo di login `superadmin`, mai all'avvio).
- **Bootstrap idempotente per codice**: ogni spazio si crea solo se non
  esiste già, così un riavvio non duplica nulla. Verificato end-to-end su
  Linux — primo avvio crea entrambi gli spazi (HTTP 200), secondo avvio sul
  DB esistente non ricrea nulla e non produce errori.

## Portable 0.1.1 — 2026-08-09 (già numerata 0.102.1)

**Portable — correzioni dal primo collaudo su Windows**

- **Bug: `relation "sessioni" does not exist`.** Il bootstrap portable
  creava spazi, licenze e Admin ma non la tabella globale `sessioni`, così
  ogni pagina che verifica la sessione andava in errore. Ora le tabelle
  globali di sistema (`sessioni`, `spazi`/licenze, indici email→schema)
  sono garantite a OGNI avvio, idempotenti: un DB già creato senza
  `sessioni` si auto-ripara senza perdere i dati. Verificato avviando la
  build nuova su un database preesistente privo della tabella.
- **Launcher: apertura del browser compatibile con Windows PowerShell 5.1.**
  L'attesa "apri quando il server è pronto" usava `try/catch` in un
  contesto di espressione (`until(...)`), non valido in PS 5.1: il browser
  non si apriva. Riscritta con `try/catch` come istruzioni dentro un
  `while`. La passphrase ora si digita in nascosto.
- **Silenziato il messaggio `SUPERADMIN_PASSWORD non configurata`** (feature
  non usata in locale) impostando un valore segnaposto in `config.bat`.
- **Cross-OS**: immagini non ottimizzate in portable (`images.unoptimized`)
  per eliminare la dipendenza dai binari nativi di `sharp`; il pacchetto
  costruito su un OS gira su un altro.

## Portable 0.1.0 — 2026-08-09 (già numerata 0.102.0)

**Fondamenta dell'edizione PORTABLE — l'app gira da chiavetta USB, senza installazione, con database embedded e cifrato**

Primo blocco (verificato end-to-end su Linux) di una edizione che parte
da chiavetta senza installare nulla. Stesso codebase: tutto è attivato
dal flag `PORTABLE=1`, il percorso cloud non è toccato.

- **Database embedded (PGlite, Postgres in WASM), cifrato a riposo.** Al
  posto del Postgres remoto, un unico PGlite in-process (`src/lib/portableDb.ts`).
  Il database vive in un solo file cifrato con AES-256-GCM (chiave da
  passphrase via scrypt, `src/lib/portableCrypto.ts`); in chiaro solo in
  RAM. Autosave cifrato periodico e alla chiusura, scrittura atomica.
  L'adapter espone un `pool` compatibile con `pg` (`.query`/`.connect`,
  BEGIN/COMMIT) e un'istanza Drizzle: le ~230 query e il codice di
  provisioning esistente girano invariati. `src/lib/db.ts` e
  `src/db/client.ts` scelgono cloud o portable dal flag.
- **Storage file locale.** `src/lib/blobStore.ts` sostituisce Vercel Blob
  con il filesystem locale mantenendo le firme `put/get/del`; i 4 punti
  che le usavano ora importano da qui. Come nel cloud, i file caricati
  sono temporanei.
- **Primo avvio "chiavi in mano".** Un hook di avvio (`src/instrumentation.ts`)
  inizializza il DB; se vuoto, `src/lib/portableBootstrap.ts` crea — con
  le stesse funzioni di provisioning del cloud — un unico spazio + Admin
  (tipo spazio, credenziali e nome da `config.bat`), saltando la parte
  SaaS (superadmin, licenze, multi-spazio).
- **Pacchetto Windows raw.** `npm run build:portable` produce una cartella
  `portable-dist/` (Next standalone) con launcher `Avvia-CCII.bat`,
  `config.bat`, `README-PORTABLE.txt`; basta aggiungere `node.exe`. PGlite
  è tenuto esterno al bundle (`serverExternalPackages`) perché risolve da
  sé i propri asset WASM.
- **Validazione end-to-end (Linux).** Boot dello standalone → init PGlite
  cifrato → provisioning reale dell'app (25 tabelle tenant create) →
  spazio, indice di login e Admin persistiti → home HTTP 200,
  `/superadmin` reindirizza (auth ok) → DB decifrato e riletto. Type-check,
  lint, 67 test verdi.

**Ambito e limiti dichiarati.** L'AI e i dati di settore restano online
(portable-online, non offline). Edizione mono-spazio/mono-utente. Il
collaudo su Windows e l'aggiunta del `node.exe` vanno completati sulla
macchina di destinazione; il bundle Windows non è stato eseguito qui
(ambiente Linux).

## 0.101.0 — 2026-08-08 (centocinquantesima consegna)

**Punto 7 — la Simulazione (e la Relazione) ora dicono COSA cambiare, non solo se il piano regge — completata la lista Redigente**

Fino a ieri la Simulazione Redigente dava un verdetto statico: viabile o
no (DSCR ≥ 1). Ora, quando il piano non regge, indica esplicitamente
quali leve muovere e verso quale valore per riportare il DSCR a 1.

- **Motore di raccomandazioni deterministico** (`raccomandazioniRedigente.ts`,
  6 test unitari, 67 in totale) — non stime "morbide" ma l'inversione
  delle stesse formule di `calcoloRedigente.ts`. Per ciascuna leva
  calcola il valore-obiettivo tenendo ferme le altre: allungare la
  dilazione (a N mesi), ridurre il debito oggetto di proposta (a € X, più
  stralcio), ridurre i giorni di incasso, allungare i giorni di
  pagamento, tagliare i costi operativi (al netto dell'effetto fiscale).
  Ogni leva sa dire anche quando "da sola non basta" (es. la dilazione
  non aiuta se il flusso a regime è ≤ 0), così non suggerisce mai
  correzioni impossibili.
- **In pagina, dal vivo**: nella Simulazione compare un riquadro "Come
  rendere il piano sostenibile" con lo scoperto annuo da colmare e le
  leve (valore attuale → obiettivo), ricalcolato a ogni movimento di
  slider come il resto della simulazione. Se il piano già regge, un
  riquadro verde lo conferma.
- **Nella Relazione**: la sezione "Raccomandazioni operative" riceve ora
  queste leve calcolate (parametro attuale → obiettivo) e le riporta
  esplicitamente, invece di limitarsi a un giudizio. Le cifre sono
  passate già calcolate al modello, che deve riportarle fedelmente senza
  inventarne di diverse.
- **Riuso pulito**: `ottieniInputRedigente` ora espone anche l'`input`
  completo passato al motore, così UI e Relazione non lo rimontano da
  leve + fotografia. L'aggancio nella Relazione usa un import dinamico
  per non creare un ciclo con `simulazioneRedigente`.

**Con questa consegna la lista dei 7 punti del percorso Redigente è
completa** (parametri di spazio, direttrici, Check List Ministeriale,
stepper riordinato, documenti di corredo, Brogliaccio, raccomandazioni),
più i due pezzi pronti ora agganciati (Test pratico ed eredità della
Check List).

Verificato: type-check (entrambi i controlli), lint, 67 test, build
completa.

## 0.100.0 — 2026-08-08 (centoquarantanovesima consegna)

**Punto 5 — i documenti di corredo alla proposta, scritti per intero dall'AI**

Nel percorso Redigente, nel passo Proposta, compaiono tre documenti di
corredo che l'assistente redige come bozze complete (come la Relazione),
poi liberamente modificabili a mano e stampabili/salvabili in PDF:

- **Asseverazione del professionista** (sempre pertinente) — veridicità
  dei dati e coerenza/sostenibilità del piano.
- **Lettera di convocazione dei creditori** (eventuale) — invito ad
  avviare le trattative nella composizione negoziata.
- **Memoria legale a supporto** (eventuale) — convenienza rispetto alla
  liquidazione e ragionevole perseguibilità del risanamento.

Dettagli:

- **Bozze fondate sul quadro reale, mai inventato**: ogni documento
  riceve la proposta ai creditori, la sintesi del Brogliaccio, il test
  pratico e il confronto liquidatorio già raccolti per lo scenario. Dove
  un dato manca (date, nome dell'esperto, tribunale…) l'assistente
  lascia un segnaposto tra parentesi quadre invece di riempirlo a caso —
  e un banner in cima dice chiaramente che sono bozze da rivedere,
  completare e firmare.
- **Editabili e versionate nel piccolo**: dopo la generazione il testo è
  un'area modificabile; salvando a mano si aggiorna `aggiornato_il` senza
  toccare `generato_il`, così l'interfaccia distingue "modificato dopo la
  generazione". Nuova tabella `documenti_corredo` (una riga per scenario
  e tipo). Solo Redigente — per una proposta ricevuta non si redige
  nulla, si valuta soltanto.
- **La Relazione ora usa il confronto liquidatorio anche per il
  Redigente**: da quando il Brogliaccio Redigente esiste e ricerca quel
  confronto (0.99.0), la Relazione lo legge già pronto come per il
  Ricevente — prima per il Redigente veniva dichiarato "non applicabile".

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.99.0 — 2026-08-08 (centoquarantottesima consegna)

**Punto 6 — il Brogliaccio Redigente esiste davvero, non è più un placeholder**

Fino a ieri, nel percorso Redigente il Brogliaccio era una pagina "in
costruzione". Ora è una sintesi vera, con dentro il confronto con lo
scenario liquidatorio richiesto fin dall'inizio.

- **Sintesi unica, non i 3 livelli con varchi del Ricevente** — quel
  disegno serve a chi _valuta_ una proposta ricevuta; chi _redige_
  ha bisogno di un riepilogo ordinato di tutto quanto acquisito, come
  trampolino per scrivere la Proposta (che nel percorso Redigente viene
  dopo, non prima). Il Brogliaccio raccoglie, in un colpo d'occhio:
  anagrafica dell'azienda, ultimo bilancio XBRL e indici CCII, posizione
  aggiornata, esito della Check List Ministeriale, fascia del Test
  pratico (con rapporto A/B e totali), crescita a confronto col settore,
  e la sostenibilità della Simulazione (flusso disponibile, rata, DSCR,
  viabilità). Nessun dato nuovo: solo aggregazione di ciò che c'è già.
- **Confronto con lo scenario liquidatorio, adattato al Redigente** — lo
  stesso meccanismo del Ricevente (`confrontoLiquidatorio.ts`, ricerca
  web reale, "parcheggiata" per la Relazione, freschezza 24h), ma dal
  punto di vista di chi redige verso _tutti_ i creditori: il termine di
  paragone non è il saldo verso un singolo ente e i suoi limiti (che per
  il Redigente non esistono), ma la massa debitoria complessiva dai
  bilanci e i tassi di recupero medi di settore, come pavimento minimo
  ex artt. 63/88 CCII. Parte in automatico a ogni generazione del
  Brogliaccio, silenziosa e mai bloccante — se fallisce, il Brogliaccio
  si vede comunque.
- **Riuso pulito, nessun raddoppio di schema**: la sintesi Redigente
  scrive nella stessa tabella `brogliaccio` (campo `livello1_testo`),
  così lettura (`ottieniBrogliaccio`) e stampa restano una sola
  implementazione condivisa con il Ricevente.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.98.0 — 2026-08-08 (centoquarantasettesima consegna)

**Agganciati all'interfaccia due pezzi già pronti ma mai chiamati — Test pratico e eredità della Check List**

Due funzionalità esistevano già nel codice, verificate ma scollegate:
questa consegna le porta finalmente in mano all'utente, senza
inventare nulla di nuovo sul piano del calcolo.

- **Test pratico (Sezione I) agganciato alla Check List Ministeriale
  (Sezione II)** — il motore `src/lib/testPratico/calcolo.ts` (art. 13,
  comma 2 CCII, costruito a suo tempo dal testo ufficiale, 5 test
  unitari) non aveva ancora un'interfaccia. Ora, per il Redigente,
  nella scheda Check List dell'Azienda compare sopra la Check List
  Ministeriale — nell'ordine del documento ufficiale, dove la Sezione I
  precede e inquadra la Sezione II. Il professionista inserisce le voci
  del debito da ristrutturare [A] e dei flussi annui a regime [B]; il
  rapporto A/B, la fascia di gravità (le quattro fasce più il caso di
  disequilibrio a regime) e il punto successivo della Sezione I si
  aggiornano dal vivo mentre digita.
  - **Calcolo sempre coerente con gli input**: la fascia e il rapporto
    non sono persistiti — solo le voci inserite lo sono (nuova tabella
    `azienda_test_pratico`, una riga per azienda). Il risultato è
    ricalcolato dalla stessa funzione pura dei test, così non può mai
    andare fuori sincrono con i numeri.
  - Salvataggio con debounce (nessuna scrittura ad ogni tasto), il
    segno +/− di ogni voce è mostrato accanto al campo perché sia
    chiaro come entra nel totale.
- **Eredità della Check List Azienda → Scenario, ora davvero
  automatica** — `ereditaChecklistMinisterialeInScenarioAction`
  esisteva già ma non la chiamava nessuno. Ora, alla creazione di un
  nuovo Scenario in uno spazio Redigente, le risposte già date a
  livello Azienda (a mano o dallo Screening) vengono copiate nella
  Check List del nuovo scenario — non si riparte più da zero. Se
  l'eredità fallisce, lo scenario si crea comunque (la Check List si
  compila da capo): non deve mai bloccare la creazione.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.97.1 — 2026-08-08 (centoquarantaseiesima consegna)

**Bug serio trovato: un'email admin poteva "rubare" lo spazio di un'altra — più il testo Screening rimasto ENTE-centrico**

- **La causa dell'admin sparito**: l'indice globale che instrada il
  login (`admin_spazio_index`) ha l'email come chiave unica su tutta
  la piattaforma — ma la creazione di un nuovo Admin di Spazio
  sovrascriveva quell'indice senza controllo (`ON CONFLICT DO
UPDATE`), se la stessa email era già usata come Admin altrove.
  Risultato osservato: creare un Admin del Redigente con la stessa
  email dell'Admin del Ricevente ha fatto sparire quest'ultimo dal
  login — il suo account esisteva ancora intatto nel proprio schema,
  semplicemente l'indice ora puntava al nuovo spazio.
  - **Prevenzione**: `creaSpazioAction` ora blocca la creazione,
    prima di scrivere qualunque cosa, se l'email è già Admin di un
    altro spazio — errore chiaro con il nome dello spazio in
    conflitto, non più un furto silenzioso.
  - **Recupero per chi è già successo**: nuovo strumento in
    Manutenzione Spazi (superadmin) — cerca un'email, mostra in quali
    spazi esiste ancora l'account (l'auto-riparazione esistente nel
    login trovava solo il primo, non tutti), e fa scegliere
    esplicitamente a quale spazio far puntare di nuovo il login,
    senza toccare la password.
- **Screening — testo ancora ENTE-centrico**: il paragrafo
  introduttivo (mai condizionato) parlava sempre di "direttrici di
  questo ente" anche per il Redigente, con un secondo box sotto che
  provava a correggere il tiro — ridondante e confuso. Unificato in un
  solo paragrafo, condizionato per tipo di spazio fin dall'inizio.

**Sul messaggio "le direttrici di questo ente non sono ancora
impostate" visto per uno spazio Redigente**: nella versione attuale
questo non dovrebbe più comparire (lo Screening per il Redigente non
passa più da quella funzione) — se lo vedi ancora, verifica di aver
davvero caricato l'ultimo zip su Vercel.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.97.0 — 2026-08-08 (centoquarantacinquesima consegna)

**Punto 4 — Proposta diventa il penultimo passo dello Scenario Redigente**

- Riordinato `PASSI_SCENARIO_DA_DEFINIRE`: Import XBRL → Posizione
  Aggiornata → Indici → Check List → Dati di Settore → Simulazione →
  Brogliaccio → **Proposta** → Relazione AI. Prima era il primo passo,
  ora è il penultimo — si scrive avendo già in mano tutto il resto,
  non prima di vederlo.
- Descrizione del passo Proposta riscritta di conseguenza, e
  quella del Brogliaccio aggiornata (ora è anche "il punto di partenza
  per la proposta", non solo per la relazione).
- Verificato che nessun altro punto del codice assumesse un ordine
  fisso dei passi — la Panoramica dello Scenario legge lo stepper
  dinamicamente, nessuna modifica necessaria lì.

**Nota per chi prova questa versione**: il Brogliaccio per il
Redigente resta ancora un placeholder (punto 6 della lista, da
costruire) — arrivandoci nel nuovo ordine si trova "in costruzione"
prima di raggiungere una Proposta che invece funziona già.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.96.0 — 2026-08-08 (centoquarantaquattresima consegna)

**Pre-compilazione AI della Check List Ministeriale dallo Screening — completa il punto 1 del Redigente**

Per il Redigente, lo Screening non genera più un questionario libero
(quello resta esclusivo del Ricevente) — legge bilancio XBRL e
fascicolo storico e prova a rispondere alle 56 domande fisse della
Check List Ministeriale, ma solo dove i dati lo dimostrano con
certezza:

- **Nuova azione** `generaPreCompilazioneMinisterialeAction` — stesso
  documento e stessi dati di bilancio già usati per il Ricevente, ma
  il prompt è tassativo sul limite: per ogni domanda, o il dato è
  letteralmente presente e verificabile, o la domanda resta senza
  risposta — "non rispondere" è la risposta corretta quando il dato
  non c'è, non un fallimento da correggere.
- Le risposte compilate portano un badge "Compilata dallo Screening"
  nella Check List (già costruito nella consegna precedente), così
  resta sempre visibile cosa ha deciso l'AI e cosa ha inserito la
  persona.
- Ripetere l'operazione aggiorna solo le domande già compilate dallo
  Screening — quelle risposte a mano restano intatte, mai
  sovrascritte silenziosamente.

Con questa, il punto 1 della lista Redigente è completo.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.95.0 — 2026-08-08 (centoquarantatreesima consegna)

**Screening e Check List Ministeriale raggiungibili anche dal Redigente — checkpoint intermedio**

- **Posizione Ente** resta l'unica scheda esclusiva di Azienda per
  spazi Ente — Screening e Check List ora compaiono per entrambi i
  tipi di spazio (erano condizionati insieme, senza motivo per
  restarci uniti).
- **Nuova Check List Ministeriale a livello Azienda** (solo Redigente)
  — le 56 domande fisse del decreto ministeriale, organizzate per
  sezione come nel testo ufficiale, con lo stesso motore di calcolo
  già usato per gli scenari. Nuova tabella dedicata
  (`azienda_checklist_ministeriale_risposte`), separata da quella
  legata allo scenario: le risposte date qui potranno essere
  ereditate da ogni nuovo Scenario di quell'azienda, invece di
  ripartire da zero (funzione di eredità già scritta e pronta,
  `ereditaChecklistMinisterialeInScenarioAction` — non ancora
  agganciata alla creazione di un nuovo scenario, prossimo passo).
- **Checkpoint dichiarato, non finto completo**: per ora lo Screening
  per il Redigente genera ancora lo stesso questionario libero del
  Ricevente — un banner onesto lo dice chiaramente in pagina. La
  pre-compilazione automatica della Check List Ministeriale dai dati
  dello Screening (solo dove i dati lo consentono con certezza, mai
  per invenzione) resta da costruire.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.94.1 — 2026-08-08 (centoquarantaduesima consegna)

**Prosegue il percorso Redigente — occultamenti parametri e ripulitura di un lavoro duplicato**

- **Anagrafica Ente e Tipo Debito** nel menu Parametri di Spazio ora
  compaiono solo per spazi Ente — erano rimasti senza condizione fin
  dalla loro creazione (segnalato tempo fa come pendente, corretto
  ora).
- **Check List parametri semplificata**: non più una scelta tra due
  schede — per ogni tipo di spazio c'è ormai una sola Check List
  sensata (Ministeriale per il Redigente, pesi da direttrici per il
  Ricevente). La vecchia "Customizzata" resta raggiungibile solo da un
  link diretto a un modello già esistente, non più come opzione dal
  menu.
- **Trovato e ripulito un lavoro duplicato**: durante la ricostruzione
  del contesto dopo un'interruzione, ho ricostruito da zero la
  "percentuale media di proposta" — una funzionalità che un tentativo
  precedente aveva già implementato, meglio (tabella dedicata invece
  di riusare `limiti_ricevibilita` con una sentinella, componente a sé
  già montato correttamente nella pagina Ricevibilità). Rimosso il mio
  duplicato, mantenuta la versione già esistente.
- **La parte davvero mancante**: il pre-riempimento della riga nuova
  in Proposta con la percentuale media configurata (l'esempio "proposta
  media 30%, modifico solo la riga INPS al 100%") non c'era ancora —
  aggiunta ora in `PropostaScenario.tsx`, senza toccare un form che
  l'utente ha già iniziato a compilare.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.94.0 — 2026-08-07 (centoquarantunesima consegna)

**Inizia il percorso Redigente — primo mattone: il Test Pratico ministeriale, fedele alla fonte ufficiale**

Comincia un progetto molto più ampio (parametri di spazio dedicati,
Screening che pre-compila la Check List Ministeriale, documenti di
corredo alla proposta redatti dall'AI, Brogliaccio Redigente da
costruire davvero, Relazione con raccomandazioni sui parametri da
modificare) — questa consegna è solo il primo pezzo, verificato da
solo prima di proseguire.

- **Motore di calcolo del Test Pratico** (decreto dirigenziale 23 aprile 2026; la prima stesura di questa voce indicava l'art. 13, comma 2 CCII, norma abrogata dal D.Lgs. 83/2022 — errore segnalato da Libra, corretto in 0.109.80) —
  costruito leggendo il testo ufficiale (Sezione I del documento guida
  ministeriale, Decreto dirigenziale 23 aprile 2026, Bollettino
  Ufficiale n. 10/2026, recuperato direttamente dalla piattaforma
  ufficiale delle Camere di Commercio), non da un riassunto o
  un'approssimazione. Rapporto tra debito da ristrutturare [A] e
  flussi annui a regime [B], voce per voce come da testo ufficiale,
  con le quattro fasce di gravità e le soglie esatte (2, 3, 6) — più
  il caso di disequilibrio a regime, dove il rapporto stesso non è
  applicabile.
- 5 nuovi test unitari (61 in totale, prima 56) verificano ogni
  fascia di soglia e i casi limite (MOL negativo nel primo anno,
  disequilibrio a regime).

**Ancora tutto da fare**: parametri di spazio per Redigente
(percentuale media di proposta al posto della soglia di ricevibilità,
occultamento Anagrafica Ente e Direttrici), Screening esteso a
NON_ENTE con pre-compilazione della Check List Ministeriale,
riordino dello stepper Scenario (Proposta come ultimo passo),
documenti di corredo redatti dall'AI, Brogliaccio Redigente (oggi
ancora un placeholder), agganciare il Test Pratico appena costruito
all'interfaccia e ai parametri, Relazione con raccomandazioni.

Verificato: type-check (entrambi i controlli), lint, 61 test, build
completa.

## 0.93.0 — 2026-08-07 (centoquarantesima consegna)

**Restyling grafico — la stessa identità del logo, finalmente estesa a tutta l'app**

Il brief era aperto ("colore, innovazione, dinamismo"), governo delle
operazioni lasciato a me. Trovato che l'identità di marca ("misuriamo
il battito del tuo business", logo con tracciato ECG) esisteva già,
ben fatta, ma quasi ignorata nel resto dell'app — che girava sui
colori generici di Tailwind. Non ho inventato un nuovo brand: ho
esteso quello che c'era già.

- **Palette**: le scale colore che l'app usa letteralmente ovunque
  (`slate`, `blue`, `emerald`, `amber`, `red`, `purple` — centinaia di
  classi già scritte in tutti i componenti) sono state ridefinite alla
  radice nella configurazione Tailwind, costruite in OKLCH per
  uniformità percettiva e armonizzate sullo stesso hue dei 4 colori di
  marca esistenti (Blu Analisi, Blu Notte, Corallo Impulso, Grigio
  Carta). Risultato: ogni `bg-blue-600` o `text-slate-500` già
  scritto eredita la nuova identità senza aver toccato i singoli file
  — a rischio quasi zero, nessuna riga di logica cambiata.
- **Tipografia**: tre ruoli distinti — Space Grotesk per i titoli
  (carattere tecnico, da strumento di precisione), IBM Plex Sans per
  il corpo (più personalità di Inter, resta leggibile nelle tabelle
  dense), IBM Plex Mono per le cifre (importi e percentuali allineati
  in colonna, non "ballano" più a seconda delle cifre).
- **Firma**: il tracciato ECG del logo diventa un vero componente di
  caricamento riutilizzabile (`CaricamentoBattito`) — trovato per
  strada che il vecchio skeleton di caricamento era codice morto, mai
  importato da nessuna parte, con colori che non esistevano nemmeno
  (`bg-muted`, `border-border` mai definiti in questo progetto).
  Ricostruito con colori reali.
- **Login reale riscattato**: `src/app/page.tsx` (non il file
  `LoginPage.tsx`, mai usato) — stessa identica logica, aspetto
  completamente nuovo: il logo finalmente presente, sfondo con un
  filo di tracciato ECG come unico elemento di rischio estetico,
  resto della pagina disciplinato.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — inclusi i font Google Fonts scaricati correttamente in
fase di build.

## 0.92.0 — 2026-08-07 (centotrentanovesima consegna)

**Sblocco tracciato per l'Admin di Spazio — la sola lettura permanente non è più un vicolo cieco**

Il blocco dopo la generazione della Relazione (percorso Ricevente)
resta il comportamento di default, ma non è più senza via d'uscita —
con un design pensato per non perdere mai nulla:

- **Ogni generazione della Relazione è ora una versione salvata a sé**
  (nuova tabella `relazione_generazioni`), mai sovrascritta — prima il
  testo non veniva conservato da nessuna parte, esisteva solo nella
  risposta mostrata in quel momento. Una "Cronologia versioni" nella
  pagina Relazione le rende tutte consultabili e stampabili, non solo
  l'ultima.
- **Sblocco solo per l'Admin di Spazio**, mai un Operatore — sempre
  con un motivo dichiarato obbligatorio, mai facoltativo. Ogni sblocco
  è tracciato in una nuova tabella (`scenario_sblocchi`): chi, quando,
  perché. Una "Cronologia sblocchi" li rende tutti visibili a chiunque
  riguardi lo scenario più avanti.
- **Banner aggiornato**: quando bloccato, il messaggio ora menziona la
  possibilità di sblocco; quando sbloccato (in attesa di rigenerazione),
  un banner distinto mostra motivo, chi, e quando — non torna
  silenziosamente come se nulla fosse successo.
- Aggiunta l'email dell'utente al contesto di accesso spazio (prima
  non esposta), necessaria per registrare chi ha sbloccato.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.91.0 — 2026-08-07 (centotrentottesima consegna)

**Ricerca web reale per il confronto liquidatorio — parcheggiata dal Brogliaccio, letta dalla Relazione**

Confermata la scelta: ricerca web vera, non solo ragionamento sui dati
già in piattaforma. Ma con un parametro aggiunto in corsa: non cercata
in diretta al lancio della Relazione (troppo lenta lì, l'utente
aspetterebbe la ricerca mentre guarda lo schermo) — generata
silenziosamente a ogni chiusura di un livello del Brogliaccio
Ricevente (l'unico che oggi esiste per davvero — per il Redigente,
dove il Brogliaccio è ancora un placeholder, questa sezione non si
applica), poi parcheggiata: la Relazione la legge già pronta.

- **Nuova tabella** `confronto_liquidatorio` — un record per scenario,
  con il testo generato, la data, ed eventuali errori (mai un
  fallimento silenzioso: se la ricerca non riesce, resta traccia).
- **Nuova azione** `generaConfrontoLiquidatorioSeNecessarioAction` —
  usa lo strumento di ricerca web Anthropic (fino a 5 ricerche) per
  trovare tassi di recupero tipici del settore ATECO dell'azienda e i
  criteri legali correnti per il test di convenienza ex artt. 63/88
  CCII. Protetta da una finestra di freschezza (24 ore): il Brogliaccio
  ha 3 livelli, non rifà la ricerca 3 volte se generati in sequenza
  ravvicinata. Mai bloccante — un fallimento qui non deve mai impedire
  di vedere il Brogliaccio appena generato.
- **Relazione riscritta di conseguenza**: non ha più lo strumento di
  ricerca web — legge il testo già parcheggiato e lo riporta nella
  sezione "2bis. Confronto con lo scenario liquidatorio", integrandolo
  nel tono della relazione senza riscriverlo da zero. Se non ancora
  disponibile, lo dichiara esplicitamente invece di inventare un
  confronto.
- **`maxDuration` spostato di conseguenza**: 120s sulla pagina
  Relazione (non più ricerca web lì, il margine di prima era
  eccessivo), 180s sulla pagina Brogliaccio (dove ora avviene davvero
  la ricerca, silenziosa mentre l'utente genera un livello).
- Pannello informativo nel Brogliaccio: mostra se il confronto è
  pronto, in errore, o non ancora generato — visibile prima ancora di
  arrivare alla Relazione.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.90.0 — 2026-08-07 (centotrentasettesima consegna)

**Trovata la causa vera — un errore di design, non un bug tecnico**

Il messaggio di fallimento questa volta era specifico e chiaro:
il documento della proposta di cram down riporta l'importo del debito
verso l'ente, ma non la percentuale offerta — quella compare in un
documento diverso (piano di sviluppo o relazione). L'estrazione
leggeva **solo** il documento della proposta, per una scelta di design
mia — corretta in astratto, sbagliata nella pratica: i documenti reali
spesso separano l'importo del debito (nella proposta formale) dalla
percentuale offerta (nel piano di sviluppo).

- **Corretto**: l'estrazione ora legge tutti i documenti caricati
  insieme (proposta di cram down, e asseverazione/piano di sviluppo se
  presenti), non solo quello formale — con un'istruzione esplicita a
  non concludere che il dato manca senza aver guardato tutti i
  documenti insieme.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.89.1 — 2026-08-07 (centotrentaseiesima consegna)

**Trovato con il debug in pagina — un fallimento di parsing silenzioso, diverso dal caso già visto**

Il secondo JSON di debug mostrava un messaggio diverso dal primo:
"Carica ed analizza..." invece della motivazione dettagliata dell'AI
vista in precedenza. Questo corrisponde a un ramo diverso del codice —
non "l'AI non ha trovato un importo per questo ente" (un esito
legittimo), ma "il parsing della risposta di estrazione è fallito del
tutto", un errore tecnico mai stato mostrato all'utente, solo
registrato nei log.

- **Causa probabile**: il budget di token per l'estrazione (1024) era
  rimasto invariato mentre il prompt è cresciuto (alias, istruzioni
  rinforzate sulla polarità tematica) — una spiegazione lunga del
  motivo del fallimento può troncare il JSON a metà. Portato a 2000.
- **Corretto anche il sintomo**, non solo la causa: quando il parsing
  fallisce, l'importo si salva come 0 (non più null) — un null faceva
  scattare il messaggio generico "carica e analizza", fuorviante
  quando l'analisi in realtà era stata fatta. Ora scatta il messaggio
  con una spiegazione specifica del problema tecnico.

**Non garantito al 100%** — se il budget di token non era la causa
vera, il prossimo tentativo fallito mostrerà comunque un messaggio
specifico invece del generico fuorviante, il che da solo aiuterà a
capire cosa sta succedendo davvero.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.89.0 — 2026-08-07 (centotrentacinquesima consegna)

**Confronto esplicito con la soglia, e un altro bug collegato trovato**

- **Soglia mostrata esplicitamente**: il pannello "Confronto" mostrava
  offerto, saldo dichiarato dall'ente ed esito — ma la soglia
  configurata restava nascosta dentro il testo della motivazione, mai
  un numero a sé. Aggiunto un quarto riquadro con il valore vero e
  proprio (valore di liquidazione stimato, o percentuale minima).
- **Bug trovato per strada**: la chiamata che recupera quella soglia
  non passava `tipoSpazio` — per gli spazi Ente prendeva le categorie
  generiche multiple invece della singola soglia dell'ente configurata
  apposta. Corretto.
- **Messaggio più preciso quando l'estrazione fallisce**: prima
  diceva sempre "carica e analizza", anche quando l'analisi era già
  stata fatta ma non aveva trovato un valore per questo ente (il caso
  visto insieme) — ora distingue i due casi e mostra la motivazione
  del fallimento, con l'invito a controllare gli alias.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.88.2 — 2026-08-07 (centotrentaquattresima consegna)

**Debug direttamente in pagina — niente più caccia nei log di Vercel**

Il log Vercel condiviso era solo rumore di provisioning (innocuo, già
visto), non il mio log diagnostico — probabilmente troppo difficile
da isolare tra il resto. Cambiato approccio: sulla pagina Relazione,
per gli scenari Ricevuta, un pannello "Debug temporaneo" (chiuso di
default, un clic per aprirlo) mostra esattamente cosa il client ha
ricevuto dal server — lo stesso identico dato usato per decidere se il
pulsante è acceso o spento, leggibile direttamente in pagina.

Apri quella pagina, clicca sul pannello di debug in fondo, e mandami
uno screenshot di quello che contiene — da lì sapremo con certezza se
il problema è nel dato che il server restituisce, o in qualcos'altro.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.88.1 — 2026-08-07 (centotrentatreesima consegna)

**Relazione ancora bloccata su 0.88.0 — non trovo altri bug rileggendo il codice, serve un log**

Confermato: sei già sulla 0.88.0, e il pulsante "Genera Relazione AI"
resta disabilitato per "Proposta acquisita" mancante, nonostante
l'analisi sia stata fatta con successo. Ho riletto per intero sia il
codice server (`verificaRicevibilitaProposta`) sia il componente
client (`RelazioneAiScenario.tsx`) senza trovare un altro bug logico —
sembrano entrambi corretti.

Aggiunto un log diagnostico temporaneo: quando la pagina Relazione
calcola i prerequisiti, il server ora registra esattamente cosa trova
nella tabella dell'analisi (se la riga esiste, e cosa contiene) — lo
stesso approccio già usato con successo per i bug precedenti dello
Screening.

**Serve il tuo aiuto**: apri la pagina Relazione di quello scenario (o
ricaricala), poi controlla i log della funzione su Vercel intorno a
quel momento, cercando `[verificaRicevibilitaProposta] Stato
estrazione ENTE:` — quel log dirà esattamente cosa succede.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.88.0 — 2026-08-07 (centotrentaduesima consegna)

**Alias rinforzati — e un bug reale trovato per strada: il campo era nascosto proprio dove serve di più**

- **Bug trovato**: il campo Alias nell'interfaccia era condizionato
  per escludersi esplicitamente dalla "Soglia dell'ente" (il caso
  Ricevente) — visibile solo per le categorie multiple del Redigente.
  Esattamente al contrario di quello che serve: per il Ricevente,
  dove gli alias alimentano l'estrazione AI, il campo non compariva
  affatto. Corretto — ora visibile ovunque.
- **Prompt di estrazione rinforzato**: prima l'istruzione era un
  debole "cerca anche: X, Y, Z". Ora è esplicita su due punti — gli
  alias includono anche termini tematici/di categoria (non solo nomi
  propri: per l'Agenzia delle Entrate, "ente fiscale", "debiti
  tributari", "fiscali", "erariali", mai l'acronimo interno "ADE"), e
  l'AI deve verificarli PRIMA di dichiarare l'estrazione fallita — non
  arrendersi solo perché l'acronimo esatto non compare mai nel testo.
- Aggiornato anche il testo di supporto sotto il campo, con l'esempio
  dell'Agenzia delle Entrate al posto del solo INPS.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.87.1 — 2026-08-07 (centotrentunesima consegna)

**La causa vera del blocco — non staleness, un parametro mancante in due punti**

Il fix precedente (callback padre/figlio) era corretto ma non
sufficiente — il vero bug era più a monte, in due punti distinti dello
stesso file:

- **`generaRelazionePropostaAction` (server)**: la chiamata a
  `verificaRicevibilitaProposta` non passava mai `tipoSpazio: 'ENTE'`.
  Senza quel parametro, per Ricevuta finiva nel ramo generico (righe
  manuali, sempre vuoto dato che quelle righe non esistono più) —
  faceva scattare il vecchio controllo "aggiungi una riga alla
  proposta" prima ancora di arrivare al controllo giusto aggiunto in
  precedenza, che quindi non veniva mai raggiunto.
- **`PropostaScenario.tsx` (il pannello "Confronto")**: la stessa
  chiamata veniva fatta solo se c'erano righe manuali — condizione mai
  vera per Ricevuta, quindi mai chiamata affatto, indipendentemente
  dal fix di staleness della consegna precedente.

Corretti entrambi: lo scenario si legge prima delle altre chiamate
(serve a dedurre se lo spazio è Ente), e per Ricevuta la verifica di
ricevibilità viene sempre interrogata, non solo quando ci sono righe
manuali che ormai non esistono più.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.87.0 — 2026-08-07 (centotrentesima consegna)

**Correzione della polarità applicabile a quanto già generato**

Il fix della regola Sì=favorevole (consegna precedente) valeva solo per
i nuovi Screening — le domande già generate in aziende esistenti
restavano con la vecchia formulazione, potenzialmente ambigua.

- **Nuovo pulsante "Correggi polarità domande esistenti"** nella Check
  List di ogni Azienda: rilegge le domande già generate e riformula
  solo quelle con polarità sbagliata, senza rigenerare tutto da capo
  (non serve il documento originale, ormai non più conservato).
- **Le risposte già date vengono invertite di conseguenza**, non
  lasciate come stavano: un "Sì" dato alla vecchia formulazione
  ("Risultano versamenti scaduti?") diventerebbe un fatto diverso se
  la domanda viene capovolta in "La posizione è priva di versamenti
  scaduti?" senza toccare la risposta — l'inversione della risposta
  mantiene lo stesso fatto reale rappresentato.
- Messaggio di conferma esplicito prima di procedere, e un riepilogo
  di quante domande sono state riformulate e quante risposte
  invertite, non un'operazione silenziosa.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.86.0 — 2026-08-07 (centoventinovesima consegna)

**Sette correzioni dal test su Azienda Demo**

- **Punto 1 — alias, uso reale corretto**: avevo frainteso lo scopo —
  non servono per il matching di righe (che non esistono più per
  Ricevuta), ma per aiutare l'AI a riconoscere l'ente nei documenti PDF
  quando si firma diversamente dal proprio acronimo ("Ente
  previdenziale", "Istituto" invece di "INPS"). Ora alimentano
  entrambi i prompt di Analisi Proposta.
- **Punto 2 — Ministeriale e pesi oscurati per Ricevente**: in
  Parametri di Spazio, uno spazio Ente ora vede solo la Check List da
  Screening — niente più card Ministeriale né pannello pesi
  Strutturale/Rilevante/Documentale, che non le riguardano. Direttrici
  Ente spostata subito dopo Limiti di ricevibilità nel menu, per
  seguire l'ordine logico con cui poi si legge la Check List.
- **Punto 3 — polarità delle domande imposta esplicitamente**: il
  prompt che genera il questionario aveva perfino degli esempi con la
  polarità sbagliata ("Risultano versamenti scaduti?" — un Sì qui è
  una cattiva notizia). Corretto con una regola vincolante e esempi
  giusti: ogni domanda va scritta perché un Sì sia sempre la buona
  notizia.
- **Punti 4/5 — la causa vera era un genitore con dati vecchi**:
  l'analisi della proposta funzionava (l'estrazione del 20% era
  corretta), ma il pannello "Confronto" — in un componente diverso,
  montato come genitore — non veniva mai avvisato che l'analisi era
  completata, restando con lo stato di prima. Aggiunto un callback che
  avvisa il genitore a fine analisi. Aggiunto anche il pulsante
  Stampa/PDF che mancava su questo pannello.
- **Punto 6**: pulsante Stampa/PDF aggiunto anche ai tre livelli del
  Brogliaccio.
- **Punto 7**: dovrebbe essere risolto dalla stessa causa di 4/5 — la
  Relazione leggeva lo stesso esito di ricevibilità, la cui verifica
  server-side risultava già corretta; il problema era la vista non
  aggiornata, non il calcolo.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.85.0 — 2026-08-07 (centoventottesima consegna)

**Chiude la lista di 8 punti — punti 5 e 6 completati**

- **Punto 5**: aggiunto un pulsante "Stampa / PDF" sulla Relazione di
  Screening — apre una finestra pulita (solo il testo, senza il resto
  dell'interfaccia) e lancia la stampa nativa del browser, che include
  sempre "Salva come PDF". Grezzo apposta, come richiesto: niente
  libreria di generazione PDF pesante da aggiungere al bundle. Sul bug
  del primo tentativo bloccato: senza un log di quell'episodio
  specifico non posso confermare la causa esatta, ma i fix già fatti
  in precedenza (timeout esplicito, ragionamento esteso disabilitato,
  budget di token aumentato) coprono le cause più probabili di un
  blocco in quel punto.
- **Punto 6**: la lettura di un file Excel leggeva sempre il primo
  foglio, senza eccezioni. Ora, se il file ha più fogli, un menu
  chiede quale leggere prima di procedere alla mappatura delle colonne
  — utile per export come quello INPS, con un riepilogo e fogli di
  dettaglio separati. La scelta fatta diventa parte del modello
  salvato (architrave): si riapplica automaticamente ai caricamenti
  successivi, non si richiede ogni volta.

Con questa, tutti gli 8 punti della lista sono completati: 1
(credenziali scaricabili), 2 (pesi dinamici check list da direttrici),
3 (alias categorie ricevibilità), 4 (avviso ATECO), 5 (stampa
relazione screening), 6 (scelta foglio Excel), 7 (indici numerici), 8
(prerequisiti Relazione corretti per Ricevente).

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.84.0 — 2026-08-07 (centoventisettesima consegna)

**Terzo giro sulla lista di 8 punti — punto 2 completato**

- **Punto 2**: nuovo motore di calcolo per la Check List generata
  dallo Screening — non più pesi fissi per categoria
  (Strutturale/Rilevante/Documentale, come la Ministeriale), ma pesi
  calcolati dalla struttura delle direttrici: ogni prodotto configurato
  (sommato su tutte le direttrici) vale la stessa frazione di 100, il
  peso di una direttrice è quanti prodotti ha, il peso di una domanda è
  il peso della sua direttrice diviso per quante domande genera lo
  Screening in quella sezione. Punteggio finale: somma dei pesi delle
  domande con No, meno la somma di quelle con Sì.
- In Parametri di Spazio → Check List, per gli spazi Ente la vecchia
  scheda "Customizzate" (colonne Excel + modelli da caricare a mano)
  è sparita — non serve più, lo Screening genera automaticamente. Al
  suo posto, una tabella mostra il peso calcolato per ciascuna
  direttrice, in trasparenza: niente da inserire a mano, si cambia
  aggiungendo o togliendo prodotti dalle direttrici stesse.
- Il punteggio numerico è ora visibile anche nella Check List di ogni
  azienda, non solo l'etichetta testuale (Quadro solido / Da
  approfondire / Criticità rilevanti).

**Ancora da fare**: punto 5 (bug screening + esportazione PDF), punto
6 (Excel multi-foglio per la Situazione Debitoria).

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.83.0 — 2026-08-07 (centoventiseiesima consegna)

**Secondo giro sulla lista di 8 punti — punti 3 e 7 completati**

- **Punto 7**: gli Indici mostravano un grafico a linee (andamento PFN
  e andamento per singolo indice) — tolto, ora tabelle numeriche.
  Stessi dati, più diretti da leggere e da citare in una relazione.
- **Punto 3**: aggiunto un campo alias per ciascun limite di
  ricevibilità — nomi alternativi con cui lo stesso creditore può
  comparire in una riga (es. "INPS" con alias "Enti previdenziali",
  "Ente previdenziale"). Il matching ora prova, in ordine: nome esatto
  configurato, poi un alias, poi il rango legale (meccanismo già
  esistente), poi "Generale" come ultima rete. Esisteva già un
  fallback sul rango legale, ma per un nome libero specifico — non
  ancorato a una classificazione giuridica — l'alias è più diretto.

**Ancora da fare**: punto 2 (pesi dinamici check list custom), punto 5
(bug screening + esportazione PDF), punto 6 (Excel multi-foglio).

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.82.0 — 2026-08-07 (centoventicinquesima consegna)

**Primo giro sulla lista di 8 punti — punti 1, 4, 8 completati**

- **Punto 1**: alla creazione di uno spazio (e alla rigenerazione
  password di un admin già esistente), un pulsante scarica un file
  .txt con codice spazio, email di login e password temporanea — non
  serve più copiarla al volo o gestirla da superadmin se te ne
  dimentichi.
- **Punto 4**: il testo sotto il campo Codice ATECO era obsoleto
  ("funzione futura" — oggi è già attiva) e non avvisava di niente.
  Ora dice esplicitamente: opzionale, ma senza i Dati di Settore non
  si caricano in automatico.
- **Punto 8**: trovato esattamente quello che descrivevi — il
  controllo "prerequisiti" prima della Relazione aveva tre blocchi
  fissi (Proposta/Check List/XBRL) uguali per entrambi i percorsi. Per
  Ricevuta, "Check List" non esiste più come passo scenario (rimossa
  due consegne fa) e "Proposta" — controllando solo "almeno una riga"
  — non bloccava mai, dato che la riga sintetica esiste sempre anche
  prima di aver caricato nulla. Corretto sia lato server sia
  nell'interfaccia: per Ricevuta restano due prerequisiti veri
  (l'estrazione dal documento è stata fatta, XBRL caricato), niente
  Check List.

**Ancora da fare**: punto 2 (pesi dinamici check list custom — formula
confermata), punto 3 (alias categorie ricevibilità), punto 5 (bug
screening + esportazione PDF), punto 6 (Excel multi-foglio — approccio
confermato), punto 7 (indici come numeri).

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.81.0 — 2026-08-06 (centoventiquattresima consegna)

**Due bug distinti — analisi troncata, e "Non ricevibile" mostrato senza dati veri**

- **Giudizio complessivo fuorviante**: "nessuna estrazione ancora
  fatta" e "estrazione fatta, importo sotto soglia" producevano lo
  stesso segnale (`complessivamenteRicevibile: false`) — indistinguibili
  agli occhi del giudizio finale, che mostrava sempre "Non ricevibile"
  con la motivazione sulla soglia anche quando in realtà non c'era
  ancora nessun dato reale da valutare. Aggiunto un flag esplicito che
  distingue i due casi: ora il pannello resta spento (grigio, "Non
  ancora valutabile") finché non c'è davvero un'estrazione, si accende
  con un giudizio vero solo quando i dati arrivano per davvero dal
  documento.
- **Analisi critica troncata**: stesso identico meccanismo già trovato
  per lo Screening — budget di token insufficiente ora che il
  ragionamento esteso è disabilitato e tutto lo spazio va al testo
  vero. Portato da 3000 a 6000. Aggiunto anche un segnale esplicito di
  troncamento (non ancora presente prima), visibile in interfaccia se
  dovesse ripresentarsi.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.80.2 — 2026-08-06 (centoventitreesima consegna)

**Causa vera trovata nel log — il ragionamento esteso consumava tutto il budget di token**

Il log della funzione confermava esattamente il sospetto:
`stopReason: 'max_tokens'`, `numeroBlocchi: 1` — un solo blocco che
aveva esaurito lo spazio prima di produrre testo visibile, il segno
classico di un blocco di ragionamento (thinking) mai arrivato alla
risposta vera.

Verificato: di 5 chiamate AI nel progetto, solo una (la generazione
della Relazione proposta) aveva il ragionamento esteso disabilitato
esplicitamente. Le altre 4 — le due di Screening (questionario e
relazione) e le due di Analisi Proposta Ricevente (analisi critica ed
estrazione dell'importo) — non l'avevano mai avuto, con lo stesso
rischio silente. Corrette tutte e quattro.

Questo spiega retroattivamente anche il primo bug dello Screening
("questionario non leggibile") — l'aumento del budget di token in
quel caso aveva probabilmente solo mascherato la causa di fondo,
lasciando abbastanza spazio sia al ragionamento sia alla risposta, ma
senza risolverla davvero.

**Nota a margine**: nello stesso log compariva anche un avviso
Postgres su una colonna — verificato, è il comportamento atteso e
innocuo di `ADD COLUMN IF NOT EXISTS` quando la colonna esiste già,
non un problema reale.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.80.1 — 2026-08-06 (centoventiduesima consegna)

**Trovata la contraddizione — "analisi fallita" ma "giudizio" reale, causa nel client**

Il bug non era dove sembrava: il server aveva successo (l'estrazione
era salvata correttamente, per questo il Giudizio complessivo mostrava
un valore reale), ma il client controllava `success && analisi`
insieme — se il testo dell'analisi critica risultava vuoto per
qualunque motivo, mostrava "Impossibile completare l'analisi" anche
se il server non aveva affatto fallito. Un successo parziale
mascherato da errore totale.

- **Corretto**: il client ora mostra quello che c'è, non nasconde un
  successo dietro un controllo troppo rigido.
- **Aggiunta diagnostica** per capire perché il testo dell'analisi
  critica può risultare vuoto (stop_reason, numero e tipo di blocchi
  nella risposta) — non ancora una causa certa, il prossimo tentativo
  con il log dirà di più.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.80.0 — 2026-08-06 (centoventunesima consegna)

**Righe eliminate per la Ricevente — l'importo offerto lo estrae l'AI dal documento**

Confermato: per il percorso Ricevente, l'inserimento manuale di righe
(categoria creditore, importo, percentuale) non ha più ragione di
esistere — l'unica fonte è il PDF della proposta di cram down.

- **Nuova estrazione AI strutturata**: in parallelo con l'analisi
  critica già esistente, una seconda chiamata legge solo il documento
  della proposta di cram down ed estrae importo, percentuale, modalità
  in JSON. Se il documento non quantifica chiaramente l'offerta per
  questo ente, lo dichiara esplicitamente — mai un fallimento
  silenzioso.
- **Verifica di ricevibilità riscritta** per il percorso Ricevente:
  non legge più righe, confronta il valore estratto con la soglia già
  configurata in Parametri di Spazio — stessa identica logica di
  confronto di prima, cambia solo da dove arriva il numero. Brogliaccio,
  Relazione e il giudizio finale non hanno dovuto cambiare: stessa
  struttura dati di prima, un adattatore sotto.
- **Tolta dall'interfaccia** l'intera sezione di inserimento manuale
  (form nuova riga, tabella, import/export Excel, il meccanismo
  "blocca riga rilevante") per gli scenari Ricevuta — resta invariata
  per il Redigente. Il confronto con la Situazione Debitoria dell'Ente
  ora mostra il valore estratto invece di quello inserito a mano.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — `/proposta` più snella (11,9 kB, prima 13,1) nonostante la
nuova logica, per via del codice morto rimosso insieme.

## 0.79.1 — 2026-08-06 (centoventesima consegna)

**"Questionario non leggibile" — probabile causa trovata: risposta troncata**

Il `catch` che intercettava il fallimento del parsing JSON era muto —
nessun log, nessuna diagnostica. Aggiunta: ora registra `stop_reason`,
la lunghezza del testo e gli ultimi caratteri ricevuti, per capire con
certezza la causa al prossimo tentativo.

Nel frattempo, un sospetto concreto già corretto: il budget di token
per il questionario era 3000 — probabilmente insufficiente ora che il
prompt richiede fino a 20 domande strutturate (id, testo, peso,
destinatario) dentro sezioni annidate, introdotto due consegne fa.
Portato a 6000. Il messaggio d'errore ora distingue anche il caso di
troncamento esplicito da un problema di formato generico.

**Non ancora confermato al 100%** — se il problema persiste, il nuovo
log dirà la causa esatta.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.79.0 — 2026-08-06 (centodiciannovesima consegna)

**Errore reale trovato — i tre documenti erano costruiti ma irraggiungibili dal percorso Ricevente**

Avevo costruito tutta la logica dei tre documenti (asseverazione,
proposta di cram down, piano di sviluppo — obbligatorio solo
quest'ultimo, giudizio penalizzato per gli altri due mancanti) in un
componente a sé, montato sulla vecchia pagina "Simulazione". Quando ho
ristrutturato lo Stepper Ricevente (consegna 0.77.0), ho tolto
"Simulazione" come passo separato — correttamente, come parte del
redesign — ma non ho mai spostato i tre documenti dentro "Proposta",
dove restano visibili nel nuovo percorso. Il risultato: tutta quella
logica esisteva ed era corretta, ma nessuno la vedeva mai, perché non
c'era più un link che ci portasse.

- **Corretto**: i tre documenti vivono ora dentro la pagina Proposta
  stessa, subito dopo il confronto con la Situazione Debitoria
  dell'Ente — non più una tappa separata e irraggiungibile.
- La vecchia rotta `/simulazione` per Ricevuta ora fa redirect a
  `/proposta` (per chi arriva comunque sull'URL diretto, es. da un
  link salvato) — resta invariata per il Redigente, che la usa
  ancora per le leve.
- Rimossa una duplicazione minore trovata per strada: il contesto
  dichiarato per l'assistente chat, doppio tra Proposta e il
  componente ora annidato dentro di lei.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — `/proposta` più corposa (13,1 kB, prima 11,1) coerente con
l'aggiunta, `/simulazione` più snella (5,07 kB, ora solo redirect e
Redigente).

## 0.78.1 — 2026-08-06 (centodiciottesima consegna)

**Screening che non completa mai — causa non ancora certa, fix difensivo consegnato**

Segnalato: lo Screening resta bloccato indefinitamente durante la
generazione, nessun errore visibile, "Status 0" nel log di rete —
verificato che non è un problema di rete mobile (schermo acceso, app
in primo piano per tutto il tempo).

Trovato un punto debole reale: il client Anthropic non aveva un
timeout esplicito — il default dell'SDK arriva fino a 10 minuti, più
lungo del limite di Vercel (300 secondi). Se una chiamata rallenta
davvero, Vercel interromperebbe la funzione dall'esterno prima che il
mio codice possa restituire un errore leggibile — il browser vede solo
una connessione interrotta, non un messaggio comprensibile. Aggiunto
un timeout esplicito di 150 secondi sul client, con margine (180s) sul
`maxDuration` della pagina.

**Non è ancora una diagnosi definitiva**: questo trasforma un blocco
indefinito in un errore leggibile, ma non elimina necessariamente la
causa di fondo se la generazione impiega davvero più di 150 secondi
per il fascicolo caricato. Al prossimo tentativo, il messaggio
d'errore esatto (se compare) dirà se il problema è un genuino
rallentamento da ottimizzare, o qualcos'altro.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.78.0 — 2026-08-06 (centodiciassettesima consegna)

**Ultimi due pezzi — chiude il redesign del percorso Ricevente iniziato con la 0.76.0**

- **Posizione Aggiornata, caricamenti multipli datati**: non più un
  solo record per scenario — un'azienda può avere un bilancino al
  31/12 e un altro al 31/03, ciascuno con la propria data. Nuova vista
  con l'elenco dei caricamenti esistenti, selezionabili per
  correggerli o da cui partire per aggiungerne uno nuovo. Chi consuma
  "la" posizione aggiornata (Indici, Simulazione, Brogliaccio) prende
  sempre quella con la data più recente — nessuna di quelle funzioni
  ha dovuto cambiare.
- **Blocco permanente dopo la Relazione**: solo percorso Ricevente —
  generare la Relazione finale congela lo scenario in sola lettura,
  per sempre. Nessuno sblocco possibile: per una nuova valutazione
  serve un nuovo scenario. Il controllo è centralizzato (una funzione
  sola) e applicato a tutte le azioni di scrittura del percorso:
  Proposta (righe, import), Posizione Aggiornata, Analisi Proposta —
  Ricevente. Banner visibile in cima alla Panoramica quando lo
  scenario è bloccato.
- **Trovato e corretto un bug serio nello stesso momento**: la
  generazione della Relazione per Ricevente falliva sempre, perché
  richiedeva "almeno una domanda della Check List compilata" — un
  controllo pensato per il Redigente, mai aggiornato quando la Check
  List scenario è sparita dal percorso Ricevente due consegne fa.

Con questa, il redesign del percorso Ricevente descritto è completo:
Screening ad Azienda (fatto una volta), Proposta con i tre documenti e
il giudizio penalizzato, ISTAT automatico e protetto, caricamenti
multipli datati, blocco permanente dopo la Relazione.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.77.0 — 2026-08-06 (centosedicesima consegna)

**Secondo pezzo — Stepper Ricevente ristrutturato, ISTAT automatico**

- **Stepper**: Ricevente e Redigente sono ora due elenchi separati, non
  più un unico elenco filtrato. Il percorso Ricevente ha 6 passi, non
  più 10: Proposta (con i tre documenti), Posizione Aggiornata, Indici,
  Dati di Settore, Brogliaccio, Relazione. Posizione Ente, Import XBRL
  e Check List sono spariti dal percorso scenario — vivono ad Azienda,
  fatti una volta sola dallo Screening. Rimossa anche la vecchia pagina
  scenario di Posizione Ente, ormai irraggiungibile e inutile. Il
  percorso Redigente resta quello di sempre, 9 passi.
- **ISTAT automatico, ma protetto**: alla prima riga di proposta di
  uno scenario Ricevuta, i dati di settore si aggiornano da soli — ma
  solo se non c'è già un dato recente in cache (24 ore), e solo alla
  prima riga, mai in un ciclo. Il limite ISTAT (5 richieste/minuto, con
  penalità di blocco di 1-2 giorni se superato) è condiviso da tutti
  gli spazi della piattaforma — la protezione resta quella già
  costruita in precedenza, solo attivata automaticamente invece che a
  richiesta esplicita.

**Ancora da fare**: caricamento multiplo datato per Posizione
Aggiornata, blocco permanente e sola lettura dopo la generazione della
Relazione.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.76.0 — 2026-08-06 (centoquindicesima consegna)

**Primo pezzo del redesign del percorso Ricevente — i tre documenti della fase di analisi proposta**

Inizio del redesign più ampio descritto: "Analisi Proposta" (ex
Simulazione Ricevente) ora chiede tre documenti nominati e distinti,
non più un elenco generico di PDF da caricare alla rinfusa:

- **Proposta di cram down** — obbligatoria. Senza di lei l'analisi non
  parte.
- **Asseverazione del professionista** e **Piano di sviluppo** —
  opzionali, ma la loro assenza penalizza il giudizio finale.
- **Nuovo giudizio complessivo**, non solo il vecchio esito
  ricevibile/non ricevibile: combina la soglia numerica (fatto
  oggettivo, invariato) con la completezza documentale — 4 livelli
  (Ricevibile, Ricevibile con riserva, Ricevibile con riserva grave,
  Non ricevibile), con colore ed etichetta coerenti con lo stile già
  usato in Screening.
- Confermato: il "sentimento negativo" modifica davvero il giudizio
  calcolato, non è solo un'annotazione testuale.

**Ancora da fare**, nell'ordine concordato: ristrutturare lo Stepper
della Ricevente (togliere Posizione Ente/Import XBRL/Check List come
passi scenario — già spostati ad Azienda), automatizzare l'aggiornamento
ISTAT senza passo manuale, caricamento multiplo datato per Posizione
Aggiornata, blocco permanente e sola lettura dopo la generazione della
Relazione.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.75.0 — 2026-08-06 (centoquattordicesima consegna)

**Corretto un errore di interpretazione — Check List torna a essere una scheda a sé**

Rileggendo con attenzione due messaggi precedenti: la richiesta non era
di eliminare la Check List, ma di **portarla fuori dallo Screening** —
uno spazio sempre presente in Azienda, che si illumina quando ci sono
domande in attesa, popolato dal questionario generato dallo Screening
(non dalla Ministeriale). Avevo fuso le due cose in una scheda sola.

- **Screening** ora fa solo quello che il nome dice: documenti di
  partenza, generazione, relazione di inquadramento. Nessuna risposta
  alle domande da qui.
- **Check List** — nuova scheda separata, sempre visibile nel menu di
  ogni Azienda (spazi ENTE), accanto a Screening: qui si risponde alle
  domande generate. Se lo Screening non è ancora stato fatto, un link
  diretto porta lì.
- Il badge con le domande in attesa si è spostato dalla scheda
  Screening alla scheda Check List, dove ora vive davvero
  l&apos;azione di rispondere.
- Il paragrafo del Brogliaccio aggiornato di conseguenza (etichetta
  "Check List (da Screening)").

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — tre rotte separate sotto Azienda (Posizione Ente, Screening,
Check List), tutte confermate nella build.

## 0.74.1 — 2026-08-06 (centotredicesima consegna)

**Tre problemi reali segnalati, tutti confermati e corretti**

- **Il più grave, un mio errore di design**: la consegna precedente
  aveva spostato i _dati_ di Posizione Ente ad Azienda, ma il punto di
  accesso restava raggiungibile solo passando per uno Scenario — senza
  una scheda diretta in Azienda, dove ora quei dati vivono davvero.
  Aggiunta la scheda "Posizione Ente" accanto a Screening nel menu di
  ogni Azienda (spazi ENTE). L'accesso dallo Scenario resta anche lui
  valido (fa parte dello step 0 del percorso guidato) — ora sono due
  strade allo stesso posto, non una sola nascosta.
- **Testo residuo mai aggiornato**: lo step 0 della Panoramica scenario
  menzionava ancora "la sua Check List" — testo statico in un file
  separato dal componente che avevo corretto, sfuggito alla rimozione
  della Check List di due consegne fa. Aggiornato.
- **Aziende disabilitate selezionabili per un nuovo scenario**: il
  selettore in creazione scenario mostrava tutte le aziende senza
  distinzione. Ora nasconde quelle disabilitate (con una nota se ce ne
  sono, e l'indicazione di riattivarle se serve), lasciando intatti gli
  scenari già esistenti per un'azienda poi disabilitata.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — entrambe le rotte di Posizione Ente (da Azienda e da
Scenario) compilano e condividono lo stesso componente, nessuna
duplicazione di codice.

## 0.74.0 — 2026-08-06 (centododicesima consegna)

**Punti F+G — Screening legge la Situazione Debitoria, area di risposta visibile**

Con questa consegna, tutti i punti della giornata sono chiusi (1, 2, C,
E, D, A+B, F+G).

- **F**: lo Screening ora legge anche la Situazione Debitoria dell'ente
  (disponibile da subito, dato che vive ad Azienda) — non più solo XBRL
  e fascicolo storico. Il prompt segnala esplicitamente se il quadro
  del bilancio e quello dichiarato dall'ente sono coerenti tra loro.
- **G — punto di ingresso visibile**: un badge sulla scheda
  "Screening" (nel menu dentro ogni Azienda, spazi ENTE) si accende con
  il numero di domande ancora senza risposta — prima non c'era modo di
  accorgersene senza entrare a controllare.
- **G — confluenza nel Brogliaccio**: il paragrafo "Check List" del
  Livello 1 (che leggeva da una tabella ormai irraggiungibile, dato che
  quella scheda è sparita nella consegna precedente) è sostituito da un
  paragrafo "Screening" — stato del questionario, risposte, e la
  relazione preliminare per intero quando disponibile. Lo Scenario, da
  qui, si occupa solo di quello che è davvero specifico del round di
  proposta.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.73.0 — 2026-08-06 (centoundicesima consegna)

**Punti A+B — Posizione Ente spostata da Scenario ad Azienda, Check List rimossa**

- **Anagrafica Ente e Situazione Debitoria ora vivono ad Azienda**, non
  più per singolo Scenario: la matricola con cui l'ente identifica
  un'azienda e la sua posizione debitoria non cambiano da una proposta
  all'altra della stessa azienda — creare uno Scenario 2 non richiede
  più di reinserire tutto da capo, condivide gli stessi dati dello
  Scenario 1.
- **Migrazione dati non distruttiva**: le vecchie tabelle (per
  scenario) sono rinominate come archivio storico
  (`*_per_scenario_legacy`), mai eliminate. Una migrazione automatica
  "best effort" copia i dati dallo scenario aggiornato più di recente
  per ciascuna azienda — chi ha già dati di test inseriti non li perde.
- **La Check List dentro Posizione Ente è sparita come scheda a sé**
  (punto B): il questionario generato dallo Screening la sostituisce —
  è già mirato alle direttrici di questo ente per questa azienda
  specifica, non serve una seconda check list generica in parallelo.
- Nessun link da riscrivere: la pagina resta raggiungibile dallo
  stesso punto del percorso scenario (coerente con lo step 0), ma
  internamente ora legge/scrive sull'azienda a cui lo scenario
  appartiene.
- Toccati coerentemente: chat guidata AI, Brogliaccio, Proposta (il
  confronto di ricevibilità), lo Stepper della Panoramica.

**Nota per il prossimo giro**: non ancora affrontato — le voci di menu
"Anagrafica Ente" e "Tipo Debito" in Parametri di Spazio non sono
condizionate a spazi ENTE (visibili anche dove non servono), stesso
problema già corretto per "Direttrici Ente".

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.72.0 — 2026-08-06 (centodecima consegna)

**Punto E — etichetta e contatore Fascicolo storico**

- "Visura camerale" → "Fascicolo storico" ovunque visibile
  (interfaccia, messaggi d'errore, prompt AI usati per generare la
  relazione).
- Il vero bug del contatore: la UI guardava solo il file appena
  selezionato nella sessione corrente, non quello già salvato in
  precedenza — corretto, ora mostra "1 caricato — nomefile" quando
  esiste davvero uno stato salvato.

**Punto C — direttrici strutturate a prodotti**

- Ogni direttrice ha ora un nome e un elenco di "prodotti" concreti
  (es. Cassa Integrazione, DURC, DICA) — editor dedicato per
  aggiungerli/rimuoverli, non più un campo di testo libero.
- Il prompt AI genera 1-2 domande per prodotto elencato, mai più di 20
  in totale — sempre ancorate a un prodotto specifico, mai alla
  direttrice in astratto. Corregge le domande non pertinenti segnalate.
- Colonna DB nuova (`spazi.direttrici_ente_strutturate`, JSONB) — la
  vecchia colonna testo libero resta intatta ma non più usata, nessuna
  perdita di dati per chi l'aveva già compilata (andrà solo reinserita
  nel nuovo formato).

**Trovata e rimossa una duplicazione reale**: due pagine diverse nel
menu Parametri di Spazio facevano esattamente la stessa cosa (stesso
dato sottostante, entrambe "Direttrici... Screening") — rimossa quella
vecchia a testo libero. Corretto anche che la voce rimasta non fosse
condizionata a spazi ENTE (visibile per errore anche dove lo Screening
non esiste — lo stesso problema esiste ancora, non toccato in questa
consegna, su "Anagrafica Ente" e "Tipo Debito").

**Trovato un buco nel controllo automatico** (consegna precedente):
non intercettava funzioni sincrone esportate da file `'use server'` —
corretto lo script perché non ricapiti.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.71.1 — 2026-08-06 (centonovesima consegna)

**Situazione Debitoria — dimezzamento righe e confronto sul lordo invece che sul saldo (punto D)**

Due bug reali distinti, non una singola causa:

- **Dimezzamento delle righe all'import**: il controllo "questa riga ha
  dati?" guardava sempre la colonna 0 fissa del foglio, a prescindere
  da quale colonna fosse davvero mappata come "voce" — su uno schema
  proprietario dove quella colonna specifica non è sempre valorizzata,
  metà delle righe sparivano senza passare né tra le importate né tra
  gli errori. Corretto: ora basta che qualunque colonna abbia un
  valore.
- **Il confronto con la proposta usava il debito lordo, non il
  saldo**: se una quota è già stata versata, sommare il lordo dava un
  numero sbagliato — più alto di quanto l'ente incasserebbe davvero.
  Aggiunto un ruolo di colonna opzionale "Importo versato": quando
  mappato, il saldo (importo − versato) è ciò che entra ovunque nei
  calcoli (confronto in Proposta, Brogliaccio) — il lordo resta sempre
  visibile accanto, mai nascosto.
- Aggiunto anche il ruolo "Data" tra le colonne mappabili, come
  richiesto.

Toccati: schema (`debiti_ente.importo_versato`, `.data`), l'intero
percorso di import adattivo, l'interfaccia di Situazione Debitoria
(doppio totale quando serve), Proposta (il confronto usa il saldo),
Brogliaccio (idem), l'export Excel di consultazione.

**Trovato anche un buco nel controllo automatico**: lo script che
verifica i file `'use server'` intercettava costanti esportate ma non
funzioni sincrone (non-async) — sfuggito una volta in questa consegna,
il build reale l'ha bloccato comunque. Corretto lo script perché non
succeda più.

Verificato: type-check (entrambi i controlli, incluso quello appena
corretto), lint, 56 test, build completa.

## 0.71.0 — 2026-08-06 (centottava consegna)

**Archivia ed Elimina per gli scenari, stesso principio già visto per gli spazi**

- **Archivia/Ripristina**: toglie uno scenario dalla vista principale
  senza cancellare nulla — reversibile in un click. Lo stato
  procedurale (Bozza/In corso/Completato) resta intatto, un ripristino
  torna esattamente com'era. Colonna separata dallo stato apposta, non
  un valore in più dentro "stato".
- **Elimina**: cancellazione completa e irreversibile, nessuna
  distinzione tra dati inseriti a mano e calcoli derivati — scelto
  esplicitamente. Conferma obbligatoria digitando il nome esatto dello
  scenario prima che il pulsante si attivi. Verificato che tutte le 10
  tabelle collegate (checklist, debiti ente, anagrafica ente,
  simulazioni...) abbiano già CASCADE sulla chiave verso lo scenario —
  una sola cancellazione basta, non serve pulizia manuale.
- Il contatore "Scenari (N)" ora conta solo gli attivi; gli archiviati
  restano un click di distanza dietro "Mostra archiviati".

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.70.2 — 2026-08-06 (centosettesima consegna)

**Screening: usava solo 5 campi su 22 già disponibili dal bilancio**

Segnalato: "non abbiamo intercettato il 90% delle voci" sul file XBRL
caricato per un test di Screening. Verificato — vero, letteralmente:
il parser XBRL estrae già 22 campi per periodo (conto economico
completo, attivo, passivo, scomposizione dei debiti), ma il contesto
passato all'AI per generare questionario e relazione ne usava solo 5
(ricavi, EBITDA, patrimonio netto, totale debiti, debiti previdenziali).
Il resto — immobilizzazioni, disponibilità liquide, crediti, oneri
finanziari, scomposizione debiti per tipo — non arrivava mai
all'assistente.

- **Corretto**: il contesto ora include tutti i 22 campi, organizzati
  per area (conto economico, attivo, passivo), più un confronto con
  l'esercizio precedente quando disponibile (prima assente del tutto).

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.70.1 — 2026-08-05 (centosesima consegna)

**Trovata la causa vera — non un bug tecnico, un errore di design nel valore stesso**

"Ente" come origine di una proposta ricevuta non aveva senso: uno
spazio ENTE è il _destinatario_, non può essere anche l'origine di
qualcosa che riceve da se stesso. L'osservazione che ha sbloccato
tutto: creando lo scenario con "Tribunale" funzionava, con "Ente" no —
segno che il valore stesso era sbagliato, non la validazione attorno
ad esso.

- **Corretto**: le origini valide per una proposta Ricevuta sono ora
  **Azienda** (il debitore trasmette direttamente) e **Tribunale**
  (proposta veicolata in sede di omologazione forzosa / cram down) —
  non più "Ente". Aggiornato sia il valore di default sia l'elenco
  scelte nel form.
- Tolto il log diagnostico temporaneo della consegna precedente, non
  più necessario.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.70.0 — 2026-08-05 (centoquinta consegna)

**Il vero blocco era un bug di Vercel, non del codice — aggirato con un proxy server-side**

L'errore CORS mostrato nel browser corrispondeva esattamente a una
segnalazione recentissima (pochi giorni) sul forum ufficiale Vercel,
stessa versione del pacchetto, stesso errore identico — confermato
dallo stesso supporto Vercel come bug in corso di indagine interna,
nessuna data di risoluzione nota. L'upload diretto dal browser a
Vercel Blob (`handleUpload`) non funziona in questo momento sulla
piattaforma, indipendentemente da come è scritto il codice.

- **Upload proxato attraverso il server**, non più diretto dal browser
  — il file passa da una Route Handler propria (`/api/blob-upload`),
  che lo carica su Blob lato server con `put()`. Applicato sia a
  Screening sia a Simulazione Ricevente.
- **Il costo di questo giro**: torna a valere il limite di 4,5MB sul
  corpo della richiesta — lo stesso limite che l'upload diretto era
  nato per aggirare. Segnalato esplicitamente all'utente se un file lo
  supera, invece di un fallimento silenzioso.
- **Effetto collaterale positivo**: con l'upload che ora passa dal
  server (autenticato via OIDC, come già `get()`/`del()`), il token
  statico mancante diventa irrilevante per questo percorso — un
  secondo problema risolto insieme al primo.
- **Le due chiamate AI dello Screening (questionario + relazione) ora
  girano in parallelo**, non più in sequenza — il tempo di attesa
  complessivo è quello della più lenta delle due, non la somma di
  entrambe. Nessun dato nuovo, stesso identico prompt e contenuto,
  solo il tempo di attesa dell'utente si dimezza.

**Nota per il futuro**: se Vercel risolve il bug lato loro, si può
tornare all'upload diretto dal browser per superare il limite di 4,5MB
su documenti più pesanti — il codice del proxy resta comunque una base
di riferimento valida, non va scartato a prescindere.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — `/simulazione` scesa da 21,4 kB a 6,98 kB (il pacchetto
client di Vercel Blob non è più necessario lato browser).

## 0.69.2 — 2026-08-05 (centoquarta consegna)

**Corretti due bug reali trovati mentre si indagava sullo storage — ma il blocco originale resta**

Dallo screenshot dello store si è visto un dettaglio che il codice non
gestiva: lo store è **privato**, non pubblico. Questo ha fatto emergere
due problemi indipendenti dal token mancante, che avrei comunque dovuto
correggere:

- **`access: 'public'` ovunque, store privato** — sia Screening sia
  Simulazione Ricevente passavano sempre `access: 'public'` in fase di
  upload, un disallineamento con lo store reale. Corretto a `'private'`
  in entrambi.
- **Lettura lato server con `fetch()` diretto** — su uno store privato
  questo fallisce sempre (serve autenticazione, l'URL non è
  pubblicamente raggiungibile). Sostituito con `get()` del SDK, che
  autentica da sola con le credenziali OIDC già presenti.
- **La libreria `@vercel/blob` era troppo vecchia** (0.27) per
  supportare `get()` e gli store privati — introdotti dalla 2.3 in su.
  Aggiornata a 2.6.1 — salto di versione grande, verificato che nessuna
  delle firme già in uso (`upload`, `handleUpload`, `del`) fosse
  cambiata.

**Quello che questi fix NON risolvono**: il blocco originale — il token
statico mancante per l'upload dal browser — resta. `get()` funziona
con le sole credenziali OIDC che hai già, ma `handleUpload()` (l'upload
diretto dal browser, quello che serve per non passare per il limite di
4,5MB) richiede sempre quel token specifico, indipendentemente dalla
versione della libreria — è un vincolo di design della funzione, non
qualcosa che il codice possa aggirare. Vale ancora la ricerca del
token (o la creazione di un nuovo store dentro questo progetto) di cui
parlavamo prima di scoprire questi due bug.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.69.1 — 2026-08-05 (centoterza consegna)

**Trovata la causa vera del crash sullo Screening — lo stesso bug già risolto una volta, dimenticato qui**

Il messaggio "An error occurred in the Server Components render" era
lo stesso identico sintomo già trovato per la Simulazione Ricevente
qualche consegna fa: il PDF della visura passava come base64 diretto
nel corpo di una Server Action — e Vercel impone un tetto di 4,5MB su
quel corpo, non aggirabile da configurazione. Avevo già risolto questo
esatto problema una volta, ma non l'avevo applicato quando ho costruito
lo Screening.

- **Corretto con la stessa soluzione già collaudata**: la visura si
  carica ora direttamente dal browser su Vercel Blob, la funzione
  riceve solo l'URL e scarica il file da lì — il limite non si applica
  più. Eliminata subito dopo l'uso, riuscita o fallita che sia la
  generazione.
- **Tolta anche la duplicazione trovata per strada**: la pagina
  Screening ripeteva l'intestazione azienda e la query che il layout
  condiviso (`layout.tsx`, con la sua scheda &quot;Screening&quot; già
  prevista — residuo di un tentativo precedente mai del tutto ripulito)
  già forniva. Rimosso anche un link duplicato in Anagrafica Azienda,
  ora ridondante con la scheda del layout.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — la rotta `/screening` è più leggera di prima (2,99 kB,
era 4,45 kB), coerente con la duplicazione tolta.

## 0.69.0 — 2026-08-06 (centoduesima consegna)

**Screening dell'Azienda — prima ancora che arrivi una proposta**

Nuovo modulo, esclusivo degli spazi ENTE, a livello di Azienda (non di
Scenario): da bilancio XBRL e visura camerale, entrambi caricati una
volta sola, l'AI genera **due cose insieme**, non in due passaggi
separati — un questionario Sì/No mirato alle direttrici dichiarate
dall'ente (vigilanza documentale, gestione del credito, contenzioso...)
e una relazione narrativa di inquadramento, nello stile di una vera
istruttoria preliminare.

- **Le direttrici sono configurabili** — nuova sezione in Parametri di
  Spazio, testo libero, non un elenco fisso: ogni ente ha le proprie.
- **Il questionario è mirato a quello che l'ente può verificare nei
  propri sistemi**, non a giudizi che richiederebbero un'interazione
  diretta con l'azienda — il prompt lo dice esplicitamente all'AI, per
  evitare domande su governance o clima interno che nessun funzionario
  potrebbe rispondere onestamente senza aver mai parlato con l'azienda.
- **Stesso motore di punteggio già esistente** per la Check List
  (Solido/Da rafforzare/Critico) — nessun calcolo nuovo, solo applicato
  a un contesto diverso.
- **Rigenerare azzera le risposte precedenti** — un questionario diverso
  non deve ereditare risposte a domande che potrebbero non esistere più.
- Link diretto dalla pagina Anagrafica Azienda, visibile solo per spazi
  ENTE.

**Cosa manca, dichiarato esplicitamente**: l'esportazione PDF della
relazione — resta testo salvato in app per ora, come Brogliaccio e
Simulazione Ricevente. Un vero PDF scaricabile è un secondo strato da
costruire sopra questo, non incluso in questa consegna.

Verificato: type-check (entrambi i controlli automatici), lint, 56
test, build completa con conferma esplicita della nuova rotta
(`/aziende/[id]/screening`, 4,45 kB — davvero nel bundle, non solo
scritta).

## 0.68.0 — 2026-08-05 (centounesima consegna)

**Eliminazione di un singolo spazio — non serve più "far esplodere" tutto il database per ripulirne uno**

Richiesta diretta dopo aver notato che una correzione al codice (blocco
tipo proposta per gli spazi ENTE) non cambia retroattivamente i dati già
creati con le vecchie regole — serviva un modo per ripulire _quello_
spazio senza azzerare l'intero database.

- **Nuovo pulsante "Elimina"** in Manutenzione Spazi, per ogni spazio —
  conferma richiesta scrivendo il **codice esatto** dello spazio (più
  mirato di una frase generica: previene l'errore di cliccare sullo
  spazio sbagliato in un elenco).
- **Cosa elimina**: l'intero schema tenant (ogni azienda, scenario,
  proposta, bilancio, risposta Check List, tutto) più le righe globali
  collegate — tre tabelle (`licenze_spazio`, `admin_spazio_index`,
  `utente_spazio_index`) avevano già `ON DELETE CASCADE` verso `spazi`,
  si puliscono da sole; `sessioni` no (nessun vincolo dichiarato), va
  ripulita esplicitamente per non lasciare sessioni orfane.
- **`analisi_xbrl_storico` non viene toccata** — verificato che è un
  modulo completamente separato (test/superadmin, nessun legame con
  nessuno spazio specifico), quindi giustamente esclusa.
- **Verificato con un test reale** contro un database vero, non solo a
  parole: creato uno spazio completo di licenza, sessione, indici
  admin/utente e uno schema tenant con dati dentro — dopo
  l&apos;eliminazione, tutto sparito, verificato riga per riga.

Verificato anche il resto: type-check (entrambi i controlli), lint, 56
test, build completa.

## 0.67.0 — 2026-08-05 (centesima consegna)

**Trovato dalla prima verifica reale su database azzerato — tre problemi, una sola causa comune al primo**

- **Scenario "Da definire" creabile dentro uno spazio ENTE** — la causa
  vera del "punto 0 mancante" nella Panoramica: non un bug della
  Panoramica (che filtrava correttamente su `tipoProposta`), ma la
  creazione dello scenario, che permetteva (e proponeva come default!)
  di scegliere "Da definire" anche in uno spazio che riceve soltanto
  proposte, non le scrive mai. Corretto alla radice: per uno spazio
  ENTE il tipo è ora fisso a "Ricevuta", sia lato interfaccia (il
  selettore diventa un&apos;etichetta bloccata) sia lato server (non ci
  si fida solo del client). Lo scenario di test già creato con "Da
  definire" resta così com&apos;è — va ricreato, non c&apos;è modo di
  correggerlo automaticamente da qui.
- **Una seconda scheda "Soglie Normative"** — "Localizzazione e
  Stampa" in Parametri di Sistema, sfuggita alla pulizia di mesi fa:
  stessa causa esatta (leggeva da `parametri_sistema`, mai scritta da
  nessuna interfaccia), stesso sintomo ("nessun dato caricato"). Trovata
  con lei anche una terza sezione dormiente nello stesso file
  (&quot;Configurazione Percorso di Backup&quot;, mai popolata):
  eliminate entrambe, resta solo quello che funziona davvero — Dump e
  Azzeramento.
- **Segnalato, non ancora toccato**: l&apos;endpoint REST legacy
  `/api/indici?type=parametri` (e `type=indici`) risulta ora
  completamente orfano — nessuna interfaccia lo chiama più. Da valutare
  con più calma se eliminarlo, in un prossimo giro.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — `/superadmin/Parametri` scesa da 3,92 kB a 2,24 kB, a
conferma della pulizia.

## 0.66.1 — 2026-08-05 (novantanovesima consegna)

**Automatizzato l'unico passo manuale rimasto nel ciclo azzera/ricostruisci**

Le mappature dei tag XBRL (`xbrl_tag_mappings`) richiedevano finora uno
script da eseguire a mano con `psql` dopo ogni azzeramento — un passo
facile da dimenticare, e che oltretutto falliva **in silenzio**: senza
quella tabella il motore XBRL cade sul fallback statico più piccolo,
senza nessun errore visibile che lo segnali.

- **Estratto in un'unica fonte di verità** (`seedXbrlTagMappings.ts`) —
  prima viveva solo nel file `.sql`, ora è codice richiamabile.
- **Richiamato automaticamente in due punti**: `assicuraTabelleSpazi()`
  (ad ogni avvio rilevante — copre anche un ambiente mai avviato prima)
  e dentro `azzeraDatabaseCompletoAction()` stesso, subito dopo aver
  svuotato la tabella — la ripopolazione è ora parte della stessa
  operazione atomica del pulsante "Azzera tutto", non un secondo passo
  separato da ricordarsi.
- **Verificato con un test reale** contro un database vero (non solo a
  parole): tabella mancante → seed → popolata; seed richiamato una
  seconda volta → nessun duplicato, nessun errore.
- Il file `.sql` originale resta come riferimento leggibile dei dati,
  con una nota esplicita che non serve più eseguirlo a mano.

Con questo, il ciclo azzera→ricostruisci non ha più passi manuali
nascosti: creare una Licenza Commerciale e uno Spazio dalla UI dopo
l'azzeramento basta da solo a ricostruire uno schema tenant completo e
funzionante, senza nessuno script da lanciare a parte.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.66.0 — 2026-08-05 (novantottesima consegna)

**Brogliaccio a 3 livelli — punti 15, 18, 19, il pezzo concettualmente più grande di tutto il feedback INPS**

Costruito per gli scenari Ricevuti, coerente con il disegno concordato
tempo fa e mai realizzato: non un documento a sé da compilare, ma un
contenitore che accumula l'analisi dell'ente livello per livello, con
un varco esplicito tra l'uno e l'altro — mai generato automaticamente
senza che l'operatore lo chieda.

- **Livello 1 — sempre disponibile**: raccoglie Anagrafica Ente, Check
  List (conteggio Sì/No), Situazione Debitoria dichiarata, e l'esito di
  ricevibilità della riga rilevante della Proposta. Il primo giudizio,
  prima di ogni altro.
- **Varco verso il Livello 2**: "vuoi procedere alla verifica dei
  bilanci?" — solo dopo un sì esplicito si sblocca la sezione, che
  raccoglie l'ultimo bilancio XBRL, gli indici CCII e la Posizione
  Aggiornata.
- **Varco verso il Livello 3**: condizionato anche dalla licenza —
  visibile solo se almeno una tra Dati di Settore e Simulazione è
  attiva come funzione plus per questo spazio, altrimenti spiega perché
  non è disponibile invece di nasconderlo silenziosamente. Raccoglie il
  confronto con il settore ISTAT e l'analisi critica dei documenti
  allegati alla proposta (la Simulazione Ricevente già costruita).
- **Ogni livello si rigenera esplicitamente**, non si aggiorna da solo:
  un pulsante "Genera"/"Rigenera" per volta, con la data dell'ultima
  generazione visibile — mai un testo che cambia sotto gli occhi senza
  che l'operatore lo chieda.
- Per gli scenari Da Definire, resta un lavoro futuro dichiarato
  onestamente nel placeholder — il disegno a 3 livelli con varchi
  riguarda solo chi valuta una proposta ricevuta, non chi la scrive.

**Nota**: il Livello 1 usa un conteggio semplice delle risposte alla
Check List (quante Sì, quante No), non il punteggio pesato completo
(Strutturale/Rilevante/Documentale) — quello resta nella pagina Check
List dedicata. Se serve la stessa granularità anche qui, è un
incremento successivo, non incluso in questa prima versione.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — crescita misurabile di `/brogliaccio` (3,95 kB, prima 820 B)
a conferma che il modulo è davvero nel bundle.

---

**Con questa consegna si chiudono 18 punti su 20 del feedback INPS.**
Resta aperto solo il punto 2 (il crash sui limiti di ricevibilità),
segnalato dall'utente come non riproducibile al momento — nessuna
traccia nei log Vercel. Resterà da indagare se e quando si ripresenterà.

## 0.65.0 — 2026-08-05 (novantasettesima consegna)

**Punto 8 — un solo posto per l'elenco delle funzioni, non più due**

Prima: uno stepper serpentino a icone sempre visibile in cima a ogni
pagina scenario, e una pagina "Panoramica" separata con le stesse
informazioni in formato card — la stessa cosa esposta due volte,
esattamente la confusione segnalata.

- **Lo stepper è sparito dal layout**: resta solo un link "Torna alla
  Panoramica", per navigare da dentro un passo senza uno stepper
  completo sempre in vista.
- **La Panoramica è ora l'unico posto**: un elenco verticale a piena
  larghezza, numero e funzione a sinistra, spiegazione estesa a destra
  — non più le brevi frasi tecniche di prima, ma testo che dice cosa
  succede e perché conta quando premi quel passo (es. Proposta: non più
  "Acquisizione della proposta e verifica di ricevibilità", ma la
  spiegazione di cosa succede alla riga rilevante quando la ricevibilità
  non torna).
- **Corretta anche la descrizione di Simulazione**, rimasta ferma al
  vecchio design "tre scenari" — ora riflette la biforcazione reale
  Redigente/Ricevente.
- **Sistemato un gap preesistente**: la Panoramica non filtrava i passi
  per i permessi dell'Operatore/Consultatore (lo faceva solo il vecchio
  stepper) — ora lo fa anche lei, coerente col resto.
- **Effetto collaterale positivo**: il layout non fa più le 5 query
  parallele che servivano solo a colorare lo stepper — ogni pagina
  scenario carica un po' più leggera.

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa.

## 0.64.0 — 2026-08-05 (novantaseiesima consegna)

**8 punti del feedback INPS in un colpo solo — riepilogo organizzato per testare mirato, non a tappeto**

Otto punti diversi, di peso molto diverso — dal riallineamento di un
campo al ripensamento di come un intero modulo riceve i dati.
Raggruppati qui per area, con cosa testare per ciascuna.

### Check List custom — flessibilità massima (punto 4)

Prima: 7 colonne fisse, solo le etichette personalizzabili. Ora: tutte
disattivabili e rietichettabili tranne "Domanda" — con un ripiego
automatico per ciascuna se disattivata (sezione unica generata, ID
progressivo, peso di default a livello di modello). Più fino a 3 campi
propri, puramente informativi.

**Da testare**: Parametri di Spazio → Check List → colonne. Disattiva
"Sezione" e importa un Excel senza quelle colonne — deve finire tutto
in una sezione sola, non dare errore. Disattiva "Peso" e importa senza
quella colonna — ogni domanda deve prendere il peso di default che hai
impostato. Aggiungi un campo tuo e verifica che compaia nell'export e
venga riletto in import.

### Anagrafica Ente — 10 campi con flag, ID Ente meno prominente (punti 6, 9)

Da 5 campi fissi a 10, ciascuno disattivabile. L'ID Ente (probabilmente
il campo a cui ti riferivi) spostato in fondo al form, etichettato come
riferimento facoltativo invece di essere il primo campo.

**Da testare**: Parametri di Spazio → Anagrafica Ente — attiva qualche
campo oltre ai primi 5, verifica che compaia in Posizione Ente. Verifica
che l'anagrafica risulti "compilata" (sblocca Check List/Situazione
Debitoria) anche se solo un campo tra il 6 e il 10 è pieno.

### Parametri di sistema — licenza reale, non più dati morti (punto 7)

La vecchia fonte ("Soglie Normative CCII") non aveva più nessuna
interfaccia superadmin che la scrivesse. Sostituita con la licenza
operativa reale dello spazio: tier, limiti, scadenza, funzioni plus.

**Da testare**: Parametri di Spazio → Parametri di sistema — deve
mostrare la licenza vera di quello spazio, non un elenco vuoto o dati
vecchi.

### Situazione Debitoria — confronto rimosso, XBRL più onesto (punti 11, 16)

Tolto il "Confronto con la Proposta" (prematuro in questa fase — pulito
anche il codice diventato morto per questa rimozione, tre file a
cascata). XBRL già caricato in una sessione precedente ora mostra
subito il pannello completo (indici, situazione debitoria) invece di un
riepilogo vuoto.

**Da testare**: apri Situazione Debitoria — non deve più comparire il
confronto. Riapri la pagina XBRL di uno scenario dove avevi già caricato
un bilancio — deve comparire subito il pannello con gli indici, non un
messaggio a video senza numeri.

### Posizione Aggiornata — formattazione coerente (punto 17)

Il terzo campo (editabile) ora si presenta come le altre due colonne
(punti delle migliaia) invece di mostrare il numero grezzo — e accetta
la virgola come decimale in scrittura.

**Da testare**: apri Posizione Aggiornata, verifica che il valore si
presenti formattato come le colonne accanto, e che scrivere con la
virgola (es. "23070354,25") funzioni.

### Situazione Debitoria — il pezzo grosso: modello adattivo, non più esportato da noi (punto 13)

Cambiamento di natura diversa da tutto il resto del progetto: prima
esportavamo un modello fisso da compilare e reimportare, come ovunque
altrove. Ora il sistema assorbe la struttura del **primo file che l'ente
carica** — quello che già usa nella propria contabilità — e la fissa
come riferimento per l'intero spazio. Al primo caricamento, un pannello
chiede di riconoscere ciascuna colonna del file (Voce/Importo/Tipo/Nota,
Importo e Tipo obbligatorie) e di mappare i valori trovati nella colonna
Tipo su CLE/CEN/CEC/CEA. Da lì in poi ogni caricamento successivo si
applica automaticamente, senza richiedere altro — se il file non
corrisponde più alla struttura riconosciuta (numero di colonne diverso),
lo segnala invece di leggerlo a caso. Cambiare modello richiede una
conferma testuale esplicita e cancella ogni riga già inserita, in tutti
gli scenari dello spazio, non solo quello corrente.

**Da testare con più attenzione degli altri punti**, è il cambiamento
più strutturale di questa consegna: prova a caricare un file con le tue
colonne (in un ordine e con nomi diversi da "Voce/Importo/Tipo/Note"),
verifica che il pannello di mappatura le riconosca correttamente,
completa la mappatura e verifica che le righe vengano importate bene.
Poi prova a caricare un secondo file con la stessa struttura — deve
funzionare senza richiedere di nuovo la mappatura. Prova anche a
caricare un file con un numero di colonne diverso — deve segnalarlo,
non tentare di leggerlo comunque. Infine prova "Cambia modello" e
verifica che cancelli davvero tutto, in tutti gli scenari dello spazio.

**Nota**: `esportaDebitiEnteExcel` ora serve solo per scaricare/rivedere
i dati già inseriti (consultazione), non più come modello da ricompilare
— e `importaDebitiEnteExcel` (il vecchio formato a 4 colonne fisse) resta
nel codice per compatibilità ma non è più raggiungibile dall'interfaccia.

---

Verificato per l'intero batch: type-check (entrambi i controlli
automatici), lint, 56 test, build completa — inclusa una crescita
misurabile di `/posizione-ente` (11,2 kB, prima 9,92 kB) a conferma che
il pannello di mappatura è davvero nel bundle.

Resta aperto, non affrontato in questa consegna: il punto 8 (doppia
esposizione nello stepper).

## 0.63.0 — 2026-08-05 (novantacinquesima consegna)

**Punto 3 — le funzioni plus vivono ora nella Licenza Commerciale, ereditate dallo spazio alla creazione**

- **Nuova scheda "Funzioni Plus"** in Licenze Commerciali: il superadmin
  imposta qui i default (Dati di Settore, Simulazione, Relazione AI) per
  quella licenza — non più tre checkbox scelti ad hoc ogni volta che si
  crea uno spazio.
- **Creazione spazio**: i checkbox sono spariti — al posto loro, una
  visualizzazione in sola lettura di cosa la licenza commerciale
  selezionata eredita, così l'operatore vede subito cosa sta ereditando
  invece di doverlo scegliere di nuovo.
- **Non retroattivo**: gli spazi già esistenti restano su quanto
  scelto quando sono stati creati — modificabile singolarmente da
  Manutenzione Spazi, come già prima. Cambiare i default sulla licenza
  vale solo per i nuovi spazi creati da quel momento in poi — stesso
  principio già visto altrove nel progetto (un modello aggiornato non
  cambia chi ne ha già fatto una copia propria).

Verificato: type-check (entrambi i controlli), lint, 56 test, build
completa — cresciuta la dimensione di `/superadmin/Licenze` (nuova
scheda) e ridotta quella di `/superadmin/Spazi` (checkbox rimossi),
coerente con il cambiamento.

## 0.62.0 — 2026-08-04 (novantaquattresima consegna)

**Chiuso il pacchetto ENTE/NON ENTE/GIUDICANTE — punti 1, 2, 5, 12, 14 del feedback INPS**

- **Anagrafica dello Spazio**, prima non manutenibile per nulla dopo la
  creazione: ora modificabile (descrizione, tipo ENTE/NON ENTE, flag
  GIUDICANTE predisposto per il futuro) sia alla creazione sia dopo, da
  Manutenzione Spazi.
- **Limiti di ricevibilità**: per gli spazi ENTE, collassati da N
  categorie a una sola soglia — un ente a scopo singolo non deve
  destreggiarsi tra categorie che non lo riguardano.
- **Verifica ricevibilità semplificata per ENTE**: applicata direttamente
  alla riga rilevante, senza alcun matching per nome — eliminata
  l'ambiguità che causava il "sempre ricevibile" silenzioso.
- **Evidenza rossa sulla riga rilevante**, se non ricevibile — il banner
  di blocco/sblocco ora mostra l'esito e la motivazione, non serve più
  scendere nella tabella per scoprirlo.
- **CLE/CEN/CEC/CEA personalizzabili per spazio**: il codice resta fisso
  nel database, l'etichetta mostrata è configurabile (nuova sezione in
  Parametri di Spazio) — incluso l'export/import Excel, che riconosce
  sia il codice sia l'etichetta personalizzata al reimport.

Verificato: type-check (entrambi i controlli automatici — uno dei quali
ha correttamente bloccato un primo tentativo sbagliato), lint, 56 test,
build completa con conferma esplicita della nuova rotta.

## 0.61.0 — 2026-08-04 (novantatreesima consegna)

**Trovata la causa vera del caricamento PDF che falliva — un tetto di Vercel, non del codice**

Verificato: Vercel impone un limite di 4,5MB sul corpo di una funzione
serverless, a livello di infrastruttura — non aggirabile alzando il
`bodySizeLimit` di Next.js (quello governa solo il limite logico di
Next.js, non il tetto di Vercel a monte). Con 4 documenti insieme
(~2,65MB grezzi, ~3,5MB una volta codificati in base64) la richiesta
veniva respinta prima ancora che il mio codice venisse eseguito — da qui
il messaggio generico "Impossibile completare l'analisi".

**Corretto alla radice, non aggirato**: i PDF ora si caricano
direttamente dal browser su Vercel Blob Storage (bypassando
completamente il limite di corpo delle funzioni, dato che i byte grossi
non passano più per una Server Action) — la funzione riceve solo l'URL,
scarica il file da lì, lo passa a Claude, e lo elimina subito dopo
l'analisi (riuscita o fallita che sia), coerente con "i documenti non si
conservano" già dichiarato.

**Richiede un'azione tua**: verificare che il progetto abbia Vercel Blob
Storage collegato (scheda "Storage" nel progetto) — se non c'è, va
creato una volta. La variabile d'ambiente `BLOB_READ_WRITE_TOKEN` viene
di norma iniettata automaticamente da Vercel quando lo storage è
collegato, non serve configurarla a mano come per la chiave Anthropic.

Confermato anche: il Brogliaccio, quando sarà costruito, dovrà essere un
vero PDF scaricato e poi allegato come documento — non testo iniettato
nel prompt, come avevo proposto io. Design a 3 livelli confermato senza
modifiche.

## 0.60.1 — 2026-08-04 (novantaduesima consegna)

**Corretto: la Redigente aveva caselle numeriche, non le barre trascinabili con semaforo richieste — e verificato che gli scenari già esistenti si aggancino da soli**

Due segnalazioni, entrambe fondate:

- **Barre e semafori mancanti**: la consegna precedente aveva sostituito
  la specifica esplicita (una barra orizzontale trascinabile sotto ogni
  campo, con un semaforo sotto che si accende quando l'insieme torna in
  equilibrio) con semplici caselle numeriche e un unico pannello
  riassuntivo in cima — una deviazione reale dalla richiesta, non un
  dettaglio. Corretto: ogni campo (personale, giorni di incasso/
  pagamento, aliquote, numero rate, costi di produzione) ha ora una
  barra trascinabile affiancata da un valore numerico preciso
  modificabile a mano, con un piccolo semaforo sotto che riflette la
  viabilità corrente in tempo reale mentre si trascina — nessun bisogno
  di spostare lo sguardo su un pannello separato.
- **Verificato, non solo affermato, che gli scenari già esistenti non
  rischiano nulla**: simulato con un vero database locale uno scenario
  creato prima di questa consegna (nessuna delle tabelle nuove) — la
  pagina Simulazione si apre senza errori, la tabella si crea da sola al
  primo accesso, i valori di default coprono l'assenza di dati salvati,
  il primo salvataggio scrive correttamente. Nessuna azione manuale sul
  database richiesta, nessun rischio di perdita dati.

## 0.60.0 — 2026-08-04 (novantunesima consegna)

**Simulazione Ricevente — caricamento PDF, lettura AI incrociata con i dati già in piattaforma**

Sostituisce, per gli scenari Ricevuti, il vecchio strumento a tre
scenari (che non serviva più a nessun bisogno reale — chi valuta una
proposta non deve simulare, deve leggere criticamente). Un solo output:
un'analisi testuale che confronta quello che i documenti allegati alla
proposta dichiarano con i dati che la piattaforma ha già raccolto
(riga rilevante della Proposta, esito di ricevibilità, indici XBRL,
crescita storica dell'azienda confrontata col trend ISTAT del settore).

- **Solo PDF**: validati sia lato client (estensione/tipo) sia lato
  server (controllo sui byte reali del file, `%PDF-` — non ci si fida
  di un'estensione dichiarata dal browser, facile da falsificare).
- **I documenti non si conservano**: solo il risultato testuale
  dell'analisi resta salvato — sono documenti aziendali riservati, non
  c'è motivo di tenerli più del necessario.
- **Limite di dimensione alzato**: il default di Next.js per le Server
  Actions (1MB) era troppo piccolo per PDF reali — alzato a 25MB.

Con questa consegna, entrambi gli strumenti della Simulazione esistono:
Redigente (leve, un solo stato) per chi scrive, Ricevente (lettura
critica) per chi valuta.

**Da decidere**: `SimulazioneScenario.tsx`, il vecchio strumento a tre
scenari, è ora completamente orfano — nessuna pagina lo monta più.
Resta nel codice finché non si decide se eliminarlo o tenerlo
dormiente, come già fatto per altro codice superato in questo progetto.

## 0.59.0 — 2026-08-04 (novantesima consegna)

**Simulazione Redigente — costruita per intero, e la rotta biforca davvero per tipoProposta**

Separata la rotta PRIMA di scrivere l'interfaccia, come richiesto
esplicitamente — nessun codice scritto per poi essere abbandonato. Per
gli scenari Da Definire, `/simulazione` mostra ora uno strumento
completamente diverso da quello a tre scenari (che resta per i
Ricevuti): un solo stato, corretto leva per leva finché gli indici non
tornano in equilibrio, con ricalcolo istantaneo — nessuna chiamata al
server ad ogni movimento, lo stesso modulo di calcolo puro gira
direttamente nel browser.

- **Personale in 4 categorie** (operai/impiegati/quadri/dirigenti):
  numero e retribuzione lorda mensile media per categoria, aliquote
  previdenziali/INAIL configurabili (default richiesti: 36/40/42/45%
  previdenziale, 10/0,72/0,72/0,72% INAIL) — costo azienda calcolato
  automaticamente, non da inserire a mano.
- **Capitale circolante commerciale**: giorni medi di incasso e
  pagamento confrontati con una base convenzionale di 30 giorni
  (configurabile) — non un dato "attuale" da reperire, un punto di
  origine dichiarato.
- **Imposte separate**: aliquota sul reddito (default 43%, IRPEF —
  cambiabile a 24% per le società soggette a IRES) più IRAP (default
  3,9%), non più un unico numero fisso.
- **Rata dal cram down su una media dichiarata**: totale della Proposta
  diviso 84 rate (media indicativa tra 60 INPS, 72 Agenzia, 120 INAIL),
  configurabile.
- **Nuovo campo XBRL**: crediti verso clienti — aggiunto end-to-end
  (tipo, whitelist di sicurezza dei campi riconosciuti, mappatura tag
  con varianti, fallback, Posizione Aggiornata). **Richiede un'azione
  manuale**: rieseguire `src/db/sql/xbrl_tag_mappings.sql` sul database
  reale — è sicuro (`ON CONFLICT DO NOTHING`), ma non è automatico.
- 12 test sul modulo di calcolo Redigente (56 totali nel progetto),
  scritti e verificati prima di collegare qualunque interfaccia.

Scelta dichiarata: le aliquote previdenziali/INAIL vivono per ora per
scenario, non in una sezione dedicata di Parametri di Spazio come i pesi
della Check List — per non bloccare questa consegna dietro una
configurazione condivisa non ancora costruita. Si sposta lì in un
secondo momento, se serve condividerle tra scenari dello stesso spazio.

Resta da costruire: lo strumento per chi RICEVE (caricamento PDF,
lettura AI incrociata con i dati già in piattaforma) — un lavoro
diverso, non una variante di questo.

## 0.58.0 — 2026-08-03 (ottantanovesima consegna)

**Simulazione — trovata la causa vera del -40% che non tornava, e una quarta leva sui ricavi**

Verificato sui tuoi numeri esatti (Posizione Aggiornata a esattamente
1/4 di ogni voce 2024): il campo data della Posizione Aggiornata
esisteva già in tabella, si compilava, si salvava — ma la Simulazione
non lo leggeva mai, trattando sempre il dato come se coprisse un anno
intero. Un bilancino trimestrale confrontato con un anno pieno produce
matematicamente un crollo che non esiste nella realtà — è quello il
-40% che vedevi, non l'azienda che crolla.

- **Annualizzazione**: se la Posizione Aggiornata ha una data compilata
  che copre meno di 12 mesi, le sole voci di flusso (ricavi, costi,
  EBITDA — non lo stato patrimoniale, che è già un dato puntuale) si
  annualizzano prima di calcolare la crescita storica. Segnalato in
  interfaccia quando succede, e segnalato altrettanto chiaramente se la
  data manca (il calcolo prosegue col dato grezzo, ma va saputo).
- **Nuova leva**: "Crescita ricavi (%/anno) — sostituisce lo storico".
  Vuota = comportamento di sempre (trend storico). Compilata (anche a
  zero, per ricavi fermi) = sostituisce il trend storico come base per
  tutti e tre gli scenari — per i casi in cui l'operatore ha
  un'ipotesi propria, diversa da quella che il solo storico
  suggerirebbe.
- 2 nuovi test sulla leva (25 totali sul modulo), verificati con i
  numeri reali del bilancino prima di collegare la correzione
  all'interfaccia.

Restano aperti, come discusso: le leve sul capitale circolante (giorni
di incasso/pagamento) al posto di un apporto di capitale ipotetico, e
il suggerimento AI sui valori delle leve — entrambi più grandi, da
affrontare quando lo si concorda nel dettaglio.

## 0.57.1 — 2026-08-03 (ottantottesima consegna)

**Il pulsante "blocca la riga" — c'era, ma era invisibile**

Verificato nel codice: non era una regressione, esisteva dalla consegna
che lo introdusse — ma piazzato malissimo, un'iconcina minuscola dentro
l'intestazione di una colonna della tabella, indistinguibile da
un'etichetta decorativa. Spostato in un banner ben visibile sopra la
tabella (solo per le proposte Ricevute): mostra la riga rilevante
scelta, e un pulsante vero, con testo, per bloccarla o sbloccarla.

## 0.57.0 — 2026-08-03 (ottantasettesima consegna)

**Licenza business — funzioni plus attivabili una per una, per spazio**

Tre funzioni non incluse nella licenza base — Dati di Settore,
Simulazione, Relazione AI — partono disattivate per ogni spazio e si
attivano singolarmente dal superadmin. Restano sempre inclusi nella
licenza base: Posizione Ente, Proposta, XBRL, Posizione Aggiornata,
Indici, Check List, Brogliaccio, e l'assistente/chatbot (confermato
esplicitamente in base, per vantaggio competitivo).

- **Schema**: tre colonne su `licenze_spazio` (`plus_dati_settore`,
  `plus_simulazione`, `plus_relazione_ai`), tutte `DEFAULT FALSE`.
- **Protezione a due livelli**: le tre pagine mostrano un messaggio
  "non inclusa nella licenza" al posto del contenuto se il flag è
  spento — e lo stesso controllo è ripetuto **dentro le azioni server**
  con un costo reale (chiamata Anthropic per la Relazione AI, chiamata
  ISTAT rate-limited per Dati di Settore): un accesso diretto
  all'azione, bypassando l'interfaccia, resta comunque bloccato.
- **Attivabili sia alla creazione** di un nuovo spazio (tre checkbox in
  Spazi di Lavoro) **sia dopo**, su uno spazio già esistente (tre
  pulsanti in Manutenzione Spazi, per un cliente che passa a un piano
  superiore in un secondo momento).

Nota aperta: **Simulazione trattata come plus per coerenza con
Relazione AI e Dati di Settore** — non era mai stata esplicitamente
elencata né tra le funzioni base né tra quelle plus, resta da
confermare.

## 0.56.0 — 2026-08-03 (ottantaseiesima consegna)

**Dump dati portabile e azzeramento completo del database — entrambi testati con un round-trip reale, non solo type-check**

Verificato prima di costruire: `pg_dump` non è utilizzabile da una
funzione serverless su Vercel (nessun binario di sistema installabile a
runtime) — e Railway offre già backup nativi del volume con pulsante di
lancio manuale e recovery puntuale, quindi non ha senso duplicarlo. Le
due funzioni costruite hanno uno scopo diverso e specifico:

- **Dump Dati Portabile** (Parametri di Sistema → Dati e Manutenzione):
  esporta tutti i dati — non lo schema — di ogni spazio in un file .sql
  scaricabile, scritto in TypeScript puro (stessa connessione `pg` usata
  ovunque nel progetto), pensato per una futura migrazione di
  infrastruttura, non come backup di sicurezza. **Testato con un vero
  ciclo completo**: generato, svuotate le tabelle, reimportato, dati
  tornati identici — incluse colonne JSONB e timestamp.
- **Azzeramento Completo del Database**: stessa identica logica già
  scritta in `reset_database.sql`, ora richiamabile da un pulsante
  invece che da un client esterno — protetta da una frase di conferma
  esplicita da scrivere ("AZZERA TUTTO"), non un semplice click.
  Pensata per un solo uso, dopo aver dichiarato conclusa la versione
  stabile definitiva. **Testata su un database reale**: schemi tenant
  eliminati, tabelle globali svuotate, una tabella di controllo fuori
  elenco rimasta intatta.

## 0.55.1 — 2026-08-03 (ottantacinquesima consegna)

**Superadmin — fase 1 continua: tre voci di navigazione tolte, una eliminata per davvero**

- **Dizionario Indici** e **Analisi XBRL**: tolte dalla barra laterale
  (superate dalla gestione ormai spostata dentro gli spazi) — codice e
  pagine restano intatti, dormienti, raggiungibili solo con l'URL
  diretto. Verificato per trasparenza: il Dizionario Indici non
  alimentava comunque il motore di calcolo reale (che usa formule fisse
  nel codice) — nasconderlo non toglie nulla di funzionante.
- **Check List — modello base**: eliminata per davvero, non solo
  nascosta — l'editor JSON grezzo non aveva senso per un riferimento
  normativo (le 56 domande della Sezione II del decreto ministeriale),
  e la configurazione vera oggi si fa a livello di spazio. Il meccanismo
  che ne dipendeva (la "foto" che ogni nuovo spazio scatta alla prima
  apertura della Check List) continua a funzionare esattamente come
  prima — attinge sempre alla costante nel codice, semplicemente non più
  attraverso una copia editabile nel database.

## 0.55.0 — 2026-08-03 (ottantaquattresima consegna)

**Ripulito superadmin — fase 1 (pulizia): codice morto rimosso, "Soglie Normative CCII" eliminata, log di backup finto tolto**

Prima fase di una ristrutturazione più ampia di superadmin, concordata
dopo aver verificato il codice reale (non a memoria):

- **Rimosso codice mai raggiungibile**: `SuperAdminDashboard.tsx` (un
  intero componente mai montato da nessuna pagina, con link rotti verso
  una cartella inesistente e un refuso in un altro), le pagine orfane
  `/superadmin/CramDown` e `/superadmin/Rabc` (raggiungibili solo
  digitando l'URL a mano — nessun menu ci ha mai linkato).
- **Eliminata la scheda "Soglie Normative CCII"**: verificato che i suoi
  valori (soglia DSCR, margine operativo, ecc.) non fossero letti da
  nessuna parte della logica reale della piattaforma (ricevibilità e
  punteggio Check List usano tutt'altre tabelle) — erano numeri che
  sembravano governare l'applicativo senza toccare nulla.
- **Tolto il log storico backup, che era finto**: un array scritto a
  mano nel codice con un'unica riga inventata, presentato come "log di
  sistema in sola lettura". Sostituito con un'indicazione onesta — il
  percorso si salva, ma nessun processo lo usa ancora davvero.

Restano da affrontare, nell'ordine deciso insieme: backup reale
(quantità di copie, pulsante di lancio manuale), il nuovo modulo
"licenza business" con le funzioni plus (Dati di Settore, Simulazione,
Relazione AI, chatbot guidato confermato invece in licenza base), lo
script di inizializzazione database per un ambiente completamente vuoto,
e la possibilità per il superadmin di impostare i valori di partenza che
un nuovo spazio eredita.

## 0.54.1 — 2026-08-03 (ottantatreesima consegna)

**Simulazione: due difetti reali trovati testando su dati veri, corretti**

- **Il risparmio da riduzione costi era ancorato al livello storico
  assoluto, non ai ricavi proiettati**: un solo punto percentuale di
  riduzione costi faceva saltare il flusso disponibile di importi
  enormi, identici in ogni anno e in ogni scenario — matematicamente
  coerente con la formula scritta, ma concettualmente sbagliato quando
  lo scenario si allontana molto dal livello storico (specialmente nel
  pessimistico). Corretto: il risparmio ora scala con i costi
  **proiettati** di quell'anno e scenario specifico.
- **Nessun tetto massimo sull'ampiezza degli scenari**: con un trend
  storico aziendale già estremo (tipico di un'azienda in crisi grave),
  lo scarto misurato produceva scenari clamorosamente sproporzionati
  (visto un caso reale: neutrale -40%/anno, pessimistico -82%/anno).
  Aggiunto un tetto dichiarato (15 punti percentuali) accanto al minimo
  già esistente — segnalato esplicitamente in interfaccia quando si
  applica, non silenzioso.
- **Trasparenza sulla base del piano**: la leva "Allungamento piano
  (mesi)" ora mostra a fianco quanti mesi ha già il piano in Proposta
  prima dell'allungamento — prima non c'era alcuna indicazione, rendendo
  impossibile giudicare se un valore inserito fosse ragionevole.
- 2 nuovi test unitari mirati sui due difetti (19 totali sul modulo),
  scritti PRIMA di collegare la correzione all'interfaccia.

## 0.54.0 — 2026-08-03 (ottantaduesima consegna)

**Simulazione — attivata, con formula concordata e verificata da test unitari prima di essere collegata all'interfaccia**

Il passo "Simulazione" (numero 7) è ora attivo — prima segnato "Presto".
Tre scenari di crescita ricavi a 3 anni (ottimistico/neutrale/
pessimistico), l'ampiezza tra loro ancorata al confronto reale tra il
trend storico dell'azienda (XBRL + Posizione Aggiornata) e il trend
storico del settore (Dati di Settore ISTAT) — non percentuali
arbitrarie. Tre leve manovrabili (riduzione costi operativi, riduzione
costo del personale, allungamento del piano di rientro). Il criterio di
viabilità è il DSCR proiettato: uno scenario è viabile solo se resta
≥ 1 in tutti e 3 gli anni, non in media.

- **Il calcolo è sempre deterministico** (`src/lib/simulazione/calcolo.ts`),
  mai generato dall'AI — 17 test unitari scrivono la formula prima di
  collegarla all'interfaccia, non dopo.
- **Nessun nuovo inserimento manuale** a parte le tre leve: tutto il
  resto (ricavi storici, margine EBITDA, rata del piano) viene dai dati
  già presenti nello scenario.
- **Semplificazioni dichiarate in interfaccia, non nascoste**: aliquota
  fiscale forfettaria (24%), riduzione costi e riduzione personale sulla
  stessa base di calcolo (il bilancio XBRL non isola una voce di costo
  del personale separata), scarto di default se i Dati di Settore non
  sono disponibili per quell'azienda.
- Nuovo modulo di permesso granulare ("simulazione") accanto agli altri.

Resta da fare, come prossimo passo naturale: il Brogliaccio, che
riepiloga anche l'esito di questa Simulazione una volta salvata.

## 0.53.0 — 2026-08-03 (ottantunesima consegna)

**L'assistente riconosce anche le sei sezioni di Parametri di Spazio**

Confermato con uno screenshot: su "Check List — etichette delle colonne
Excel" (Parametri di Spazio) l'assistente rispondeva col saluto
generico, come se non fosse in nessuna pagina specifica — perché non lo
era, per come l'avevo costruito: il contesto era dichiarato solo dalle
pagine compilabili in conversazione (Anagrafica, Check List, Situazione
Debitoria, Proposta, XBRL), non dalle pagine di configurazione.

Aggiunto un nuovo tipo di contesto ("parametri", con un'etichetta di
sezione) e collegato a tutte e sei le sezioni di Parametri di Spazio
(Limiti di ricevibilità, Tab XBRL, Indici, Check List, Anagrafica Ente,
Parametri di sistema). Non compilano nulla in conversazione (sono
impostazioni singole, non righe ripetute) — ma l'assistente ora sa
esattamente su quale sezione si trova e la spiega, invece di rispondere
come se fosse ovunque e in nessun posto.

## 0.52.1 — 2026-08-03 (ottantesima consegna)

**L'assistente generico non disclama più sulle domande operative — chiede, quando serve, invece di rimandare altrove**

Confermato con un esempio reale: a "come posso caricare le situazioni
relative all'ente?" e "come posso utilizzare la posizione ente?",
l'assistente rispondeva con un disclaimer ("non ho visibilità
sull'interfaccia... contatta l'assistenza") — un comportamento inutile e
respingente per chi fa proprio il tipo di domanda per cui un assistente
dovrebbe servire.

Corretto il prompt: ora distingue tra non avere accesso ai **dati
specifici** di questo caso (limite reale, resta) e non conoscere la
**piattaforma in generale** (falso — la conosce, ha una mappa completa
delle sue funzioni). Su una domanda operativa ambigua, non rimanda più
genericamente altrove: fa una domanda di chiarimento concreta proponendo
la sua migliore ipotesi (es. "Intendi la Posizione Ente, dove registri
anagrafica, check list e situazione debitoria dell'ente che riceve la
proposta?") — poi guida davvero, con la stessa mappa della piattaforma
che ho usato per il manuale.

## 0.52.0 — 2026-08-03 (settantanovesima consegna)

**Un solo assistente, sempre nello stesso posto — non più quattro chat nascoste dentro ogni funzione**

Ristrutturazione di impianto: le quattro modalità "Guidata" separate
(Anagrafica, Situazione Debitoria, Check List, Proposta), ciascuna dietro
un interruttore "Libera/Guidata" da scoprire funzione per funzione, sono
sparite. Al loro posto, un solo assistente flottante — sempre in basso a
destra, sempre uguale a sé stesso — che riconosce dal contesto su quale
funzione ci si trova e si comporta di conseguenza:

- Su Anagrafica, Situazione Debitoria, Check List, Proposta: compila
  davvero, in conversazione — stesse azioni server di prima, nessuna
  perdita di capacità.
- Su Import XBRL: non può caricare un file al posto dell'operatore (è
  un'azione fisica), ma guida passo per passo cosa fare.
- Ovunque altro, o per domande generali: risponde come assistente di
  cultura generale, come già faceva.

Tecnicamente: un contesto React (`ContestoAssistenteContext`) dice
all'assistente dove si trova l'utente; un unico dispatcher
(`assistenteContestuale.ts`) smista alla funzione già costruita giusta
senza duplicarne la logica. I quattro componenti di chat incorporata e i
relativi interruttori sono stati rimossi — il form libero è ora sempre
l'unica cosa visibile in pagina, l'assistente è sempre nello stesso
angolo per chi preferisce farsi guidare.

## 0.51.1 — 2026-08-03 (settantottesima consegna)

**Rimosso "Riepilogo per rango legale" dalla Proposta, sostituito da un confronto con la Situazione Debitoria dell'Ente**

Confermato: la rimozione era già stata chiesta in precedenza ma non era
mai stata completata (verificato nel codice, non a memoria). Al suo
posto, per le proposte Ricevute, un confronto numerico tra la riga
segnata come rilevante e il totale dichiarato dall'ente in Posizione
Ente — stessa logica già in uso in Situazione Debitoria, vista dal lato
opposto. Quello esistente in Situazione Debitoria resta invariato (utile
lì per l'avviso sul blocco della riga).

**Chiarito, non un difetto**: l'errore "Chiave API ANTHROPIC_API_KEY non
configurata nel server" nella compilazione guidata è una variabile
d'ambiente mancante su quello specifico deployment, non un bug — va
aggiunta nelle impostazioni del server, come già per la Relazione AI che
usa la stessa chiave.

## 0.51.0 — 2026-08-02 (settantasettesima consegna)

**Proposta guidata — quinto passo. XBRL resta solo libera, per scelta esplicita**

- **XBRL**: confermato che una guida conversazionale non avrebbe aggiunto
  nulla (caricare un file è un'operazione meccanica, non c'è niente da
  interpretare in linguaggio naturale) — lasciato solo in modalità
  libera, nessun involucro superfluo costruito.
- **Proposta guidata**: toggle "Libera"/"Guidata" nella vista di
  Acquisizione della proposta. Raccoglie una riga alla volta (creditore,
  importo, percentuale offerta, modalità, rango legale facoltativo) e la
  salva davvero. Solo per le proposte **Ricevute**, può segnare quale riga
  riguarda l'ente — ma non la blocca: il blocco resta un'azione
  deliberata dal form libero, non qualcosa che una conversazione decide
  da sola. Per le proposte **Da definire**, quella parte non viene
  nemmeno proposta (tutte le righe hanno pari importanza, coerente con
  quanto già stabilito).
- Tabella, riepilogo per rango, esito complessivo restano sempre visibili
  sotto, in entrambe le modalità.

Con questo, il percorso guidato copre tutti i passi a cui si presta
davvero: Anagrafica, Situazione Debitoria, Check List, Proposta. XBRL
resta libera per scelta, non per lavoro mancante.

## 0.50.0 — 2026-08-02 (settantaseiesima consegna)

**Check List guidata — terzo passo dello stesso schema**

Costruita da zero questa volta (non c'era nulla di preesistente,
verificato prima di iniziare). Diversa dagli altri due passi: qui non si
aggiunge un dato nuovo, si risponde a domande già definite dal modello
scelto (Ministeriale o custom) — la guida conosce l'elenco completo delle
domande di quel modello, quali hanno già una risposta, e quali sono state
escluse per questo scenario (non le richiede, rispetta la stessa scelta
fatta nel form libero).

- Toggle "Libera"/"Guidata" nella vista di dettaglio di ogni modello,
  stesso posto e stile degli altri due.
- Procede per sezione, una domanda alla volta, salvando davvero ogni
  risposta con la stessa azione del form libero — non serve rispondere a
  tutte le 56 per proseguire lo scenario.
- Il resto della pagina (quadro qualitativo, filtri, export/import)
  resta identico e sempre raggiungibile passando a "Libera".

Resta, nello stesso schema: Proposta e XBRL — entrambi più articolati
(un file da caricare, o un impianto di ricevibilità con soglie), da
affrontare con più cautela quando si arriva a quel punto.

## 0.49.0 — 2026-08-02 (settantacinquesima consegna)

**Situazione Debitoria guidata — secondo passo dello stesso schema**

Il motore server (`chiediGuidaDebitiEnte`) esisteva già dalla sessione
precedente — trovato verificando, non a memoria, come per l'Anagrafica.
Mancava solo l'interfaccia: costruita seguendo esattamente lo stesso
schema già collaudato.

- Toggle "Libera"/"Guidata" in Posizione Ente → Situazione Debitoria,
  stesso posto e stesso stile del toggle già in Anagrafica.
- La guida raccoglie una voce di debito alla volta (descrizione,
  importo, classificazione CLE/CEN/CEC/CEA) e la salva davvero, con la
  stessa azione del form libero — non un salvataggio finto.
- Il confronto con la Proposta resta sempre visibile in fondo alla
  pagina, indipendentemente dalla modalità scelta per inserire i dati.

Restano da fare, nello stesso schema, un passo alla volta: Check List,
XBRL, Proposta.

## 0.48.1 — 2026-08-02 (settantaquattresima consegna)

**Confermato il 2.3 (nessuna modifica necessaria) — e un conflitto trovato e risolto sul chatbot guidato**

- **Punto 2.3**: verificato di nuovo nel codice — il confronto numerico
  tra riga rilevante della Proposta e Situazione Debitoria esisteva già
  (voce 0.48.0), corrisponde esattamente a quanto descritto: puramente
  numerico, nessun tentativo di spiegare il perché. Confermato, nessuna
  modifica.
- **Chatbot guidato**: nell'affrontarlo mi sono accorto — verificando,
  non supponendo — che esisteva già un'implementazione funzionante da
  una sessione precedente (`chatGuidato.ts`, il toggle "Libera"/"Guidata"
  nell'Anagrafica) che avevo perso di vista. Avevo iniziato a costruirne
  una seconda, diversa e in conflitto, prima di accorgermene. Rimossa la
  mia, verificata quella esistente end-to-end (type-check, lint, test,
  build tutti puliti) — è solida, gestisce correttamente anche un caso
  che la mia non copriva (non sovrascrivere un campo già salvato se
  l'utente non lo rimenziona in un turno successivo).

## 0.48.0 — 2026-08-02 (settantatreesima consegna)

**Confermato: il confronto 2.3 esisteva già — e primo passo del chatbot guidato per l'ente**

- **Punto 2.3**: verificato nel codice, non da memoria — il confronto
  numerico tra riga rilevante della Proposta e totale Situazione
  Debitoria esisteva già (costruito diverse consegne fa), corrisponde
  esattamente a quanto descritto: puramente numerico, nessun tentativo di
  spiegare il perché di una discrepanza. Nessuna modifica necessaria.
- **Chatbot guidato — primo passo (Anagrafica Ente)**: diverso
  dall'assistente "dotto" di cultura generale (0.47.0), questo compila
  davvero i dati in conversazione, con tool-use reale verso la stessa
  azione di salvataggio usata dal form libero — non finge di salvare, lo
  fa. L'operatore sceglie "Libera" o "Guidata" in cima alla scheda
  Anagrafica di Posizione Ente. Un passo alla volta, il resto del
  percorso (Check List, Situazione Debitoria, Proposta, XBRL, Indici)
  seguirà lo stesso schema nelle prossime consegne — costruirlo tutto
  insieme sarebbe stato troppo rischioso da spedire senza prova
  intermedia sul primo pezzo.

## 0.47.0 — 2026-08-02 (settantaduesima consegna)

**Parametri di Spazio → Check List: due macro schede invece delle 56 domande in vista — e nuovo assistente "dotto"**

- **Check List in Parametri di Spazio**: separata "Valori numerici e
  soglie" (condivisi tra Ministeriale e custom, sempre in vista) dal
  "Peso per domanda" (56 domande, ora dietro la scheda "Check List
  Ministeriale"). Due macro raggruppamenti — Ministeriale e Customizzate
  — stesso principio già applicato allo Scenario e a Posizione Ente. Il
  link diretto ai modelli vuoti (0.45.2) continua a funzionare, salta
  dritto alla scheda giusta.
- **Nuovo assistente "dotto"**: un pulsante flottante in basso a destra,
  ad uso facoltativo, disponibile su tutte le pagine dello spazio.
  Risponde a domande di cultura generale (indici di bilancio,
  terminologia CCII, classificazioni ATECO...) — non conosce i dati
  specifici del caso su cui si sta lavorando, lo dichiara esplicitamente
  quando serve. Usa la ricerca web quando la domanda richiede
  un'informazione recente o incerta, invece di supporre. Stesso motore
  già in uso per la Relazione AI (stessa chiave, stesso modello).

## 0.46.1 — 2026-08-02 (settantunesima consegna)

**Posizione Ente: Anagrafica obbligata prima di sbloccare le altre schede, riepilogo sempre visibile**

- Check List e Situazione Debitoria restano bloccate (lucchetto, non
  cliccabili) finché l'Anagrafica non ha almeno un campo compilato e
  salvato — validato anche lato server, non solo in pagina.
- Una volta sbloccate, un riepilogo compatto dei dati anagrafici
  compilati resta sempre visibile sopra Check List e Situazione
  Debitoria: chi le compila sa sempre su quale ente sta lavorando, senza
  dover tornare indietro a controllare.

## 0.46.0 — 2026-08-01 (settantesima consegna)

**Check List: esclusione domande anche da export/import Excel, non solo dall'interruttore in pagina**

Nuova colonna "Applicabile a questo scenario" (Sì/No) nell'Excel già
esistente — non un nuovo file, un'aggiunta a quello che c'era già.
Esportando riflette lo stato attuale (Sì di default, No se già esclusa
da sistema); importando, scrivere No esclude quella domanda dal
punteggio esattamente come farebbe l'interruttore in pagina — stesso
dato, due modi di modificarlo, sempre coerenti perché scritti dalla
stessa azione server.

## 0.45.2 — 2026-08-01 (sessantanovesima consegna)

**Check List: le schede dei modelli vuoti collegano direttamente a Parametri di Spazio**

Come indicato: cliccare una check list custom senza ancora domande non
apre più un dettaglio vuoto nello Scenario — porta dritti a Parametri di
Spazio → Check List, con quel modello già aperto in modifica (non un
elenco da cercare a mano). Una volta popolato via Excel, la scheda torna
a comportarsi come le altre (apre il dettaglio per compilarlo).

## 0.45.1 — 2026-08-01 (sessantottesima consegna)

**ISTAT: risolto con l'elenco completo dei codici — non un formato sbagliato, un livello di dettaglio diverso per divisione**

Con l'elenco completo (53 codici, non più troncato) si vede chiaramente:
"49" compare da solo, a due cifre, insieme a "50", "51", "52", "53" —
mentre altre divisioni (45, 46) hanno il dettaglio fine a tre cifre
(451, 452, 453...). Non è un formato sbagliato: ISTAT pubblica il
dettaglio a gruppo (3 cifre) solo per alcune divisioni, per altre si
ferma alla divisione (2 cifre) — probabilmente per significatività
statistica del campione.

- **Corrispondenza a cascata**: si prova prima il gruppo richiesto (3
  cifre), se assente si ripiega sulla divisione (2 cifre) — sugli stessi
  dati già scaricati, senza consumare un'altra chiamata a ISTAT.
- **Trasparenza**: quando si usa la divisione invece del gruppo, un
  avviso lo dice esplicitamente in Dati di Settore — il confronto a quel
  punto include anche altre attività della stessa divisione, non solo
  quella specifica dell'azienda, e chi legge il dato deve saperlo.

## 0.45.0 — 2026-08-01 (sessantasettesima consegna)

**Check List: schermata di ingresso invece delle 56 domande subito in vista**

- La pagina Check List dello Scenario ora si apre su un elenco di schede
  (una per modello: Ministeriale + eventuali custom), non più con la
  Ministeriale già aperta e tutte le domande in vista — stesso principio
  già usato per Posizione Ente. Si "scatena" il contenuto solo cliccando
  la scheda giusta, con un "← Elenco Check List" per tornare indietro.
- **ISTAT**: l'elenco dei codici realmente presenti nella colonna ATECO,
  in caso di mancata corrispondenza, ora è completo — non più troncato ai
  primi 15. Con l'evidenza del formato "45_46" (divisioni aggregate con
  underscore), serve vedere l'elenco intero per capire se e come il
  gruppo 49 è aggregato, invece di continuare a tagliare l'informazione
  utile a metà.

## 0.44.3 — 2026-08-01 (sessantaseiesima consegna)

**Il 500 di ISTAT è superato — ora un messaggio diagnostico reale invece di un'altra ipotesi alla cieca**

Buona notizia confermata: l'header `Accept-Language` aggiunto nella
consegna precedente ha risolto il 500 — ISTAT risponde, i dati arrivano,
il formato viene riconosciuto correttamente. Il passo successivo (il
gruppo ATECO richiesto, "49.4", non trovato tra i valori) non è un
errore da correggere alla cieca con un altro formato ipotizzato: ora il
messaggio mostra i **codici realmente presenti** nella colonna ATECO di
quel dataflow — che siano un formato diverso da quello atteso, o un
livello di dettaglio diverso, si vede direttamente dal dato vero, non da
un'altra supposizione mia.

## 0.44.2 — 2026-08-01 (sessantacinquesima consegna)

**ISTAT 500 persistente — tentativo di correzione mirato sul dettaglio "languageTag1"**

La correzione precedente (query più leggera) non ha risolto: il 500
persiste, ma ora con un dettaglio nel corpo della risposta grazie alla
diagnostica aggiunta l'ultima volta — "languageTag1", un indizio concreto
di un problema lato server nella negoziazione della lingua, tipico di
implementazioni SDMX-RI basate su Java che si aspettano sempre un header
`Accept-Language` e non gestiscono bene la sua assenza. Non lo mandavamo
affatto. Aggiunto (`Accept-Language: it`).

**Onestà**: non ho potuto verificarlo con una chiamata reale riuscita
(il limite di frequenza di ISTAT non permette di sperimentare
liberamente) — è un tentativo ragionato sul dettaglio ricevuto, non una
certezza. Se il 500 persiste ancora dopo questo, il messaggio d'errore
(già arricchito) darà un dettaglio nuovo su cui ragionare, invece di
continuare a tentare alla cieca.

## 0.44.1 — 2026-08-01 (sessantaquattresima consegna)

**Correzione: avevo frainteso "label di colonna" per "testo della domanda"**

Verificato con il tuo file esportato: l'authoring che avevo costruito
(0.44.0) generava sempre le stesse 6 colonne fisse, mai personalizzabili
— avevo capito "crea le label di colonna prima dell'export" come "scrivi
le domande in un form", e avevo costruito un inseritore riga-per-riga di
domande invece di un editor di intestazioni.

- **Rimosso** il form "aggiungi riga" di domande in pagina.
- **Nuovo, corretto**: "Check List — etichette delle colonne Excel" in
  Parametri di Spazio → Check List, stesso pattern già in uso per
  Anagrafica Ente — la struttura (sezione, ID, domanda, peso, a cura di,
  nota) resta fissa, il **testo** dell'intestazione si personalizza per
  spazio (es. "Area" invece di "Sezione Titolo", "Indicatore" invece di
  "Domanda", come nell'esempio INPS).
- **"Nuovo modello" ora crea solo la testata** (nome + descrizione, zero
  domande) — pronta subito per essere esportata (con le etichette
  configurate), lavorata in Excel, e reimportata. Le domande si scrivono
  lì, non più in un form dentro l'app.
- **Import ora legge per posizione di riga**, non confrontando il testo
  con un'intestazione fissa: le etichette personalizzate non rompono più
  la lettura.
- **Confermato con verifica nel codice**: la selezione delle domande
  "non applicabili" per scenario (già costruita nella consegna
  precedente) è presente e funzionante — vive nella pagina Check List
  dello Scenario, non in Parametri di Spazio.

## 0.44.0 — 2026-08-01 (sessantatreesima consegna)

**Domande escludibili per scenario, nuovo authoring riga-per-riga per le check list, correzione ISTAT 500**

- **Domande "non applicabili" per scenario**: qualunque modello (Ministeriale
  compresa) può ora avere singole domande escluse dal punteggio di UNO
  scenario specifico — il modello resta identico per tutti, non ogni
  domanda è pertinente a ogni caso (es. l'intero gruppo "Gruppo di
  imprese" se l'azienda non ne fa parte). La domanda esclusa resta
  visibile in chiaro (attenuata, non nascosta) — si deve sempre vedere
  cosa è stato escluso, non farlo sparire.
- **Costruzione delle check list riga per riga**: niente più solo Excel
  fin dall'inizio — si compila un piccolo form (sezione, domanda, peso,
  a cura di, nota facoltativa) direttamente in pagina, con una tabella
  che cresce riga dopo riga. Una volta che la bozza ha qualche domanda,
  export/import Excel restano disponibili per il lavoro massivo (molto
  più comodo lì che riga per riga per un modello con decine di domande).
- **Confermato**: le check list vivono a livello di Spazio, non di
  singola azienda — un'azienda eredita quelle dello spazio in cui opera,
  nessun bisogno di prefissare "INPS" o altro nel nome visto che lo
  spazio stesso è già quel contesto.
- **Correzione ISTAT — errore 500**: la query usava `lastNObservations`
  senza alcun filtro di chiave, chiedendo al server di scorrere
  potenzialmente migliaia di combinazioni di dimensioni per determinare
  "le ultime osservazioni" — un tipo di richiesta pesante, causa
  plausibile del 500. Sostituita con un intervallo di date esplicito
  (`startPeriod`), più leggero e standard. Aggiunta anche la cattura del
  corpo della risposta in caso di errore, per una diagnosi più precisa se
  dovesse ripresentarsi.

## 0.43.0 — 2026-08-01 (sessantaduesima consegna)

**"Posizione Debitoria dell'Ente" diventa "Posizione Ente" — anagrafica personalizzabile, Check List integrata — e le check list si costruiscono con Excel, non più con JSON**

Verificato prima con il file reale di scoring vigilanza INPS che mi hai
allegato: resta sul modello a Sì/No con tre pesi fissi già in uso, come
confermato — il caso INPS va semplificato per entrarci, non il
contrario.

- **"Posizione Ente"**: stesso passo "0" di sempre (solo proposte
  Ricevute), ora un contenitore con tre schede — Anagrafica, Check List
  (riuso diretto del sistema già costruito: Ministeriale + modelli
  custom dell'ente), Situazione Debitoria (quella che già c'era,
  invariata). Rotta rinominata da `/debiti-ente` a `/posizione-ente`.
- **Anagrafica Ente**: ID Ente fisso + 5 campi liberi con **etichetta
  personalizzabile** — le etichette si configurano una volta per spazio
  (nuova sezione in Parametri di Spazio), i valori si compilano scenario
  per scenario. Così INPS li chiama "Matricola", "Posizione Gestione
  Separata", "Codice CSC", "Codice CA" e un altro ente li chiama come
  preferisce, senza toccare codice.
- **Check list via Excel, non più JSON**: il textarea di testo è sparito
  — ora si esporta uno scheletro (vuoto o con le domande già presenti),
  si compila in Excel (Sezione, ID, Domanda, Peso, A cura di — una riga
  per domanda), si reimporta. Stesso principio già collaudato per
  Proposta e Posizione Debitoria: righe di istruzioni riconosciute,
  errori di formato segnalati riga per riga, non un fallimento
  silenzioso. La Ministeriale resta cablata così com'è (56 domande) —
  esportabile come scheletro di partenza per un nuovo modello, non
  sostituita.

## 0.42.1 — 2026-07-31 (sessantunesima consegna)

**Correzione: ISTAT rispondeva 404 alla prima chiamata reale**

Confermato esattamente il rischio segnalato onestamente nella consegna
precedente. Causa: avevo agganciato l'URL a una versione fissa del
dataflow (`IT1,119_367,1.3`) — le versioni ISTAT cambiano nel tempo (la
serie servizi è stata ribasata nell'aprile 2024, passando di versione),
e una versione fissa nel codice si rompe al primo aggiornamento
successivo. Rimossi agenzia e versione dall'URL, lasciando solo l'ID del
dataflow: è il formato che nella documentazione pratica compariva
ripetutamente come quello affidabile, e fa sì che l'endpoint usi sempre
l'ultima versione disponibile invece di una fissata nel codice.
Aggiunto anche un suggerimento diagnostico specifico per un futuro 404
(l'ID del dataflow potrebbe essere cambiato), per non dover ripartire
da zero se dovesse ripresentarsi.

## 0.42.0 — 2026-07-31 (sessantesima consegna)

**Dati di Settore (pezzo 4 di 7) — costruito dopo una ricognizione reale, non a tavolino**

Prima di scrivere codice, verificata la situazione vera: endpoint SDMX
ISTAT corrente (esploradati.istat.it, in uso dal 2022), dataflow reali
per fatturato industria/servizi, e soprattutto un vincolo che cambia
l'architettura — **5 richieste al minuto per IP, blocco di 1-2 giorni se
superato**. Verificato anche che, nonostante ATECO 2025 sia in vigore dal
2025, le serie ISTAT (comunicato più recente: 27 febbraio 2026) usano
ancora ATECO 2007 — la base su cui costruire oggi.

- **Mai una chiamata automatica a ISTAT**: solo su azione esplicita
  dell'operatore ("Aggiorna da ISTAT"), con un controllo che rifiuta la
  chiamata se l'ultima interrogazione reale è troppo recente (margine di
  sicurezza sotto il limite).
- **Cache condivisa e globale**, non per spazio: il dato è nazionale,
  identico per qualunque azienda con lo stesso gruppo ATECO — interrogare
  ISTAT una volta per spazio per lo stesso identico dato avrebbe solo
  aumentato il rischio di superare il limite.
- **Mappatura onesta**: dall'ATECO a 6 cifre dell'azienda al gruppo a 3
  cifre realmente disponibile nei dati ISTAT — e quando il settore non è
  coperto dall'indice (costruzioni, agricoltura, finanza, pubblica
  amministrazione, commercio al dettaglio...) lo dice esplicitamente,
  invece di restare in silenzio o inventare un confronto.
- **Onestà tecnica sul parsing**: il nome esatto della colonna ATECO nella
  risposta ISTAT non è stato verificato con una chiamata riuscita (un
  timeout durante la ricognizione, non un fallimento del servizio) — il
  parsing cerca la colonna per pattern invece di assumerne il nome, e
  segnala esplicitamente se non la riconosce, invece di fallire in
  silenzio. Da confermare/affinare al primo utilizzo reale.
- **Grafico a video** dell'andamento dell'indice (base 2021=100), non
  solo un numero.

## 0.41.1 — 2026-07-31 (cinquantanovesima consegna)

**Correzione: "Fatto" mancante su Posizione Aggiornata e Indici — e sincronizzazione del codice ATECO da XBRL**

- **Indicatore "Fatto"**: mai calcolato per Posizione Aggiornata e Indici
  — erano "presto" quando l'indicatore è stato scritto, non ci sono più
  tornato quando li ho resi reali. Aggiunta la voce mancante in entrambi
  i punti (stepper e Panoramica, stessa fonte). "Indici" non ha un
  proprio passo di inserimento (è una vista calcolata): "fatto" significa
  qui "c'è qualcosa da mostrare" (XBRL o Posizione Aggiornata presenti),
  non "è stato compilato qualcosa qui".
- **Causa reale del formato ATECO sempre sbagliato**: il campo XBRL
  contiene una descrizione intera con il codice tra parentesi in fondo
  (es. "Altri servizi di logistica (52.25.09)"), non il codice pulito —
  il parser prendeva la frase intera. Verificato ed estratto solo il
  codice, testato contro il file reale prima di considerarlo risolto.
- **Il file XBRL ora vince sull'anagrafica**, come indicato: al
  salvataggio di un'analisi, se il codice ATECO nel file differisce da
  quello in anagrafica, l'anagrafica viene aggiornata con quello del
  file (fonte CCIAA) — con un messaggio esplicito che lo segnala
  all'operatore, non un cambiamento silenzioso.

## 0.41.0 — 2026-07-31 (cinquantottesima consegna)

**Correzione: altro caso di testo invisibile (Situazione Debitoria) — e Indici multi-periodo (pezzo 3 di 7)**

- **Correzione**: stesso bug del testo bianco su bianco già risolto nella
  Proposta, ritrovato in un punto diverso (la tabella "Dettaglio Debiti"
  in Import XBRL — Debiti verso Banche, Fornitori e Altri Debiti senza
  colore esplicito). Corretto, e questa volta ho fatto una scansione
  sistematica di **tutto** il progetto (30 potenziali casi controllati
  uno per uno) invece di un controllo superficiale: tutti gli altri erano
  falsi positivi (input, pulsanti, colore impostato sulla riga).
- **Indici multi-periodo**: come previsto, riuso diretto di quanto già
  costruito — `costruisciBundleIndici` (nuovo helper condiviso, elimina
  una logica che prima era duplicata in 2 punti) applica lo stesso motore
  di calcolo a ciascun periodo, `calcolaTrend` (già generalizzata a N
  punti da tempo) confronta precedente → corrente → Posizione Aggiornata.
- **Sul salvare i trend**: non li ho persistiti, come discusso — sono
  interamente derivabili dai tre punti già salvati, ricalcolarli è a
  costo quasi zero e non rischia disallineamenti. La funzione è pronta e
  riusabile per Simulazione e Dati di Settore quando arriveranno.
- **Rappresentazione grafica a video**: grafico dell'andamento PFN e un
  mini-grafico per ogni indice abilitato (recharts, già una dipendenza,
  stesso pattern già in uso altrove nel progetto) — non solo nel report
  generato, come richiesto.

## 0.40.1 — 2026-07-31 (cinquantasettesima consegna)

**Correzione sostanziale: l'anno precedente del bilancio XBRL veniva scartato al salvataggio, non al parsing**

Verificato con il file reale caricato: il parser individua correttamente
entrambi gli anni (context `cntxCorr_*` 2024, `cntxPrev_*` 2023 — dati
di conto economico reali per il 2023 confermati riga per riga nel file
grezzo, non solo la struttura). Il problema era a valle: al momento del
salvataggio dello storico, `salvaAnalisiXbrlAziendaAction` persisteva
solo `analisi.corrente`, scartando `analisi.precedente` anche se già
completamente estratto ed elaborato — un solo file XBRL, che contiene
sempre il comparativo per obbligo di tassonomia, produceva una sola riga
di storico invece di due.

- **Ora si salvano entrambi gli anni**, come due righe di storico
  distinte — quella dell'anno precedente con indici calcolati sui suoi
  stessi numeri (stesso motore usato per l'anno corrente, non un valore
  derivato o approssimato).
- **Non sovrascrive un bilancio già caricato per quell'anno**: se
  l'anno precedente esiste già come riga a sé (es. caricato in passato
  come file indipendente), quella riga resta quella autorevole — la
  versione dedotta dal comparativo si inserisce solo se manca.
- **Effetto diretto**: la colonna "Anno Precedente" in Posizione
  Aggiornata ora si popola da un solo caricamento XBRL, non richiede più
  un secondo file separato per il 2023.

## 0.40.0 — 2026-07-31 (cinquantaseiesima consegna)

**Sistema brand CCIIWEB4.0 — logo, palette, e "Disconnetti" finalmente nello stesso posto ovunque**

Consegna diversa dalle altre, come richiesto: identità visiva, non
funzioni. "Misuriamo il battito del tuo business" — il logo è un
tracciato di elettrocardiogramma in un cerchio Blu Analisi.

- **Palette come token Tailwind** (`brand.analisi`, `brand.notte`,
  `brand.impulso`, `brand.carta`, con gli stessi valori OKLCH indicati) —
  disponibile ovunque nel progetto, applicata per ora al logo e alla
  nuova barra di stato, non ridipinta su ogni schermata esistente: un
  cambiamento di quella portata in un colpo solo sarebbe stato rischioso
  per una consegna pensata per essere leggera.
- **Logo** (`src/components/brand/Logo.tsx`, icona + wordmark) nelle
  intestazioni di entrambe le sidebar (superadmin e spazio), al posto del
  testo segnaposto "CCII Web 2.0" e di una versione finta ("v2.1") che
  non corrispondeva a nulla di reale.
- **"Disconnetti" ora nello stesso posto per tutti i ruoli**: prima era
  in fondo alla sidebar per il superadmin, in alto a destra per Admin di
  Spazio/Operatore — due pattern diversi per la stessa azione. Ora è
  sempre nella stessa barra di stato in alto, sempre nella stessa
  posizione.
- **Nuova barra di stato condivisa** (`TopStatusBar`): utente e ruolo
  connessi, data e ora dal vivo, versione dell'applicazione (letta da
  una costante tenuta in sync con `package.json`, non più inventata) —
  un solo componente, non tre implementazioni diverse da mantenere
  allineate.

## 0.39.1 — 2026-07-31 (cinquantacinquesima consegna)

**Correzione: "column riga_rilevante_bloccata does not exist" nell'elenco Scenari**

Causa: nella consegna precedente avevo aggiunto la colonna
`riga_rilevante_bloccata` (il blocco della riga rilevante) dentro
`assicuraTabellaProposta` invece che dentro `assicuraTabelleScenari` —
la funzione sbagliata. La pagina Elenco Scenari chiama solo la seconda,
quindi quella colonna non aveva mai occasione di essere creata finché
non si apriva la pagina Proposta di uno scenario specifico (che chiama
anche la prima). Spostata nel punto corretto, insieme alle altre colonne
difensive di `scenari` già presenti lì.

## 0.39.0 — 2026-07-31 (cinquantaquattresima consegna)

**Posizione Debitoria dell'Ente — "step 0", solo per le proposte Ricevute**

Nuovo passo nel cammino, prima della Proposta, visibile solo quando lo
scenario è di tipo "Ricevuta" (non ha senso per una proposta "Da
definire": lì non c'è un ente che dichiara nulla, tutte le righe hanno
pari importanza — la colonna di selezione infatti non compare più in
quel caso).

- **Stesso sistema di caricamento della Proposta**: form aggiungi/modifica,
  selezione multipla con eliminazione massiva, export/import Excel con
  conferma esplicita su reimport (stessa protezione contro i doppioni),
  righe di istruzioni e di riepilogo riconosciute e scartate — tutte le
  lezioni imparate costruendo la Proposta, applicate da subito qui.
- **Classificazione per tipo**: CLE (Certo Liquido Esigibile), CEN (Certo
  Emesso Notificato), CEC (Certo Esigibile Contenzioso), CEA (Certo
  Esigibile, Agente della Riscossione) — con totale per tipo in fondo
  alle righe, sia a schermo sia nel file esportato.
- **Confronto diretto con la Proposta**: dichiarato dall'ente vs
  dichiarato dall'azienda (sulla riga segnata come rilevante), con
  differenza in evidenza e un avviso se i dati non coincidono.
- **Blocco della riga rilevante**: la scelta di quale riga della Proposta
  riguarda l'ente destinatario ora si può bloccare — da quel momento il
  confronto resta stabile, non cambia più ad ogni click di distrazione.
  Sbloccare richiede conferma esplicita, non un click accidentale.
- La colonna "Rilevante per l'ente" nella Proposta ora compare solo per
  le proposte Ricevute, come indicato: per una proposta Da definire tutte
  le righe sono ugualmente importanti, non ha senso sceglierne una.

## 0.38.0 — 2026-07-31 (cinquantatreesima consegna)

**Correzione sostanziale: la verifica di ricevibilità confrontava per nome esatto della categoria, e falliva silenziosamente**

La lacuna più vecchia rimasta aperta in questa conversazione ("categorie
per rango legale, non per singolo ente") era anche un bug concreto, non
solo un'imperfezione di modello: una riga chiamata "Enti previdenziali"
non trovava mai il limite configurato su "INPS" (nomi diversi), ricadeva
silenziosamente su "Generale" (spesso 0% e nessun vincolo) e risultava
ricevibile per assenza di controllo — non perché lo avesse superato.
Confermato riproducendo esattamente il caso: soglia INPS al 100%,
proposta al 75% su "Enti previdenziali", esito RICEVIBILE.

- **Corrispondenza ora a due livelli**: (1) categoria esatta, se
  configurata con quel nome preciso; (2) rango legale della riga, se
  impostato — un insieme chiuso di 6 valori, non un nome libero che può
  non corrispondere mai; (3) Generale, solo se nessuno dei due sopra ha
  dato risposta.
- **Nuova sezione in Parametri di Spazio → Limiti di ricevibilità**:
  "Limiti per rango legale" — stessi campi già visti per categoria
  (valore di liquidazione, % minima, unica soluzione/rateale ammesse),
  applicati ai 6 ranghi fissi.
- **Motivazione sempre esplicita su quale livello ha risposto**: non più
  solo "conforme", ma "verificato per questa categoria" / "verificato per
  il rango legale X (nessuna soglia specifica trovata per il nome esatto
  di questa categoria)" / "dalla soglia Generale (nessuna soglia
  specifica trovata né per categoria né per rango)".
- **Confermato, non un bug a sé**: il controllo su unica
  soluzione/rateale ammesse esisteva già nel codice — appariva inefficace
  per lo stesso motivo (ricadeva sempre su Generale, permissivo di
  default). Ora che la corrispondenza per rango è collegata, si attiva
  davvero quando un limite specifico lo prevede.

## 0.37.0 — 2026-07-31 (cinquantaduesima consegna)

**Riga rilevante per l'ente destinatario — un flag, non un nuovo modello**

Come indicato: un ente che riceve una proposta guarda solo la propria
posizione, non l'intero impianto — diverso da uno studio che compone una
proposta da inviare, dove servono tutti i parametri insieme. Non serve
un modello di dati nuovo, solo un flag a scelta singola.

- **Nuova colonna nella tabella Proposta**: un pulsante a scelta esclusiva
  (una e una sola riga per scenario) per segnare quale riga riguarda
  l'ente destinatario. Impostarne una toglie automaticamente il flag da
  qualsiasi altra — garantito anche lato server, non solo
  nell'interfaccia.
- **La Relazione AI ne tiene conto**: per una proposta "Ricevuta" con una
  riga segnata, la Sintesi Esecutiva apre con l'esito su quella riga
  specifica — il resto resta come contesto per giudicare se il piano nel
  complesso regge, non come oggetto di valutazione per quell'ente. Per
  una proposta "Da definire" il flag non cambia nulla nella relazione:
  lì servono davvero tutti i parametri insieme, come indicato.
- Il documento PDF (solo per "Da definire") non è stato toccato: il flag
  non gli si applica, per lo stesso motivo.

## 0.36.0 — 2026-07-31 (cinquantunesima consegna)

**Selezione multipla per l'eliminazione, e trasparenza vera sul giudizio di ricevibilità**

Due correzioni di qualità, non di quantità, come richiesto.

- **Selezione multipla**: checkbox per riga più "seleziona tutte" in
  intestazione, sia nella Proposta sia nello storico XBRL dello Scenario
  — non più necessario eliminare una riga alla volta. Conferma esplicita
  prima dell'eliminazione, che elenca quante righe verranno rimosse.
- **Motivazione della ricevibilità ora visibile, non solo in un tooltip
  al passaggio del mouse**: sotto ogni badge "Ricevibile"/"Non
  ricevibile" compare il criterio verificato per esteso (valore di
  liquidazione, percentuale minima, o l'assenza di una soglia
  configurata — reso esplicito anche quando "ricevibile" non significa
  "ha superato un controllo" ma solo "nessun vincolo impostato").
- **Disclaimer esplicito** aggiunto in tre punti: sotto l'esito
  complessivo nella Proposta, nell'interfaccia della Relazione AI, e nel
  documento PDF — tutti dicono la stessa cosa: è un output automatico
  basato sui parametri configurati in Parametri di Spazio, non un
  giudizio professionale; spetta al professionista incaricato valutarlo
  nel merito e decidere se asseverarlo.
- **Anche il prompt della Relazione AI riformulato**: prima chiedeva
  all'AI di "essere" un Dottore Commercialista — ora le chiede
  esplicitamente di redigere una bozza di lavoro PER un professionista,
  con una sezione "AVVERTENZA" obbligatoria in chiusura che lo dichiara.

## 0.35.5 — 2026-07-31 (cinquantesima consegna)

**Correzione: reimportare lo stesso file Excel accodava invece di sostituire, creando doppioni**

Confermato esattamente come descritto: l'import non aveva mai modo di
sapere che i dati di un file erano già presenti nello scenario — ogni
reimport aggiungeva le righe da capo, moltiplicando il prospetto ad ogni
caricamento ripetuto.

- **Ora, se lo scenario ha già righe**, importare chiede prima conferma
  esplicita ("le righe esistenti verranno eliminate e sostituite — non
  aggiunte"): se confermato, le righe attuali vengono eliminate e
  sostituite con quelle del file; se annullato, non succede nulla.
- **Scelta deliberata di non provare ad abbinare automaticamente** le
  righe vecchie con quelle nuove (per categoria): un creditore può avere
  più righe con ranghi diversi, un confronto automatico rischierebbe di
  unire righe che devono restare distinte. Meglio sostituire tutto con
  conferma esplicita che indovinare.
- **Protezione aggiuntiva**: righe il cui creditore si chiama "Totale",
  "Riepilogo", "Somma" o simili vengono ora scartate in lettura, non
  importate come se fossero un creditore reale — anche se l'export
  attuale non genera mai una riga così, per sicurezza in caso di file
  modificati a mano.

## 0.35.4 — 2026-07-31 (quarantanovesima consegna)

**Correzione: la virgola nei campi numerici, e chiarimento sul riepilogo per rango**

- **Campi "Importo dovuto" e "% offerta" non accettavano la virgola**:
  un `<input type="number">` HTML rifiuta a livello di browser un valore
  con virgola come separatore decimale — il campo si svuota e il valore
  diventa 0 in silenzio, prima ancora che il codice lo veda. Sostituiti
  con campi testuali che accettano sia virgola sia punto.
- **Causa più probabile dello squilibrio nel riepilogo per rango**
  (Offerto molto più basso del previsto): editando manualmente una riga,
  senza un'indicazione chiara nel campo "% offerta", è naturale scrivere
  "0,06" pensando alla frazione invece di "6" — il numero intero che il
  sistema divide per 100 internamente. Aggiunta un'indicazione esplicita
  sotto il campo ("Numero intero da 0 a 100, es. 6 per il 6%, non 0,06").
  Il file Excel non c'entra: quella lettura resta corretta e verificata
  nella consegna precedente.
- **Chiarito, non corretto** (era già così per progetto): il "Riepilogo
  per rango legale" è di sola consultazione — raggruppa più righe
  insieme, non è un'entità editabile in sé. Per assegnare o cambiare il
  rango di un creditore si modifica la riga corrispondente nella tabella
  sopra (icona matita), non il raggruppamento. Aggiunta una didascalia
  che lo dice esplicitamente, invece di lasciarlo implicito.

## 0.35.3 — 2026-07-31 (quarantottesima consegna)

**Correzione: testo invisibile in tabella (non un problema di dati), percentuali Excel lette male, righe della proposta ora modificabili**

I dati erano tutti importati correttamente — non era un bug di parsing.
Tre correzioni distinte:

- **Testo bianco su bianco**: le celle Dovuto/Offerta/Modalità (e il
  riepilogo per rango) non specificavano un colore proprio ed ereditavano
  `color: white` impostato globalmente su `<body>` per il tema scuro
  della sidebar — invisibile su sfondo bianco. Altre celle nella stessa
  riga (Creditore, Rango) avevano un colore esplicito e per questo si
  vedevano, dando l'illusione che solo alcuni campi fossero vuoti.
  Corretto qui; verificato che gli altri componenti costruiti in questa
  conversazione non avessero lo stesso problema (solo due falsi positivi,
  già con colore sui figli).
- **Percentuali formattate come "%" in Excel lette male**: digitare "3%"
  in una cella Excel salva 0,03 come valore sottostante. La libreria non
  espone il formato della cella di default (proprietà assente) — corretto
  usando il testo già formattato da Excel ("3.00%"), sempre presente.
  Verificato contro il file reale prima di considerarlo risolto: 0,03 →
  3, 1 → 100, 0,2 → 20.
- **Righe della proposta ora modificabili singolarmente**: prima l'unico
  modo per correggere un valore era eliminare la riga e reinserirla (o
  reimportare l'intero file). Nuovo pulsante "Modifica" per riga, che
  carica i valori nel form in cima e li salva con un nuovo aggiornamento
  invece di una nuova riga.

## 0.35.2 — 2026-07-31 (quarantasettesima consegna)

**Correzione: importi con centesimi rifiutati dal database ("invalid input syntax for type integer")**

La correzione precedente (0.35.1, verifica reale di ogni salvataggio) ha
fatto esattamente il suo lavoro: ha reso visibile l'errore vero, che
prima spariva in silenzio. Causa: `importo_dovuto` e `percentuale_offerta`
nella tabella della Proposta erano colonne **INTEGER** (numeri interi) —
un importo reale come 2.803.914,66 non può starci, Postgres lo rifiuta a
priori. Bastava un solo importo con centesimi nel file importato per far
fallire quella riga.

- Entrambe le colonne convertite da INTEGER a NUMERIC (accettano
  decimali), con migrazione automatica sugli spazi già provisionati.
- Nota tecnica: Postgres restituisce le colonne NUMERIC come **stringhe**
  al driver Node (per non perdere precisione), non come numeri — il
  codice che legge queste righe ora converte esplicitamente, altrimenti
  calcoli e formattazioni a valle si sarebbero rotti silenziosamente.

## 0.35.1 — 2026-07-31 (quarantaseiesima consegna)

**Correzione: import Excel della Proposta dava "evidenza" del salvataggio senza che i dati comparissero**

Causa reale, stessa classe di errore già corretta altre volte in questa
conversazione: il ciclo che salvava le righe importate non verificava mai
se ogni singolo salvataggio fosse davvero riuscito — mostrava quante
righe erano state **lette** dal file, non quante erano state **salvate**
sul database. Un salvataggio fallito spariva in silenzio.

- **Verifica reale di ogni riga**: ora il messaggio distingue "N di M
  lette sono state salvate" e, se qualcuna fallisce, mostra il motivo
  vero restituito dal server — non più un conteggio ottimistico.
- **Corretta anche una causa concreta di righe scartate**: la riga di
  istruzioni in cima al foglio (una sola cella valorizzata) veniva
  scambiata per una riga dati incompleta e finiva tra gli errori. Ora
  riconosciuta esplicitamente e ignorata, non segnalata.
- **Stesso controllo applicato anche all'import della Check List**, per
  coerenza — stessa lacuna, stesso tipo di correzione. Il parsing della
  Check List non aveva invece il problema della riga di istruzioni
  (verificato: controlla una colonna diversa, già al riparo).

## 0.35.0 — 2026-07-31 (quarantacinquesima consegna)

**Posizione Aggiornata (pezzo 2 di 7): CE a valore della produzione, SP a criterio finanziario, precompilati dal file XBRL**

Non più placeholder. Nello Scenario, subito dopo Import XBRL — coerente
con la sequenza indicata: il prospetto propone automaticamente le due
colonne di riferimento (anno precedente e anno corrente) dall'ultimo
bilancio XBRL caricato per l'azienda, l'operatore aggiunge la terza
colonna (la posizione aggiornata alla data di predisposizione dello
scenario).

- **Schema organizzato in due gruppi**, Conto Economico (a valore della
  produzione) e Stato Patrimoniale (criterio finanziario) — 19 voci.
- **Onestà tecnica sullo scope**: non è lo schema civilistico completo
  voce per voce — è lo stesso sottoinsieme aggregato che il motore XBRL
  estrae davvero (`DatiFinanziariPeriodo`), riorganizzato secondo quella
  logica. Scelta deliberata: usare la stessa forma dati già usata per
  anno corrente/precedente rende "Indici multi-periodo" (prossimo pezzo)
  un riuso diretto delle formule esistenti, non un nuovo motore.
- **Export/import Excel** del prospetto a 3 colonne — le due di
  riferimento non vengono rilette in import (solo la terza), abbinamento
  per etichetta di voce, non per posizione di riga.
- **Data di riferimento e flag "non ancora deliberato dall'assemblea"**
  — per distinguere una verifica intermedia da un bilancio approvato,
  come nel caso reale di riferimento (Athena: bilancio di verifica al
  30/11/2025, non deliberato).
- Dato per scenario, non per azienda: scenari diversi della stessa
  azienda possono avere una posizione aggiornata a date diverse.

**Prossimo pezzo**: Indici multi-periodo — applicare le formule già
scritte ai tre punti (precedente, corrente, aggiornata) invece che a due.

## 0.34.0 — 2026-07-31 (quarantaquattresima consegna)

**Rango legale per singola riga della proposta (pezzo 1 di 7 del piano concordato)**

Un creditore può avere righe con ranghi diversi (una banca può avere sia
un finanziamento ipotecario sia uno chirografario): per questo il rango
è una proprietà della singola riga, non della categoria di creditore —
la categoria resta "chi è" il creditore, il rango è "con che grado" è
assistito quel credito specifico.

- **Nuovo campo Rango legale** su ogni riga della Proposta: Prededucibile,
  Privilegiato (ipoteca), Privilegiato (privilegio generale), Privilegiato
  (non specificato), Chirografario, Postergato — le famiglie tipiche della
  liquidazione giudiziale, non personalizzabili per spazio (è una
  classificazione di legge, non una preferenza dello studio).
- **Riepilogo per rango** ovunque conta la reportistica: nella pagina
  Proposta (somma per rango, con evidenza di quali creditori vi sono
  finiti), nel documento PDF da inviare, nell'export/import Excel, e nel
  prompt della Relazione AI.

**Prossimo pezzo**: Posizione Aggiornata (CE a valore della produzione,
SP a criterio finanziario), collegata al file XBRL già caricato.

## 0.33.0 — 2026-07-30 (stesso giorno, quarantatreesima consegna)

**Operatori/Consultatori: creazione spostata dentro la scheda azienda, Utenti resta panoramica**

Scoperto in corso d'opera: la rotta `/aziende/[aziendaId]/operatori` e il
componente `AziendaUtentiManager` esistevano già, completi e funzionanti
— probabilmente da un momento precedente di questo lavoro. Verificati a
fondo (type-check, lint, test, build) e confermati corretti rispetto a
quanto hai indicato:

- **Nuovo operatore si crea da Aziende → azienda → Operatori**, con
  quell'azienda già associata di default. Da lì si può anche associare un
  operatore già esistente in un'altra azienda dello spazio, o rimuoverlo
  da questa (bloccato se sarebbe l'ultima azienda associata, per non
  lasciarlo senza nulla su cui lavorare).
- **Resta associabile a più aziende**, come confermato: l'associazione
  vive nella tabella `utenti_aziende` (N:N), non cambia struttura.
- **"Utenti" nella sidebar resta una panoramica**, come confermato: ho
  ripulito il componente rimuovendo la creazione/modifica completa (che
  non aveva comunque un pulsante che la aprisse — dead code) e ora mostra
  le aziende associate per nome, non solo il conteggio. Restano qui:
  permessi per modulo, rigenerazione password, disabilita/riattiva.

## 0.32.0 — 2026-07-30 (stesso giorno, quarantaduesima consegna)

**Check List Ministeriale: il modello base torna editabile dal superadmin, ma senza toccare retroattivamente chi lo usa già**

Avevo reso la pagina superadmin sola lettura in una consegna precedente,
ma non aveva senso: quella check list è la base di tutte le altre, deve
poter essere corretta. Il problema vero era un altro: prima ogni spazio
leggeva la struttura "in diretta" dalla stessa costante — una modifica
avrebbe cambiato silenziosamente anche gli spazi già in uso, con risposte
già raccolte su domande che nel frattempo cambiano id o testo.

- **Foto congelata per spazio**: ogni spazio, alla prima apertura della
  propria Check List, salva una copia propria della struttura base
  (`checklist_ministeriale_snapshot`, tenant-scoped) e da quel momento usa
  quella — non più la costante in diretta.
- **Superadmin → Check List — modello base**: di nuovo editabile (JSON),
  con un avviso esplicito su cosa succede davvero: la modifica cambia il
  seme solo per gli spazi che non hanno ancora scattato la foto (nuovi
  spazi, o spazi che non hanno mai aperto la Check List) — non per quelli
  che la usano già.
- Nessuna rottura per gli spazi esistenti: la prima volta che aprono la
  Check List dopo questa consegna, la foto scattata è identica a quella
  di sempre (il seme non è ancora stato toccato).

## 0.31.0 — 2026-07-30 (stesso giorno, quarantunesima consegna)

**Parametri di Spazio asciugato del tutto: ogni sezione sulla propria pagina, come la Check List**

Estratte anche Limiti di ricevibilità, Tab XBRL, Indici e Parametri di
sistema — non più tutto in linea sulla stessa pagina. Ora Parametri di
Spazio è solo un indice di 5 card, ciascuna con un link alla propria
pagina dedicata (`/parametri/ricevibilita`, `/tab-xbrl`, `/indici`,
`/checklist`, `/sistema`).

Risultato misurato: la pagina principale è passata da 4,91 kB a **2,39
kB** di JS — le informazioni di ogni sezione si caricano solo quando la
si apre davvero, non tutte insieme ad ogni visita.

**Verificato anche**: la tab "Normativa" citata come possibile impatto sul
sistema non esiste nel superadmin attuale — l'unico codice affine
(`src/app/ccii-dashboard/components/SystemParamsManager.tsx`) non chiama
mai un'azione server né legge/scrive sul database (solo `useState` con
valori scritti a mano), e non è collegato da nessun link in nessuna
sidebar attuale: raggiungibile solo digitando l'URL, non usato da nessuna
funzione reale.

## 0.30.0 — 2026-07-30 (stesso giorno, quarantesima consegna)

**Specchio della Proposta completato: documento PDF per la versione "Da definire"**

I dati (categoria, importo, % offerta, modalità, rate, note) erano già
esattamente gli stessi per RICEVUTA e DA_DEFINIRE — lo specchio a livello
di dato esisteva già. Mancava l'ultimo pezzo: un documento vero da poter
inviare, per la versione che lo studio deve produrre e spedire (la
versione Ricevuta non ne ha bisogno, è già stata ricevuta).

- **"Genera documento (PDF) da inviare"**, visibile solo per gli scenari
  con proposta "Da definire": un documento con intestazione, anagrafica
  completa dell'azienda (ragione sociale, forma giuridica, sede legale,
  C.F./P.IVA, capitale sociale, REA, rappresentante legale e ruolo, PEC —
  tutti i campi aggiunti apposta all'anagrafica azienda qualche consegna
  fa), tabella della proposta, esito della verifica interna di
  ricevibilità, spazio per data e firma.
- Stesse librerie già in uso (`jspdf` + `jspdf-autotable`), lato browser,
  nessuna dipendenza nuova.

Con questa consegna il piano concordato inizialmente (stepper, Report→
Proposta rinominato, Relazione AI a sé, specchio Proposta con stampa) è
completo end-to-end.

## 0.29.1 — 2026-07-30 (stesso giorno, trentanovesima consegna)

**Parametri di Spazio asciugato: Check List spostata su una pagina dedicata**

La pagina era diventata chilometrica: l'elenco completo delle ~50 domande
della Check List (con dropdown del peso per ciascuna) stava tutto in
linea, insieme a tutto il resto. Spostato su
`/spazio/[codice]/parametri/checklist` (pesi/soglie + modelli custom
insieme, un solo link di rientro); in Parametri di Spazio resta solo una
card compatta con un collegamento "Gestisci". Risultato misurato, non
solo percepito: la pagina principale è passata da 7,77 kB a 4,91 kB di
JS.

## 0.29.0 — 2026-07-30 (stesso giorno, trentottesima consegna)

**Export/import Excel: Check List (per farla compilare all'azienda) e modello di Proposta in entrata**

Entrambi interamente lato browser, riusando `xlsx` (SheetJS), già una
dipendenza del progetto per l'export XBRL — nessuna libreria nuova.

- **Check List → Excel**: nello Scenario, "Esporta per compilazione"
  genera un file con una riga per domanda (Sezione, ID, Domanda, A cura
  di, Peso di riferimento, più le colonne da compilare Risposta e Note),
  precompilato con le risposte già date se lo si riesporta per
  completare quanto manca. "Importa compilato" rilegge il file e salva le
  risposte, **abbinando sempre per ID domanda** (non per posizione di
  riga): se il file viene riordinato l'abbinamento resta corretto. Righe
  con ID non riconosciuto vengono segnalate, non scartate in silenzio.
  Funziona per la Ministeriale e per ogni modello custom.
- **Proposta → Excel**: "Scarica modello" genera un tracciato con le
  intestazioni fisse già in uso (categoria, importo, % offerta, modalità,
  rate, note) — vuoto con 10 righe di cortesia se la proposta non ha
  ancora righe, altrimenti con le righe già presenti. "Importa modello
  compilato" valida ogni riga (importo e percentuale numerici, modalità
  riconosciuta) e aggiunge solo le righe valide, segnalando quelle
  scartate e il motivo.
- Nessuno schema esterno standard trovato per il tracciato Proposta (ricerca
  già fatta in una consegna precedente): tracciato nostro, che ricalca
  esattamente i campi già gestiti dall'acquisizione manuale.

**Prossimo passo, come indicato**: asciugare la pagina Parametri di
Spazio, ormai lunga — in particolare sostituire l'elenco completo delle
domande della Check List (mostrato per intero in "Pesi e soglie") con un
collegamento a una gestione dedicata.

## 0.28.0 — 2026-07-30 (stesso giorno, trentasettesima consegna)

**Check list plurali per azienda/ente (pezzo 2: "farlo lavorare" sulla casa appena costruita)**

Uno spazio può ora avere, oltre alla Check List Ministeriale, quanti
modelli aggiuntivi servono (es. per un ente: Vigilanza Documentale,
Gestione del Credito, Ufficio Legale) — stessa struttura sezioni →
domande → peso (i "tre binari" Strutturale/Rilevante/Documentale) e
STESSO motore di punteggio, non uno nuovo.

- **Parametri di Spazio → Check List aggiuntive**: crea un modello nuovo
  (vuoto, o precompilato con lo scheletro della Ministeriale da adattare),
  modificalo, disattivalo (le risposte già raccolte restano leggibili),
  esporta la struttura di un modello come JSON.
- **Nello Scenario → Check List**: un selettore in alto (Ministeriale +
  ogni modello attivo dello spazio) — ciascuno con le proprie risposte e
  il proprio quadro di sintesi, calcolati con gli stessi pesi e soglie
  configurati per lo spazio.
- **Relazione AI aggiornata**: include ora il quadro di ogni check list
  compilata (non solo la Ministeriale), ciascuna con la propria etichetta
  di sintesi — la "fotografia immediata" richiesta, per ciascuna area.
- Modalità di autoria testuale (JSON) per ora, non un editor visivo per
  sezioni/domande: funzionale, non la UX più raffinata possibile — un
  affinamento futuro se serve.

**Non ancora affrontato** (resta in coda, come da elenco): export/import
Excel per far compilare la Check List all'azienda (56 domande, tutte in
capo a loro) ed export/import Excel del modello di proposta in entrata.

## 0.27.0 — 2026-07-30 (stesso giorno, trentaseiesima consegna)

**Check List: pesi e soglie spostati dal superadmin a Parametri di Spazio (fondamenta per le check list plurali)**

Prima passo di una richiesta più ampia (check list aggiuntive per
azienda/ente, oltre alla ministeriale): sistemata la casa di dove vive la
configurazione, prima di costruirci sopra.

- **Prima**: pesi (Strutturale/Rilevante/Documentale) e soglie di sintesi
  vivevano su tabelle globali, modificabili solo dal superadmin — un
  collo di bottiglia reale per uno studio o ente che vuole la propria
  valutazione senza passare dal gestore della piattaforma.
- **Ora**: vivono nello schema di ogni spazio (`checklist_pesi_domande`,
  `checklist_config_pesi`, tenant-scoped), modificabili dall'Admin di
  Spazio in **Parametri di Spazio → Check List — pesi e soglie**. Stesso
  principio già seguito per Indici e Tab XBRL.
- **Il superadmin mantiene un modello base in sola lettura**
  (`/superadmin/ChecklistConfig`, ora Server Component, niente più form di
  modifica): quello che uno spazio nuovo eredita come punto di partenza,
  non più l'unica fonte modificabile.
- Nessuna migrazione di dati necessaria per i pesi già personalizzati sul
  vecchio sistema globale (restano nella tabella `public` originale, ora
  inutilizzata): da questa versione in poi, ogni spazio parte dai default
  del modello base e li personalizza per conto proprio.

**Prossimo passo**, come concordato: le check list plurali per azienda/
ente vere e proprie, sulla casa appena costruita qui.

## 0.26.1 — 2026-07-30 (stesso giorno, trentacinquesima consegna)

**Correzione: Import XBRL non segnalava un bilancio già caricato**

Si arrivava sulla pagina Import XBRL dello Scenario e si trovava solo il
form di caricamento vuoto, anche quando per quell'azienda esisteva già
uno o più bilanci salvati — nessun segnale, a meno di avere la tab
"Andamento Storico" abilitata e scorrere fino in fondo. Ora un banner
sempre visibile (indipendente da quali tab sono abilitate) mostra subito
quanti bilanci ci sono e i dati dell'ultimo caricato.

## 0.26.0 — 2026-07-30 (stesso giorno, trentaquattresima consegna)

**Sentiero a serpentina + coerenza tra stepper e Panoramica + gating morbido (correzioni dal feedback sullo screenshot)**

- **Sentiero a serpentina** (opzione A scelta): due righe invece di una barra a scorrimento laterale — riga 1 da sinistra a destra (Proposta → Check List), riga 2 da destra a sinistra (Dati di Settore → Relazione AI), con un connettore verticale tra le due. Tutti e 9 i passi visibili senza scorrimento.
- **Un'unica fonte per stepper e Panoramica** (`src/lib/scenarioStepper.ts`): stessi numeri, stessa etichetta, stesso ordine ovunque — prima erano due elenchi separati che potevano disallinearsi.
- **Coerenza di comportamento**: prima la barra rendeva i passi "Presto" non cliccabili mentre la Panoramica sì (stessa funzione, comportamento diverso). Ora sono cliccabili ovunque — portano alla pagina placeholder onesta, che è meglio di un blocco arbitrario su una pagina che comunque esiste.
- **Gating morbido, come richiesto**: nessun passo blocca l'accesso al successivo. Non ancora possibile bloccare rigidamente sui passi non costruiti (Posizione Aggiornata, Indici) — se in futuro si vorrà rendere rigido, sarà una scelta esplicita da riconfermare.
- **Indicatore "Fatto"**: Proposta, Check List e Import XBRL mostrano ora un segno di spunta (verde nello stepper, etichetta "Fatto" nella Panoramica) quando contengono davvero dei dati — prima non c'era alcun segnale che un bilancio fosse già stato caricato.

**Registrato per le prossime consegne**: export/import Excel del modello di Proposta (per la gestione extra-procedura in ingresso) ed export/import Excel della Check List (56 domande in capo all'azienda, non pensabile farle compilare nel sistema).

## 0.25.1 — 2026-07-30 (stesso giorno, trentatreesima consegna)

**Correzione critica: errore server-side ad ogni apertura di uno Scenario**

Causa: nel nuovo stepper (`layout.tsx`, consegna 0.25.0) avevo passato un
`onClick` — una funzione — come prop a `<Link>` dentro un Server
Component. Non è permesso: una funzione non è serializzabile attraverso
il confine server/client di Next.js. Per i passi "Presto" ora viene
renderizzato un elemento non interattivo (`<div>`, non un link disattivato
via JavaScript) — nessun handler di evento in un Server Component.

Nota di trasparenza sul perché non l'avevo preso in build: `next build`
compila le rotte dinamiche (quelle con parametri come `[scenarioId]`) ma
non le renderizza mai davvero durante la build — l'errore emerge solo
alla prima richiesta reale in produzione. Ho esteso lo script di
controllo automatico (già introdotto per l'errore `'use server'`) per
cercare anche questo pattern (handler di evento in file senza `'use
client'`), agganciato a `npm run type-check` come prima.

## 0.25.0 — 2026-07-30 (stesso giorno, trentaduesima consegna)

**Stepper dello Scenario + "Report" rinominato + Relazione AI estratta come passo a sé (fondamenta del flusso completo)**

Lo Scenario passa da un insieme di tab liberamente navigabili a un
percorso numerato che riflette il flusso di lavoro reale concordato:
Proposta → Import XBRL → Posizione Aggiornata → Indici → Check List →
Dati di Settore → Simulazione → Brogliaccio → Relazione AI. I passi non
ancora costruiti compaiono comunque, disabilitati e marcati "Presto": il
disegno completo è visibile fin da subito, non solo quando sarà finito.

- **"Report" rinominato "Proposta"**: la pagina che acquisisce la proposta
  e ne verifica la ricevibilità aveva un'etichetta che induceva a pensare
  generasse un report — ora si chiama per quello che fa. La chiave interna
  di permesso resta `report` (non toccata, per non invalidare i permessi
  già assegnati dagli Admin di Spazio) — cambia solo l'etichetta mostrata.
  Il vecchio URL `/report` reindirizza a `/proposta`, non si rompe.
- **Relazione AI estratta come passo a sé** (`/relazione`, nuovo modulo di
  permesso dedicato): non più un pulsante accanto all'acquisizione della
  proposta. Mostra un cruscotto dei prerequisiti (Proposta acquisita,
  Check List avviata, Bilancio XBRL caricato) e il pulsante di generazione
  resta disabilitato finché non sono tutti soddisfatti.
- **Stesso gate anche lato server**, non solo nell'interfaccia:
  `generaRelazionePropostaAction` ora rifiuta la generazione se manca
  anche solo uno dei tre prerequisiti, con un messaggio specifico su cosa
  manca — l'interfaccia è una comodità, il controllo vero è sul server.
- Aggiunti 4 placeholder onesti per i passi futuri del flusso concordato:
  Posizione Aggiornata, Dati di Settore (con nota sulla fonte reale — ISTAT
  — e sul lavoro di mappatura ATECO che servirà), Simulazione, Brogliaccio.

**Prossimo pezzo**: da concordare — i candidati sono Specchio Proposta
(RICEVUTA/DA_DEFINIRE + stampa), Posizione Aggiornata + Indici
multi-periodo, Check List import/export Excel.

## 0.24.1 — 2026-07-30 (stesso giorno, trentunesima consegna)

**Correzione: il salvataggio dell'Anagrafica azienda sembrava non funzionare**

Il salvataggio scriveva correttamente nel database — mancava un
`router.refresh()` dopo il salvataggio riuscito. Senza quello, Next.js può
continuare a mostrare (dalla propria cache di navigazione lato client) i
dati precedenti al salvataggio se si cambia tab e si torna su Anagrafica
senza un refresh completo del browser: sembra che non abbia salvato,
anche se in realtà sì. Aggiunto in `AziendaAnagraficaEditor.tsx`, stesso
principio già corretto altrove nel progetto.

## 0.24.0 — 2026-07-30 (stesso giorno, trentesima consegna)

**Relazione AI quali-quantitativa unificata (pezzo 4 di 5 del piano concordato)**

La Relazione AI dello Scenario prima dichiarava esplicitamente di non
includere ancora Indici e dati di bilancio XBRL. Ora li include davvero,
insieme a Check List e Ricevibilità nella stessa relazione — non tre
relazioni separate.

- **Quadro quantitativo**: legge l'ultimo bilancio XBRL salvato nello
  storico dell'azienda dello scenario (gli scenari sono aziendali, lo
  storico è condiviso tra tutti gli scenari della stessa azienda).
  Include severità, indici, situazione debitoria/PFN, e andamento storico
  se sono stati salvati almeno due bilanci.
- **Sempre filtrato per azienda**: solo gli indici confermati in Aziende
  → questa azienda → Indici entrano nella relazione — mai tutti e 9
  indiscriminatamente, stessa regola già in vigore nello Scenario →
  Import XBRL.
- **Onesta sull'assenza di dati**: se per l'azienda non è stato ancora
  caricato alcun bilancio, la relazione lo dichiara esplicitamente
  ("Nessun bilancio XBRL caricato per questa azienda") invece di
  ometterlo o lasciare che il modello inventi cifre.
- Struttura relazione aggiornata a 5 sezioni: Sintesi Esecutiva, Verifica
  di Ricevibilità, Quadro Qualitativo (Check List), Quadro Quantitativo
  (Indici e XBRL), Raccomandazioni Operative — con la sintesi e le
  raccomandazioni che ora tengono conto di entrambi i quadri insieme.

**Prossimo pezzo (5 di 5, ultimo del piano)**: specchio della proposta
(RICEVUTA / DA_DEFINIRE), con esportazione stampabile per la versione
"Da definire" da inviare a enti e creditori.

## 0.23.2 — 2026-07-30 (stesso giorno, ventinovesima consegna)

**Correzione critica: 500 su Parametri di Spazio, Aziende → Indici, Aziende → Configurazione XBRL**

Causa: `INDICI_XBRL_CANONICI`, introdotta nella consegna 0.23.0, era
esportata direttamente da `parametriSpazio.ts` — un file `'use server'`,
che può esportare SOLO funzioni async. Stesso identico errore già capitato
due volte prima in questo progetto (`RUOLI_ADMIN_SPAZIO`,
`ORIGINI_PER_TIPO`/`MODULI_PERMESSO`) — stavolta l'ho reintrodotto io
stesso nonostante fosse un errore noto e documentato nel codice.

- Spostata in `src/lib/indiciXbrlCanonici.ts` (nuovo file, non-server),
  importata da `parametriSpazio.ts` invece di essere esportata da lì.
- **Aggiunta una verifica automatica permanente**
  (`scripts/check-use-server-exports.sh`, agganciata a `npm run
type-check`): controlla che nessun file `'use server'` esporti
  costanti/classi non-funzione. Non mi affiderò più a un controllo
  manuale fatto a mente prima di ogni consegna — ora fa parte della
  verifica standard ed è impossibile dimenticarlo.
- Nota tecnica per trasparenza: `next build` in locale non aveva segnalato
  l'errore (probabilmente perché nulla importava effettivamente quella
  costante, quindi il bundler non l'aveva mai analizzata a fondo) — è
  emerso solo a runtime in produzione. Per questo la verifica sopra è
  uno script dedicato, non un'attesa che `next build` lo scopra da solo.

## 0.23.1 — 2026-07-30 (stesso giorno, ventottesima consegna)

**Correzione: il salvataggio di Indici/Tab XBRL per azienda (e per spazio) poteva fallire in silenzio**

Segnalato: le selezioni in Aziende → [azienda] → Indici si modificavano a
schermo ma sparivano al ricaricamento. Non ho trovato un errore logico
nella lettura/scrittura, ma ho trovato — e corretto — due problemi reali:

- **L'interfaccia non verificava mai l'esito del salvataggio**: il toggle
  era "ottimistico" (cambiava a schermo subito) ma non controllava se il
  salvataggio sul server fosse davvero riuscito. Un eventuale errore
  spariva senza che l'utente lo vedesse, lasciando lo schermo con un
  valore mai davvero salvato. Corretto in tutti e 4 i punti che hanno
  questo pattern (Indici e Tab XBRL, sia per azienda che per spazio):
  ora un salvataggio fallito annulla il toggle e mostra il motivo.
- **Il salvataggio stesso reso più robusto**: sostituito l'`INSERT ...
ON CONFLICT` (che richiede un vincolo univoco esattamente combaciante)
  con un `UPDATE` seguito da `INSERT` solo se nessuna riga è stata
  aggiornata — non dipende più dal presupposto che il vincolo univoco
  della tabella sia esattamente quello atteso, più resistente a tabelle
  create da versioni precedenti del codice.

Se il problema si ripresenta dopo questa consegna, il messaggio d'errore
che ora comparirà a schermo dirà finalmente perché.

## 0.23.0 — 2026-07-30 (stesso giorno, ventisettesima consegna)

**Import XBRL reale nello Scenario (pezzo 2 di 5: Indici quantitativi collegati) — con una correzione architetturale necessaria**

Prima di collegare, ho trovato che il "Dizionario Indici" del superadmin
(da cui leggeva `ottieniIndiciSpazio`) non aveva alcuna chiave in comune
con i 9 indici che il motore XBRL calcola davvero (`src/lib/xbrl/indici.ts`:
C1-C5 CNDCEC + ROE/ROI/ROT-ATT/INC-DEB) — selezionarli o meno in Parametri
di Spazio non cambiava nulla di reale, perché nessun modulo di calcolo
leggeva quella tabella. Corretto alla radice: la lista ora è quella
realmente calcolata, cablata una sola volta. Il Dizionario Indici del
superadmin resta un modulo a sé, non più agganciato qui.

- **Caricamento reale**: nello Scenario (`/scenari/[id]/xbrl`), non più
  placeholder. Carica un file → analisi immediata → "Salva nello storico"
  solo se si vuole tenerlo (storico per azienda, condiviso tra tutti gli
  scenari di quell'azienda — i bilanci sono un fatto aziendale, non dello
  scenario che li ha caricati).
- **Filtrato per davvero per l'azienda**: le tab mostrate sono solo quelle
  confermate in Aziende → questa azienda → Configurazione XBRL; gli
  indici mostrati (nelle tab CNDCEC/Altri Indici e nell'Andamento Storico)
  sono solo quelli confermati in Aziende → questa azienda → Indici. Lo
  storico salvato resta sempre completo (tutti i 9 indici): è la
  visualizzazione a filtrare, non il dato conservato — se la
  configurazione cambia in futuro, non serve ricaricare i bilanci.
- Non toccata in questa consegna: la pagina "Indici" a sé stante dello
  Scenario (confronto con soglie e valore di liquidazione) — quella
  confluirà nella Relazione AI quali-quantitativa unificata (pezzo 4),
  per evitare di costruire ora una vista che quel pezzo dovrebbe poi
  rifare.

## 0.22.0 — 2026-07-30 (stesso giorno, ventiseiesima consegna)

**Anagrafica azienda estesa: sede legale, capitale sociale, rappresentante legale, REA, PEC, sedi secondarie**

Campi richiesti esplicitamente, più alcuni aggiunti di iniziativa perché
già visti come necessari nei documenti reali di riferimento (la
convocazione INPS/INAIL cita PEC e destinatari per esteso; il piano di
risanamento cita capitale sociale, REA, Amministratore Unico) — tutti
utili quando produrremo report e lettere formali.

- Nuovi campi in Azienda: indirizzo/città/provincia/CAP di sede legale,
  numero di sedi secondarie, forma giuridica, capitale sociale,
  rappresentante legale (nome + ruolo), numero REA, PEC.
- Tutti opzionali e aggiunti con lo stesso pattern auto-riparante delle
  altre colonne (`ADD COLUMN IF NOT EXISTS`): gli spazi già provisionati
  non richiedono alcuna migrazione manuale.
- Il form di creazione rapida in Aziende resta minimo (ragione sociale,
  CF, P.IVA, ATECO) — i nuovi campi si compilano nella tab Anagrafica
  della scheda di dettaglio, coerente con "crea in fretta, qualifica
  dopo".
- L'intestazione della scheda azienda mostra ora forma giuridica,
  rappresentante legale/ruolo e città quando presenti.

## 0.21.1 — 2026-07-30 (stesso giorno, venticinquesima consegna)

**Correzione: sidebar riordinata come indicato, e Azienda XBRL rifatto da capo (era sbagliato)**

Due correzioni dirette a un fraintendimento della consegna precedente, non
rifiniture:

- **Sidebar riordinata**: Dashboard → Parametri di Spazio → Utenti →
  Aziende → Scenari → Normativa CCII. Nessuna logica di visibilità
  toccata (un Operatore continua a vedere solo Dashboard e Scenari) — solo
  l'ordine, così che "spegnere" voci per un ruolo non richieda riscrivere
  la sidebar da zero.
- **Azienda: eliminato il doppio punto di accesso**. In Aziende c'era un
  pulsante "Apri" accanto alla matita di modifica inline: due modi diversi
  di modificare la stessa anagrafica. Rimossa la modifica inline; resta un
  solo ingresso per azienda verso la sua scheda di dettaglio, dove
  Anagrafica è una tab come le altre.
- **Azienda: rimosso il caricamento file XBRL** che avevo aggiunto lì —
  duplicava il caricamento che deve avvenire nello Scenario. Le tab
  "Configurazione XBRL" e "Indici" nella scheda azienda ora sono solo
  configurazione (nessun upload): quali tab XBRL (tra quelle attive per lo
  spazio) e quali indici (tra quelli attivi per lo spazio) si applicano a
  QUESTA azienda — utile perché aziende diverse nello stesso spazio (es.
  settori ATECO diversi in uno studio commercialista) possono avere
  bisogno di sottoinsiemi diversi. Due nuove tabelle tenant
  (`xbrl_tab_azienda`, `indici_azienda`) per questi override, entrambe un
  sottoinsieme di quanto abilitato a livello di spazio, mai un'estensione.
- La tabella `xbrl_storico_azienda` e le relative azioni (introdotte nella
  consegna precedente) restano nel codice: serviranno al caricamento vero
  e proprio quando costruiremo l'Import XBRL dentro lo Scenario (che è
  aziendale) — quel caricamento alimenterà solo le tab e gli indici
  confermati qui per l'azienda di quello scenario.

## 0.21.0 — 2026-07-30 (stesso giorno, ventiquattresima consegna)

**Import XBRL attivato a livello di Azienda (pezzo 1 di 5 del piano concordato: XBRL Azienda → Indici → Sidebar → Relazione AI unificata → Specchio proposta)**

Prima l'Import XBRL viveva solo come placeholder ("PRESTO") dentro lo
Scenario, e "Aziende" era solo anagrafica flat senza pagina di dettaglio.
Costruito quanto serviva per renderlo reale, riusando l'UNICO motore di
parsing della piattaforma (`src/lib/xbrl`, stesso usato dal modulo
superadmin) — non ricreato da zero.

- **Pagina di dettaglio Azienda** (`/aziende/[aziendaId]`), con due tab:
  Anagrafica (stesso form già in Aziende, ora anche nel dettaglio) e
  **Import XBRL**. Un pulsante "Apri" per ogni azienda in elenco porta qui.
- **Storico XBRL per azienda**: nuova tabella tenant `xbrl_storico_azienda`
  (isolata per spazio) — deliberatamente **non** la tabella globale
  `public.analisi_xbrl_storico` usata dal solo superadmin, che avrebbe
  rotto l'isolamento multi-tenant su cui è costruita tutta la piattaforma.
  Carica un file → analisi immediata (senza salvare) → "Salva nello
  storico" solo se si vuole tenerlo. Un salvataggio per lo stesso anno
  sovrascrive il precedente, non lo duplica.
- **Tab XBRL personalizzabili per spazio**: in Parametri di Spazio, nuova
  sezione "Tab XBRL attive" (Indici CNDCEC / Altri Indici / Situazione
  Debitoria / Andamento Storico), con checkbox come per gli Indici. Non
  tutte servono a ogni studio — quelle disattivate non compaiono
  nell'Import XBRL delle aziende di quello spazio.
- **Andamento Storico**: riusa `calcolaTrend` (stesso motore del
  superadmin) per confrontare i bilanci salvati nel tempo.
- Rimandata volutamente da questo giro: la tab "Parificazione Tag" (agisce
  su una tabella globale condivisa tra spazi — va bene tenerla lì finché
  non serve altrove) e l'esportazione PDF/Excel del singolo bilancio.

**Prossimo pezzo (2 di 5)**: Indici quantitativi collegati a questo
storico, per alimentare la Relazione AI quali-quantitativa unificata.

## 0.20.1 — 2026-07-29 (stesso giorno, ventitreesima consegna)

**Correzione del criterio di ricevibilità: confronto col valore di liquidazione, non solo % minima fissa**

Spunto da un caso reale (Composizione Negoziata Athena Pubblicità S.r.l.):
la documentazione allegata alla convocazione INPS/INAIL include esplicitamente
una relazione "sulla convenienza della soluzione proposta rispetto
all'alternativa liquidatoria" — è quello il vero test di ricevibilità
ex CCII, non una soglia percentuale fissa per ente.

- Nuovo campo **valore di liquidazione stimato** (€) per categoria di
  creditore in Parametri di Spazio, accanto alla % minima già esistente.
  Facoltativo: se non impostato, il comportamento resta quello di prima
  (solo % minima).
- **Verifica di ricevibilità aggiornata**: se per una categoria è stato
  stimato un valore di liquidazione, il test principale diventa "l'importo
  offerto (importo dovuto × % offerta) è almeno pari a quel valore?" — la
  % minima resta un pavimento aggiuntivo solo se impostata sopra zero.
  La motivazione mostrata (e quella letta dalla relazione AI) riporta
  quale criterio non è stato soddisfatto, in euro.
- Non toccati in questa consegna (rimandati): categorie di creditore per
  rango legale (chirografario/privilegiato/fiscale-previdenziale) al posto
  del singolo ente, ed entità "Comunicazione" separata dalla proposta.

## 0.20.0 — 2026-07-29 (stesso giorno, ventiduesima consegna)

**Login Operatori/Consultatori + permessi granulari per modulo e per azienda + sidebar filtrata davvero (non solo "spenta")**

Come discusso: né un menu che nasconde voci mentre il server lascia comunque passare, né una sidebar ricostruita da zero per ogni ruolo. Un'unica fonte di permessi (`permessi_utente` + `utenti_aziende`), letta sia dalla sidebar sia dal controllo d'accesso reale di ogni pagina.

- **Login per Operatori/Consultatori**: stesso principio già usato per l'Admin di Spazio (indice email→schema, `utente_spazio_index`, auto-riparazione se l'indice non è aggiornato). Password sempre temporanea fino al primo cambio, stesso obbligo già in vigore per l'Admin.
- **Permessi per modulo** (Scenari/Check List/Indici/XBRL/Report): Nessun Accesso / Sola Lettura / Lettura e Scrittura, editabili dall'Admin di Spazio direttamente nella scheda di ogni utente (pannello "Permessi"). Default alla creazione: moduli di analisi aperti, gestione dello spazio sempre negata.
- **Sidebar filtrata per davvero**: un Operatore non vede mai Aziende/Utenti/Parametri di Spazio (riservati all'Admin), e vede Scenari solo se ha un permesso diverso da "Nessuno". Le pagine sotto-scenario (Check List/Report) sono anch'esse protette lato server, non solo nascoste dal menu — un tentativo di accesso diretto via URL viene respinto comunque.
- **Aziende limitate**: un Operatore vede in "Scenari" solo le aziende a cui l'Admin lo ha associato, non tutte quelle dello spazio.
- **Corretto un terzo errore dello stesso tipo** delle volte scorse (una costante esportata per sbaglio da un file `'use server'`, questa volta `MODULI_PERMESSO`): intercettato e spostato in `src/lib/moduliPermesso.ts` prima ancora di eseguire il type-check, non dopo.

## 0.19.0 — 2026-07-29 (stesso giorno, ventunesima consegna)

**Pezzo 3 di 3: il ciclo Check List → limiti → proposta → giudizio è chiuso end-to-end**

Costruito per intero, non ridotto: form di acquisizione della proposta,
verifica automatica di ricevibilità, relazione finale con supporto AI.

- **Acquisizione proposta**: nella tab Report di ogni scenario, una riga
  per categoria di creditore (importo dovuto, % offerta, modalità unica
  soluzione/rateale, numero rate). Le categorie già configurate in
  Parametri di Spazio compaiono come suggerimento, ma si può scriverne
  anche una nuova al volo.
- **Verifica di ricevibilità automatica**: ogni riga viene confrontata con
  i limiti configurati per quella categoria (fallback su "Generale" se non
  c'è un limite specifico) — % minima, modalità ammesse. Esito per riga e
  complessivo (ricevibile solo se lo sono tutte le righe), con motivazione
  visibile passando sopra il badge.
- **Relazione finale con supporto AI** (Claude, stesso motore già
  collaudato per l'analisi XBRL): legge insieme il quadro qualitativo
  della Check List (criticità strutturali aperte incluse) e l'esito di
  ricevibilità, e redige una relazione in 4 sezioni (sintesi esecutiva,
  verifica per creditore, quadro Check List, raccomandazioni). **Dichiara
  esplicitamente in apertura** che Indici e XBRL non sono ancora integrati
  in questa lettura — non finge di leggere dati che non ha.

Con questo pezzo il ciclo pensato all'origine (Check List + limiti +
proposta + giudizio) è dimostrabile per intero, in attesa di agganciare
Indici e XBRL quando quei moduli saranno pronti.

## 0.18.0 — 2026-07-29 (stesso giorno, ventesima consegna)

**Parametri di Spazio (pezzo 2 di 3), con un taglio deliberatamente operativo per arrivare a un beta dimostrabile in tempi ragionevoli**

Scelta esplicita: la configurazione Check List per singola azienda (che
avevo annotato come parte di questo pezzo) è rimandata — è un
affinamento, non un blocco per iniziare a confrontarsi con INPS,
commercialisti e avvocati. Costruito invece ciò che serve davvero per il
prossimo passo (il form della proposta):

- **Selezione Indici**: quali indici del dizionario master (gestito dal
  superadmin) usare in questo spazio specifico — un sottoinsieme, non
  nuovi indici. Se un indice non ha una scelta esplicita, resta abilitato
  di default.
- **Limiti di ricevibilità della proposta**: per categoria di creditore
  (INPS, Agenzia Entrate, Banche, Fornitori, più "Generale" come
  fallback), una % minima di saldo del debito, se ammessa l'unica
  soluzione, se ammessa la rateizzazione. Precompilati con valori di
  partenza ragionevoli (es. INPS 100%), modificabili subito. È la base su
  cui si aggancerà il controllo automatico di ricevibilità nel prossimo
  pezzo (il form della proposta).
- Parametri di sistema mostrati in sola lettura per riferimento (l'override
  per singolo spazio è anch'esso rimandato).
- Nuova voce "Parametri di Spazio" in sidebar.

**Prossimo pezzo (3 di 3)**: il form strutturato per acquisire la
proposta (per categoria di creditore: importo, % offerta, modalità),
agganciato allo Scenario, con verifica automatica contro questi limiti e
relazione finale con supporto AI.

## 0.17.0 — 2026-07-29 (stesso giorno, diciannovesima consegna)

**"Scenari" diventa una voce propria in sidebar (pezzo 1 di 3: Scenari → Parametri di Spazio → Form proposta)**

Prima Check List aveva il proprio selettore azienda/scenario incorporato:
sbagliato in prospettiva, perché Indici/XBRL/Report avrebbero dovuto
duplicarlo ciascuno per conto proprio. Ristrutturato: lo scenario si
sceglie/crea una volta sola, e da lì si entra nelle sue analisi.

- Nuova voce "Scenari" in sidebar (sostituisce "Check List" come voce di
  primo livello). Pagina `/spazio/[codice]/scenari`: seleziona azienda →
  elenco/creazione scenari di quell'azienda.
- Entrando in uno scenario (`/spazio/[codice]/scenari/[scenarioId]`): un
  layout con intestazione (nome, proposta, stato) e sotto-navigazione verso
  Check List (reale), Indici/XBRL/Report (placeholder onesti, non ancora
  costruiti).
- **Rimossi** la vecchia rotta `/spazio/[codice]/checklist` e il vecchio
  componente `ChecklistManager.tsx` (con selettore incorporato): sostituiti
  da `ScenariManager.tsx` (selezione/creazione) e `ChecklistScenario.tsx`
  (solo compilazione, riceve lo scenario già scelto) — non sono rimasti
  entrambi in parallelo.
- Dashboard di Spazio aggiornata: la card "Check List in corso" (che diceva
  ancora "modulo non costruito", ormai falso) è diventata "Scenari", con
  conteggio reale su tutte le aziende.
- **Corretto un secondo errore dello stesso tipo già visto** (una costante,
  `ORIGINI_PER_TIPO`, esportata per errore da un file `'use server'`):
  spostata in `src/lib/origineProposta.ts`, non-server, stesso principio
  già applicato a `RUOLI_ADMIN_SPAZIO`.

**Prossimo pezzo (2 di 3)**: "Parametri di Spazio" — parametri di sistema
ereditati, selezione degli indici da usare, configurazione Check List per
azienda, e i nuovi limiti di ricevibilità della proposta (% minima di
saldo del debito).

## 0.16.2 — 2026-07-29 (stesso giorno, diciottesima consegna)

**Lo stesso fix di 0.16.1, esteso a scenari e risposte**

Il fix precedente (timeout esplicito di 15 secondi) copriva solo il
caricamento iniziale delle aziende. Il caricamento degli scenari (dopo
aver scelto un'azienda) e delle risposte alla Check List (dopo aver scelto
uno scenario) non avevano la stessa protezione: se una di quelle due
chiamate resta sospesa, ora mostra un errore leggibile entro 15 secondi
invece di restare bloccata — con un feedback visivo dedicato
("Caricamento scenari...") sotto il menu a tendina.

## 0.16.1 — 2026-07-29 (stesso giorno, diciassettesima consegna)

**Fix: "Caricamento..." infinito nella Check List**

Il blocco che carica le aziende aveva già try/catch/finally corretti, ma
questo non protegge da un caso specifico: una chiamata che non risponde
affatto (connessione al database in coda o simile) non genera né un
successo né un errore — resta sospesa, e nessun try/catch la intercetta.
Aggiunto un timeout esplicito (15 secondi) su entrambe le chiamate di
caricamento iniziale: oltre quel limite, viene mostrato un errore reale
invece di un caricamento infinito.

## 0.16.0 — 2026-07-29 (stesso giorno, sedicesima consegna)

**Lo Scenario nasce dalla proposta (Ricevuta o Da Definire), non più da un nome libero**

Confermato con l'utente: creare uno Scenario significa dichiarare fin da
subito se la proposta che lo determina è Ricevuta (da un Ente o dal
Tribunale) o Da Definire (dallo studio, da un professionista,
dall'azienda) — è l'input che scatena l'intero ciclo di verifica
(Check List, e in futuro XBRL/Indici/Test Pratico/Cram Down).

- Tabella `scenari`: aggiunti `tipo_proposta` e `origine_proposta`, con
  vincolo applicativo (l'origine deve appartenere al tipo scelto).
- Form di creazione scenario in Check List aggiornato: tipo proposta →
  origine (aggiornata dinamicamente in base al tipo) → nome → crea. Il
  menu di selezione scenario mostra tipo e origine accanto al nome.

**Fix operativi (nota 1 del messaggio precedente):**

- Corretto un bug reale in "Configurazione Check List": le combo dei pesi
  (e tutti gli input numerici della pagina) non avevano un colore di
  testo/sfondo esplicito — su alcune configurazioni risultavano bianco su
  bianco, illeggibili.
- Aggiunta una legenda in popup ("Come funziona") che spiega cosa
  significano i tre livelli di peso e come si calcola il quadro
  qualitativo finale.

**Annotato per i prossimi step, non ancora costruito**: la scelta di dove
posizionare la sintesi AI (spostarla alla fine del ciclo di verifica), la
possibilità per l'Admin di Spazio di attivare/disattivare singole tab
dell'analisi XBRL a seconda di tipo spazio/azienda (inclusa una tab
dedicata al caricamento dei valori correnti, non solo storici), e un
mini-agente AI per generare la carta intestata dal logo dell'azienda.

## 0.15.0 — 2026-07-29 (stesso giorno, quindicesima consegna)

**Governo del superadmin sui pesi della Check List**

I pesi assegnati alle ~50 domande (0.14.0) sono una scelta di merito, non
un dato normativo, e prima potevano essere cambiati solo modificando
codice e rifacendo un deploy — inaccettabile per un aggiustamento che un
commercialista dovrebbe poter fare da solo. Coerente con il modello già
stabilito ("parametri di base governati dal superadmin, ereditati dagli
spazi"):

- Nuova voce in sidebar "Configurazione Check List" (subito dopo
  Dizionario Indici): per ogni domanda, un menu per cambiarne il peso
  (Strutturale/Rilevante/Documentale), con indicazione visiva di quali
  sono state personalizzate rispetto al default e un pulsante per
  ripristinarlo.
- Anche i tre valori numerici dei pesi e le due soglie di sintesi
  ("Solido"/"Da rafforzare") sono ora configurabili dalla stessa pagina.
- Le tabelle di override vivono nello schema `public` (non per-tenant):
  è un parametro di base valido per tutti gli spazi, non specifico di uno
  spazio — auto-inizializzate al primo utilizzo, stesso principio già
  usato ovunque.
- La Check List di ogni spazio ora legge questa configurazione effettiva
  invece della costante statica nel codice: un cambio di peso fatto dal
  superadmin si riflette subito in tutti gli spazi, senza deploy.

## 0.14.0 — 2026-07-29 (stesso giorno, quattordicesima consegna)

**Tab per sezione, peso su ogni domanda, quadro qualitativo con soglie (Modello B)**

- Check List divisa in tab per sezione (una alla volta), non più tutta su
  una pagina lunga — ciascuna con contatore di completamento.
- Assegnato un peso a tutte le ~50 domande: STRUTTURALE (3) / RILEVANTE (2)
  / DOCUMENTALE (1) — scelta di merito fatta in base alla logica del testo
  ministeriale, da rivedere con un professionista prima di un uso reale
  verso terzi.
- Quadro qualitativo pesato: percentuale di criticità (peso dei "No" sul
  peso totale delle domande già risposte), con etichetta e soglie
  (solido / da rafforzare / criticità rilevanti), calcolato per sezione e
  complessivo. Elenco dedicato delle criticità strutturali ancora aperte.
- **Consolidamento**: trovato un modulo `scoring.ts` già scritto e testato
  a parte (4 test, ora 19 in totale) che faceva lo stesso calcolo in modo
  più completo del mio primo tentativo interno al componente — sostituito
  il mio calcolo con quello, invece di lasciare due implementazioni
  parallele dello stesso punteggio.

## 0.13.0 — 2026-07-29 (stesso giorno, tredicesima consegna)

**Riformulata la cornice normativa, e primo modulo del "cuore" del prodotto: Scenario + Check List ministeriale**

Prima di continuare a costruire funzionalità, verificato con fonti ufficiali: l'art. 13 comma 2 CCII (i "5 indici CNDCEC" su cui si basa la Tab 1 dell'Analisi XBRL) è stato abrogato dal D.Lgs. 83/2022, e quegli indici non sono mai stati approvati ufficialmente. Il quadro oggi in vigore (artt. 5-bis, 13, 17 CCII, come modificati dal D.Lgs. 136/2024) è la composizione negoziata, con due strumenti ufficiali aggiornati dal decreto dirigenziale del Ministero della Giustizia del 23 aprile 2026: il Test Pratico (prognosi di sostenibilità del debito) e la Check List (guida alla redazione del piano di risanamento, 8 sezioni).

- **Scenario**: nuova entità centrale, introdotta come guscio leggero. Un'azienda può avere N scenari nel tempo (id, nome, stato bozza/in corso/completato/archiviato). Check List, Test Pratico, Indici, XBRL e Cram Down si aggancieranno tutti qui, non più direttamente all'Azienda.
- **Check List Ministeriale**: costruita sulla struttura ufficiale reale (Sezione II del decreto 23/4/2026) — 7 sezioni, ~50 domande con risposta Sì/No e indicazione operativa in caso di "No", non un elenco generico. Selezione azienda → scenario → compilazione interattiva, salvataggio automatico per singola risposta.
- La sidebar "Check List" passa da "presto" a "pronta".
- **Non ancora fatto, di proposito**: il Test Pratico (prossimo modulo, formula già nota e pronta per essere implementata) e la riformulazione delle diciture "Indici CNDCEC" nella Tab XBRL esistente (da fare quando arriviamo lì).

## 0.12.0 — 2026-07-29 (stesso giorno, dodicesima consegna)

**Gestione Utenti collegati alle Aziende + password sempre temporanea fino alla scelta dell'utente**

- **Utenti dello Spazio** (Operativo/Consultatore): creazione, modifica,
  disabilitazione/riattivazione, rigenerazione password. Ogni utente è
  associato a una o più aziende (tabella `utenti_aziende`, N:N) — non può
  operare su aziende a cui non è associato. Auto-provisionata per i nuovi
  spazi, auto-riparata per quelli esistenti, stesso principio già usato
  altrove. La sidebar "Utenti" passa da "parziale" a "pronta".
- **Cambio password obbligatorio al primo accesso**: sia la password
  assegnata alla creazione dell'Admin di Spazio, sia quella rigenerata,
  sono ora sempre temporanee — il layout dello spazio reindirizza
  automaticamente a `/cambio-password/[codice]` finché l'Admin non ne
  imposta una propria (pagina separata, senza sidebar, per non permettere
  di aggirare il passaggio navigando altrove).
- Aggiunta una colonna `email` a `sessioni`, necessaria per sapere _quale_
  admin ha fatto login (prima si sapeva solo lo spazio, non la persona) —
  serve a collegare la sessione al record giusto in `admin_workspace` per
  applicare il cambio password.
- Utenti Operativi/Consultatori non hanno ancora un proprio login reale
  (solo l'Admin di Spazio ce l'ha): prossimo passo naturale, lo schema è
  già pronto a riceverlo (stessa struttura password_hash/password_temporanea).

## 0.11.0 — 2026-07-29 (stesso giorno, undicesima consegna)

**Bug di confine di sicurezza: il pannello spazio mostrava la sidebar del superadmin**

Segnalato da uno screenshot con due sidebar visibili insieme. Causa: il
pannello dello spazio viveva sotto `/superadmin/workspace/[codice]/*`, e
quel percorso eredita automaticamente il layout `/superadmin/layout.tsx`
— che mostra la Sidebar del superadmin (Licenze Commerciali, Spazi di
Lavoro, ecc.) per **qualunque** ruolo autenticato, incluso un vero Admin
di Spazio. Non solo un problema estetico: un vero Admin di Spazio che
avesse fatto login avrebbe visto gli strumenti di gestione del
superadmin, a cui non deve avere accesso.

- L'intero pannello spostato da `/superadmin/workspace/[codice]/*` a
  `/spazio/[codice]/*`, un albero di rotte indipendente, senza alcuna
  relazione con il layout o la Sidebar del superadmin.
- Aggiornati tutti i riferimenti al vecchio percorso (login, Manutenzione
  Spazi, Spazi di Lavoro, sidebar interna del pannello).
- Il controllo d'accesso (`ottieniContestoAccessoSpazio`, già unificato
  per salvagente e Admin di Spazio reale) resta l'unico punto di verifica,
  ora nel posto giusto.

## 0.10.1 — 2026-07-29 (stesso giorno, decima consegna)

**La rigenerazione password non era sparita: era nascosta da un'etichetta ingannevole**

Nella ristrutturazione in dashboard+sidebar (0.10.0), la lista Admin di
Spazio con "Rigenera Password" (costruita in 0.9.2) è finita nella sezione
"Utenti" — ma la sidebar la marcava "Presto" identica alle sezioni
davvero vuote, quindi invisibile all'occhio anche se cliccabile.

- La sidebar ora distingue tre stati: **pronta** (Dashboard, Aziende),
  **parziale** (Utenti — contiene già l'Admin di Spazio reale, manca solo
  la gestione di Operatori/Consultatori), **presto** (il resto, davvero
  vuoto). Solo "presto" è mostrato in grigio spento.
- Le card "Aziende Attive" e "Utenti / Admin" nella Dashboard sono ora
  collegamenti diretti alle rispettive sezioni.

## 0.10.0 — 2026-07-29 (stesso giorno, nona consegna)

**Dashboard di Spazio, sidebar e gestione Aziende — basati sui due documenti di specifica allegati**

Letti integralmente "riscrittura_completa.docx" e "ANALISI_FUNZIONALE_E_TECNICA_DETTAGLIATA.docx" (v2.0). Confermato con l'utente: il concetto di "Scenario" (un'azienda può avere N scenari nel tempo, ognuno un ciclo di analisi completo) resta centrale e verrà agganciato sopra le Aziende quando costruiremo Check List/Indici/Report.

- **Tabella `aziende`** per ogni spazio (ragione sociale, CF, P.IVA, ATECO, logo — quest'ultimo rimandato), auto-provisionata per i nuovi spazi e auto-riparata per quelli già esistenti, stesso principio già usato per `admin_spazio_index`.
- **Sidebar del Pannello Spazio**: rispecchia le funzioni dell'Admin di Spazio dall'analisi funzionale (Dashboard, Aziende, Utenti, Check List, Indici, Import XBRL, Report, Normativa CCII). Solo Dashboard e Aziende sono costruite per davvero; le altre sono in navigazione con etichetta "Presto" e una pagina placeholder onesta che elenca cosa conterranno — non fingono di essere pronte.
- **Dashboard di Spazio**: cruscotto con aziende attive e admin/utenti (dati reali), check list e report a zero onesto (moduli non ancora costruiti, non un errore di conteggio).
- **Gestione Aziende**: creazione, modifica, disabilitazione/riattivazione (soft, non cancellazione — le aziende dovranno restare collegate a scenari futuri anche se non più operative).
- **Corretto un buco reale**: un Admin di Spazio che faceva login veniva rediretto su `/superadmin/Spazi` (il form di creazione spazio del superadmin!). Ora atterra sul proprio Pannello Spazio.
- **Unificato l'accesso al pannello**: prima il superadmin (salvagente) e un vero Admin di Spazio autenticato avrebbero avuto bisogno di due controlli diversi, con il rischio di collisione multi-scheda già segnalato in una versione precedente. Ora una sola funzione (`ottieniContestoAccessoSpazio`) riconosce entrambi i casi e li serve dallo stesso layout, con un banner diverso per ciascuno.
- Individuate (non toccate, fuori scope) alcune pagine orfane pre-esistenti dal codice originale (`/superadmin/CramDown`, `/superadmin/Rabc`, `/wizard-setup`, `/setup-licenza`, `/ccii-dashboard`): compilano ma non sono collegate alla sidebar attuale — candidate per un futuro giro di pulizia.

## 0.9.2 — 2026-07-29 (stesso giorno, ottava consegna)

**Aggiunta la rigenerazione password: prima non esisteva alcun modo di recuperarla se persa**

La password temporanea di un Admin di Spazio viene mostrata una sola volta
alla creazione. Se si perde — o se l'admin è stato creato prima che questo
meccanismo esistesse, come nel caso appena verificato — prima non c'era
alcun modo di recuperarla o generarne una nuova: da qui il "Credenziali non
valide" persistente, non un bug di login ma una password realmente
sconosciuta.

- Nuovo pulsante "Rigenera Password" nel Pannello Spazio, per ogni admin
  elencato. Genera una nuova password temporanea, mostrata una sola volta
  (con conferma esplicita prima di invalidare quella attuale).
- **Correzione di un mio errore**: nella stessa modifica avevo cancellato
  per sbaglio una riga di codice (l'apertura dell'interfaccia
  `AdminSpazio`), che il type-check ha segnalato subito prima che finisse
  nello zip — controllato e corretto prima della consegna, non dopo.

## 0.9.1 — 2026-07-29 (stesso giorno, settima consegna)

**Confermato con query dirette: l'admin esisteva davvero, mancava solo l'indice per gli spazi creati prima di 0.8.0**

Verificato insieme sul database: 3 schemi tenant esistenti
(`tenant_wp_2026_001`, `tenant_wp_2026_002`, `tenant_spazioprova_2026_001`),
tutti creati prima che `admin_spazio_index` esistesse — quindi nessuno dei
loro admin era indicizzato, login bloccato anche con il fix di 0.8.0.

- Script SQL di recupero fornito in chat per sbloccare subito i 3 spazi
  esistenti, senza aspettare un deploy.
- **Auto-riparazione permanente nel codice**: se un'email non è
  nell'indice, `eseguiAutenticazione` ora scandisce tutti gli schemi
  `tenant_%` esistenti, e se trova l'admin lì, ripara l'indice al volo.
  D'ora in poi, nessuno spazio "vecchio" (creato prima di una futura
  modifica a questo meccanismo) potrà mai più bloccare un login per questo
  motivo — si ripara da solo al primo tentativo.

## 0.9.0 — 2026-07-29 (stesso giorno, sesta consegna)

**Il pannello salvagente ora mostra dati reali, non un messaggio di conferma**

Richiesta legittima: non fidarsi a parole se un admin "esiste davvero" nel
database, poterlo verificare a schermo. Il "Pannello Spazio" (raggiunto
entrando come salvagente) ora legge per davvero lo schema isolato dello
spazio e mostra gli Admin di Spazio effettivamente presenti — se sono
zero, lo dice esplicitamente invece di un messaggio generico di conferma.

- Nuova funzione `ottieniAdminSpazio`: legge `admin_workspace` dallo schema
  del tenant (non più `public`), restituendo nome/cognome/email/cellulare
  (mai gli hash delle password).
- Il pannello mostra questi dati, o un avviso esplicito se non trova
  nessun admin — la stessa pagina è ora uno strumento di verifica, non solo
  una schermata di ingresso.
- Aggiunte query di diagnosi dirette (in chat, non nel codice) per
  controllare a mano su Railway se una riga esiste davvero, senza dover
  aspettare un nuovo deploy per saperlo.

## 0.8.0 — 2026-07-29 (stesso giorno, quinta consegna)

**Login dell'Admin di Spazio: non cercava mai nello schema giusto**

L'Admin di Spazio veniva creato correttamente nello schema isolato del
proprio spazio (`tenant_xxx`), ma il login cercava sempre e solo nello
schema `public` — che non ha mai avuto senso per un admin legato a uno
spazio specifico ("relation admin_workspace does not exist": quello
schema non è mai stato popolato per davvero).

- Nuova tabella `admin_spazio_index` (email → schema, spazio, codice):
  popolata automaticamente da `creaSpazioAction` subito dopo aver creato
  l'admin nel suo schema.
- `eseguiAutenticazione` ora cerca prima in questo indice per sapere in
  quale schema verificare le credenziali, invece di guardare solo
  `public`.
- La password temporanea generata alla creazione era già mostrata
  correttamente (verificato nel codice): se non l'hai vista, ricontrolla
  alla prossima creazione — viene mostrata una sola volta.

## 0.7.0 — 2026-07-29 (stesso giorno, quarta consegna)

**Creazione dello spazio confermata funzionante end-to-end** (licenza commerciale → spazio → schema isolato → Admin di Spazio → salvagente), come da screenshot di conferma.

- Nuova voce in sidebar "Manutenzione Spazi": pagina dedicata solo
  all'elenco degli spazi esistenti e all'ingresso come salvagente, separata
  dalla pagina di creazione per non farla scorrere troppo.
- "Spazi di Lavoro" ora contiene solo il form di creazione, con un rimando
  a Manutenzione Spazi dopo ogni creazione riuscita.
- L'ingresso in uno spazio (sia dalla combo di login sia da Manutenzione
  Spazi) apre ora in una nuova scheda del browser, così il superadmin non
  perde la propria pagina di partenza e può tenere aperti più spazi in
  schede separate.
- Annotato (non ancora implementato): il modello per cui l'Admin di Spazio
  vede solo il proprio spazio ma può gestire più aziende al suo interno,
  con utenti creati nella stessa funzione di creazione azienda, entro un
  limite di licenza complessivo di spazio (non per singola azienda) — base
  per il prossimo pannello operativo da costruire.
- Segnalata (non ancora corretta) una fragilità nota: il contesto "in quale
  spazio sto operando" oggi vive in un cookie condiviso dal browser, che
  non distingue bene tra più schede aperte su spazi diversi
  contemporaneamente — da risolvere leggendo lo spazio dal codice nell'URL
  quando costruiremo il vero pannello operativo.

## 0.6.2 — 2026-07-29 (stesso giorno, terza consegna)

**La causa reale, finalmente visibile grazie al fix di 0.6.1**

Con gli errori non più mascherati, è comparso il messaggio vero: `column
"licenza_commerciale_id" does not exist`. Causa: `ensureTables.ts` eseguiva
tutte le istruzioni di creazione/modifica come UN UNICO blocco
multi-istruzione. Postgres avvolge un blocco così in una transazione
implicita — se una sola istruzione a metà fallisce, vengono annullate
anche quelle precedenti già riuscite nello stesso blocco. Nello specifico:
la `CREATE INDEX` su `licenza_commerciale_id` veniva eseguita PRIMA
dell'`ALTER TABLE` che aggiunge quella colonna; su una tabella
`licenze_spazio` preesistente (creata da una versione precedente di questo
progetto, senza quella colonna), l'indice falliva subito e si portava
dietro l'annullamento di tutto il resto.

- Ogni istruzione DDL in `ensureTables.ts` è ora una query separata,
  eseguita in sequenza nell'ordine di dipendenza corretto (colonna prima,
  indice che la usa dopo) — un fallimento su una non annulla più le altre.

## 0.6.1 — 2026-07-29 (stesso giorno, consegna successiva)

**Bonifica sistemica: lo stesso problema di 0.6.0 c'era in altri 8 punti**

Dopo la correzione in 0.6.0, la creazione di uno spazio falliva ancora con
lo stesso messaggio mascherato: `contaSpaziPerLicenza` non aveva alcun
try/catch, e la chiamata era fuori da qualunque blocco protetto dentro
`creaSpazioAction`. Invece di correggere punto per punto ad ogni nuovo
report, ho passato in rassegna **tutte** le server action di spazi.ts,
licenze.ts e auth.ts:

- `creaSpazioAction`: un solo try/catch avvolge ora l'intera funzione (non
  solo la parte finale della transazione) — nessuna chiamata intermedia può
  più uscire come throw non gestito.
- `contaSpaziPerLicenza`, `creaLicenzaCommercialeAction`,
  `rigeneraChiaveLicenza`, `salvaParametriLicenza`, `salvaAnagraficaLicenza`,
  `sospendiLicenzaAction`, `riattivaLicenzaAction`, `cessaLicenzaAction`,
  `entraComeSalvagenteAction`, `eseguiLogout`: convertite tutte allo stesso
  pattern "restituisci l'esito, non lanciarlo mai".
- Aggiornati tutti i punti in `ModuloLicenza.tsx` che leggevano i vecchi
  valori di ritorno (booleani diretti, stringhe, oggetti Licenza) per usare
  la nuova forma `{ success, dato?, error? }`.

## 0.6.0 — 2026-07-29

**Correzione critica: gli errori delle Server Action non arrivavano mai a schermo**

Next.js maschera in produzione il messaggio di QUALSIASI errore lanciato
(`throw`) da una Server Action, sostituendolo con un testo generico ("An
error occurred in the Server Components render..."), a prescindere da
try/catch interni alla funzione. Le funzioni che leggono spazi e licenze
lanciavano l'errore invece di restituirlo: risultato, l'utente vedeva
sempre il messaggio mascherato, mai la causa reale.

- `ottieniSpaziAction`, `elencaLicenzeCommerciali`, `getLicenzaPerId`: non
  lanciano più eccezioni, restituiscono `{ success, dato, error? }`. Tutte
  le pagine che le chiamano sono state aggiornate di conseguenza.
- Aggiunta questa pagina di changelog, come richiesto.

## 0.5.0 — 2026-07-29 (stesso giorno, consegna precedente)

- Corretta una corsa concorrente: la pagina Spazi lanciava in parallelo la
  lettura di spazi e licenze, entrambe le quali potevano innescare la
  stessa auto-inizializzazione delle tabelle nello stesso istante. Ora sono
  sequenziali; `ensureTables.ts` ignora inoltre gli errori Postgres di tipo
  "esiste già" (`42P07`, `42701`, `42710`, `23505`) invece di farli
  propagare.
- Login del superadmin: dopo la password, una combo chiede "dove vuoi
  operare" (la propria dashboard o uno spazio specifico da ispezionare). In
  assenza di spazi provisionati, la combo mostra solo la dashboard.

## 0.4.0

- Stato commerciale della licenza: ATTIVA / SOSPESA / CESSATA, indipendente
  dalla scadenza naturale, con pulsanti dedicati nella schermata licenza.
- Codici "parlanti": il codice spazio incorpora la descrizione (es.
  `STUDIOROSSI-2026-001`), la chiave di licenza commerciale incorpora la
  ragione sociale (es. `CCII-STUDIOROSSI-A3F9`). Pulsanti di copia rapida
  ovunque questi codici compaiono.
- Auto-inizializzazione delle tabelle di sistema (spazi, licenze_spazio,
  licenze): non serve più eseguire manualmente gli script SQL prima di
  usare queste funzioni, si creano da sole al primo utilizzo.
- Sidebar riordinata: Parametri di Sistema → Dizionario Indici → Analisi
  XBRL → Licenze Commerciali → Spazi di Lavoro (l'ambiente di base viene
  prima delle licenze, che vengono prima degli spazi).
- Aggiunto il ruolo "Responsabile IT" tra i ruoli assegnabili all'Admin di
  Spazio.

## 0.3.0

- Licenza commerciale trasformata da riga singola globale a entità
  multipla: `/superadmin/Licenze` è ora un elenco con creazione e modifica,
  non più un singolo record forzato.
- Creazione di uno Spazio di Lavoro ora collega una licenza operativa a una
  licenza commerciale esistente (selezionata da un elenco, non più una
  chiave libera), verifica la capienza (`max_spazi`), e crea
  contestualmente l'Admin di Spazio (nome, cognome, email, ruolo,
  cellulare) con password temporanea generata e mostrata una sola volta.

## 0.2.0

- Provisioning dello schema Postgres isolato per ogni spazio, scomposto in
  funzioni separate (schema da solo, poi admin, poi dati master) invece di
  un'unica funzione monolitica.
- Modalità "salvagente": il superadmin può entrare in qualunque spazio
  provisionato senza sostituire la propria sessione di autenticazione.

## 0.1.0

- Prima versione funzionante di creazione Spazi di Lavoro (senza ancora
  licenza commerciale collegata, senza provisioning schema, senza Admin di
  Spazio contestuale).
