# Piano di sviluppo a punti numerati

_Deciso il 4 dicembre 2026 · versione 1 · ramo di lavoro `sviluppo/sessione-1` · base `main` = 0.257.19_

_Riscritto il 27 dicembre 2026 in due sezioni nette: **percorso redigente** (§4) e **percorso ricevente** (§5). Punti, ore, stati, versioni, commit e punto 22 restano invariati. Il **cronoprogramma** è nella sezione 6._

Questo file è la **specifica unica** del lavoro concordato. Ogni punto è una consegna: si apre
una chat, si scrive «sviluppa il punto N» e non serve spiegare altro.

- **Riferimento del prodotto**: `CLAUDE.md` (comandi, architettura, autorizzazione, versioni).
- **Da dove vengono i punti**: l'analisi dei focus dei benchmark (P1…P10 Presolvia, L1…L7
  Lexdebita, D1…D6 Lidia, G1…G4 gestionali). Le sigle si usano solo nel campo «Focus».
- **Numerazione**: 1…22, continua. Le versioni sono `0.258.x` (sessione 1), `0.259.x`
  (sessione 2), `0.260.x` (sessione 3). Un punto = una versione = un commit = una anteprima.
- **Legenda stato**: ⬜ da fare · 🟨 in corso · ⬛ fatto · ⛔ bloccato (con il prerequisito fra parentesi).

---

## 0. Come si usa (per chi apre la chat)

Il primo messaggio ideale è:

> Sviluppa il punto 12 di `docs/PIANO-SVILUPPO.md`.

Da lì l'agente deve: leggere `CLAUDE.md` e questo file, eseguire **solo** il punto indicato,
eseguire i quattro controlli, aggiornare le tre versioni, committare, pushare sul ramo,
lanciare `npm run consegna`, e infine **aggiornare la tabella di stato** (stato, versione,
commit). Se il punto chiede un input che manca (§2), si ferma e lo dice: non lo inventa.
Cosa **non** deve fare senza che sia scritto nel punto: toccare `main`, fare merge, pubblicare
in produzione, eseguire `reset_database.sql`, cambiare formule o soglie normative, aggiungere
dipendenze.

---

## 1. Regole comuni a ogni punto

1. **Ramo.** Si lavora su un ramo di lavoro creato da `main`. `main` **non** si tocca: è la
   versione in produzione. Il merge su `main` lo decide il committente, punto per punto.
2. **Quattro controlli prima di dire «fatto»**: `npm run type-check`, `npm run lint`, `npm test`,
   `npm run build`. Tutti verdi. Se uno è rosso si corregge la causa.
3. **Versione**: `package.json` + `src/lib/appVersion.ts` + voce nuova in `CHANGELOG.md`,
   sempre insieme. La portable ha il suo contatore e non si tocca.
4. **Commit** in italiano, che dice il perché, e push sul ramo.
5. **PR in bozza dal primo commit**, non alla fine del lavoro.
6. **Anteprima**: dopo il push, `npm run consegna -- --ramo=<ramo>`. Deve finire `CONSEGNA_EXIT=0`.
7. **Database.** Lo schema si auto-applica all'avvio (`src/db/ensureTables.ts`). Senza il Postgres
   di Preview dedicato (**A**) un'anteprima con schema tocca il database delle demo. Prima il dump,
   poi la prova su copia. Mai `reset_database.sql`. Mai dati di produzione.
8. **Autorizzazione**: ogni `export async function` di un file `'use server'` inizia con la
   guardia (`richiediAccessoSchema` / `richiediAccessoScenario` / `richiediSuperadmin`).
   `scripts/check-autorizzazione.mjs` è dentro il type-check.
9. **Test**: la logica nuova sta in `src/lib/…` con il suo `*.test.ts` accanto. Le soglie e gli
   importi non si inventano: se il dato non è nel codice o in un documento, si chiede.
10. **Portable, cloud, server**: una modifica al codice condiviso deve funzionare in tutte e tre le
    edizioni. Niente API o dipendenze che esistono solo in cloud.
11. **Fine punto**: aggiornare stato (⬛, versione, commit) e aggiungere la riga al registro (§9).
    Se il file non è aggiornato, il punto non è chiuso.

---

## 2. Prerequisiti (non sono punti)

| # | Cosa serve | Blocca | Chi lo fornisce |
| --- | --- | --- | --- |
| **A** | Un **Postgres dedicato all'ambiente Preview** su Vercel, separato da `DATABASE_URL` delle demo | tutti i punti con «schema: sì»: 2, 3, 4, 7, 8, 10, 11, 13, 14, 16, 19 | committente (Vercel → Project → Environment Variables) |
| **B** | Tabella **ISTAT del minimo vitale** (importi per numero di componenti e anno) | punto 13 | committente |
| **C** | **10–20 decreti/proposte omologate**, anche anonimizzati, con l'esito | punto 16 | committente |
| **D** | **Quotazioni OMI** (comune, zona, tipologia, €/m²) o la decisione di prenderle dagli open data dell'Agenzia delle Entrate | punto 7 | committente (o decisione) |
| **E** | Conferma che **PEC/PCT**, **gestionale dell'organismo**, **registro e compensi** restano **fuori perimetro** | §8 | committente |

