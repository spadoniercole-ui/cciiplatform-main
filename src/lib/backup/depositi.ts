// src/lib/backup/depositi.ts
//
// QUALI RIFERIMENTI SONO NOSTRI, E DI QUALE DEPOSITO (0.257.10).
//
// Le copie depositate nello storage sono due famiglie con la stessa forma e
// vite opposte: `backup-sicurezza/…` (ventiquattro ore, si consumano col
// download) e `backup-archivio/…` (trenta giorni, non si consumano). Il
// ripristino diretto deve aprire l'una o l'altra senza sapere da dove viene il
// clic, e finora ciascun modulo riconosceva soltanto la propria cartella.
//
// Qui la conoscenza sta in un posto solo, senza import: la usano i moduli di
// servizio e si può provare con un test puro. Una regex duplicata è una regex
// che un giorno accetta due forme diverse a seconda di chi la chiama.
//
// PERCHÉ UN MODULO A PARTE. `sicurezza.ts` e `archivio.ts` importano lo
// storage e `node:crypto`; questo no. Chi deve solo dire «questo riferimento è
// nostro?» non deve trascinarsi dietro nient'altro.

/** Forma del token casuale che rende un riferimento non indovinabile. */
const TOKEN_UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

// Lo storage locale appiattisce le cartelle in `backup-sicurezza_…` (vedi
// `safe` in blobStore), quello di Vercel le mantiene: si accettano entrambe le
// forme, e nient'altro. Il nome del file non contiene separatori, quindi non
// serve cercare «..»; l'eventuale query string dell'indirizzo resta fuori.
const RIFERIMENTO_SICUREZZA = new RegExp(
  `backup-sicurezza[/_]${TOKEN_UUID}-([^/\\\\?#]+\\.sql)(?:[?#].*)?$`
);
// L'archivio accetta anche `.sql.enc`: il backup generato con una passphrase
// è già cifrato una volta, e il server lo cifra un'altra volta a riposo.
const RIFERIMENTO_ARCHIVIO = new RegExp(
  `backup-archivio[/_]${TOKEN_UUID}-([^/\\\\?#]+\\.sql(?:\\.enc)?)(?:[?#].*)?$`
);

function nomeFileDa(riferimento: string, forma: RegExp): string | null {
  try {
    return forma.exec(decodeURIComponent(riferimento))?.[1] ?? null;
  } catch {
    // Percentuali malformate: non è un riferimento nostro.
    return null;
  }
}

/** Nome del file di una copia di sicurezza, oppure null. */
export function nomeFileDelRiferimentoSicurezza(riferimento: string): string | null {
  return nomeFileDa(riferimento, RIFERIMENTO_SICUREZZA);
}

/** Nome del file di una copia conservata, oppure null. */
export function nomeFileDelRiferimentoArchivio(riferimento: string): string | null {
  return nomeFileDa(riferimento, RIFERIMENTO_ARCHIVIO);
}

/** Da quale dei due depositi viene un riferimento, se è nostro. */
export type Deposito = 'sicurezza' | 'archivio';

export function depositoDelRiferimento(riferimento: string): Deposito | null {
  if (nomeFileDelRiferimentoSicurezza(riferimento)) return 'sicurezza';
  if (nomeFileDelRiferimentoArchivio(riferimento)) return 'archivio';
  return null;
}

/**
 * Nome del file di una copia depositata, di qualunque famiglia sia.
 *
 * `null` significa «non è un riferimento nostro», ed è la stessa risposta che
 * devono dare il download e il ripristino: due elenchi di forme ammesse che
 * divergono sono un buco da cui entra un percorso costruito a mano.
 */
export function nomeFileDelDeposito(riferimento: string): string | null {
  return (
    nomeFileDelRiferimentoSicurezza(riferimento) ?? nomeFileDelRiferimentoArchivio(riferimento)
  );
}
