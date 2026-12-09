'use server';

// LA CHECKLIST DOCUMENTALE DEL REDIGENTE (0.258.11).
//
// La tabella vive sul tenant (`checklist_documentale`), la regola in
// `src/lib/checklistDocumentale/stato.ts`, il catalogo delle 29 voci in
// `catalogo.ts`. Qui c'è solo il passaggio dal database alla pagina, con i
// permessi: si legge con la lettura dell'azienda, si scrive con la scrittura.
//
// Lo stato è dell'azienda e non dello scenario: i documenti da farsi dare dal
// debitore non cambiano da uno scenario all'altro, come le richieste dell'ente.

import { pool } from '@/lib/db';
import { assicuraTabellaChecklistDocumentale } from '@/db/provision';
import { richiediAccessoAzienda } from '@/lib/autorizzazione';
import type { Modulo } from '@/lib/moduliPermesso';
import { codiceValido } from '@/lib/checklistDocumentale/catalogo';
import {
  componiStato,
  validaVoce,
  type EsitoChecklist,
  type RigaChecklist,
  type StatoVoce,
} from '@/lib/checklistDocumentale/stato';

const MODULI: readonly Modulo[] = ['report', 'scenari'];

function schemaValido(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

async function leggiEsito(nomeSchema: string, aziendaId: number): Promise<EsitoChecklist> {
  await assicuraTabellaChecklistDocumentale(nomeSchema);
  const esito = await pool.query(
    `SELECT codice_documento, stato, note, documento_id
       FROM "${nomeSchema}".checklist_documentale
      WHERE azienda_id = $1`,
    [aziendaId]
  );
  const righe: RigaChecklist[] = esito.rows.map((riga: Record<string, unknown>) => ({
    codice: String(riga.codice_documento),
    stato: String(riga.stato) as StatoVoce,
    note: riga.note === null || riga.note === undefined ? null : String(riga.note),
    documentoId: riga.documento_id === null ? null : Number(riga.documento_id),
  }));
  return componiStato(righe);
}

export interface EsitoChecklistDocumentale {
  success: boolean;
  esito: EsitoChecklist | null;
  error?: string;
}

export async function ottieniChecklistDocumentaleAction(
  nomeSchema: string,
  aziendaId: number
): Promise<EsitoChecklistDocumentale> {
  try {
    if (!schemaValido(nomeSchema))
      return { success: false, esito: null, error: 'Nome schema non valido.' };
    await richiediAccessoAzienda(nomeSchema, aziendaId, { modulo: MODULI, livello: 'LETTURA' });
    return { success: true, esito: await leggiEsito(nomeSchema, aziendaId) };
  } catch (error: unknown) {
    return {
      success: false,
      esito: null,
      error: `Lettura non riuscita: ${(error as Error).message || error}`,
    };
  }
}

export async function salvaVoceChecklistDocumentaleAction(
  nomeSchema: string,
  aziendaId: number,
  codiceDocumento: string,
  stato: string,
  note: string | null
): Promise<EsitoChecklistDocumentale> {
  try {
    if (!schemaValido(nomeSchema))
      return { success: false, esito: null, error: 'Nome schema non valido.' };
    await richiediAccessoAzienda(nomeSchema, aziendaId, { modulo: MODULI, livello: 'SCRITTURA' });
    if (!codiceValido(codiceDocumento)) {
      return {
        success: false,
        esito: null,
        error: 'Documento non riconosciuto: ricarica la pagina.',
      };
    }
    const controllo = validaVoce({ codice: codiceDocumento, stato, note });
    if (!controllo.valida) {
      return { success: false, esito: null, error: controllo.errore ?? undefined };
    }

    await assicuraTabellaChecklistDocumentale(nomeSchema);
    const testoNota = (note ?? '').trim();
    await pool.query(
      `INSERT INTO "${nomeSchema}".checklist_documentale
         (azienda_id, codice_documento, stato, note, aggiornato_il)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (azienda_id, codice_documento)
       DO UPDATE SET stato = EXCLUDED.stato, note = EXCLUDED.note, aggiornato_il = now()`,
      [aziendaId, codiceDocumento, stato, testoNota ? testoNota : null]
    );
    return { success: true, esito: await leggiEsito(nomeSchema, aziendaId) };
  } catch (error: unknown) {
    return {
      success: false,
      esito: null,
      error: `Salvataggio non riuscito: ${(error as Error).message || error}`,
    };
  }
}