Se un punto è bloccato da un prerequisito, l'agente lo dice subito e propone il punto successivo
non bloccato. Non aggira il blocco con un dato finto.

**La CI segue ogni push di ogni ramo**, con concorrenza raggruppata per commit.

---

## 3. I due percorsi

| Percorso | Spazio | Chi è | Cosa fa |
| --- | --- | --- | --- |
| **Redigente** | `NON_ENTE` | Professionista che redige la proposta | Crea azienda, scenario, fascicolo, piano, relazione e atti. Ha l'ambiente di prova (`npm run demo` con `PORTABLE_SEED_REDIGENTE_DEMO=1`). |
| **Ricevente** | `ENT` | Ente creditore | Riceve e controlla la proposta: richieste documenti, prima lettura del plico, lista di controllo, ricevibilità art. 25-novies, confronto con la liquidazione, esito e misura. Ha l'ambiente demo dell'ente (`PORTABLE_SEED_ENTE_DEMO=1`). |

Il piano è **unico**. La **sezione 4** contiene i punti solo redigente. La **sezione 5** contiene
i punti condivisi, che servono a entrambi i percorsi. **Nessun punto è solo ricevente**: il lato
ricevente ha già le sue funzioni nel prodotto. Il **punto 22** è solo redigente.

---

## 4. Percorso redigente — 14 punti, 92 ore + punto 22

Sono i punti che lavorano solo sul percorso redigente (`NON_ENTE`).

| # | Punto | Ore | Schema | Prereq / dipende | Versione | Stato | Commit |
| --- | --- | ---: | --- | --- | --- | --- | --- |
| 1 | Relazione e corredo in DOCX | 5 | no | — | 0.258.0 | 🟨 | `43e3725` |
| 2 | Modello del documento per spazio | 6 | sì | A | 0.258.2 | ⬜ | — |
| 3 | Checklist documentale del redigente | 5 | sì | A | 0.258.11 | 🟨 | `7d2aaae` |
| 4 | Redditi del nucleo familiare | 6 | sì | A | 0.258.4 | ⬜ | — |
| 6 | Verbale dell'incontro | 5 | no | — | 0.258.9 | 🟨 | `5b9e8bd` |
| 7 | OMI e ipoteche nel patrimoniale | 7 | sì | A, D | 0.258.10 | ⬜ | — |
| 10 | Fascicolo multiplo e classificazione (M1) | 9 | sì | A | 0.259.0 | ⬜ | — |
| 11 | OCR delle scansioni (M1) | 9 | sì | A, 10 | 0.259.1 | ⬜ | — |
| 13 | Minimo vitale ISTAT (M2) | 8 | sì | B, 4, 12 | 0.259.3 | ⬜ | — |
| 14 | Meritevolezza: atti, colpa grave, CRIF (M2) | 8 | sì | A, 10, 12 | 0.259.4 | ⬜ | — |
| 15 | Sostenibilità e merito (M2) | 8 | no | 4, 13, 14 | 0.259.5 | ⬜ | — |
| 16 | Corpus delle procedure omologate (M3) | 10 | sì | C, 8 | 0.260.0 | ⬜ | — |
| 21 | Modelli CNDCEC 2024 (M4) | 6 | no | 2 | 0.260.5 | ⬜ | — |
| 22 | Ambiente di prova della fase redigente | — | no | — | 0.260.6 | ⬛ | `fddd5ee` |

### Punto 1 — La relazione e i documenti di corredo escono in DOCX

`0.258.0` · **5 h** · schema: **no** · stato: 🟨

**Obiettivo.** Il motore DOCX è nel repository ma non è collegato a niente: chi usa l'app non può
scaricare un Word. Questo punto lo collega alla relazione e ai documenti di corredo.
**Cosa fare.** Convertire il testo (titoli `#`/`##`, paragrafi, elenchi, tabelle) in un
`ModelloDocumento`; esporre `scaricaRelazioneDocx` e `scaricaCorredoDocx` con la guardia di
lettura; aggiungere in pagina il pulsante «Scarica DOCX»; mostrare nel documento la riga delle
variabili mancanti.
**Accettazione.** Quattro controlli verdi; in anteprima il pulsante produce un file che **Word
apre**, con la stessa sequenza di titoli, paragrafi e tabelle del testo in pagina.
**Stato.** Codice, controlli e anteprima fatti; resta 🟨 finché il committente non apre il file in Word.

### Punto 2 — Il modello del documento è dello spazio, non del codice

`0.258.2` · **6 h** · schema: **sì** · prerequisito **A** · stato: ⬜

