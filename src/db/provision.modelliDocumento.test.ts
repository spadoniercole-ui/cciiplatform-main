// LA TABELLA DEI MODELLI DOCUMENTO DI UNO SPAZIO (0.258.10).
//
// Una tabella per tenant, additiva: nessun ALTER alle tabelle che ci sono già
// e nessuna migrazione di dati (i modelli, prima, non esistevano). La crea la
// prima pagina che la usa, attraverso il solito `eseguiDdlTenant`, che la
// ricorda per processo: i tenant esistenti la ricevono al primo accesso, gli
// altri mai.
//
// L'indice parziale rende vero «un solo predefinito per tipo» anche se due
// richieste arrivano insieme: la seconda non può accendere un secondo
// predefinito, e l'azione lo spiega invece di salvare un doppione.

import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it, vi } from 'vitest';

const pglite = await PGlite.create();

vi.mock('@/lib/db', () => ({
  pool: { query: (testo: string, parametri?: unknown[]) => pglite.query(testo, parametri) },
}));

const SCHEMA = 'tenant_modelli_prova';

const { assicuraTabellaModelliDocumento, dimenticaTabelleGarantite } = await import('./provision');

async function creaSchema(): Promise<void> {
  await pglite.exec(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA};`);
}

describe('assicuraTabellaModelliDocumento', () => {
  it('crea la tabella con le colonne previste e la applica due volte senza cambiare niente', async () => {
    await creaSchema();
    dimenticaTabelleGarantite();

    await assicuraTabellaModelliDocumento(SCHEMA);
    const dopoLaPrima = await pglite.query<{ column_name: string; data_type: string }>(
      `SELECT column_name, data_type
         FROM information_schema.columns
        WHERE table_schema = '${SCHEMA}' AND table_name = 'modelli_documento'
        ORDER BY ordinal_position`
    );

    // La seconda chiamata è quella che gira sui tenant esistenti: non deve
    // rinominare, non deve cancellare, non deve fallire.
    await expect(assicuraTabellaModelliDocumento(SCHEMA)).resolves.toBeUndefined();

    const dopoLaSeconda = await pglite.query<{ column_name: string; data_type: string }>(
      `SELECT column_name, data_type
         FROM information_schema.columns
        WHERE table_schema = '${SCHEMA}' AND table_name = 'modelli_documento'
        ORDER BY ordinal_position`
    );

    expect(dopoLaSeconda.rows).toEqual(dopoLaPrima.rows);
    expect(dopoLaPrima.rows.map((r) => r.column_name)).toEqual([
      'id',
      'tipo',
      'nome',
      'contenuto',
      'predefinito',
      'creato_il',
      'aggiornato_il',
    ]);
    expect(dopoLaPrima.rows.find((r) => r.column_name === 'contenuto')?.data_type).toBe('jsonb');
  });

  it('conserva il jsonb e lascia un solo predefinito per tipo', async () => {
    await creaSchema();
    dimenticaTabelleGarantite();
    await assicuraTabellaModelliDocumento(SCHEMA);

    const contenuto = JSON.stringify({ titolo: 'T', blocchi: [{ tipo: 'salto' }] });
    await pglite.query(
      `INSERT INTO "${SCHEMA}".modelli_documento (tipo, nome, contenuto, predefinito)
       VALUES ('ASSEVERAZIONE', 'Studio Rossi', $1, true)`,
      [contenuto]
    );
    const letto = await pglite.query<{ titolo: string }>(
      `SELECT contenuto->>'titolo' AS titolo FROM "${SCHEMA}".modelli_documento`
    );
    expect(letto.rows[0].titolo).toBe('T');

    await expect(
      pglite.query(
        `INSERT INTO "${SCHEMA}".modelli_documento (tipo, nome, contenuto, predefinito)
         VALUES ('ASSEVERAZIONE', 'Doppione', $1, true)`,
        [contenuto]
      )
    ).rejects.toThrow();

    // Un predefinito per tipo diverso, invece, ci sta.
    await expect(
      pglite.query(
        `INSERT INTO "${SCHEMA}".modelli_documento (tipo, nome, contenuto, predefinito)
         VALUES ('MEMORIA', 'Studio Rossi', $1, true)`,
        [contenuto]
      )
    ).resolves.toBeDefined();
  });
});
