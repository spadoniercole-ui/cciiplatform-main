# Piano di sviluppo a punti numerati

_Deciso il 4 dicembre 2026 · versione 1 · ramo di lavoro `sviluppo/sessione-1` · base `main` = 0.257.19_

Questo file è la **specifica unica** del lavoro concordato. Ogni punto è una consegna: si apre
una chat, si scrive «sviluppa il punto N» e non serve spiegare altro. Se un punto non è chiaro
nella chat, la risposta è qui, non nella memoria di chi ha scritto prima.

- **Riferimento del prodotto**: `CLAUDE.md` (comandi, architettura, autorizzazione, versioni).
- **Da dove vengono i punti**: l'analisi dei focus dei benchmark (artefatto «Focus dei benchmark:
  copertura e debolezze condivise»)
  (P1…P10 Presolvia, L1…L7 Lexdebita, D1…D6 Lidia, G1…G4 gestionali). Le sigle si usano solo
  nel campo «Focus»: servono a dire perché un punto esiste, non a spiegarlo ogni volta.
- **Numerazione**: 1…22, continua. Le versioni sono `0.258.x` (sessione 1), `0.259.x`
  (sessione 2), `0.260.x` (sessione 3). Un punto = una versione = un commit = una anteprima.

---

## 0. Come si usa (per chi apre la chat)

Il primo messaggio ideale è:

> Sviluppa il punto 12 di `docs/PIANO-SVILUPPO.md`.

Da lì l'agente deve: leggere `CLAUDE.md` e questo file, eseguire **solo** il punto indicato,
eseguire i quattro controlli, aggiornare le tre versioni, committare, pushare sul ramo,
lanciare `npm run consegna`, e infine **aggiornare la tabella di stato al §8** (stato, versione,
commit). Se il punto chiede un input che manca (§2), si ferma e lo dice: non lo inventa.

Cosa **non** deve fare senza che sia scritto nel punto: toccare `main`, fare merge, pubblicare
in produzione, eseguire `reset_database.sql`, cambiare formule o soglie normative, aggiungere
dipendenze.

---

## 1. Regole comuni a ogni punto (valgono sempre, non si ripetono nei singoli punti)

1. **Ramo.** Si lavora su `sviluppo/sessione-1`, creato da `main`. `main` **non** si tocca:
   è la versione in produzione, quella delle demo con l'istituto. Il merge su `main` lo decide
   il committente, punto per punto, e non è parte della consegna.
2. **Quattro controlli prima di dire «fatto»**: `npm run type-check`, `npm run lint`, `npm test`,
   `npm run build`. Tutti verdi. Se uno è rosso si corregge la causa, non si allarga il tempo.
3. **Versione**: `package.json` + `src/lib/appVersion.ts` + voce nuova in `CHANGELOG.md`,
   sempre insieme, con la versione del punto. La portable ha il suo contatore e non si tocca.
4. **Commit** in italiano, che dice il perché (non il cosa), e push sul ramo.
5. **PR in bozza dal primo commit.** Ogni ramo apre la pull request **in bozza subito**, col primo
   commit, e non alla fine del lavoro: la bozza rende visibile cosa si sta facendo, dà alla PR i
   suoi controlli e impedisce che un merge parta per sbaglio. La CI ora segue ogni push di ogni
   ramo, anche senza PR; la regola resta perché la sessione 1 ha accumulato 22 commit senza nessun
   run prima della PR #32.
6. **Anteprima**: dopo il push, `npm run consegna -- --ramo=sviluppo/sessione-1`. Deve finire
   `CONSEGNA_EXIT=0`. La produzione non si controlla da un ramo: non esiste ancora.
7. **Database.** Lo schema si auto-applica all'avvio (`src/db/ensureTables.ts`): un'anteprima
   che punta al `DATABASE_URL` delle demo **cambia il database delle demo**. Perciò, per ogni
   punto con «schema: sì»: dump prima (`pg_dump -Fc`, come `server/backup.sh`), prova su copia,
   e solo dopo il deploy. Mai `reset_database.sql`. Mai dati di produzione.
8. **Autorizzazione**: ogni `export async function` di un file `'use server'` inizia con la
   guardia (`richiediAccessoSchema` / `richiediAccessoScenario` / `richiediSuperadmin`), come
   spiega `CLAUDE.md`. `scripts/check-autorizzazione.mjs` è dentro il type-check.
9. **Test**: la logica nuova sta in `src/lib/…` con il suo `*.test.ts` accanto. Le soglie e gli
   importi non si inventano: se il dato non è nel codice o in un documento, si chiede.
10. **Portable, cloud, server**: una modifica al codice condiviso deve funzionare in tutte e tre
    le edizioni. Niente API o dipendenze che esistono solo in cloud.
11. **Fine punto**: aggiornare §8 (stato ⬛, versione, commit) e aggiungere la riga al registro
    §9. Il file resta la memoria del lavoro: se non è aggiornato, il punto non è chiuso.

---

## 2. Prerequisiti (non sono punti: sono cose che devono esistere prima)

| #     | Cosa serve                                                                                                                      | Blocca                                                                    | Chi lo fornisce                                        |
| ----- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------ |
| **A** | Un **Postgres dedicato all'ambiente Preview** su Vercel, separato da `DATABASE_URL` delle demo                                  | **tutti** i punti con «schema: sì»: 2, 3, 4, 7, 8, 10, 11, 13, 14, 16, 19 | committente (Vercel → Project → Environment Variables) |
| **B** | Tabella **ISTAT del minimo vitale** (importi per numero di componenti e anno) in un formato leggibile (CSV o tabella)           | punti 13                                                                  | committente                                            |
| **C** | **10–20 decreti/proposte omologate**, anche anonimizzati, con l'esito                                                           | punto 16                                                                  | committente                                            |
| **D** | **Quotazioni OMI** (comune, zona, tipologia, €/m²) o la decisione di prenderle dagli open data dell'Agenzia delle Entrate       | punto 7                                                                   | committente (o decisione)                              |
| **E** | Conferma che **PEC/PCT** (L4), **gestionale dell'organismo** (L5, G4), **registro e compensi** (G1) restano **fuori perimetro** | §10                                                                       | committente                                            |

Se un punto è bloccato da un prerequisito, l'agente lo dice subito e propone il punto
successivo non bloccato. Non aggira il blocco con un dato finto.

**La CI segue ogni push.** Fino alla `0.258.9` il workflow partiva solo su `pull_request` e su push
verso `main`: un ramo senza PR non aveva **nessun run**, e i 22 commit della sessione 1 prima della
PR #32 sono la prova. Dalla PR #33 parte su `push` di **ogni** ramo, con la concorrenza raggruppata
per **commit** (`ci-${{ github.event.pull_request.head.sha || github.sha }}`): push e pull request
dello stesso sha non fanno due run, la seconda annulla la prima. Costo misurato: 6–8 minuti macchina
per push, 0 € perché il repository è pubblico. Una run annullata non è un verdetto — né verde né
rossa: `statoCi` la ignora, e se sono annullate tutte il verdetto è «assente» (`src/lib/consegna/`).

---

## 3. Il quadro in tre sessioni

| Sessione | Punti | Versioni             | Ore stimate | Cosa cambia per chi usa l'app                                                                                                                                                                                                                                    |
| -------- | ----- | -------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | 1–9   | `0.258.0`–`0.258.12` | 47          | la relazione esce in Word, il modello è personalizzabile, il redigente ha la sua checklist, i redditi del nucleo entrano nel fascicolo, il riparto si quadra, il verbale esiste, OMI e ipoteche entrano nel patrimoniale, l'esito si registra, la misura si vede |
| 2        | 10–15 | `0.259.0`–`0.259.5`  | 50          | **M1** fascicolo generico con OCR e conferma riga per riga; **M2** meritevolezza, minimo vitale, redditi e sostenibilità                                                                                                                                         |
| 3        | 16–21 | `0.260.0`–`0.260.5`  | 52          | **M3** corpus delle omologate e misura (esiti, accuratezza, falso negativo); **M4** atti e procedure (concordato minore, liquidazione controllata, esdebitazione, ricorso, riparto, modelli CNDCEC)                                                              |

Totale: **149 ore** su un budget dichiarato di 150. Le stime sono quelle vere della 0.257.20
(900 righe, 17 test, due giri di controlli in 30 minuti): se un punto supera le ore segnate,
si ferma e si riporta, invece di allargarsi in silenzio.

Perché quest'ordine: i punti 1–9 non chiedono dati esterni, si vedono in demo e comprano il
calendario per gli input di M1–M4; le quattro macro stanno in fondo perché pesano (schema,
AI, normative) e perché i punti 8, 9, 12 danno loro la misura e la provenienza senza cui non
si possono valutare.

---

## 4. Sessione 1 — fondamento e visibilità (punti 1–9)

### Punto 1 — La relazione e i documenti di corredo escono in DOCX

`0.258.0` · **5 h** · schema: **no** · dipende da: — · focus: P7, L3, D5

**Obiettivo.** Il motore DOCX della 0.257.20 è nel repository ma non è collegato a niente:
chi usa l'app non può scaricare un Word. Questo punto lo collega alla relazione e ai tre
documenti di corredo.

**Cosa esiste.** `src/lib/documenti/modello.ts` (blocchi tipizzati, variabili `{{chiave}}`,
`risolviModello` che restituisce le variabili mancanti), `zip.ts` (ZIP con `node:zlib`,
nessuna dipendenza nuova), `docx.ts` (DOCX), con `modello.test.ts` e `docx.test.ts`.
La relazione nasce in `generaRelazionePropostaAction` (`src/app/actions/propostaScenario.ts`)
e si mostra in `src/components/spazio/RelazioneAiScenario.tsx`. I corredo nascono in
`generaDocumentoCorredoAction` (`src/app/actions/documentiCorredo.ts`), si mostrano in
`src/components/spazio/DocumentiCorredoRedigente.tsx`, i tipi sono in
`src/lib/documentiCorredo/costanti.ts`. Il precedente da imitare per il download è
`generaDocumentoPropostaPdf` (`src/lib/proposta/pdfProposta.ts`) usato da `PropostaScenario.tsx`.