**Obiettivo.** Ogni spazio può avere il suo modello di asseverazione, senza riscrivere il motore.
**Cosa fare.** Tabella `modelli_documento` (tipo, nome, contenuto jsonb, predefinito); validazione
JSON con un solo predefinito per tipo; pagina `/spazio/[codice]/parametri/modelli-documento` con
elenco, editore JSON, anteprima e «Ripristina il modello di codice»; il punto 1 usa il modello
dello spazio se c'è, altrimenti quello di codice.
**Confini.** Niente editor visuale drag-and-drop. Non migrare dati esistenti.
**Accettazione.** Quattro controlli verdi; su copia del database l'auto-inizializzazione ripetuta è
idempotente; in anteprima un modello con una variabile in più esce nel DOCX; cancellato il modello,
torna quello di codice.

### Punto 3 — La checklist documentale del redigente (29 documenti, 7 sezioni)

`0.258.11` · **5 h** · schema: **sì** · prerequisito **A** · stato: 🟨

**Obiettivo.** Sul percorso redigente manca la lista dei documenti da chiedere al debitore.
**Cosa fare.** Catalogo di 29 documenti in 7 sezioni (anagrafica e soci; situazione contabile;
indebitamento; patrimoni e garanzie; contenzioso e protesti; personale e fiscale; proposta e piano);
tabella `checklist_documentale` (`MANCANTE | RICEVUTO | NON_PERTINENTE`, documento collegato, note);
stato per azienda con percentuale e mancanti obbligatori; pagina nel percorso redigente con la
richiesta testuale al debitore (nessun invio).
**Confini.** Non duplicare le richieste dell'ente. Non inviare nulla. I riferimenti normativi si
prendono dal dossier: restano vuoti finché non arrivano.
**Stato.** Codice e test fatti (29 voci, PR #40 fusa con `1a96a0f`); le voci sono una bozza da
correggere col committente. Resta 🟨 perché l'anteprima è bloccata da **A**.

### Punto 4 — I redditi del nucleo familiare entrano nel fascicolo

`0.258.4` · **6 h** · schema: **sì** · prerequisito **A** · stato: ⬜

**Obiettivo.** Il quadro reddituale non esiste: senza questo dato i punti 13 e 15 non hanno su cosa
poggiare.
**Cosa fare.** Tabella `nucleo_familiare` (ruolo, iniziali, anno, reddito numerico, percettore);
stato `IMPORTO_NON_NOTO` per anno senza dati, mai zero; somma incompleta se manca un dato; tabella
modificabile nel percorso redigente con l'evidenza accanto.
**Accettazione.** Quattro controlli verdi; in anteprima aggiungere membri e anni, ricaricare la
pagina e ritrovare i dati; un anno senza dati resta dichiarato come non noto.

### Punto 6 — Il verbale dell'incontro

`0.258.9` · **5 h** · schema: **no** · stato: 🟨

**Obiettivo.** L'incontro con i creditori ha un verbale, come documento di corredo eventuale.
**Cosa fare.** Nuovo tipo `VERBALE` (eventuale); prompt con otto punti (data e luogo, presenti,
creditori rappresentati, punti trattati, posizioni espresse, accordi raggiunti, punti aperti,
rinvio); ciò che il quadro non dice si scrive «non risulta»; card in
`DocumentiCorredoRedigente.tsx` e DOCX come gli altri.
**Accettazione.** Quattro controlli verdi; il testo contiene le sezioni obbligatorie e i segnaposto
quando un dato manca; il DOCX si apre in Word.
**Stato.** Codice e test fatti; resta 🟨 per l'anteprima bloccata da **A** e il DOCX da aprire in Word.

### Punto 7 — OMI e ipoteche nel quadro patrimoniale

`0.258.10` · **7 h** · schema: **sì** · prerequisiti **A, D** · stato: ⬜

**Obiettivo.** Il patrimoniale oggi viene solo dal bilancio. Servono anche immobili e ipoteche.
**Cosa fare.** Import delle quotazioni OMI in `quotazioni_omi` (comune, provincia, zona, tipologia,
stato, €/m², semestre); elenco immobili con la quotazione scelta; elenco ipoteche con il documento
di origine; tabelle con totali nella relazione e nel DOCX.
**Accettazione.** Quattro controlli verdi; immobile senza zona OMI = patrimonio dichiarato
incompleto, non zero; in anteprima i totali tornano con i dati inseriti.

### Punto 10 — Un fascicolo qualsiasi: caricamento multiplo e classificazione (M1)

`0.259.0` · **9 h** · schema: **sì** · prerequisito **A** · stato: ⬜

**Obiettivo.** Caricare fino a 100 file e classificarli in un fascicolo generico.
**Cosa fare.** Estendere `documenti_origine` (`tipo_classificato`, `classificazione_fonte`,
`classificazione_confermata`, `pagina_da`, `pagina_a`); coda di caricamento con esito per file;
`classifica.ts` (prima regole, poi AI con pagina e passo, altrimenti `DA_CONFERMARE`); schermata di
conferma con spostamento file e traccia; i file confermati entrano nel canale tipizzato.
**Confini.** Nessuna estrazione di dati qui.
**Accettazione.** Quattro controlli verdi; un file che non si classifica non si perde e resta
consultabile; la conferma è tracciata.

### Punto 11 — OCR delle scansioni (M1)

`0.259.1` · **9 h** · schema: **sì** · prerequisito **A**, dipende da **10** · stato: ⬜

**Obiettivo.** I PDF scansionati e le immagini diventano testo cercabile, una volta sola.
**Cosa fare.** Salvare motore e data (`estrazione_motore`, `estrazione_il`); `estraiTesto.ts`: PDF
con testo → estrazione diretta, scansione o immagine → OCR, file cifrato o illeggibile → `FALLITO`
con il motivo; il testo estratto resta salvato e ricercabile.
**Confini.** Nessuna estrazione di dati qui.
**Accettazione.** Quattro controlli verdi; su un PDF scansionato vero il testo è estratto, con
motore e data visibili; un file illeggibile dà `FALLITO`, non testo inventato.

### Punto 13 — Il minimo vitale ISTAT (M2)

`0.259.3` · **8 h** · schema: **sì** · prerequisiti **B**, dipende da **4, 12** · stato: ⬜

**Obiettivo.** Dire se il piano lascia al debitore e alla famiglia quanto serve a vivere.
**Cosa fare.** Tabella degli importi ISTAT per componenti e anno; confronto con i redditi del
nucleo del punto 4; esito con l'anno della tabella usata; dato mancante = non verificabile.
**Accettazione.** Quattro controlli verdi; in anteprima il confronto mostra la tabella usata e non
finge certezza quando l'anno è vecchio.

### Punto 14 — Meritevolezza: atti di disposizione, colpa grave, CRIF (M2)

`0.259.4` · **8 h** · schema: **sì** · prerequisito **A**, dipende da **10, 12** · stato: ⬜

**Obiettivo.** Rendere verificabili tre voci che fanno rigettare una proposta.
**Cosa fare.** `atti_di_disposizione`: candidati letti dagli estratti conto con documento e passo,
l'utente valuta; `colpa_grave`: scheda con circostanze, stato e prova, nessun giudizio automatico;
confronto CRIF contro estratti conto con la prova.
**Accettazione.** Quattro controlli verdi; ogni voce ha la sua prova o resta «da verificare».

### Punto 15 — Sostenibilità e merito (M2)

`0.259.5` · **8 h** · schema: **no** · dipende da **4, 13, 14** · stato: ⬜

**Obiettivo.** Unire i punti 4, 13 e 14 in una valutazione unica di sostenibilità.
**Cosa fare.** Esito `SOSTENIBILE | SOSTENIBILE_CON_CONDIZIONI | NON_SOSTENIBILE`, con i numeri
che lo giustificano; dato mancante = `NON_VERIFICABILE`; blocco «Merito e sostenibilità» nella
relazione e pagina con tabella anno per anno nel DOCX.
**Confini.** Non è un punteggio né una decisione automatica.
**Accettazione.** Quattro controlli verdi; minimo vitale vecchio di due anni → l'esito dichiara
l'anno e non finge certezza.

### Punto 16 — Il corpus delle procedure omologate (M3)

`0.260.0` · **10 h** · schema: **sì** · prerequisito **C**, dipende da **8** · stato: ⬜

**Obiettivo.** Sostituire la ricerca web con un corpus di decreti e proposte omologate forniti.
**Cosa fare.** Tabelle del corpus (casi, esito, anno, documento); import dai documenti forniti;
confronto con il caso corrente senza spacciare la ricerca web per corpus.
**Accettazione.** Quattro controlli verdi; in anteprima il confronto usa solo i casi del corpus.

### Punto 21 — I modelli CNDCEC 2024 come predefiniti (M4)

`0.260.5` · **6 h** · schema: **no** · dipende da **2** · stato: ⬜

**Obiettivo.** Nessun template di atto nel prodotto: i modelli CNDCEC diventano predefiniti per spazio.
**Cosa fare.** Caricare i modelli come predefiniti di `modelli_documento`; variabili mancanti
visibili; compilazione e download DOCX.
**Accettazione.** Quattro controlli verdi; in anteprima creare un atto da un modello CNDCEC, vedere
le variabili mancanti, compilarle, scaricare il DOCX che Word apre.

### Punto 22 — Un ambiente di prova anche per la fase redigente

`0.260.6` · **ore da stimare** · schema: **no** · dipende da: **A** · focus: — (aggiunto dal committente il 2026-12-24)

**Obiettivo.** La fase ricevente ha già il suo ambiente di prova: `npm run demo` avvia un database
PGlite locale con lo spazio demo dell'ente e i dati fittizi già pronti (`PORTABLE_SEED_ENTE_DEMO=1`,
`scripts/demo-locale.mjs`, `src/lib/demoAccesso.ts`). La fase redigente non ha un equivalente: chi
vuole provarla deve costruire a mano azienda, scenario, documenti, bilancio, questionario e piano.
Questo punto definisce un ambiente di prova della fase redigente che si carica con lo stesso
meccanismo previsto per la fase ricevente: stesso comando o stesso pulsante, stessi dati fittizi,
nessun dato di produzione.

