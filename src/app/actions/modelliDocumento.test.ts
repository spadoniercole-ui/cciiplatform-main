// I TIPI CON UN MODELLO PREDEFINITO (0.258.10).
//
// La pagina dei corredo mostra il pulsante DOCX anche senza bozza, ma solo per
// i tipi che hanno un modello predefinito: senza quel modello il file non
// esisterebbe. Qui si prova la lettura, su PGlite come in produzione.

import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pglite = await PGlite.create();

vi.mock('@/lib/db', () => ({
  pool: { query: (testo: string, parametri?: unknown[]) => pglite.query(testo, parametri) },
}));
vi.mock('@/lib/autorizzazione', () => ({
  richiediAccessoSchema: async () => ({}),
}));

const SCHEMA = 'tenant_modelli_tipi_prova';

const { tipiConModelloAction } = await import('./modelliDocumento');
const { assicuraTabellaModelliDocumento, dimenticaTabelleGarantite } =
  await import('@/db/provision');

const CONTENUTO = JSON.stringify({
  titolo: 'Asseverazione dello studio',
  blocchi: [{ tipo: 'paragrafo', testo: 'Testo del modello.' }],
});

beforeEach(async () => {
  dimenticaTabelleGarantite();
  await pglite.exec(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA};`);
  await assicuraTabellaModelliDocumento(SCHEMA);
});

describe('tipiConModelloAction', () => {
  it('elenca solo i tipi con un modello predefinito', async () => {
    await pglite.query(
      `INSERT INTO "${SCHEMA}".modelli_documento (tipo, nome, contenuto, predefinito)
       VALUES ('ASSEVERAZIONE', 'Studio Rossi', $1, true),
              ('MEMORIA', 'Memoria di riserva', $1, false)`,
      [CONTENUTO]
    );

    const esito = await tipiConModelloAction(SCHEMA);
    expect(esito.success).toBe(true);
    expect(esito.tipi).toEqual(['ASSEVERAZIONE']);
  });

  it('senza modelli non elenca nulla', async () => {
    const esito = await tipiConModelloAction(SCHEMA);
    expect(esito.success).toBe(true);
    expect(esito.tipi).toEqual([]);
  });
});
