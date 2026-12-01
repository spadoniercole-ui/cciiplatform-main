// src/lib/backup/azzeramento.ts
//
// L'AZZERAMENTO SENZA UNA LISTA DI TABELLE DA RICORDARE (0.257.6).
//
// Fino alla 0.257.5 le tabelle globali da svuotare erano elencate a mano
// nell'action. Quella lista era ferma alle tabelle di allora: `uso_ai`,
// `tentativi_accesso`, `mfa_credenziali`, `mfa_challenge`, `impostazioni_segreti`,
// `ripristini_registro`, `ripristino_blocco` e `backup_frammenti` sono nate dopo,
// e un azzeramento fatto per «consegnare un ambiente pulito» le lasciava intatte.
// La peggiore è `backup_frammenti`: contiene frammenti di backup COMPLETI, cioè
// hash delle password, segreti TOTP e sessioni. Un database dichiarato vuoto che
// conserva tutto questo non è vuoto.
//
// Qui non si elenca niente: si chiede al catalogo. In `public` stanno per
// definizione le tabelle globali — i dati degli spazi vivono negli schemi
// `tenant_*` — quindi si svuotano tutte quelle presenti ADESSO, e una tabella
// aggiunta domani viene svuotata senza che nessuno debba ricordarsene. È lo
// stesso motivo per cui il conteggio delle righe attese è nato dal file e non da
// una lista (0.257.5): una lista scritta a mano invecchia in silenzio.
//
// Le STRUTTURE restano: `TRUNCATE` svuota, non elimina. L'applicazione continua a
// usare le stesse tabelle subito dopo, senza ricrearle.
//
// Non ha 'use server': prende un esecutore SQL, così si prova su PGlite.

/** Esecutore SQL minimo: il Pool di `pg`, PGlite, o un finto nei test. */
export interface EsecutoreAzzeramento {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

/** Che cosa è stato eliminato o svuotato: serve al pannello per dirlo. */
export interface EsitoAzzeramento {
  /** Gli schemi degli spazi eliminati, in ordine alfabetico. */
  schemi: string[];
  /** Le tabelle globali svuotate, in ordine alfabetico. */
  tabelle: string[];
}

/**
 * Un identificatore SQL fra virgolette.
 *
 * I nomi arrivano dal catalogo, non dal browser: la quotatura non è una difesa
 * contro un input ostile, è ciò che rende valido il comando per un nome con
 * maiuscole o caratteri speciali. Il raddoppio delle virgolette è la regola SQL.
 */
function quotato(nome: string): string {
  return `"${nome.replace(/"/g, '""')}"`;
}

/** Gli schemi degli spazi (`tenant_…`) presenti adesso, in ordine alfabetico. */
export async function schemiSpazio(db: EsecutoreAzzeramento): Promise<string[]> {
  const r = await db.query(
    `SELECT nspname FROM pg_catalog.pg_namespace
      WHERE nspname LIKE 'tenant\\_%' ORDER BY nspname`
  );
  return r.rows.map((x) => String(x.nspname));
}

/** Le tabelle di `public` presenti adesso, in ordine alfabetico. */
export async function tabelleGlobali(db: EsecutoreAzzeramento): Promise<string[]> {
  const r = await db.query(
    `SELECT tablename FROM pg_catalog.pg_tables
      WHERE schemaname = 'public' ORDER BY tablename`
  );
  return r.rows.map((x) => String(x.tablename));
}

/**
 * Elimina gli schemi degli spazi e svuota ogni tabella di `public`.
 *
 * L'ordine è quello di sempre, e non è arbitrario: prima gli schemi degli enti
 * (che contengono i dati veri), poi le tabelle globali, che sono l'anagrafica di
 * quegli schemi. Un errore a metà lascia comunque un database che l'applicazione
 * sa leggere — le strutture non vengono mai eliminate.
 *
 * `RESTART IDENTITY` riporta a 1 le sequenze, così l'ambiente consegnato non
 * comincia con gli id di quello di prova. `CASCADE` estende lo svuotamento alle
 * tabelle legate da chiavi esterne, che sono comunque tutte nell'elenco.
 *
 * Lancia: chi chiama decide che cosa dire. Non c'è un percorso «parziale» da
 * gestire qui, e ingoiare l'errore darebbe un azzeramento che sembra riuscito.
 */
export async function azzeraSpaziETabelle(db: EsecutoreAzzeramento): Promise<EsitoAzzeramento> {
  const schemi = await schemiSpazio(db);
  for (const schema of schemi) {
    await db.query(`DROP SCHEMA IF EXISTS ${quotato(schema)} CASCADE`);
  }

  const tabelle = await tabelleGlobali(db);
  for (const tabella of tabelle) {
    await db.query(`TRUNCATE TABLE public.${quotato(tabella)} RESTART IDENTITY CASCADE`);
  }

  return { schemi, tabelle };
}
