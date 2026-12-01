// src/lib/backup/frammentiServer.ts
//
// Ricomposizione ed eliminazione dei frammenti. Funzioni di SERVIZIO, usate
// solo dal server.
//
// Stanno QUI e non in un file 'use server' per una ragione di sicurezza: in
// un file 'use server' ogni funzione esportata diventa un endpoint
// richiamabile dal browser. `assemblaFrammenti` restituisce il backup
// completo — cioè tutte le credenziali della piattaforma — e non deve essere
// invocabile da fuori in nessun caso, nemmeno indovinando un identificativo.
//
// SCADENZA. Un caricamento lasciato a metà, o un ripristino che non arriva al
// COMMIT, lascerebbe nella tabella di appoggio una copia INTERA del database:
// hash delle password, segreti TOTP e sessioni compresi. L'eliminazione
// esplicita copre le strade che si possono intercettare; la scadenza copre
// quella che non si può — una funzione spenta dal tetto di durata non esegue
// nessun `finally`, e una pagina chiusa a metà caricamento non manda niente.
//
// Un'ora, e non le ventiquattro della copia del backup di sicurezza: i
// frammenti servono soltanto fra l'invio e la ricomposizione, cioè minuti,
// mentre la copia di sicurezza è una via di ritorno che qualcuno deve poter
// scaricare con calma.

import { pool } from '@/lib/db';

/** Oltre questo tempo un caricamento non serve più a nessuno. */
const ORE_SCADENZA = 1;

export async function assicuraTabella(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.backup_frammenti (
      id TEXT NOT NULL,
      indice INTEGER NOT NULL,
      totale INTEGER NOT NULL,
      contenuto TEXT NOT NULL,
      creato_at TIMESTAMP NOT NULL DEFAULT now(),
      PRIMARY KEY (id, indice)
    )
  `);
}

/**
 * Elimina i caricamenti rimasti da operazioni che non sono arrivate in fondo.
 *
 * Si chiama all'inizio di ogni caricamento e prima di ogni ricomposizione:
 * sono i due momenti in cui un residuo può essere tolto, e non serve un
 * lavoro pianificato a parte. Non deve mai bloccare l'operazione — se la
 * tabella non è ancora nata o non risponde, si scrive nei log e si va avanti:
 * i frammenti che si stanno usando adesso contano più della pulizia.
 */
export async function eliminaScaduti(): Promise<void> {
  try {
    await pool.query(
      `DELETE FROM public.backup_frammenti WHERE creato_at < now() - interval '${ORE_SCADENZA} hour'`
    );
  } catch (e) {
    console.error('[eliminaScaduti] Errore:', e);
  }
}

export async function assemblaFrammenti(id: string): Promise<string> {
  await assicuraTabella();
  // Prima di leggere: un residuo vecchio non deve sopravvivere solo perché
  // l'operatore non ha più caricato un file. Il caricamento che si sta
  // ricomponendo è appena arrivato, e questo taglio non lo tocca.
  await eliminaScaduti();

  const r = await pool.query(
    'SELECT indice, totale, contenuto FROM public.backup_frammenti WHERE id = $1 ORDER BY indice',
    [id]
  );
  if (r.rows.length === 0) {
    throw new Error('Nessun frammento trovato: il caricamento non è stato completato.');
  }
  const totale = Number(r.rows[0].totale);
  if (r.rows.length !== totale) {
    throw new Error(
      `Caricamento incompleto: ricevuti ${r.rows.length} frammenti su ${totale}. Ricaricare il file.`
    );
  }
  for (let i = 0; i < totale; i++) {
    if (Number(r.rows[i].indice) !== i) {
      throw new Error(`Caricamento incoerente: manca il frammento ${i}. Ricaricare il file.`);
    }
  }
  return r.rows.map((x) => String(x.contenuto)).join('');
}

/** Elimina i frammenti di un caricamento. Non deve mai bloccare il flusso. */
export async function eliminaFrammenti(id: string): Promise<void> {
  try {
    await pool.query('DELETE FROM public.backup_frammenti WHERE id = $1', [id]);
  } catch (e) {
    // 42P01 = tabella assente. Dopo un ripristino riuscito la tabella di
    // appoggio è stata cancellata insieme al resto dello schema `public`, e i
    // frammenti sono spariti con lei: qui non resta niente da fare, e
    // scriverlo come errore a fine ripristino manderebbe a cercare un guasto
    // che non c'è.
    if ((e as { code?: string }).code !== '42P01') {
      console.error('[eliminaFrammenti] Errore:', e);
    }
  }
}