**Cosa esiste.** `scripts/demo-locale.mjs` (demo locale PGlite, accesso senza TOTP né PIN con
`DEMO_SENZA_MFA=1` e `PORTABLE=1`), `PORTABLE_SEED_ENTE_DEMO=1` letto dal bootstrap portable,
`src/lib/demoAccesso.ts`, `scripts/genera-demo-files.mjs` per i file fittizi, il percorso redigente
(`src/lib/proposta/inquadramento.ts`, `LavorazioneRedigente.tsx`, `PropostaScenario.tsx`) e le sue
aazioni.

**Cosa fare.**

1. Lo stesso comando della demo ricevente (`npm run demo`, o la variante indicata dal committente)
carica anche la fase redigente con `PORTABLE_SEED_REDIGENTE_DEMO=1`: uno spazio `NON_ENTE` di
   prova, un'azienda fittizia, uno scenario del percorso redigente (tipo proposta diverso da
   `RICEVUTA`) con i passi compilati (anagrafica, visura, bilancio XBRL, checklist ministeriale,
questionario, piano aziendale, documenti di corredo) e l'accesso demo senza MFA. I dati sono
   fittizi e generati dal repository, mai copiati da un caso reale.
2. Stesso meccanismo del ricevente: il seed sta nel bootstrap portable, l'azione di caricamento è
   idempotente (due caricamenti non duplicano nulla), è protetta da `richiediSuperadmin` o admin di
   spazio e si attiva solo con `PORTABLE=1` o in Preview con il Postgres dedicato (**A**). In
   produzione il comando non compare.