**Cosa fare.**

1. `src/lib/documenti/daTesto.ts` (+ test): da un testo con titoli `#`/`##`, paragrafi,
   elenchi `-` e tabelle `|` a un `ModelloDocumento`. Righe vuote consecutive = un blocco solo.
   Testo che non è tabella resta paragrafo: niente eccezioni, niente perdita di righe.
2. `src/app/actions/documentiDocx.ts` (`'use server'`, solo export `async`):
   `scaricaRelazioneDocx(nomeSchema, scenarioId)` e
   `scaricaCorredoDocx(nomeSchema, scenarioId, tipo)`. Prima istruzione:
   `richiediAccessoScenario(nomeSchema, scenarioId, { modulo: ['relazione', 'report'] })`: uno
   dei due permessi basta. Leggono il testo
   già salvato (non rigenerano con l'AI: nessun costo, nessuna sorpresa), lo convertono, e
   restituiscono `{ success, nomeFile, base64 }`. Nome file:
   `<azienda>-relazione-<AAAA-MM-GG>.docx`, con i caratteri non validi per Windows sostituiti.
3. Pulsante «Scarica DOCX» accanto a quello esistente, in `RelazioneAiScenario.tsx` e in
   `DocumentiCorredoRedigente.tsx`: il client decodifica il base64, crea il blob e lo salva.
   Se l'azione risponde `success: false`, il messaggio si mostra com'è.
4. Nel documento: titolo, data, azienda, e in fondo la riga delle variabili mancanti
   (`[chiave]`) così come le restituisce `risolviModello`: un buco resta visibile.

**Confini.** Non cambiare il testo generato dall'AI, non toccare lo schema, non aggiungere
dipendenze, non aprire Word da terminale (non è automation: il file lo apre il committente).

**Accettazione.** Quattro controlli verdi; `npm run consegna` verde; in anteprima, dalla pagina
della relazione, il pulsante produce un file che **Word apre** e che contiene la stessa
sequenza di titoli, paragrafi e tabelle del testo in pagina. Questo è il primo DOCX che esce
dal prodotto: finora nessun Word ha aperto un nostro file, e la compatibilità va dichiarata
solo dopo averla vista.

---

### Punto 2 — Il modello del documento è dello spazio, non del codice

`0.258.2` · **6 h** · schema: **sì** · dipende da: **A** · focus: L3, P7

**Obiettivo.** Ogni tribunale e ogni studio ha il suo modello di asseverazione. Oggi il
modello sta nel codice: questo punto lo rende modificabile dallo spazio, senza riscrivere
il motore.

**Cosa esiste.** `ModelloDocumento` e `risolviModello` (`src/lib/documenti/modello.ts`), il
DOCX del punto 1, le pagine dei parametri di spazio (`src/app/actions/parametriSpazio.ts`,
`parametriStampa.ts`) da imitare per la forma della pagina e delle guardie.

**Cosa fare.**

1. `assicuraTabellaModelliDocumento(nomeSchema)` in `src/db/provision.ts`, dove vivono le altre
   `assicura…` dei tenant (idempotente,
   compatibile con i tenant esistenti) con `modelli_documento`: `id`, `tipo` (relazione,
   asseverazione, convocazione, memoria, verbale), `nome`, `contenuto` jsonb (il
   `ModelloDocumento`), `predefinito` boolean, `creato_il`, `aggiornato_il`.
2. `src/lib/documenti/modelliSpazio.ts` (+ test): validazione del JSON in ingresso con
   `ErroreModello`, un solo predefinito per tipo, ritorno al predefinito di codice se lo spazio
   non ne ha. Il modello di codice resta la rete di sicurezza: uno spazio senza modelli
   funziona come oggi.
3. Pagina `/spazio/[codice]/parametri/modelli-documento` con elenco, scelta del predefinito,
   editor del contenuto (textarea JSON con anteprima dei blocchi e delle variabili mancanti) e
   pulsante «Ripristina il modello di codice». Guardie: `soloAdmin: true` per scrivere,
   lettura con il modulo della pagina.
4. Il punto 1 usa il modello dello spazio se c'è, altrimenti quello di codice.

**Confini.** Non introdurre un editor visuale drag-and-drop: il JSON con anteprima basta e
regge il confronto con i modelli CNDCEC del punto 21. Non migrare i dati esistenti: non ce ne
sono.

**Accettazione.** Quattro controlli verdi; su copia del database, l'auto-inizializzazione applicata due
volte non cambia niente (idempotenza); in anteprima: creare un modello con una variabile in
più, scaricare il DOCX e vederla; cancellarlo e vedere che torna il modello di codice.

---

### Punto 3 — La checklist documentale del redigente (29 documenti, 7 sezioni)

`0.258.3` · **5 h** · schema: **sì** · dipende da: **A** · focus: L2, P9

**Obiettivo.** Sul percorso redigente manca la lista dei documenti da farsi dare dal debitore.
Sul percorso ente esistono già le richieste (`posizionePratica/richieste.ts`): qui si fa la
stessa cosa per chi redige la proposta.

**Cosa esiste.** `posizionePratica/richieste.ts` e `prontezza` (lato ente), `listaControllo`
(`src/lib/valutazione/listaControllo.ts`, 6 voci, solo simulazione ricevente), `documenti_origine` (archivio per spazio). Nessuna
checklist del redigente: verificato per assenza.

**Cosa fare.**

1. `src/lib/checklistDocumentale/catalogo.ts` (+ test): i 29 documenti in 7 sezioni
   (anagrafica e soci; situazione contabile; indebitamento; patrimonio e garanzie; contenzioso
   e protesti; personale e fisco; proposta e piano). Ogni voce: codice, sezione, titolo, cosa
   serve, obbligatoria o eventuale, da quale canale può arrivare caricata. **Le voci normative
   e i riferimenti si prendono dal dossier o dal committente, non si inventano.**
2. `assicuraTabellaChecklistDocumentale(nomeSchema)`: `checklist_documentale` con
   `azienda_id`, `codice_documento`, `stato` (`MANCANTE | RICEVUTO | NON_PERTINENTE`),
   `documento_id` (facoltativo, verso `documenti_origine`), note, date.
3. `src/lib/checklistDocumentale/stato.ts` (+ test): stato per voce, percentuale di
   completezza, elenco dei mancanti obbligatori; una voce `NON_PERTINENTE` non conta come
   mancante ma resta visibile con il motivo.
4. Pagina nel percorso redigente (accanto ai documenti dello scenario), con le 7 sezioni, il
   collegamento al file caricato, e il pulsante che genera la richiesta da mandare al debitore
   (testo, non invio: il perimetro è «non invia»).

**Confini.** Non duplicare le richieste dell'ente: sono un'altra cosa (ente → azienda). Non
inviare nulla, non firmare nulla, non depositare nulla.

**Accettazione.** Quattro controlli verdi; in anteprima: 29 voci in 7 sezioni, marcare
`RICEVUTO` e `NON_PERTINENTE`, ricaricare la pagina e ritrovare gli stati; la percentuale
scende e sale di conseguenza.

---

### Punto 4 — I redditi del nucleo familiare entrano nel fascicolo

`0.258.4` · **6 h** · schema: **sì** · dipende da: **A** · focus: P3, P7

**Obiettivo.** Il quadro reddituale non esiste: `nucleo familiare` e `redditi per membro` non
compaiono nel codice. Senza questo dato i punti 13 e 15 (minimo vitale, sostenibilità) non
hanno su cosa poggiare.

**Cosa esiste.** Il quadro debitorio (proposta, posizione ente, certificazione, triage) e
quello patrimoniale da bilancio; `fascicolo/evidenza.ts` con i quattro stati e l'impronta
SHA-256; lo stato `IMPORTO_NON_NOTO` distinto da zero (P8).

**Cosa fare.**

1. `assicuraTabellaNucleoFamiliare(nomeSchema)`: `nucleo_familiare` con `azienda_id`,
   `membro` (ruolo e iniziali, non il nome se non serve), `anno`, `reddito` numerico,
   `fonte` (`documento_id`, facoltativo), `evidenza` (documento e passo, come il contratto di
   `evidenza.ts`), `note`. Un reddito senza fonte resta ammesso ma è marcato «da documentare».
2. `src/lib/redditi/quadro.ts` (+ test): totali per anno, per membro, media, numero di
   percettori; un anno senza dati è `IMPORTO_NON_NOTO`, mai zero; somma che include un dato
   mancante è dichiarata incompleta, non arrotondata.
3. UI nel percorso redigente: tabella modificabile (aggiungi membro, aggiungi anno), con
   l'evidenza accanto e il segnaposto per il buco.
4. Il quadro reddituale entra nella relazione (e nel DOCX del punto 1): tabella per anno e
   membro, con la riga «totale dichiarato» e la riga «mancante».

**Confini.** Non calcolare qui il minimo vitale (punto 13) né la sostenibilità (punto 15):
questo punto raccoglie e mostra il dato. Non leggere i redditi da un PDF con l'AI (punto 12).

**Accettazione.** Quattro controlli verdi; in anteprima: due membri, due anni, un anno con un
dato mancante; la relazione mostra il buco come `[mancante]` e il totale come incompleto.

---

### Punto 5 — La quadratura del riparto

`0.258.5` · **5 h** · schema: **no** · dipende da: punto 4 solo per il lato reddituale se lo si
include nel documento; il calcolo è indipendente · focus: D4

**Obiettivo.** La quadratura che abbiamo confronta la stessa cifra fra fonti diverse
(`quadraturaCredito`, tolleranza 1 €). Manca quella del **riparto**: somma delle offerte
contro la base distribuibile, capienza per classe, rango. È il controllo che un revisore fa a
mano.

**Cosa esiste.** `src/lib/posizionePratica/quadratura.ts` (`quadraturaCredito`, tolleranza 1 €),
`src/lib/posizionePratica/composizione.ts` (che la impiega con prontezza e break-even),
`ScenariPerClasse` (`src/lib/debitiEnte/classificazioneCredito.ts`), `confrontoScenario`
(`src/app/actions/confrontoScenario.ts`), `stimaSenzaProvvedimento`
(`src/lib/giudice/stimaSenzaProvvedimento.ts`).

**Cosa fare.**

1. `src/lib/proposta/quadraturaRiparto.ts` (+ test): **quattro** verifiche, ognuna con esito
   `SUPERATA | NON_SUPERATA | NON_VERIFICABILE` (mai «superata» per assenza di dati): capienza
   per classe ≤ risorse attribuite alla classe, offerta delle sole righe dell'ente; rispetto del
   rango (nessuna classe di rango inferiore pagata più della superiore); totale del riparto =
   base distribuibile, cioè il minore fra cassa e debiti ammessi **dell'ente**; tolleranza dichiarata (1 €, come `quadraturaCredito`) come
   riga di sintesi. Nella `0.258.6` sono uscite due righe che non dicevano nulla di proprio:
   «offerte = cassa» era la stessa verifica della base finché il soddisfacimento è parziale, e
   «spese coperte» rifaceva il conto lordo − netto che gli scenari hanno già fatto. La `0.258.7`
   e la `0.258.8` hanno portato capienza e base sullo stesso perimetro delle righe dell'ente
   (`rilevante_per_ente`), perché la cassa è il realizzo del solo credito dell'ente.
2. Serve una funzione di composizione input→esiti che legga scenari, classi e cassa già
   esistenti, senza nuovo schema.
3. Nella pagina del confronto scenari e nella relazione: riquadro «Quadratura del riparto»
   con le quattro righe, l'esito e il numero che non torna. Legenda colori secondo
   `src/lib/colori/significato.ts` (+ `<LegendaColori>`).
4. Nel DOCX: una tabella con le quattro verifiche.

**Confini.** Non cambiare `quadraturaCredito` né le formule di ricevibilità: questo è un
controllo in più, non un altro motore. Soglie e tolleranze si scrivono in un solo posto e con
il loro test.

**Accettazione.** Quattro controlli verdi; test che coprono ognuna delle quattro righe, compreso
«non verificabile»; in anteprima: uno scenario con una classe che sfora e il riquadro che dice
quale e di quanto.

---

### Punto 6 — Il verbale dell'incontro

`0.258.9` · **5 h** · schema: **no** · dipende da: punto 1 (per il DOCX) · focus: D5

**Obiettivo.** Degli atti che compongono la procedura manca il verbale dell'incontro con i
creditori: oggi ci sono asseverazione, convocazione e memoria.

**Cosa esiste.** `DOCUMENTI_CORREDO` (`src/lib/documentiCorredo/costanti.ts`, tre tipi),
`generaDocumentoCorredoAction` con il suo prompt per tipo, `assicuraTabellaDocumentiCorredo`
(`src/db/provision.ts`; la colonna `tipo` è testo: nessuno schema nuovo).

**Cosa fare.**

1. Aggiungere `VERBALE` ai tipi e ai metadati (`sempre: false`, sottotitolo che dice cos'è).
2. Voce dedicata nel prompt di `documentiCorredo.ts`: data e luogo dell'incontro, presenti,
   creditori rappresentati, punti trattati, posizioni espresse, accordi raggiunti, punti
   aperti, rinvio. Ciò che non è stato detto nell'incontro **non** si inventa: si scrive
   «non risulta».
3. UI: la card compare in `DocumentiCorredoRedigente.tsx`; il testo è modificabile come gli
   altri; il DOCX esce come al punto 1.
4. Test: il testo generato per il verbale contiene le sezioni obbligatorie e il segnaposto
   quando un dato manca.

**Confini.** Non è un verbale firmato né un atto depositabile: resta una bozza, e la pagina lo
dice. Nessun invio, nessuna firma (perimetro D6).

**Accettazione.** Quattro controlli verdi; in anteprima: la card del verbale fra i documenti di
corredo, la generazione della bozza, il salvataggio e lo scarico del DOCX; su una proposta ricevuta
l'azione rifiuta (come già fanno gli altri corredo). Il punto si chiude quando il file è stato aperto
in Word.

---

### Punto 7 — OMI e ipoteche nel quadro patrimoniale

`0.258.10` · **7 h** · schema: **sì** · dipende da: **A** e **D** · focus: P3, P7, P5

**Obiettivo.** Il patrimoniale oggi viene solo dal bilancio: attivo e passivo. Per dire quanto
vale un immobile servono le quotazioni OMI; per dire quanto è già impegnato servono le
ipoteche. Entrambe sono assenti dal codice (verificato per assenza).

**Cosa esiste.** Il quadro patrimoniale da bilancio, la visura (`src/lib/visura/fatti.ts`, estrazione con
documento e passo), il contratto dell'evidenza del punto 4. Nessun valore di mercato né
ipoteca nel codice: verificato per assenza, si parte da zero.

**Cosa fare.**

1. Prerequisito **D**: se le quotazioni arrivano come file, `src/lib/omi/importa.ts` (+ test)
   le legge in `quotazioni_omi` (comune, provincia, zona, tipologia, stato, €/m², semestre);
   se arrivano dagli open data, la stessa tabella con lo stesso schema. **Un importo senza
   semestre e fonte non entra.**
2. `assicuraTabellaOmi(nomeSchema)` e `assicuraTabellaImmobiliIpoteche(nomeSchema)`
   (immobile: comune, zona OMI, tipologia, m², quota; ipoteca: creditore, importo, grado, data,
   trascrizione, documento).
3. `src/lib/patrimoniale/valore.ts` (+ test): valore OMI = m² × €/m² × quota, con il semestre
   dichiarato; se manca la zona, `NON_VALUTABILE` e il motivo, mai una stima; esposizione
   ipotecaria per immobile e totale; patrimonio netto = valore − ipoteche − altri debiti
   garantiti.
4. UI nel percorso redigente: elenco immobili con la quotazione scelta (e la possibilità di
   cambiare zona), elenco ipoteche con il documento di origine. Nella relazione e nel DOCX:
   tabella immobili (valore, fonte, semestre) e tabella ipoteche, con i totali.
5. Test del caso limite: immobile senza zona OMI → il patrimonio totale è dichiarato
   incompleto, non più basso.

**Confini.** Non inventare valori di mercato né usare l'AI per stimare un immobile. Non
scaricare quotazioni da un sito senza una decisione del committente sulla fonte.

**Accettazione.** Quattro controlli verdi; in anteprima: due immobili, uno con OMI e uno
senza; il totale dice «incompleto» e indica quale immobile lo rende tale; la relazione riporta
la fonte e il semestre di ogni valore.

---

### Punto 8 — L'esito della procedura diventa un dato

`0.258.11` · **4 h** · schema: **sì** · dipende da: **A** · focus: M3 (esiti), D3

**Obiettivo.** Leggiamo i decreti (`giudice/lettura`) ma non registriamo l'esito: non esiste
un campo `esito_procedura` né un aggregato. Senza questo, «quante omologhe» non è una domanda
a cui il prodotto sa rispondere.

**Cosa esiste.** `src/lib/giudice/lettura.ts` (legge il decreto e restituisce i dati con
documento e passo), `src/app/actions/istruttoriaGiudice.ts`, le tabelle dello scenario. Nessun campo di esito.

**Cosa fare.**

1. `assicuraTabellaEsitoProcedura(nomeSchema)`: `esito_procedura` con `scenario_id`,
   `esito` (`OMOLOGATA | RIGETTATA | IN_CORSO | ALTRO`), `data_provvedimento`, `tribunale`,
   `documento_id`, `note`, `registrato_da`, `registrato_il`.
2. `src/lib/esiti/lettura.ts` (+ test): dal testo del decreto propone l'esito con documento e
   passo; se il passo non si ritrova, non propone nulla (contratto D1). Il salvataggio è sempre
   una conferma umana.
3. UI: nel fascicolo dello scenario, un riquadro «Esito» con l'esito proposto da confermare,
   la data, il documento e chi ha registrato. Modificabile; ogni modifica conserva la storia
   (chi, quando, da cosa a cosa).
4. Query di aggregazione per spazio: conteggi per esito e per anno. Nessuna statistica
   pubblica, nessun nome: serve al punto 9 e al punto 17.

**Confini.** Non dedurre l'esito da una somiglianza né da una ricerca web. Non toccare il
processo di lettura esistente: si aggiunge il salvataggio.

**Accettazione.** Quattro controlli verdi; in anteprima: registrare un esito da un decreto
vero, modificarlo, vedere la storia; la query di aggregazione conta 1.

---

### Punto 9 — La misura che oggi non abbiamo

`0.258.12` · **4 h** · schema: **no** · dipende da: punti 4, 8 e da `src/lib/fascicolo/evidenza.ts`
esistente · focus: debolezze condivise (accuratezza, esiti, falso negativo)

**Obiettivo.** Non abbiamo nessuna metrica: i test misurano il codice, non l'estrazione. Questo
punto rende visibili tre numeri che il prodotto può già calcolare, senza inventarne altri: la
quota di cifre con un'evidenza, il tasso di omologa sui casi registrati, i dati che il sistema
non ha proposto.

**Cosa esiste.** `src/lib/fascicolo/evidenza.ts` (quattro stati, impronta, riconciliazione
importi),
`documenti_origine`, gli esiti del punto 8, lo stato `IMPORTO_NON_NOTO`.

**Cosa fare.**

1. `src/lib/misura/metriche.ts` (+ test): tre metriche, ognuna con numeratore, denominatore,
   periodo e **i casi esclusi dichiarati**:
   - _copertura dell'evidenza_: righe con evidenza / righe totali (per scenario e per spazio);
   - _esiti_: omologate / casi con esito registrato (e quanti sono «in corso»);
   - _non proposto_: righe o campi che il sistema ha lasciato vuoti o `IMPORTO_NON_NOTO`
     / campi attesi. Il falso negativo non si stima: si conta.
2. Pagina di lettura (solo admin di spazio), con periodo, numeri assoluti, percentuale e la
   frase che dice su quanti casi è calcolata. Un denominatore piccolo si dichiara («su 3 casi»).
3. Test: denominatore zero → «non calcolabile», non 0%.

**Confini.** Non pubblicare un numero fuori dallo spazio, non usarlo in materiali commerciali,
non chiamarlo «accuratezza» finché il punto 18 non ne definisce il metodo. Qui si chiama
«copertura dell'evidenza».

**Accettazione.** Quattro controlli verdi; in anteprima: i tre numeri su uno scenario di prova,
con il denominatore visibile accanto a ogni percentuale.

---

## 5. Sessione 2 — M1 fascicolo generico, M2 meritevolezza e reddito (punti 10–15)

### Punto 10 — Un fascicolo qualsiasi: caricamento multiplo e classificazione

`0.259.0` · **9 h** · schema: **sì** (estensione di `documenti_origine`) · dipende da: **A** · focus: P1, P2, D1

**Obiettivo.** Oggi ci sono otto canali tipizzati: chi arriva con una cartella di 40 file deve
sapere in anticipo dove metterli. Questo punto apre un canale unico che accetta il fascicolo
come arriva, lo classifica e lo distribuisce.

**Cosa esiste.** `src/app/actions/documentiOrigine.ts` (archivio per spazio, 25 MB per
chiamata), `src/lib/proposta/primaLettura.ts` (classifica 5 tipi del plico della proposta, solo
ricevente), `src/lib/fascicolo/evidenza.ts`, `src/lib/blobStore.ts`.

**Cosa fare.**

1. Estendere `documenti_origine` (idempotente, con default per le righe esistenti):
   `tipo_classificato` (cartella, visura, CRIF, centrale rischi, AER, estratto conto,
   dichiarazione redditi, protesti, ipoteche, atto, altro), `classificazione_fonte`
   (`UTENTE | AI | REGOLA`), `classificazione_confermata` boolean, `pagina_da`, `pagina_a`.
2. Caricamento multiplo (fino a 100 file, PDF/PNG/JPG) con coda: ogni file ha stato
   (`IN_CODA | CLASSIFICATO | DA_CONFERMARE | ERRORE`), i fallimenti non fermano gli altri.
   Il limite per chiamata si aggira con più chiamate, non alzando il limite del blob.
3. `src/lib/fascicolo/classifica.ts` (+ test): prima le regole sul nome e sul tipo MIME, poi
   l'AI per i dubbi; ogni classificazione AI porta la pagina e il passo che l'ha giustificata,
   e senza passo resta `DA_CONFERMARE`. Nessun file resta senza stato.
4. Schermata di conferma: elenco per tipo proposto, con la possibilità di spostare un file e
   la traccia di chi l'ha fatto. I file confermati entrano nel canale tipizzato che li sa
   leggere (visura, primaLettura, debiti triage…), gli altri restano nel fascicolo come
   consultabili.

**Confini.** Nessuna estrazione di dati in questo punto (è il 12). Nessun OCR (è l'11):
un PDF scansionato si classifica dal nome e dal contesto, e resta `DA_CONFERMARE`.

**Accettazione.** Quattro controlli verdi; in anteprima: caricare 12 file misti, vederli
classificati con il motivo, spostarne due, ricaricare la pagina e ritrovare tutto; un file
corrotto finisce in `ERRORE` senza bloccare la coda.

---

### Punto 11 — Le scansioni diventano testo (OCR)

`0.259.1` · **9 h** · schema: **sì** (`testo_estratto` su `documenti_origine`) · dipende da: punto 10 · focus: P1

**Obiettivo.** Presolvia dichiara di leggere scansioni PDF, PNG e JPG. Noi no: nessun OCR nel
repository. Senza testo, i file del punto 10 sono solo classificati.

**Decisione da prendere all'inizio del punto** (mezz'ora, con il committente, non da soli):

- **A. OCR locale** (`tesseract.js` o `pdftotext` nel container): funziona anche sul server
  on-premise e in portable, nessun dato esce, qualità più bassa sulle scansioni storte,
  dipendenza pesante da distribuire.
- **B. Visione via Anthropic** (già in casa): qualità migliore su tabelle e documenti storti,
  ma i documenti escono verso il fornitore, costo per pagina, e sul server on-premise può
  essere vietato.
  L'agente prepara le due strade e le stima su un file vero del committente; la scelta si scrive
  qui, in una riga, con la data.

**Cosa esiste.** `src/lib/blobStore.ts`, i documenti del punto 10, `src/lib/serviziEsterni.ts`
per gli errori di rete, `src/lib/limiteAi.ts` per il consumo.

**Cosa fare (comune alle due strade).**

1. `testo_estratto` (testo), `estrazione_stato` (`DA_FARE | FATTO | FALLITO | NON_NECESSARIO`),
   `estrazione_motore` (nome e versione), `estrazione_il`.
2. `src/lib/fascicolo/estraiTesto.ts` (+ test): PDF con testo → estrazione diretta, nessun
   OCR; scansione → OCR; immagine → OCR; file cifrato o illeggibile → `FALLITO` con il motivo.
   Deterministico sul testo già estratto: si estrae una volta, non a ogni lettura.
3. Coda con ripresa: un documento `FALLITO` si può ritentare; uno `FATTO` non si rifà da solo.
4. Nel fascicolo: «testo estratto» visibile con il motore e la data, perché un OCR sbagliato
   si deve poter riconoscere.

**Confini.** Non modificare il testo estratto a mano (nessun editor): se è illeggibile si
ricarica il file. Nessuna estrazione di dati qui.

**Accettazione.** Quattro controlli verdi; su un PDF scansionato vero del committente: testo
estratto, motore e data visibili, e il testo ritrovabile in una ricerca. Se il file non è
leggibile, `FALLITO` con il motivo, non un testo inventato.

---

### Punto 12 — Ogni dato ha il suo passo, su tutte le fonti

`0.259.2` · **8 h** · schema: **no** · dipende da: punti 10 e 11 · focus: D1, P1, P4

**Obiettivo.** Il contratto «se il brano non si ritrova, il dato non viene proposto» esiste ma
non è applicato riga per riga: le righe importate prima delle impronte non hanno documento, e
il fascicolo lo dichiara. Questo punto chiude quel buco su tutte le fonti.

**Cosa esiste.** `src/lib/proposta/primaLettura.ts` e `src/lib/giudice/lettura.ts` (chiedono documento e passo,
`null` se non c'è), `src/lib/visura/fatti.ts`, `src/lib/fascicolo/evidenza.ts` con i quattro
stati, i documenti dei punti 10–11
con il testo estratto.

**Cosa fare.**

1. `src/lib/fascicolo/provenienza.ts` (+ test): da un valore estratto (importo, data, testo) a
   un'evidenza `{documentoId, pagina, passoLetterale, impronta}`; la ricerca del passo è
   letterale sul testo estratto, con normalizzazione di spazi e a capo. Se il passo non si
   ritrova: il valore **non** viene proposto, e la riga resta «senza provenienza» con il
   motivo.
2. Applicarla a tutti i campi che oggi nascono dall'AI: proposta, visura, decreto, debiti,
   crediti, immobili, redditi. Un elenco in un solo posto (`FONTI_CON_PROVENIENZA`) così un
   campo nuovo non può nascerne senza.
3. Schermata «dati senza provenienza» per scenario: elenco, fonte, motivo, e i due rimedi
   (ricaricare il documento, inserire a mano). La relazione dichiara quanti sono.
4. Test: passo con spazi diversi, passo con accenti, passo assente, testo OCR con un carattere
   sbagliato (quest'ultimo non deve passare: meglio non proporre che proporre male).

**Confini.** Non riscrivere i canali esistenti: si aggiunge il controllo. Non cancellare dati
importati prima: si marcano come «senza provenienza», non si buttano.

**Accettazione.** Quattro controlli verdi; in anteprima: un valore con passo corretto passa,
uno con passo inesistente non viene proposto e finisce nell'elenco dei senza provenienza; il
DOCX della relazione riporta il conteggio.

---

### Punto 13 — Il minimo vitale ISTAT

`0.259.3` · **8 h** · schema: **sì** (tabella importi) · dipende da: **B**, punti 4 e 12 · focus: P9, P3

**Obiettivo.** «Minimo vitale» non compare nel codice. Serve per dire se il piano lascia al
debitore e alla famiglia quanto serve a vivere, e per valutare la meritevolezza (punto 15).

**Cosa esiste.** Il quadro reddituale (punto 4), il nucleo familiare come dato, gli importi
ISTAT per il settore (`src/app/actions/datiSettore.ts`), nessuna tabella del minimo vitale.

**Cosa fare.**

1. Prerequisito **B**: `src/lib/minimoVitale/importa.ts` (+ test) legge la tabella fornita
   (anno, componenti, importo mensile o annuo: lo dice il file) in `minimo_vitale_istat`, con
   la fonte e l'anno. **Nessun importo nel codice**: se la tabella manca, il calcolo è
   `NON_VERIFICABILE` e lo dice.
2. `src/lib/minimoVitale/calcolo.ts` (+ test): minimo per nucleo, confronto con i redditi
   (punto 4), residuo disponibile per i creditori; anni e componenti mancanti = non
   calcolabile; inflazione o rivalutazione **solo** se la tabella la prevede.
3. Nella relazione: riquadro «Minimo vitale e residuo», con l'anno della tabella, il numero di
   componenti e il residuo. Nel DOCX: una tabella con le stesse righe.
4. Un avviso esplicito quando la tabella è più vecchia dell'anno della proposta: il numero
   resta ma si dichiara l'anno.

**Confini.** Non inventare importi né interpolare componenti non presenti. Non usare il minimo
vitale come soglia normativa di rigetto: è un dato di sostenibilità, non una regola di
ricevibilità.

**Accettazione.** Quattro controlli verdi; con una tabella di prova: nucleo di 3, redditi del
punto 4, residuo corretto; senza tabella: `NON_VERIFICABILE` e nessun numero.

---

### Punto 14 — La meritevolezza: atti di disposizione, colpa grave, CRIF contro estratti

`0.259.4` · **8 h** · schema: **sì** (esiti e scostamenti) · dipende da: punti 10 e 12 · focus: P9

**Obiettivo.** Tre delle voci che fanno rigettare una proposta non esistono nel codice:
`atti di disposizione`, `colpa grave`, e il confronto CRIF contro estratti conto. Questo punto
le rende verificabili, con la prova.

**Cosa esiste.** `src/app/actions/confrontoLiquidatorio.ts` (alternativa liquidatoria, coperta),
le richieste
dell'ente (documenti mancanti lato ente), i documenti del punto 10 (CRIF, estratti conto),
la provenienza del punto 12. Nulla su atti di disposizione e colpa grave.

**Cosa fare.**

1. `atti_di_disposizione` (scenario, tipo, bene, importo, data, controparte, documento,
   valutazione `DA_VALUTARE | SPIEGATO | NON_SPIEGATO`, nota). La finestra temporale e i tipi
   rilevanti si prendono dal dossier o dal committente: **non si inventano**. L'AI propone i
   candidati leggendo gli estratti conto, con documento e passo; l'utente valuta.
2. `colpa_grave`: una scheda con le circostanze da verificare (dichiarazioni, tenuta
   contabile, operazioni, rapporti con i creditori), ognuna con stato e prova; nessun
   giudizio automatico: il sistema raccoglie, il professionista decide.
3. `src/lib/meritevolezza/scostamenti.ts` (+ test): confronto CRIF (esposizioni dichiarate)
   contro estratti conto (saldi e movimenti), per creditore e per periodo, con tolleranza
   dichiarata; ogni scostamento ha i due documenti e i due importi. Importi non confrontabili
   = `NON_CONFRONTABILE`, mai zero.
4. Nella relazione: una sezione «Meritevolezza», con i tre blocchi, gli scostamenti e i
   candidati non spiegati. Nel DOCX la stessa sezione.

**Confini.** Nessuna soglia normativa inventata, nessun «punteggio di meritevolezza»: il
prodotto mostra i fatti e lascia la valutazione. Nessun invio, nessuna firma.

**Accettazione.** Quattro controlli verdi; in anteprima: un CRIF e un estratto conto con uno
scostamento di 12.000 €, che compare con i due documenti; un atto di disposizione candidato,
marcato «non spiegato», che la relazione elenca.

---

### Punto 15 — Sostenibilità e merito: il piano regge il minimo vitale e il reddito

`0.259.5` · **8 h** · schema: **no** · dipende da: punti 4, 13, 14 · focus: P9, P3, M2

**Obiettivo.** Chiudere M2: i dati dei punti 4, 13 e 14 diventano una valutazione unica di
sostenibilità, quella che oggi si fa a mano e che nessun benchmark copre insieme.

**Cosa esiste.** Quadro reddituale (4), minimo vitale (13), meritevolezza (14), rate del piano
e `ScenariPerClasse`.

**Cosa fare.**

1. `src/lib/meritevolezza/sostenibilita.ts` (+ test): rate del piano contro residuo disponibile
   (redditi − minimo vitale), per anno; margine; anni in cui il piano non regge; tre esiti
   `SOSTENIBILE | SOSTENIBILE_CON_CONDIZIONI | NON_SOSTENIBILE`, con i numeri che li
   giustificano. Dato mancante = `NON_VERIFICABILE`.
2. Nel riquadro della relazione, un blocco unico «Merito e sostenibilità» che unisce i tre
   punti con i loro esiti, senza nascondere quelli non verificabili.
3. Nel DOCX: una pagina con il blocco e la tabella anno per anno.
4. Test del caso peggiore: redditi presenti e minimo vitale vecchio di due anni → l'esito
   dichiara l'anno della tabella e non finge certezza.

**Confini.** Non trasformarlo in un punteggio né in una decisione automatica. Nessun testo
dell'AI che affermi la meritevolezza al posto del professionista (il controllo REV-025 già
vieta al sistema di attribuirsi ruoli professionali: verificarlo qui).

**Accettazione.** Quattro controlli verdi; in anteprima: uno scenario sostenibile e uno no,
con i numeri a schermo e nel DOCX; una voce mancante che rende l'esito «non verificabile»
invece di «non sostenibile».

---

## 6. Sessione 3 — M3 corpus e misura, M4 atti e procedure (punti 16–21)

### Punto 16 — Il corpus delle procedure omologate

`0.260.0` · **10 h** · schema: **sì** · dipende da: **C**, punto 8 · focus: P10

**Obiettivo.** Nessun corpus nel repository: il confronto liquidatorio usa la ricerca web del
fornitore AI. Questo punto costruisce una banca dati nostra, con casi omologati e la loro
struttura, per confrontare una proposta con casi simili e citarli.

**Cosa esiste.** `confrontoLiquidatorio` (cinque ricerche web), gli esiti del punto 8, il
fascicolo con provenienza (12).

**Cosa fare.**

1. Prerequisito **C**: `src/lib/corpus/importa.ts` (+ test) legge i decreti/proposte forniti
   (anche anonimizzati) e ne estrae la scheda: tipo di procedura, settore ATECO, classe di
   debito, percentuale di soddisfacimento, durata, presenza di transazione fiscale, esito,
   tribunale (o solo regione, se anonimizzato), anno.
2. `corpus_procedure` (globale, non per tenant) + `corpus_casi` con il testo del provvedimento;
   ricerca per similarità dichiarata (non «l'AI dice che è simile»): filtro sui campi, poi
   ordinamento per distanza, con i pesi scritti nel codice e nei test.
3. Nella relazione: «Casi omologati comparabili», con i numeri del caso, la distanza e il
   riferimento al provvedimento. Se non ci sono casi comparabili, si dice: nessun risultato
   inventato.
4. Un caso del corpus non è un precedente vincolante e la pagina lo dichiara.

**Confini.** Nessun testo di un decreto reale senza che il committente l'abbia fornito
(anonimizzato o no). Nessuna ricerca web spacciata per corpus. Il corpus non si popola da
solo raccogliendo provvedimenti in rete.

**Accettazione.** Quattro controlli verdi; con 10 casi di prova: una ricerca per settore e
classe restituisce i casi giusti nell'ordine giusto; zero casi → «nessun caso comparabile»;
la relazione cita i casi con il loro riferimento.

---

### Punto 17 — Esiti e tasso di omologa per spazio

`0.260.1` · **8 h** · schema: **no** · dipende da: punto 8 · focus: M3

**Obiettivo.** Il dato sugli esiti esiste (punto 8) ma non produce una lettura: quanti casi,
quante omologhe, in quanto tempo, per tipo di procedura e per tribunale. È la misura che
nessuno dei tre benchmark dichiara di avere.

**Cosa esiste.** `esito_procedura` (punto 8), gli scenari con date, gli aggregati del punto 9.

**Cosa fare.**

1. `src/lib/esiti/statistiche.ts` (+ test): casi per esito, tasso di omologa, distribuzione per
   anno, per tipo di procedura, per tribunale; tempo fra deposito e provvedimento dove le date
   ci sono; casi esclusi dichiarati (in corso, esito altro, data mancante).
2. Pagina di lettura (admin di spazio) con i numeri assoluti accanto alle percentuali e il
   periodo; esportazione in Excel con `src/lib/xbrl/reportExport.ts` (il pattern esiste già).
3. Nella relazione di uno scenario concluso: una riga che dice l'esito e la data, nulla di più.

**Confini.** Nessun confronto fra spazi, nessun dato aggregato fra tenant. Nessuna
pubblicazione. Un denominatore sotto 5 casi si mostra ma si dichiara non significativo.

**Accettazione.** Quattro controlli verdi; in anteprima: 6 casi (4 omologhe, 1 rigettata, 1 in
corso) → tasso 4/5 con «1 in corso escluso»; Excel esportato con gli stessi numeri.

---

### Punto 18 — Accuratezza e falso negativo: il metodo, non lo slogan

`0.260.2` · **8 h** · schema: **no** · dipende da: punti 9, 12, 17 · focus: M3, debolezze condivise

**Obiettivo.** Rendere dicibile «quanto siamo accurati» senza mentire: definire il metodo,
misurarlo su casi veri, dichiarare il falso negativo. Il punto 9 ha aperto i numeri; qui
diventano un metodo con un nome.

**Cosa esiste.** Copertura dell'evidenza (9), provenienza riga per riga (12), esiti (17),
fascicoli con documenti.

**Cosa fare.**

1. `src/lib/misura/accuratezza.ts` (+ test): definizioni scritte nel codice:
   - _precisione_: valori proposti che trovano un'evidenza letterale (12) / valori proposti;
   - _falso negativo_: valori attesi e non proposti (campi vuoti o `IMPORTO_NON_NOTO` con il
     documento presente e una cifra leggibile) / valori attesi;
   - _accettazione umana_: valori confermati senza modifica / valori proposti.
2. Una verifica su un campione: per ogni scenario, la scheda dice quali valori sono stati
   proposti, quali confermati, quali corretti (la storia delle modifiche c'è già) e quali non
   proposti pur essendo nel documento. Il denominatore è sempre visibile.
3. Rendiconto mensile per spazio (Excel e pagina), con il metodo scritto in testa al foglio:
   senza metodo, il numero non si esporta.
4. Test: un valore corretto a mano conta come «proposto e corretto», non come «non proposto».

**Confini.** Nessun numero presentato come «accuratezza» senza il metodo accanto. Nessun dato
fuori dallo spazio. Nessun set di riferimento costruito dall'AI e spacciato per verità.

**Accettazione.** Quattro controlli verdi; in anteprima: uno scenario con 10 valori proposti,
8 con evidenza, 2 corretti a mano → i tre numeri e il metodo; il foglio Excel riporta il
metodo e i denominatori.

---

### Punto 19 — Tre procedure che oggi non ci sono

`0.260.3` · **12 h** · schema: **sì** · dipende da: punto 15 · focus: D2, L6

**Obiettivo.** Concordato minore, liquidazione controllata ed esdebitazione: zero occorrenze
nel codice. Oggi la piattaforma sceglie fra sette strumenti ma solo due hanno una regola
collaudata. Questo punto porta a tre le procedure con regola, inquadramento e documenti.

**Cosa esiste.** `src/lib/proposta/inquadramento.ts` (percorsi REDIGENTE/RICEVENTE), gli
strumenti selezionabili, la ricevibilità a quattro livelli (`src/lib/proposta/ricevibilita.ts`), `soglie25novies`
(`src/app/actions/soglie25novies.ts`).

**Cosa fare.**

1. Per ciascuna delle tre: inquadramento (chi può, quando, cosa serve), controlli di
   ammissibilità come funzioni pure in `src/lib/procedure/` con i test, e i documenti che la
   procedura richiede (aggancio alla checklist del punto 3).
2. Le regole e i riferimenti normativi si prendono dal codice esistente, dal dossier e dalla
   `docs/CHECKLIST_VALIDAZIONE_NORMATIVA.md`; **importi e soglie non presenti si chiedono**.
   Ogni regola nuova entra anche nella checklist di validazione normativa.
3. Percorso guidato: la pagina unica sceglie la procedura e mostra solo i passi che le
   servono; quello che non si applica non compare (non un modulo unico con campi grigi).
4. Relazione e documenti di corredo per procedura: la relazione cambia i capitoli, il DOCX li
   segue.

**Confini.** Una procedura per volta, consegnata e verificata, non tre abbozzi: se il tempo
non basta, si chiude la prima e si scrive qui cosa resta. Nessuna soglia inventata.

**Accettazione.** Quattro controlli verdi; per ognuna delle tre: un caso ammissibile e uno no,
con il motivo; la pagina guida mostra i passi giusti; la relazione cambia i capitoli. Le
regole nuove sono nella checklist normativa.

---

### Punto 20 — Ricorso e riparto composti

`0.260.4` · **8 h** · schema: **no** · dipende da: punti 5 e 19 · focus: D5, L3

**Obiettivo.** Degli atti mancano il ricorso (i suoi capitoli) e il riparto. Il verbale c'è
(6), la quadratura del riparto c'è (5): qui diventano documenti.

**Cosa esiste.** Quadratura del riparto (5), verbale (6), relazione e corredo, il motore DOCX
con i modelli per spazio (2).

**Cosa fare.**

1. `src/lib/atti/ricorso.ts` (+ test): i capitoli (intestazione, fatti, requisiti, proposta e
   convenienza, riparto, conclusioni) composti dai dati già presenti; ogni capitolo che cita
   una cifra la prende da un valore con evidenza.
2. `src/lib/atti/riparto.ts` (+ test): tabella del riparto per classe e per creditore, con
   l'esito della quadratura in testa; se la quadratura non è superata, il documento esce con
   l'avviso, non con il numero nascosto.
3. Due nuovi tipi di corredo (`RICORSO`, `RIEPILOGO_RIPARTO`) con il loro prompt e il loro
   DOCX, secondo il modello dello spazio (2).
4. Test: un riparto che non quadra produce il documento con l'avviso e il dettaglio dello
   scostamento.

**Confini.** Nessun atto «pronto da depositare»: il file è una bozza, la pagina lo dice, e
nessun invio o firma (perimetro D6). Nessun capitolo scritto dall'AI che affermi fatti non
presenti nel fascicolo.

**Accettazione.** Quattro controlli verdi; in anteprima: ricorso e riparto generati su uno
scenario, con la quadratura in testa; uno scenario che non quadra → avviso visibile nel DOCX.

---

### Punto 21 — I modelli CNDCEC 2024 come predefiniti

`0.260.5` · **6 h** · schema: **no** · dipende da: punto 2 · focus: L3, P7

**Obiettivo.** Nessun template di atto nel prodotto. Con i modelli per spazio (2) il posto
esiste: qui si popola con i modelli CNDCEC 2024, come predefiniti che si possono copiare e
adattare.

**Cosa esiste.** Modelli per spazio (2), motore DOCX (1), i documenti di corredo e il ricorso
(6, 20).

**Cosa fare.**

1. I modelli CNDCEC 2024 forniti dal committente diventano `ModelloDocumento` in
   `src/lib/documenti/modelliCndcec.ts` (+ test): stessi blocchi, stesse variabili, nessun
   testo normativo riscritto a memoria.
2. «Crea dal modello CNDCEC» nella pagina dei modelli: copia nello spazio, con nome e data;
   l'originale resta, la copia è modificabile.
3. Le variabili che il modello chiede e che il prodotto non ha vengono elencate come mancanti
   (il motore lo fa già): è la lista del lavoro che resta, non un errore.
4. Test: ogni modello si risolve senza eccezioni con valori di prova, e dichiara le variabili
   mancanti attese.

**Confini.** I testi dei modelli si trascrivono dal documento fornito, non si ricostruiscono.
Se il committente non li fornisce, il punto si ferma e lo dice.

**Accettazione.** Quattro controlli verdi; in anteprima: creare un atto da un modello CNDCEC,
vedere le variabili mancanti, compilarle, scaricare il DOCX che Word apre.

---

---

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


## 7. Cosa può cambiare, e come si gestisce

- **Un punto si allarga oltre le ore.** Si ferma a un confine sensato, si consegna quello che
  è finito, e qui si scrive cosa resta e perché. Non si allarga in silenzio.
- **Un prerequisito manca.** Il punto si salta (o si fa la parte che non lo richiede) e si
  passa al successivo non bloccato: la tabella §8 dice cosa è bloccato.
- **Un punto si rivela sbagliato** (il dato non esiste, la norma è diversa, il tribunale non
  usa quel modello). Si scrive qui la correzione e si cambia il punto, non il codice di
  nascosto.
- **Un punto dipende da un altro punto non fatto** (19 da 15, 20 da 5 e 19, 21 da 2): non si
  anticipa il dipendente. L'ordine non è una preferenza, è una catena.

---

## 8. Stato (da aggiornare a ogni consegna)

Legenda: ⬜ da fare · 🟨 in corso · ⬛ fatto · ⛔ bloccato (con il prerequisito fra parentesi).

| #   | Versione | Punto                                               | Ore | Schema | Focus               | Stato | Commit    |
| --- | -------- | --------------------------------------------------- | --- | ------ | ------------------- | ----- | --------- |
| 1   | 0.258.0  | Relazione e corredo in DOCX                         | 5   | no     | P7, L3, D5          | 🟨    | `43e3725` |
| 2   | 0.258.2  | Modello del documento per spazio                    | 6   | sì     | L3, P7              | ⬜    | —         |
| 3   | 0.258.11 | Checklist documentale del redigente                 | 5   | sì     | L2, P9              | 🟨    | `7d2aaae` |
| 4   | 0.258.4  | Redditi del nucleo familiare                        | 6   | sì     | P3, P7              | ⬜    | —         |
| 5   | 0.258.5  | Quadratura del riparto                              | 5   | no     | D4                  | 🟨    | —         |
| 6   | 0.258.9  | Verbale dell'incontro                               | 5   | no     | D5                  | 🟨    | `5b9e8bd` |
| 7   | 0.258.10 | OMI e ipoteche nel patrimoniale                     | 7   | sì     | P3, P7, P5          | ⬜    | —         |
| 8   | 0.258.14 | Esito della procedura come dato                     | 4   | sì     | M3, D3              | 🟨    | `0d562c8` |
| 9   | 0.258.12 | Misura: evidenza, esiti, non proposto               | 4   | no     | debolezze condivise | ⬜    | —         |
| 10  | 0.259.0  | Fascicolo multiplo e classificazione (M1)           | 9   | sì     | P1, P2, D1          | ⬜    | —         |
| 11  | 0.259.1  | OCR delle scansioni (M1)                            | 9   | sì     | P1                  | ⬜    | —         |
| 12  | 0.259.2  | Provenienza riga per riga (M1)                      | 8   | no     | D1, P1, P4          | ⬜    | —         |
| 13  | 0.259.3  | Minimo vitale ISTAT (M2)                            | 8   | sì     | P9, P3              | ⬜    | —         |
| 14  | 0.259.4  | Meritevolezza: atti, colpa grave, CRIF (M2)         | 8   | sì     | P9                  | ⬜    | —         |
| 15  | 0.259.5  | Sostenibilità e merito (M2)                         | 8   | no     | P9, P3              | ⬜    | —         |
| 16  | 0.260.0  | Corpus delle omologate (M3)                         | 10  | sì     | P10                 | ⬜    | —         |
| 17  | 0.260.1  | Esiti e tasso di omologa (M3)                       | 8   | no     | M3                  | ⬜    | —         |
| 18  | 0.260.2  | Accuratezza e falso negativo (M3)                   | 8   | no     | M3                  | ⬜    | —         |
| 19  | 0.260.3  | Concordato minore, liquidazione, esdebitazione (M4) | 12  | sì     | D2, L6              | ⬜    | —         |
| 20  | 0.260.4  | Ricorso e riparto (M4)                              | 8   | no     | D5, L3              | ⬜    | —         |
| 21  | 0.260.5  | Modelli CNDCEC 2024 (M4)                            | 6   | no     | L3, P7              | ⬜    | —         |
| 22  | 0.260.6  | Ambiente di prova della fase redigente              | —   | no     | —                   | ⬛    | `__COMMIT__` |

**Punto 22**: aggiunto dal committente il 2026-12-24, fuori dalle sessioni 1–3. Stato ⬛; versione `0.260.6`; seed, pulsante e test in `src/lib/demo/percorsoRedigente.ts`, `src/lib/demo/caricaPercorsoRedigente.ts`, `src/app/actions/ambienteProvaRedigente.ts` e `src/components/spazio/BottoneAmbienteProvaRedigente.tsx`.

**Punto 1**: codice, controlli e anteprima sono fatti, ma l'accettazione chiede che un Word apra il
file: resta 🟨 finché il committente non l'ha visto (§9).

**Punto 3**: la checklist c'è — 29 voci in 7 sezioni, stato per azienda, richiesta al debitore — e
i quattro controlli sono verdi (2.480 test passati, 10 saltati, 17 todo). Le voci sono una
**bozza**: i titoli e le frasi «serve a» sono scritti per dare al committente qualcosa da
correggere, e i riferimenti normativi non sono inventati (il campo `riferimento` resta vuoto
finché non arrivano dal dossier). Resta 🟨 per due motivi: l'anteprima è bloccata dal Postgres
dedicato (**A**), e l'accettazione chiede di ricaricare la pagina e ritrovare gli stati, cosa
che senza quel database non si può fare in una consegna.


La PR **#40** (`sviluppo/punto-3` → `main`) è stata **fusa** il 2026-12-18 con il merge commit `1a96a0f`.

**Punto 5**: motore, riquadro e tabella DOCX sono fatti e i quattro controlli sono verdi; resta 🟨
perché l'accettazione chiede, in anteprima, uno scenario con una classe che sfora — e senza il
Postgres dedicato (**A**) la consegna toccherebbe il database delle demo. La `0.258.6` è una
correzione fuori piano dello stesso punto: le verifiche sono scese da sei a **quattro**, perché
«offerte = cassa» e la base distribuibile erano la stessa riga con un soddisfacimento parziale, e
«spese coperte» rifaceva il conto lordo − netto che gli scenari hanno già fatto. La `0.258.7`
chiude il perimetro della capienza: le offerte si contano sulle sole righe dell'ente, perché il
realizzo degli scenari è del suo credito. La `0.258.8` porta sullo stesso perimetro anche la base
distribuibile: il totale del riparto e i debiti ammessi della base si contano sulle righe
dell'ente, e senza righe dell'ente la verifica è «non verificabile», non zero.

**Punto 6**: il verbale c'è come documento di corredo eventuale, con la card, il salvataggio
manuale, la stampa/PDF e il DOCX come gli altri (il file prende titolo e nome dai metadati:
nessun ramo per tipo) e senza schema nuovo, perché `documenti_corredo.tipo` è già `TEXT`. I testi
dei prompt sono usciti dall'azione in `src/lib/documentiCorredo/prompt.ts`, che è un modulo puro:
in un file `'use server'` si esportano solo funzioni async, e il prompt è comportamento da provare.
Resta 🟨: l'anteprima è bloccata dal Postgres dedicato (**A**) e il DOCX non è stato aperto in Word.

**Punto 8**: tabelle `esito_procedura` (una riga per scenario) e `esito_procedura_storico` (chi,
quando, da cosa a cosa), `src/lib/esiti/lettura.ts` che propone l'esito con il passo che lo
afferma — senza passo, nessuna proposta — e `src/lib/esiti/conteggi.ts` con i casi per esito e per
anno dello spazio, senza percentuali. Il riquadro «Esito della procedura» sta nella sezione
«Documenti e Relazione» dello scenario, con la data, il tribunale, il documento, l'autore della
registrazione, la storia e i conteggi; «Proponi dal decreto» legge i documenti del provvedimento
con l'AI e arriva alla pagina come proposta da confermare. La versione è la `0.258.14`, il primo
numero libero dopo la `0.258.12` del punto 4 (la numerazione segue l'ordine di consegna). Provato
sul database: `esitoProcedura.test.ts` gira sul percorso vero di provisioning e sulle azioni vere,
su PGlite — registrazione, modifica con la storia «da/a», conteggi che contano 1, data impossibile
e esito fuori elenco rifiutati. La pagina non è stata guardata: in questa sessione il browser
condiviso non era disponibile, quindi il riquadro è verificato solo come presente nel bundle
della pagina `/proposta`. La proposta dal decreto non è stata provata: il demo PGlite non ha la
chiave AI.

La PR **#39** (`sviluppo/punto-8` → `main`) è aperta in bozza.

**Consegna del ramo.** La PR **#32** (`sviluppo/sessione-1` → `main`) è stata **fusa** il 2026-12-07
con il merge commit `500c74a`. La consegna sul commit `ce7f06d` era verificata: anteprime
`cciiplatform-main` e `cciiweb-40` pronte e CI 1 su 1 verde (run `47809679425`), versione del commit
`0.258.9` in `package.json`, in `APP_VERSION` e nel CHANGELOG. La produzione servita da Vercel è
**0.258.9**: la pagina di login di entrambi i progetti dichiara `data-versione="0.258.9"`, quindi la
release cloud è allineata a `main`. Anteprima pronta non vuol dire pagina guardata: lo scope Preview
di `DATABASE_URL` è ancora quello delle demo (**A**), quindi i punti 5 e 6 restano 🟨 anche se il loro
codice è ora in produzione. Il commit `ce7f06d` porta anche la correzione fuori piano della prova
dell'azzeramento, che non sfora più i 5 s sotto carico. Il commit del piano (`efc7fff`) ha rifatto
correre anteprima e CI: di nuovo verdi, perché anche la documentazione passa dalla stessa pipeline.

**La CI segue ogni ramo.** La PR **#33** (ramo `docs/ci-pr-bozza`) è stata **fusa** il 2026-12-07 con
il merge commit `e938891`. Il workflow parte su `push: branches: ['**']` oltre che su `pull_request`,
e il gruppo di concorrenza è il **commit**
(`ci-${{ github.event.pull_request.head.sha || github.sha }}`): il push e la PR dello stesso albero
non fanno due run. Una run **annullata non è un verdetto**: `statoCi` la ignora e, se sono annullate
tutte, l'esito è «assente», mentre un fallimento resta rosso. La modifica è di solo tooling e non ha
toccato la versione, che resta `0.258.9`. Prova sul ramo, prima del merge: run di push annullata in
0,2 min a favore di quella della PR (6,0 min, verde), ramo senza PR con run propria verde (3,7 min),
e i due controlli verdi sul merge commit.

Le versioni dei punti 2–9 sono slittate di una posizione perché la `0.258.1` è la correzione della
guardia del punto 1, fuori piano: il punto 2 parte da `0.258.2`. La `0.258.6` e la `0.258.7` sono altre due
correzioni fuori piano (punto 5: quattro verifiche invece di sei, e il perimetro della capienza):
i punti dal 6 al 9 slittano di due e la sessione 1 arriva a `0.258.11`; la `0.258.8` è la terza
correzione fuori piano (base distribuibile sullo stesso perimetro della capienza), i punti dal 6 al
9 slittano di tre e la sessione 1 arriva a `0.258.12`; il punto 10 resta `0.259.0`, perché il
numero segue l'ordine di consegna, non la posizione nella tabella.

**Totale**: 22 punti, 149 ore più le ore del punto 22 (da stimare), 22 versioni (più la `0.258.1`, la `0.258.6`, la `0.258.7` e la
`0.258.8`, che sono correzioni fuori piano e non punti). Le quattro macro: M1 = 10–12, M2 = 13–15,
M3 = 16–18, M4 = 19–21.

---

## 9. Registro delle consegne

Una riga per punto chiuso: data, versione, commit, esito di `npm run consegna`, cosa è stato
visto davvero (e cosa no).

| Data       | Punto                                            | Versione                            | Commit               | Anteprima                                     | Cosa è stato verificato                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------- | ------------------------------------------------ | ----------------------------------- | -------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-04 | 0.257.20 fuori piano                             | 0.257.20                            | `8bc6fc5`            | Ready (1 min 3 s)                             | motore DOCX e ZIP con 17 test; il DOCX non è mai stato aperto in Word                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-04 | 1 — Relazione e corredo in DOCX                  | 0.258.0                             | `cb54787`            | Ready (1 min 34 s)                            | quattro controlli verdi (261 file, 2.450 test passati); `daTesto` con 10 test; DOCX generato dal testo salvato, **non ancora aperto in Word**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-06 | 0.258.1 fuori piano: punto 1                     | 0.258.1                             | `b7e87c6`            | non eseguita                                  | la guardia di `scaricaCorredoDocx` chiede la lettura, non la scrittura, come `ottieniDocumentiCorredo`; `scaricaRelazioneDocx` non cambia. Quattro controlli verdi (261 file di test); anteprima non eseguita: senza il Postgres dedicato (**A**) la consegna toccherebbe il database delle demo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-06 | 5 — Quadratura del riparto                       | 0.258.5                             | `433ae44`            | non eseguita                                  | sei verifiche con tre esiti e i test dei sei casi (più tolleranza, base distribuibile e assenza di dati); riquadro nel confronto e in testa alla relazione, tabella nel DOCX. Quattro controlli verdi (2.459 test passati, 10 saltati); anteprima non eseguita: senza il Postgres dedicato (**A**) la consegna toccherebbe il database delle demo, quindi lo scenario con la classe che sfora non è stato visto in pagina                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-07 | 0.258.6 fuori piano: punto 5                     | 0.258.6                             | `281e234`            | non eseguita                                  | quattro verifiche invece di sei: via «offerte e cassa» (con un soddisfacimento parziale era la stessa verifica della base distribuibile) e via «spese coperte» (il lordo − netto che gli scenari hanno già fatto). Test aggiornati e tabella del DOCX dietro; quattro controlli verdi (2.460 test passati, 10 saltati). Anteprima non eseguita: senza il Postgres dedicato (**A**) la consegna toccherebbe il database delle demo                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-12-10 | 8 — Esito della procedura come dato              | 0.258.13                            | `1c8d08e`            | non eseguita                                  | tabelle `esito_procedura` e `esito_procedura_storico`; `src/lib/esiti/lettura.ts` propone l'esito con il passo (senza passo, nulla), `conteggi.ts` conta i casi per esito e per anno; riquadro «Esito della procedura» nel fascicolo con data, tribunale, documento, autore, storia e conteggi. Provato su PGlite dal percorso vero (`esitoProcedura.test.ts`, 4 test): registrazione, modifica con storia «da/a», conteggi 1, data impossibile e esito fuori elenco rifiutati. Pagina non guardata (browser condiviso non disponibile) e proposta dal decreto non provata (nessuna chiave AI nel demo). Nove test nuovi nei moduli puri.                                                                                                                                                                                 |
| 2026-12-07 | 6 — Verbale dell'incontro                        | 0.258.9                             | `5b9e8bd`            | non eseguita                                  | nuovo tipo `VERBALE`, eventuale, card in elenco e DOCX come gli altri (nessuno schema nuovo: `tipo` è già testo). Prompt con gli otto punti dell'incontro (data e luogo, presenti, creditori rappresentati, punti trattati, posizioni espresse, accordi raggiunti, punti aperti, rinvio) e con la regola «non risulta» per ciò che il quadro non dice. Prompt estratti in `src/lib/documentiCorredo/prompt.ts` per poter essere provati; 8 test nuovi sui metadati e sui testi. Quattro controlli verdi (2.473 test passati, 10 saltati, 17 todo). Anteprima non eseguita: senza il Postgres dedicato (**A**) la consegna toccherebbe il database delle demo; il DOCX non è stato aperto in Word                                                                                                                          |
| 2026-12-07 | 0.258.8 fuori piano: punto 5                     | 0.258.8                             | `d6d24e7`            | non eseguita                                  | anche il totale del riparto e la base distribuibile si contano sulle righe dell'ente (`rilevante_per_ente`): la cassa è il realizzo del solo credito dell'ente, e sommare le offerte dei terzi produceva lo stesso falso allarme corretto nella capienza. Senza righe dell'ente la base è «non verificabile», non zero; l'ordine dei ranghi resta sull'intera proposta, perché confronta percentuali e non importi. Due test aggiunti e uno esteso. Quattro controlli verdi: type-check, lint e build exit 0; `npm test` 2.463 passati, 10 saltati, 17 todo, con due timeout della prova di backup `azzeramento.test.ts` sotto carico (da sola passa in 6,9 s + 4,7 s, oltre i 5 s del timeout: il flake noto). Anteprima non eseguita: senza il Postgres dedicato (**A**) la consegna toccherebbe il database delle demo |
| 2026-12-07 | 0.258.7 fuori piano: punto 5                     | 0.258.7                             | `cdf2383`            | non eseguita                                  | la capienza per classe si misura sulle sole righe segnate come credito dell'ente (`rilevante_per_ente`), perché il realizzo degli scenari è del suo credito: un creditore terzo non produce più falsi allarmi, senza righe dell'ente la verifica è «non verificabile», e una classe rimasta senza offerte dell'ente non passa per somma zero (resta «non verificabile», con la classe nominata). Tre test aggiunti; quattro controlli verdi (2.463 test passati, 10 saltati). Anteprima non eseguita: senza il Postgres dedicato (**A**) la consegna toccherebbe il database delle demo                                                                                                                                                                                                                                   |
| 2026-12-07 | PR #32: ramo `sviluppo/sessione-1` (punti 5 e 6) | 0.258.9                             | `ce7f06d`, `efc7fff` | Ready (2 min 19 s e 3 min 49 s), due progetti | `npm run consegna` verde su `ce7f06d` (run `47809679425`) e sul commit del piano `efc7fff` (run `47823057379`): anteprime `cciiplatform-main` e `cciiweb-40` pronte per entrambi; versione del commit `0.258.9` in `package.json`, `APP_VERSION` e CHANGELOG. Porta anche la stabilizzazione di `src/lib/backup/azzeramento.test.ts` (una sola istanza PGlite per file, pulizia fra i test, timeout dichiarati; nessun `expect` cambiato). Le pagine non sono state aperte: l'anteprima è pronta ma lo scope Preview di `DATABASE_URL` è ancora quello delle demo (**A**), quindi le accettazioni dei punti 5 e 6 restano da vedere                                                                                                                                                                                       |
| 2026-12-07 | PR #32: merge su `main`                          | 0.258.9                             | `500c74a`            | Production 0.258.9                            | merge commit della PR #32, che porta in `main` i punti 5 e 6 con la `0.258.9`. La pagina di login di `cciiplatform-main` e di `cciiweb-40` dichiara `data-versione="0.258.9"`: è questa la release cloud, e la `0.257.19` era solo una riga vecchia del CHANGELOG. CI del commit verde (run `47832599922`). Le pagine dei punti 5 e 6 restano non guardate (**A**)                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-07 | PR #33: la CI segue ogni ramo                    | 0.258.9 (nessun bump: solo tooling) | `e938891`            | Production 0.258.9                            | workflow su `push: branches: ['**']` con concorrenza per commit, così il push e la PR dello stesso albero non fanno due run. Prova sul ramo prima del merge: run di push annullata in 0,2 min a favore di quella della PR (6,0 min, verde) e ramo senza PR con run propria verde (3,7 min). Una run annullata non è un verdetto (`statoCi`, tre casi in `verifica.test.ts`), un fallimento resta rosso. Sul merge commit i due controlli verdi                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-09 | 3 — Checklist documentale del redigente | 0.258.11 | `863358e` | non eseguita | 29 voci in 7 sezioni con codici, «serve a» e obbligatorietà; stato per azienda (`MANCANTE | RICEVUTO | NON_PERTINENTE`) su `checklist_documentale`, con la nota obbligatoria per «non pertinente» e la percentuale calcolata sulle voci attese; pagina nel percorso Redigente con la richiesta al debitore (solo obbligatori mancanti, testo da copiare, nessun invio). 7 test nuovi sul catalogo e sullo stato. Quattro controlli verdi (2.480 test passati, 10 saltati, 17 todo) e `check:rotte` verde. Anteprima non eseguita: senza il Postgres dedicato (**A**) la consegna toccherebbe il database delle demo. Le 29 voci sono una bozza da correggere col committente; i riferimenti normativi restano vuoti |
| 2026-12-18 | PR #40: merge su `main` (punto 3) | 0.258.11 | `1a96a0f` | non eseguita | merge commit della PR #40 (`sviluppo/punto-3` → `main`): porta in `main` la checklist documentale del redigente con la `0.258.11` (`package.json`, `APP_VERSION`, CHANGELOG). Le pagine del punto 3 restano non guardate (**A**). La CI del merge commit è rossa perché `npm ci` cade con `package-lock.json` alla `0.258.9`; dopo il ripristino del lock a quello verde di `7d2aaae` (commit `3adaf16`, run `51092878699`) i due job sono verdi |
| 2026-12-26 | 22 — Ambiente di prova della fase redigente | 0.260.6 | `__COMMIT__` | non eseguita | Seed idempotente nel bootstrap portable (`PORTABLE_SEED_REDIGENTE_DEMO=1`) con azienda fittizia, XBRL, visura, questionario, test pratico, 56 risposte ministeriali, piano e documenti di corredo; azione protetta da Admin di Spazio o Superadmin e attiva solo con `PORTABLE=1` o Preview con interruttore esplicito; pulsante nella pagina di ingresso redigente; test su PGlite per creazione unica, secondo caricamento senza duplicati, rifiuto senza `PORTABLE=1` e dati senza nomi o importi reali. Quattro controlli verdi in CI; `npm run demo` non eseguito: computer non raggiungibile |

Il punto 1 ha due commit: `cb54787` è la consegna 0.258.0 andata in anteprima, `43e3725` chiude il
punto a piano (stato e registro). Nel §8 la colonna Commit indica il commit di chiusura; nel registro
quello della consegna verificata.

La riga della PR #32 non chiude un punto: registra l'esito di `npm run consegna` sul ramo, dove
anteprima e CI corrono per la prima volta insieme con tutto il lavoro della sessione 1. I punti 5 e
6 si chiudono quando le loro accettazioni sono state viste in pagina e in Word, non quando la PR è
verde.

Le due righe del 2026-12-07 che parlano di merge non chiudono punti nemmeno loro: registrano il
passaggio in produzione (`500c74a`, `0.258.9`, con la versione letta dalla pagina di login) e
l'attivazione della CI su ogni ramo (`e938891`), che è solo tooling e non ha spostato la versione.

La riga della PR #40 non chiude il punto 3: registra il passaggio in `main` della `0.258.11`; il punto resta 🟨 finché l'accettazione non si vede in anteprima con il Postgres dedicato (**A**).

---

## 10. Fuori perimetro, per scelta

Non sono dimenticanze: sono decisioni. Se il committente cambia idea, si aggiungono come punti
nuovi, con le loro ore.

- **PEC e PCT/SIECIC (L4, G1)**: il perimetro è «non chiede la password della PEC, non invia,
  non deposita, non firma, non attesta» (D6). Il ponte è il plico pronto per il deposito, non
  il deposito.
- **Gestionale dell'organismo (L5, G4)**: comunicazioni, nomina online, contabilità
  dell'organismo sono un altro prodotto e un altro acquirente.
- **Registro delle procedure e compensi (G1)**: idem; il fascicolo e l'archivio ci sono già.
- **Estrazione dei dati da un PDF con l'AI prima dell'OCR (P1)**: si fa dopo il punto 11, e
  con la provenienza del 12.
- **Ricerca web spacciata per corpus (P10)**: il corpus è il punto 16, con documenti forniti.
- **Claim su tempi e accuratezza senza misura**: i numeri sono i punti 9, 17 e 18, e si dicono
  con il metodo accanto.

---

## 11. Le tre cose che questo piano non risolve

Vanno dette perché nessun punto le copre, e non è un caso:

1. **La compatibilità con Word** si dichiara solo dopo che un Word ha aperto un file: il punto
   1 è il primo momento in cui è possibile, e va fatto con il committente davanti.
2. **La verifica su un fascicolo vero da 40 file**: il punto 10 lo rende possibile, ma il
   giudizio è del committente, non del codice.
3. **La validazione normativa** delle regole nuove (13, 14, 19): il prodotto può dichiarare
   cosa non verifica, non che è giusto. La checklist in `docs/CHECKLIST_VALIDAZIONE_NORMATIVA.md`
   va aggiornata a ogni regola nuova.

_Dettagli tecnici e regole di casa: `CLAUDE.md`. Analisi che ha generato questo piano:
artefatto «Focus dei benchmark: copertura e debolezze condivise»._
