// src/lib/backup/riferimenti.ts
//
// IL PROTOCOLLO CONDIVISO FRA BROWSER E SERVER PER LE COPIE (0.257.8).
//
// `recuperaContenuto` (./fileRipristino.ts) riceve una stringa e deve capire
// che cosa ha davanti: il contenuto di un backup, un riferimento a frammenti
// caricati, oppure una copia di sicurezza già depositata nello storage. Il
// protocollo è questo, e ora lo parla anche il pannello: il ripristino di un
// solo spazio può partire da una copia, e il riferimento viaggia come
// `copia:<riferimento>`.
//
// PERCHÉ UN MODULO A PARTE. Il pannello è un Client Component: importare
// `fileRipristino` da lì porterebbe nel bundle del browser il generatore di
// backup, lo storage e `node:crypto`. Qui non c'è nessun import, quindi il
// prefisso ha una sola definizione e due lettori — server e browser.

/** Prefisso con cui il browser indica un file caricato in frammenti. */
export const PREFISSO_FRAMMENTI = 'frammenti:';

/** Prefisso del ripristino diretto da una copia depositata nello storage. */
export const PREFISSO_COPIA = 'copia:';

/**
 * La rotazione dell'archivio delle copie conservate (0.257.9).
 *
 * Stanno qui, e non in `archivio.ts`, per la stessa ragione dei prefissi: il
 * pannello è un Client Component e deve poter dire «restano le sette più
 * recenti e trenta giorni» senza importare il modulo che parla con lo storage
 * e con `node:crypto`. Una definizione sola: se la regola cambia, il testo
 * della pagina cambia con lei.
 */
export const MAX_COPIE = 7;
export const GIORNI_CONSERVAZIONE = 30;