3. Dalla pagina di ingresso dello spazio redigente, un pulsante «Carica l'ambiente di prova» porta
allo spazio redigente demo già pronto, senza compilare a mano.
4. Test: il seed crea spazio e scenario una volta sola; un secondo avvio non duplica; senza
`PORTABLE=1` l'azione rifiuta; i documenti di prova non contengono nomi o importi reali.
**Confini.** Non toccare i dati di produzione né il database delle demo dell'ente; nessun dato reale,
nessun `reset_database.sql`. Non cambiare il percorso redigente né il report: il punto prepara solo
l'ambiente di prova. Non aggiungere dipendenze.

**Accettazione.** Quattro controlli verdi; con `npm run demo` (o in anteprima con il Postgres
dedicato) lo spazio redigente di prova si apre già pieno e il percorso si percorre fino alla
relazione; un secondo caricamento non duplica le righe.

**Stato.** ⬛ fatto. Versione `0.260.6`; commit `fddd5ee`. Seed in `src/lib/demo/percorsoRedigente.ts`
e `src/lib/demo/caricaPercorsoRedigente.ts`, azione in `src/app/actions/ambienteProvaRedigente.ts`,
pulsante in `src/components/spazio/BottoneAmbienteProvaRedigente.tsx`. Quattro controlli verdi in CI;
`npm run demo` non eseguito: computer non raggiungibile.

---

## 5. Percorso ricevente — 8 punti condivisi, 57 ore

Nessun punto è solo ricevente. Questi 8 punti servono a **entrambi** i percorsi: la colonna
«Redigente» dice cosa aggiungono al professionista, la colonna «Ricevente» cosa aggiungono all'ente.

| # | Punto | Ore | Redigente | Ricevente | Prereq / dipende | Versione | Stato | Commit |
| --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| 5 | Quadratura del riparto | 5 | riquadro nella relazione | riquadro nel confronto con la liquidazione | — | 0.258.5 | 🟨 | `433ae44` |
| 8 | Esito della procedura come dato | 4 | registra l'esito dello scenario | conteggi per esito e anno | — | 0.258.14 | 🟨 | `0d562c8` |
| 9 | Misura: evidenza, esiti, non proposto | 4 | misura del fascicolo | misura dello spazio | 4, 8 | 0.258.12 | ⬜ | — |
| 12 | Provenienza riga per riga (M1) | 8 | ogni dato ha il suo passo | stessa regola sulle fonti | 10, 11 | 0.259.2 | ⬜ | — |
| 17 | Esiti e tasso di omologa (M3) | 8 | confronto con le omologate | statistiche dello spazio | 8 | 0.260.1 | ⬜ | — |
| 18 | Accuratezza e falso negativo (M3) | 8 | metodo e numeri | metodo e numeri | 9, 12, 17 | 0.260.2 | ⬜ | — |
| 19 | Concordato minore, liquidazione, esdebitazione (M4) | 12 | percorso guidato per procedura | controllo di ricevibilità | A, 15 | 0.260.3 | ⬜ | — |
| 20 | Ricorso e riparto (M4) | 8 | capitoli del ricorso | quadratura del riparto | 5, 19 | 0.260.4 | ⬜ | — |

