// @vitest-environment node
//
// L'ESITO DELLA PROCEDURA, SUL DATABASE (0.258.13).
//
// Le guardie e la sessione sono simulate — hanno i loro moduli. Tutto il resto è
// codice di produzione: `assicuraTabellaEsitoProcedura` crea le tabelle, le
// azioni leggono e scrivono con le query vere, gli esiti per spazio si contano
// sui dati scritti. PGlite dice se il dato resta al suo posto e se la storia
// conserva il «da» e il «a».

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import type { DatiEsito } from './esitoProcedura';

const db = await PGlite.create();

vi.mock('@/lib/db', () => ({
  pool: { query: (testo: string, parametri?: unknown[]) => db.query(testo, parametri) },
}));

vi.mock('@/lib/autorizzazione', () => ({
  richiediAccessoScenario: vi.fn(async () => ({
    modalita: 'ADMIN_SPAZIO' as const,
    email: 'anna@alfa.it',
    spazioId: 4,
  })),
}));

vi.mock('@/app/actions/scenari', () => ({
  verificaScenarioNonBloccato: vi.fn(async () => null),
}));

// La proposta dal decreto è una lettura con l'AI: fuori da questa prova.
vi.mock('@/lib/ai/cliente', () => ({ clientAi: vi.fn(async () => null) }));

const { ottieniEsitoProceduraAction, salvaEsitoProceduraAction } = await import('./esitoProcedura');
const { assicuraTabellaEsitoProcedura, dimenticaTabelleGarantite } = await import('@/db/provision');

const SCHEMA = 'tenant_esito_prova';

let scenario = 0;

const dati = (over: Partial<DatiEsito> = {}): DatiEsito => ({
  esito: 'OMOLOGATA',
  dataProvvedimento: '2026-09-30',
  tribunale: 'Tribunale di Milano',
  documento: 'Decreto 30 settembre 2026',
  passo: 'Il tribunale omologa il piano del consumatore.',
  note: null,
  ...over,
});

beforeEach(async () => {
  dimenticaTabelleGarantite();
  await db.exec(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA};`);
  // Le tabelle le crea il percorso vero di provisioning: se la CREATE sbaglia,
  // la prova se ne accorge qui e non nel test della sola forma.
  await assicuraTabellaEsitoProcedura(SCHEMA);
  const azienda = await db.query<{ id: number }>(
    `INSERT INTO ${SCHEMA}.aziende (ragione_sociale) VALUES ('Meccanica Lombarda S.r.l.') RETURNING id`
  );
  const riga = await db.query<{ id: number }>(
    `INSERT INTO ${SCHEMA}.scenari (azienda_id, nome) VALUES ($1, 'Piano di risanamento') RETURNING id`,
    [azienda.rows[0].id]
  );
  scenario = riga.rows[0].id;
});

describe('esito della procedura come dato', () => {
  it('parte da nessun esito e da zero casi', async () => {
    const stato = await ottieniEsitoProceduraAction(SCHEMA, scenario);
    expect(stato.success).toBe(true);
    expect(stato.esito).toBeNull();
    expect(stato.conteggi?.totale).toBe(0);
    expect(stato.storico).toEqual([]);
  });

  it('registra l’esito, lo cambia e conserva la storia', async () => {
    const primo = await salvaEsitoProceduraAction(SCHEMA, scenario, dati());
    expect(primo.success).toBe(true);
    expect(primo.esito).toMatchObject({
      esito: 'OMOLOGATA',
      dataProvvedimento: '2026-09-30',
      tribunale: 'Tribunale di Milano',
      registratoDa: 'anna@alfa.it',
    });
    expect(primo.conteggi?.totale).toBe(1);
    expect(primo.conteggi?.perEsito.OMOLOGATA).toBe(1);
    expect(primo.conteggi?.perAnno[0].anno).toBe(2026);

    const secondo = await salvaEsitoProceduraAction(
      SCHEMA,
      scenario,
      dati({ esito: 'RIGETTATA', dataProvvedimento: '2026-11-15' })
    );
    expect(secondo.success).toBe(true);
    expect(secondo.esito?.esito).toBe('RIGETTATA');
    expect(secondo.storico).toHaveLength(1);
    expect(secondo.storico[0]).toMatchObject({
      da: 'OMOLOGATA',
      a: 'RIGETTATA',
      daData: '2026-09-30',
      aData: '2026-11-15',
      chi: 'anna@alfa.it',
    });
    expect(secondo.conteggi?.totale).toBe(1);
    expect(secondo.conteggi?.perEsito.RIGETTATA).toBe(1);

    // Rileggendo da capo lo stato è quello scritto, non quello iniziale.
    const riletto = await ottieniEsitoProceduraAction(SCHEMA, scenario);
    expect(riletto.esito?.esito).toBe('RIGETTATA');
    expect(riletto.storico).toHaveLength(1);
  });

  it('un salvataggio identico non aggiunge una riga alla storia', async () => {
    await salvaEsitoProceduraAction(SCHEMA, scenario, dati());
    const uguale = await salvaEsitoProceduraAction(SCHEMA, scenario, dati());
    expect(uguale.success).toBe(true);
    expect(uguale.storico).toHaveLength(0);
  });

  it('una data impossibile e un esito fuori elenco non entrano', async () => {
    const data = await salvaEsitoProceduraAction(
      SCHEMA,
      scenario,
      dati({ dataProvvedimento: '2026-02-31' })
    );
    expect(data.success).toBe(false);
    expect(data.error).toContain('Data');

    const esito = await salvaEsitoProceduraAction(
      SCHEMA,
      scenario,
      dati({ esito: 'FAVOREVOLE' as never })
    );
    expect(esito.success).toBe(false);
    expect(esito.error).toContain('Esito');

    const stato = await ottieniEsitoProceduraAction(SCHEMA, scenario);
    expect(stato.esito).toBeNull();
  });
});
