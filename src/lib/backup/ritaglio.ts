// src/lib/backup/ritaglio.ts
//
// L'ESECUZIONE DI UN RITAGLIO DI SCHEMA (0.257.0).
//
// Prima stava dentro `src/app/actions/ripristinaSpazio.ts`. È stata spostata
// qui per una ragione sola, ma decisiva: è l'unico pezzo del ripristino di un
// solo spazio che tocca davvero il database, e da un file `'use server'` non
// si può chiamare da un test con un database di prova. Qui il client è un
// parametro: in produzione è la connessione dedicata del `pool`, nei test è
// PGlite.
//
// CHE COSA FA, IN QUEST'ORDINE. Cancella lo schema per intero, lo ricrea
// vuoto, esegue le istruzioni del ritaglio, conta le tabelle e confronta le
// righe con quelle che il file dichiara. Tutto dentro la transazione aperta
// qui e chiusa da chi chiama: la prova a vuoto fa `ROLLBACK` e non lascia
// traccia, l'esecuzione vera fa `COMMIT`.
//
// PERCHÉ CANCELLA INVECE DI AGGIORNARE. Aggiungere tabelle a uno schema che
// conserva le vecchie produrrebbe un ibrido che nessuno dei due file descrive
// (una colonna in più qui, una riga in meno là) e nessuno saprebbe più quale
// sia lo stato vero. Cancellare e riscrivere è l'unica forma che si può
// verificare per intero.

import { contaRighe, type Client } from './orchestrazione';
import { confrontaRighe, righeAtteseNelBackup, type RigaIncoerente } from './spazio';

export interface EsitoRitaglio {
  /** Tabelle che il ritaglio descrive: quelle create, comprese quelle vuote. */
  tabelle: number;
  /** Righe dichiarate dal ritaglio, su tutte le sue tabelle. */
  righe: number;
  /** Tabelle con un numero di righe diverso da quello scritto nel file. */
  incoerenti: RigaIncoerente[];
}

/**
 * Esegue un ritaglio dentro la transazione corrente.
 *
 * In caso di errore annulla la transazione prima di rilanciare: chi chiama
 * riceve l'eccezione con il database già tornato indietro, e non deve
 * ricordarsi di fare il `ROLLBACK` per conto suo.
 */
export async function eseguiRitaglio(
  client: Client,
  nomeSchema: string,
  sql: string
): Promise<EsitoRitaglio> {
  // Le righe attese si contano QUI, dal ritaglio stesso: chi chiama non deve
  // passarle, e non può passarne una versione diversa da quella eseguita. Le
  // tabelle vuote sono comprese, quindi il loro numero è la lunghezza della
  // mappa e non serve interrogare il catalogo.
  const attese = righeAtteseNelBackup(sql);
  const righe = [...attese.values()].reduce((a, b) => a + b, 0);

  await client.query('BEGIN');
  try {
    await client.query(`DROP SCHEMA IF EXISTS "${nomeSchema}" CASCADE`);
    await client.query(`CREATE SCHEMA "${nomeSchema}"`);
    await client.query(sql);

    const lette = await contaRighe(client, attese.keys());
    return {
      tabelle: attese.size,
      righe,
      incoerenti: confrontaRighe(attese, lette),
    };
  } catch (errore) {
    await client.query('ROLLBACK');
    throw errore;
  }
}