### Punto 5 — Quadratura del riparto

`0.258.5` · **5 h** · schema: **no** · stato: 🟨

**Obiettivo.** Il riparto si quadra: totale = base distribuibile, rango rispettato, capienza per classe.
**Cosa fare.** Quattro verifiche con tre esiti e test dei casi; riquadro nel confronto con la
liquidazione e in testa alla relazione; tabella nel DOCX. Le correzioni `0.258.6`, `0.258.7` e
`0.258.8` hanno ridotto le verifiche da sei a quattro e portato capienza e base sulle sole righe
dell'ente.
**Accettazione.** Quattro controlli verdi; in anteprima uno scenario con una classe che sfora mostra
l'avviso.
**Stato.** Codice e test fatti; resta 🟨 perché l'anteprima è bloccata da **A**.

### Punto 8 — Esito della procedura come dato

`0.258.14` · **4 h** · schema: **sì** · stato: 🟨

**Obiettivo.** L'esito della procedura è un dato registrato, con storia e conteggi.
**Cosa fare.** Tabelle `esito_procedura` e `esito_procedura_storico`; `lettura.ts` propone l'esito
solo con il passo che lo afferma; `conteggi.ts` conta i casi per esito e per anno; riquadro «Esito
della procedura» nella sezione «Documenti e Relazione»; «Proponi dal decreto» porta la proposta da
confermare.
**Accettazione.** Quattro controlli verdi; in anteprima registrare e modificare un esito con storia
«da/a»; i conteggi tornano.
**Stato.** Codice e test PGlite fatti; pagina non guardata e proposta dal decreto non provata.

### Punto 9 — La misura che oggi non abbiamo

`0.258.12` · **4 h** · schema: **no** · dipende da **4, 8** · stato: ⬜

**Obiettivo.** Tre metriche con numeratore, denominatore, periodo e casi esclusi dichiarati.
**Cosa fare.** Copertura dell'evidenza; esiti (omologate / casi con esito registrato, «in corso»
escluso); non proposto (righe o campi vuoti o `IMPORTO_NON_NOTO` / campi attesi). Il falso
negativo non si stima: si conta.
**Accettazione.** Quattro controlli verdi; in anteprima i numeri si vedono e i casi esclusi sono
scritti accanto.

### Punto 12 — Ogni dato ha il suo passo, su tutte le fonti

`0.259.2` · **8 h** · schema: **no** · dipende da **10, 11** · stato: ⬜

**Obiettivo.** Il contratto «se il brano non si ritrova, il dato non viene proposto» vale riga per riga.
**Cosa fare.** `provenienza.ts` da valore a evidenza `{documentoId, pagina, passoLetterale,
impronta}`; ricerca letterale sul testo estratto; applicarla a proposta, visura, decreto, debiti,
crediti, immobili, redditi; schermata «dati senza provenienza» per scenario; conteggio nel DOCX.
**Confini.** Non cancellare dati importati prima: si marcano come «senza provenienza».
**Accettazione.** Quattro controlli verdi; un passo inesistente non propone il valore e finisce
nell'elenco.

### Punto 17 — Esiti e tasso di omologa (M3)

`0.260.1` · **8 h** · schema: **no** · dipende da **8** · stato: ⬜

**Obiettivo.** Il tasso di omologa come numero, non come impressione.
**Cosa fare.** Tasso = omologate / casi con esito registrato; i casi «in corso» sono esclusi e
contati a parte; export Excel con gli stessi numeri.
**Accettazione.** Quattro controlli verdi; 6 casi (4 omologhe, 1 rigettata, 1 in corso) → tasso 4/5
con «1 in corso escluso»; Excel con gli stessi numeri.

### Punto 18 — Accuratezza e falso negativo: il metodo, non lo slogan

`0.260.2` · **8 h** · schema: **no** · dipende da **9, 12, 17** · stato: ⬜

**Obiettivo.** Metodo e numeri per accuratezza e falso negativo, senza claim senza misura.
**Cosa fare.** Definire il metodo sulle metriche del punto 9 e sui dati con provenienza del punto
12; riportare i numeri con i casi esclusi.
**Accettazione.** Quattro controlli verdi; i numeri dichiarati hanno accanto il metodo e i casi
esclusi.

### Punto 19 — Concordato minore, liquidazione controllata, esdebitazione (M4)

`0.260.3` · **12 h** · schema: **sì** · prerequisito **A**, dipende da **15** · stato: ⬜

