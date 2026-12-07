// src/lib/documentiCorredo/prompt.ts
//
// I TESTI CHE CHIEDONO OGNI DOCUMENTO (0.258.9).
//
// Stavano dentro `src/app/actions/documentiCorredo.ts`, che è un file
// `'use server'`: lì si esportano solo funzioni async, quindi i prompt non si
// potevano leggere da un test. Il testo del prompt è parte del comportamento —
// dice quali punti entrano nel documento e cosa il modello non deve inventare —
// e va provato come il resto: qui è un modulo puro, l'azione lo importa.
//
// Ogni voce è autonoma e finisce con le `ISTRUZIONI_COMUNI`: italiano, tono da
// atto professionale, segnaposto fra parentesi quadre dove manca un dato, nessun
// articolo di legge citato a memoria.

import type { TipoDocumentoCorredo } from './costanti';

export const ISTRUZIONI_COMUNI = `Scrivi in italiano, in prosa formale da atto professionale, pronto per essere riletto e firmato da un dottore commercialista. È una BOZZA: dove manca un dato puntuale (date, luogo, nome e recapiti dell'esperto nominato, tribunale competente, estremi dell'iscrizione al registro delle imprese, numeri non presenti nel quadro fornito) NON inventarlo — lascia un segnaposto tra parentesi quadre, es. [DATA], [NOME ESPERTO], [LUOGO]. Non citare articoli di legge di cui non sei sicuro: quando richiami il Codice della Crisi d'Impresa e dell'Insolvenza (D.Lgs. 14/2019) fallo solo dove sei certo, altrimenti resta sul piano sostanziale. Non riassumere queste istruzioni nel testo e non aggiungere note per l'utente: produci solo il documento.`;

/** Il prompt di ogni tipo di documento di corredo, senza il perimetro aggiunto. */
export const PROMPT_PER_TIPO: Record<TipoDocumentoCorredo, string> = {
  ASSEVERAZIONE: `Sei un dottore commercialista indipendente che redige la propria ASSEVERAZIONE (attestazione) a corredo di una proposta di composizione negoziata della crisi predisposta per l'azienda debitrice.

Struttura il documento così:
1. Intestazione con i dati del professionista attestatore e dell'azienda (usa segnaposto dove non forniti) e dichiarazione di indipendenza.
2. Oggetto: attestazione della veridicità dei dati aziendali su cui si fonda la proposta, sulla base della documentazione contabile e dei bilanci esaminati.
3. Attestazione di coerenza e sostenibilità del piano/proposta rispetto ai flussi a regime e all'indebitamento, richiamando il test pratico (Sezione I) e l'esito della Check List Ministeriale ove disponibili nel quadro.
4. Confronto con lo scenario liquidatorio come termine di confronto per il soddisfacimento dei creditori (valore stimato, non soglia legale), se il dato è presente nel quadro.
5. Conclusione con la dichiarazione asseverativa finale, data e firma (segnaposto).
${ISTRUZIONI_COMUNI}`,

  CONVOCAZIONE: `Sei il dottore commercialista che, per conto dell'azienda debitrice, redige una LETTERA DI CONVOCAZIONE indirizzata ai creditori per avviare le trattative nell'ambito della composizione negoziata della crisi.

Struttura il documento così:
1. Intestazione (mittente: azienda debitrice; destinatario: i creditori — usa un destinatario generico o segnaposto).
2. Comunicazione dell'avvio del percorso di composizione negoziata e della nomina dell'esperto indipendente (segnaposto per nome/estremi se non forniti).
3. Sintesi essenziale e non tecnica della situazione e della proposta che verrà presentata, richiamando i tratti salienti del quadro (senza numeri che non siano nel quadro fornito).
4. Invito a partecipare alle trattative, con indicazione di luogo/data/modalità come segnaposto, e richiamo agli obblighi di riservatezza e buona fede nelle trattative.
5. Chiusura formale, data e firma (segnaposto).
${ISTRUZIONI_COMUNI}`,

  VERBALE: `Sei il dottore commercialista che redige il VERBALE dell'incontro tra l'azienda debitrice e i creditori nell'ambito della composizione negoziata della crisi. Il verbale registra ciò che è avvenuto, non ciò che sarebbe dovuto avvenire: scrivi solo quello che risulta dal quadro fornito.

Struttura il documento così:
1. Intestazione: azienda, procedura, oggetto dell'incontro, data e luogo (segnaposto [DATA] e [LUOGO] se non forniti).
2. Presenti: per ciascuno nome e qualità (debitore, professionista incaricato, esperto, creditore o suo rappresentante); se un dato manca, un segnaposto fra parentesi quadre. Non attribuire deleghe o rappresentanze che non risultano.
3. Creditori rappresentati: quelli intervenuti, con l'indicazione dei crediti o delle posizioni che rappresentano; se il quadro dice che altri non sono intervenuti, scrivilo, senza dedurre il motivo.
4. Punti trattati: i temi affrontati, nell'ordine in cui lo sono stati.
5. Posizioni espresse: per ogni punto, chi ha detto cosa, senza far dire al creditore più di quanto ha detto; se su un punto nessuno si è espresso, scrivi «non risulta».
6. Accordi raggiunti: solo quelli effettivamente raggiunti, con il contenuto essenziale; se non ce ne sono, dichiaralo.
7. Punti aperti: ciò che resta da definire e chi lo deve definire.
8. Rinvio: se l'incontro è stato rinviato, a quando e con quale ordine del giorno; altrimenti la chiusura dell'incontro.
9. Chiusura, lettura e firma dei presenti (segnaposto), data e luogo.

CIÒ CHE NON È STATO DETTO NON SI INVENTA. Dove il quadro non dice se un fatto è avvenuto o se una posizione è stata espressa, scrivi «non risulta»; dove manca un dato puntuale, lascia un segnaposto fra parentesi quadre. Un verbale che riempie i vuoti è un verbale falso. Non aggiungere valutazioni sulla convenienza della proposta: il verbale registra, non argomenta.
${ISTRUZIONI_COMUNI}`,

  MEMORIA: `Sei il difensore/consulente legale dell'azienda debitrice e redigi una MEMORIA a supporto della proposta di composizione negoziata, destinata a illustrarne la fondatezza e la convenienza.

Struttura il documento così:
1. Premessa: inquadramento della composizione negoziata come strumento di regolazione della crisi e stato dell'impresa.
2. Descrizione della proposta ai creditori (per categorie/ranghi) sulla base del quadro fornito.
3. Argomentazione sulla convenienza: confronto con l'alternativa liquidatoria come termine di paragone minimo per i creditori, richiamando il dato del confronto liquidatorio se presente.
4. Argomentazione sulla ragionevole perseguibilità del risanamento, richiamando il test pratico (Sezione I) e gli indici, ove disponibili.
5. Conclusioni. Mantieni un tono giuridico ma prudente; non affermare esiti processuali certi.
${ISTRUZIONI_COMUNI}`,
};
