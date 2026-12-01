// src/lib/backup/registro.ts
//
// IL REGISTRO DEI RIPRISTINI (0.257.0).
//
// Chi ha ripristinato, quando, da quale file, con quante tabelle e righe, e
// qual è la copia di sicurezza di quella volta. Sono le domande che si fanno
// dopo — «il database era già così ieri?» — e a cui oggi non risponde niente:
// l'esito vive nella risposta di una Server Action, che sparisce alla chiusura
// della pagina.
//
// PERCHÉ NON BASTA UNA TABELLA QUALUNQUE. Il ripristino completo CANCELLA lo
// schema `public`, quindi il registro verrebbe cancellato insieme a tutto il
// resto: resterebbe una sola riga, quella scritta dopo l'ultimo ripristino.
// La soluzione è la stessa delle sessioni: le righe si leggono PRIMA del
// COMMIT e si riscrivono DOPO, in una tabella ricreata da zero. Così la storia
// attraversa i ripristini invece di essere la loro prima vittima.
//
// Funzioni di servizio, senza 'use server': prendono un esecutore SQL e si
// possono provare.

/** Esecutore SQL minimo: il Pool di `pg`, PGlite, o un finto nei test. */
export interface EsecutoreRegistro {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

/** Quante voci si conservano: bastano a ricostruire la storia recente. */
export const MAX_VOCI = 50;

export interface VoceRegistro {
  /** Istante dell'operazione, ISO. */
  istante: string;
  operatore: string | null;
  /** `completo`, `spazio`, `prova`. */
  operazione: string;
  file: string | null;
  versione: string | null;
  schemi: number | null;
  tabelle: number | null;
  righe: number | null;
  esito: string;
  copia: string | null;
  dettaglio: string | null;
}

/**
 * Istante leggibile senza dipendere dal fuso di chi guarda.
 *
 * La pagina viene disegnata anche sul server e un orario locale diverso fra i
 * due lati è un errore di idratazione: qui conta soprattutto QUANDO rispetto
 * agli altri ripristini.
 */
export function istanteLeggibile(iso: string): string {
  const t = (iso || '').trim();
  if (t.length < 16) return t || '?';
  return `${t.slice(0, 16).replace('T', ' ')} UTC`;
}

export async function assicuraTabellaRegistro(db: EsecutoreRegistro): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.ripristini_registro (
      id BIGSERIAL PRIMARY KEY,
      istante TIMESTAMPTZ NOT NULL DEFAULT now(),
      operatore TEXT,
      operazione TEXT NOT NULL,
      file TEXT,
      versione TEXT,
      schemi INTEGER,
      tabelle INTEGER,
      righe INTEGER,
      esito TEXT NOT NULL,
      copia TEXT,
      dettaglio TEXT
    )
  `);
}

/** Le ultime voci, dalla più recente. Vuoto se la tabella non esiste ancora. */
export async function leggiRegistro(db: EsecutoreRegistro): Promise<VoceRegistro[]> {
  try {
    const r = await db.query(
      `SELECT istante, operatore, operazione, file, versione, schemi, tabelle, righe, esito, copia, dettaglio
         FROM public.ripristini_registro ORDER BY istante DESC, id DESC LIMIT ${MAX_VOCI}`
    );
    return r.rows.map((x) => ({
      istante: x.istante instanceof Date ? x.istante.toISOString() : String(x.istante ?? ''),
      operatore: x.operatore === null || x.operatore === undefined ? null : String(x.operatore),
      operazione: String(x.operazione ?? ''),
      file: x.file === null || x.file === undefined ? null : String(x.file),
      versione: x.versione === null || x.versione === undefined ? null : String(x.versione),
      schemi: x.schemi === null || x.schemi === undefined ? null : Number(x.schemi),
      tabelle: x.tabelle === null || x.tabelle === undefined ? null : Number(x.tabelle),
      righe: x.righe === null || x.righe === undefined ? null : Number(x.righe),
      esito: String(x.esito ?? ''),
      copia: x.copia === null || x.copia === undefined ? null : String(x.copia),
      dettaglio: x.dettaglio === null || x.dettaglio === undefined ? null : String(x.dettaglio),
    }));
  } catch (errore) {
    if ((errore as { code?: string }).code !== '42P01') {
      console.error('[registro] lettura non riuscita:', errore);
    }
    return [];
  }
}

/** Una voce nella tabella, con la sola istruzione che serve. */
async function inserisciVoce(db: EsecutoreRegistro, v: VoceRegistro): Promise<void> {
  await db.query(
    `INSERT INTO public.ripristini_registro
       (istante, operatore, operazione, file, versione, schemi, tabelle, righe, esito, copia, dettaglio)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      v.istante,
      v.operatore,
      v.operazione,
      v.file,
      v.versione,
      v.schemi,
      v.tabelle,
      v.righe,
      v.esito,
      v.copia,
      v.dettaglio,
    ]
  );
}

/**
 * Riscrive il registro dopo il COMMIT di un ripristino COMPLETO: prima le voci
 * che c'erano, poi quella appena scritta.
 *
 * Serve solo là dove la tabella è stata cancellata insieme a `public`. Gli id
 * non si conservano — sono di una tabella che non esiste più — e non servono a
 * niente: l'ordine lo dà l'istante.
 */
export async function scriviRegistro(
  db: EsecutoreRegistro,
  precedenti: VoceRegistro[],
  nuova: VoceRegistro
): Promise<void> {
  await assicuraTabellaRegistro(db);
  const daScrivere = [...precedenti.slice(0, MAX_VOCI - 1).reverse(), nuova];
  for (const v of daScrivere) await inserisciVoce(db, v);
}

/**
 * Aggiunge UNA voce, lasciando le altre dove sono.
 *
 * È il caso del ripristino di un solo spazio: cambia lo schema dell'ente, non
 * `public`, quindi la tabella del registro è ancora lì con la sua storia.
 * Riscriverla da capo — come fa `scriviRegistro` dopo un ripristino completo —
 * rimetterebbe dentro le stesse voci una seconda volta, e a ogni ripristino la
 * storia raddoppierebbe.
 *
 * Il tetto di `MAX_VOCI` resta: si eliminano le voci più vecchie oltre quello,
 * così la tabella non cresce all'infinito.
 */
export async function aggiungiVoceRegistro(
  db: EsecutoreRegistro,
  nuova: VoceRegistro
): Promise<void> {
  await assicuraTabellaRegistro(db);
  await inserisciVoce(db, nuova);
  await db.query(
    `DELETE FROM public.ripristini_registro
      WHERE id NOT IN (
        SELECT id FROM public.ripristini_registro
         ORDER BY istante DESC, id DESC LIMIT ${MAX_VOCI}
      )`
  );
}