**Obiettivo.** Tre procedure con inquadramento, controlli e percorso guidato.
**Cosa fare.** Per ciascuna: chi può, quando, cosa serve; controlli di ricevibilità; percorso guidato
che mostra solo i passi applicabili; relazione e documenti di corredo per procedura; ogni regola
nuova entra nella checklist di validazione normativa.
**Accettazione.** Quattro controlli verdi; la pagina guida mostra i passi giusti; la relazione cambia
i capitoli; le regole sono nella checklist normativa.

### Punto 20 — Ricorso e riparto composti (M4)

`0.260.4` · **8 h** · schema: **no** · dipende da **5, 19** · stato: ⬜

**Obiettivo.** Completare gli atti con i capitoli del ricorso e il riparto.
**Cosa fare.** Ricorso con i suoi capitoli; riparto composto dallo scenario con la quadratura in testa;
uno scenario che non quadra produce un avviso visibile nel DOCX.
**Accettazione.** Quattro controlli verdi; il DOCX del ricorso si apre in Word; l'avviso di
quadratura è visibile.

---

## 6. Cronoprogramma dello sviluppo

**Ipotesi.** Una settimana = 5 giorni di lavoro. Un sviluppatore. Carico pieno = 40 ore a settimana.
Le ore comprendono anche le verifiche in pagina e in Word dei punti 🟨. Il totale da fare è **135 ore**:
125 ore di punti ⬜ più 10 ore di verifica e chiusura dei punti 🟨 (1, 3, 5, 6, 8).

### 6.1 Prerequisiti che bloccano i punti

| Prerequisito | Punti bloccati | Ore ferme | Chi lo fornisce |
| --- | --- | ---: | --- |
| **A** — Postgres Preview dedicato | 2, 3, 4, 7, 8, 10, 11, 13, 14, 16, 19 | 84 h | committente |
| **B** — tabella ISTAT del minimo vitale | 13 | 8 h | committente |
| **C** — 10–20 procedure omologate | 16 | 10 h | committente |
| **D** — quotazioni OMI | 7 | 7 h | committente |
| **E** — conferma del fuori perimetro | nessun punto (chiude il §8) | — | committente |

**Senza A non si sblocca quasi nulla:** 11 punti su 22 e 84 ore su 135. **A è il primo blocco da
risolvere.** B, C e D bloccano un punto ciascuno.

### 6.2 Dipendenze fra i punti (non sono prerequisiti)

- 10 → 11 → 12
- 4 → 9, 13, 15
- 8 → 9, 16, 17
- 12 → 13, 14, 18
- 14 → 15
- 15 → 19 → 20
- 5 → 20
- 2 → 21
- 9, 17 → 18

### 6.3 Fase redigente: punto 22 già fatto

Il **punto 22** (ambiente di prova della fase redigente) è ⬛ **fatto** in versione `0.260.6`,
commit `fddd5ee`. Sta nella **fase redigente** e si considera **prima** del cronoprogramma: non
occupa settimane. Resta da fare solo la verifica `npm run demo` sullo spazio
`REDIGENTE-LOCALE-2026-001`, quando il computer è acceso con Desktop aperto.

### 6.4 Settimane

| Settimana | Lavori | Ore | Prerequisiti e dipendenze | Risultato |
| --- | --- | ---: | --- | --- |
| **0** | Sblocco: fornire A, B, C, D e conferma E. Aprire il Postgres Preview dedicato. Verificare i punti 🟨 in pagina e in Word (1, 3, 5, 6, 8). Eseguire `npm run demo` per il punto 22. | — | Tutti i prerequisiti | Blocchi sciolti e punti 🟨 chiusi |
| **1** | Redigente: punti **2** (6 h), **4** (6 h). Condiviso: punto **9** (4 h). | 16 | A; il 9 dipende da 4 e 8 | Modello documento, redditi nucleo, misure |
| **2** | Redigente: punto **7** (7 h). Chiusura 🟨: punti **3** e **5** (10 h). | 17 | A, D; B non serve ancora | OMI e ipoteche, checklist e quadratura verificate |
| **3–4** | M1: punti **10** (9 h), **11** (9 h), **12** (8 h). | 26 | A; 11 ← 10; 12 ← 10, 11 | Fascicolo multiplo, OCR, provenienza riga per riga |
| **5–6** | M2: punti **13** (8 h), **14** (8 h), **15** (8 h). | 24 | B; 13 ← 4, 12; 14 ← 10, 12; 15 ← 4, 13, 14 | Minimo vitale, meritevolezza, sostenibilità |
| **7–8** | M3: punti **16** (10 h), **17** (8 h), **18** (8 h). | 26 | C; 16 ← 8; 17 ← 8; 18 ← 9, 12, 17 | Corpus omologate, tasso di omologa, accuratezza |
| **9–10** | M4: punti **19** (12 h), **20** (8 h), **21** (6 h). | 26 | A; 19 ← 15; 20 ← 5, 19; 21 ← 2 | Tre procedure, ricorso e riparto, modelli CNDCEC |

