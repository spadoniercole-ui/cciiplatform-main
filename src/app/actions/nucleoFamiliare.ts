'use server';

// IL NUCLEO FAMILIARE E I SUOI REDDITI (0.258.12).
//
// La tabella vive sul tenant (`nucleo_familiare`), la lettura in
// `src/lib/redditi/quadro.ts`. Qui c'è il passaggio dal database alla pagina,
// con i permessi: si legge con la lettura dell'azienda, si scrive con la
// scrittura.
//
// Il nucleo è dell'azienda e non dello scenario: le stesse persone e gli
// stessi redditi valgono per tutti i suoi scenari, come lo storico XBRL.

import { pool } from '@/lib/db';
import { assicuraTabellaNucleoFamiliare } from '@/db/provision';
import { richiediAccessoAzienda } from '@/lib/autorizzazione';
import type { Modulo } from '@/lib/moduliPermesso';
import {
  componiQuadroRedditi,
  type MembroNucleo,
  type QuadroRedditi,
  type RedditoNucleo,
} from '@/lib/redditi/quadro';

const MODULI: readonly Modulo[] = ['report', 'scenari'];
const RUOLI = ['DEBITORE', 'CONIUGE', 'ALTRO'] as const;
const ORDINE_RUOLO: Record<string, number> = { DEBITORE: 0, CONIUGE: 1, ALTRO: 2 };

