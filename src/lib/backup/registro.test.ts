import { describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import {
  aggiungiVoceRegistro,
  leggiRegistro,
  MAX_VOCI,
  scriviRegistro,
  type EsecutoreRegistro,
  type VoceRegistro,
} from './registro';

// IL REGISTRO DEI RIPRISTINI, PROVATO SU UN DATABASE VERO.
//
// La differenza fra le due scritture è il difetto che si vuole impedire:
// `scriviRegistro` riscrive tutta la storia perché dopo un ripristino COMPLETO
// la tabella è stata cancellata; `aggiungiVoceRegistro` no, perché nel
// ripristino di un solo spazio la tabella è ancora lì. Usare la prima al posto
// della seconda raddoppiava la storia a ogni ripristino di uno spazio.

function esecutore(db: PGlite): EsecutoreRegistro {
  return {
    async query(sql: string, params?: unknown[]) {
      const r =
        params && params.length ? await db.query(sql, params as never[]) : await db.query(sql);
      return { rows: (r.rows ?? []) as Record<string, unknown>[] };
    },
  };
}

function voce(operazione: string, istante: string): VoceRegistro {
  return {
    istante,
    operatore: 'Superadmin (SUPERADMIN)',
    operazione,
    file: 'backup.sql',
    versione: '0.257.1',
    schemi: 2,
    tabelle: 10,
    righe: 100,
    esito: 'completato',
    copia: 'copia.sql',
    dettaglio: null,
  };
}

describe('aggiungiVoceRegistro', () => {
  it('aggiunge una voce e lascia le precedenti: la storia non raddoppia', async () => {
    const db = await PGlite.create();
    try {
      const registro = esecutore(db);
      await scriviRegistro(registro, [], voce('completo', '2026-11-30T10:00:00.000Z'));
      await aggiungiVoceRegistro(registro, voce('spazio:tenant_alfa', '2026-12-01T10:00:00.000Z'));
      await aggiungiVoceRegistro(registro, voce('spazio:tenant_beta', '2026-12-01T11:00:00.000Z'));

      const voci = await leggiRegistro(registro);
      // Tre operazioni, tre voci: nessuna riscritta due volte.
      expect(voci).toHaveLength(3);
      expect(voci.map((v) => v.operazione)).toEqual([
        'spazio:tenant_beta',
        'spazio:tenant_alfa',
        'completo',
      ]);
    } finally {
      await db.close();
    }
  }, 60000);

  it('oltre il tetto elimina le voci più vecchie', async () => {
    const db = await PGlite.create();
    try {
      const registro = esecutore(db);
      await aggiungiVoceRegistro(registro, voce('spazio:tenant_alfa', '2026-01-01T00:00:00.000Z'));
      for (let i = 0; i < MAX_VOCI; i++) {
        const istante = new Date(Date.UTC(2026, 1, 1, 0, i)).toISOString();
        await aggiungiVoceRegistro(registro, voce(`spazio:tenant_alfa`, istante));
      }

      const voci = await leggiRegistro(registro);
      expect(voci).toHaveLength(MAX_VOCI);
      // La voce del primo gennaio è la più vecchia: è quella che esce.
      expect(voci.some((v) => v.istante.startsWith('2026-01-01'))).toBe(false);
    } finally {
      await db.close();
    }
  }, 90000);
});