**Totale:** 16 + 17 + 26 + 24 + 26 + 26 = **135 ore**. Durata: **10 settimane** più la settimana 0
di sblocco. Il carico è di circa 13–17 ore a settimana: si può aumentare se A arriva prima e se il
committente vuole accelerare. Senza A il piano si ferma dopo la settimana 2 (restano solo i punti 6,
1 e 17, 21 parziali).

### 6.5 Lettura rapida per percorso

| Percorso | Punti | Settimane |
| --- | --- | --- |
| **Redigente** | 1, 2, 3, 4, 6, 7, 10, 11, 13, 14, 15, 16, 21 + **22 già fatto** | 1–10 (più la settimana 0) |
| **Ricevente** (punti condivisi) | 5, 8, 9, 12, 17, 18, 19, 20 | 1–10, dentro le stesse settimane |

---

## 7. Cosa può cambiare, e come si gestisce

- **Un punto si allarga oltre le ore.** Si ferma a un confine sensato, si consegna quello che è
  finito, e qui si scrive cosa resta e perché.
- **Un prerequisito manca.** Il punto si salta e si passa al successivo non bloccato.
- **Un punto si rivela sbagliato.** Si scrive qui la correzione e si cambia il punto.
- **Un punto dipende da un altro punto non fatto** (19 da 15, 20 da 5 e 19, 21 da 2): non si anticipa.

---

## 8. Fuori perimetro, per scelta

- **PEC e PCT/SIECIC**: il perimetro è «non chiede la password della PEC, non invia, non deposita,
  non firma, non attesta». Il ponte è il plico pronto per il deposito.
- **Ricerca web spacciata per corpus**: il corpus è il punto 16, con documenti forniti.
- **Claim su tempi e accuratezza senza misura**: i numeri sono i punti 9, 17 e 18, con il metodo accanto.

---

## 9. Registro delle consegne (sintetico)

| Data | Punto | Versione | Commit | Cosa è stato verificato |
| --- | --- | --- | --- | --- |
| 2026-12-04 | 0.257.20 fuori piano | 0.257.20 | `8bc6fc5` | motore DOCX e ZIP con 17 test; il DOCX non è mai stato aperto in Word |
| 2026-12-04 | 1 — Relazione e corredo in DOCX | 0.258.0 | `cb54787` | quattro controlli verdi; DOCX generato dal testo salvato, non ancora aperto in Word |
| 2026-12-06 | 0.258.1 fuori piano: punto 1 | 0.258.1 | `b7e87c6` | guardia di `scaricaCorredoDocx` chiede la lettura; anteprima non eseguita (**A**) |
| 2026-12-06 | 5 — Quadratura del riparto | 0.258.5 | `433ae44` | sei verifiche e test dei casi; anteprima non eseguita (**A**) |
| 2026-12-07 | 0.258.6 / 0.258.7 / 0.258.8 fuori piano: punto 5 | 0.258.6–0.258.8 | `281e234`, `cdf2383`, `d6d24e7` | quattro verifiche; capienza e base sulle righe dell'ente; anteprima non eseguita (**A**) |
| 2026-12-07 | 6 — Verbale dell'incontro | 0.258.9 | `5b9e8bd` | nuovo tipo `VERBALE`, prompt con otto punti, 8 test; anteprima non eseguita (**A**); DOCX non aperto in Word |
| 2026-12-07 | PR #32: ramo `sviluppo/sessione-1` | 0.258.9 | `ce7f06d`, `efc7fff` | `npm run consegna` verde su `ce7f06d` (run `47809679425`) |
| 2026-12-07 | PR #32: merge su `main` | 0.258.9 | `500c74a` | produzione `0.258.9`; pagine dei punti 5 e 6 non guardate (**A**) |
| 2026-12-07 | PR #33: la CI segue ogni ramo | 0.258.9 (solo tooling) | `e938891` | workflow su push di ogni ramo, concorrenza per commit |
| 2026-12-09 | 3 — Checklist documentale del redigente | 0.258.11 | `863358e` | 29 voci in 7 sezioni, 7 test; anteprima non eseguita (**A**); voci bozza e riferimenti vuoti |
| 2026-12-10 | 8 — Esito della procedura come dato | 0.258.13 | `1c8d08e` | tabelle e test PGlite; pagina non guardata; proposta dal decreto non provata |
| 2026-12-18 | PR #40: merge su `main` (punto 3) | 0.258.11 | `1a96a0f` | merge della checklist in `main`; pagine non guardate (**A**) |
| 2026-12-26 | 22 — Ambiente di prova della fase redigente | 0.260.6 | `fddd5ee` | seed idempotente, azione protetta, pulsante, test PGlite; quattro controlli verdi in CI; `npm run demo` non eseguito: computer non raggiungibile |

Il punto 1 ha due commit: `cb54787` è la consegna 0.258.0 andata in anteprima, `43e3725` chiude il
punto a piano (stato e registro). Le righe di merge e tooling non chiudono punti: registrano il
passaggio in `main` o l'attivazione della CI.