function schemaValido(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

export interface RedditoLetto extends RedditoNucleo {
  note: string | null;
}

export interface NucleoFamiliare {
  membri: MembroNucleo[];
  redditi: RedditoLetto[];
  anni: number[];
  quadro: QuadroRedditi;
}

async function leggiNucleo(nomeSchema: string, aziendaId: number): Promise<NucleoFamiliare> {
  await assicuraTabellaNucleoFamiliare(nomeSchema);
  const esito = await pool.query(
    `SELECT membro, ruolo, anno, reddito, documentato, note
       FROM "${nomeSchema}".nucleo_familiare
      WHERE azienda_id = $1
      ORDER BY membro, anno`,
    [aziendaId]
  );
  const membri: MembroNucleo[] = [];
  const redditi: RedditoLetto[] = [];
  for (const riga of esito.rows as Record<string, unknown>[]) {
    const membro = String(riga.membro);
    const ruolo = String(riga.ruolo ?? 'ALTRO');
    if (!membri.some((m) => m.etichetta === membro)) membri.push({ etichetta: membro, ruolo });
    redditi.push({
      membro,
      anno: Number(riga.anno),
      importo: riga.reddito === null || riga.reddito === undefined ? null : Number(riga.reddito),
      documentato: riga.documentato === true,
      note: riga.note === null || riga.note === undefined ? null : String(riga.note),
    });
  }
  membri.sort(
    (a, b) =>
      (ORDINE_RUOLO[a.ruolo] ?? 9) - (ORDINE_RUOLO[b.ruolo] ?? 9) ||
      a.etichetta.localeCompare(b.etichetta, 'it')
  );
  const anni = [...new Set(redditi.map((r) => r.anno))].sort((a, b) => a - b);
  return { membri, redditi, anni, quadro: componiQuadroRedditi(membri, redditi) };
}

export interface EsitoNucleoFamiliare {
  success: boolean;
  nucleo: NucleoFamiliare | null;
  error?: string;
}

export async function ottieniNucleoFamiliareAction(
  nomeSchema: string,
  aziendaId: number
): Promise<EsitoNucleoFamiliare> {
  try {
    if (!schemaValido(nomeSchema))
      return { success: false, nucleo: null, error: 'Nome schema non valido.' };
    await richiediAccessoAzienda(nomeSchema, aziendaId, { modulo: MODULI, livello: 'LETTURA' });
    return { success: true, nucleo: await leggiNucleo(nomeSchema, aziendaId) };
  } catch (error: unknown) {
    return {
      success: false,
      nucleo: null,
      error: `Lettura non riuscita: ${(error as Error).message || error}`,
    };
  }
}

/**
 * Salva un reddito (membro + anno). `importo` null cancella il dato e lascia
 * la riga a segnare il buco: null e zero restano due cose diverse.
 */
export async function salvaRedditoNucleoAction(
  nomeSchema: string,
  aziendaId: number,
  membro: string,
  ruolo: string,
  anno: number,
  importo: number | null,
  documentato: boolean
): Promise<EsitoNucleoFamiliare> {
  try {
    if (!schemaValido(nomeSchema))
      return { success: false, nucleo: null, error: 'Nome schema non valido.' };
    await richiediAccessoAzienda(nomeSchema, aziendaId, { modulo: MODULI, livello: 'SCRITTURA' });

    const etichetta = membro.trim();
    if (etichetta.length === 0 || etichetta.length > 80) {
      return {
        success: false,
        nucleo: null,
        error: 'Indica il membro del nucleo (max 80 caratteri).',
      };
    }
    const ruoloValido = (RUOLI as readonly string[]).includes(ruolo) ? ruolo : 'ALTRO';
    if (!Number.isInteger(anno) || anno < 1900 || anno > 2100) {
      return {
        success: false,
        nucleo: null,
        error: 'Anno non valido: indica un anno fra 1900 e 2100.',
      };
    }
    if (importo !== null && (!Number.isFinite(importo) || importo < 0)) {
      return {
        success: false,
        nucleo: null,
        error: 'Importo non valido: usa un numero non negativo.',
      };
    }

    await assicuraTabellaNucleoFamiliare(nomeSchema);
    await pool.query(
      `INSERT INTO "${nomeSchema}".nucleo_familiare
         (azienda_id, membro, ruolo, anno, reddito, documentato, aggiornato_il)
       VALUES ($1, $2, $3, $4, $5, $6, now())
       ON CONFLICT (azienda_id, membro, anno)
       DO UPDATE SET ruolo = EXCLUDED.ruolo, reddito = EXCLUDED.reddito,
                     documentato = EXCLUDED.documentato, aggiornato_il = now()`,
      [aziendaId, etichetta, ruoloValido, anno, importo, documentato]
    );
    return { success: true, nucleo: await leggiNucleo(nomeSchema, aziendaId) };
  } catch (error: unknown) {
    return {
      success: false,
      nucleo: null,
      error: `Salvataggio non riuscito: ${(error as Error).message || error}`,
    };
  }
}

export async function eliminaRedditoNucleoAction(
  nomeSchema: string,
  aziendaId: number,
  membro: string,
  anno: number
): Promise<EsitoNucleoFamiliare> {
  try {
    if (!schemaValido(nomeSchema))
      return { success: false, nucleo: null, error: 'Nome schema non valido.' };
    await richiediAccessoAzienda(nomeSchema, aziendaId, { modulo: MODULI, livello: 'SCRITTURA' });
    await assicuraTabellaNucleoFamiliare(nomeSchema);
    await pool.query(
      `DELETE FROM "${nomeSchema}".nucleo_familiare WHERE azienda_id = $1 AND membro = $2 AND anno = $3`,
      [aziendaId, membro.trim(), anno]
    );
    return { success: true, nucleo: await leggiNucleo(nomeSchema, aziendaId) };
  } catch (error: unknown) {
    return {
      success: false,
      nucleo: null,
      error: `Eliminazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

export async function eliminaMembroNucleoAction(
  nomeSchema: string,
  aziendaId: number,
  membro: string
): Promise<EsitoNucleoFamiliare> {
  try {
    if (!schemaValido(nomeSchema))
      return { success: false, nucleo: null, error: 'Nome schema non valido.' };
    await richiediAccessoAzienda(nomeSchema, aziendaId, { modulo: MODULI, livello: 'SCRITTURA' });
    await assicuraTabellaNucleoFamiliare(nomeSchema);
    await pool.query(
      `DELETE FROM "${nomeSchema}".nucleo_familiare WHERE azienda_id = $1 AND membro = $2`,
      [aziendaId, membro.trim()]
    );
    return { success: true, nucleo: await leggiNucleo(nomeSchema, aziendaId) };
  } catch (error: unknown) {
    return {
      success: false,
      nucleo: null,
      error: `Eliminazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}
