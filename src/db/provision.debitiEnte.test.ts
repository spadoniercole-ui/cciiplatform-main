import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

// La forma di `debiti_ente` si prova dal percorso VERO di provisioning, non
// dalla regola isolata: è lì che il difetto della 0.257.7 si è visto, con la
// seconda chiamata che rinominava la tabella appena creata. Serve un Postgres
// vero (PGlite) e si sostituisce l'esecutore, non la logica.
const pglite = await PGlite.create();

vi.mock('@/lib/db', () => ({
  pool: { query: (testo: string, parametri?: unknown[]) => pglite.query(testo, parametri) },
}));

const SCHEMA = 'tenant_debiti_ente_prova';

const { assicuraTabellaDebitiEnte, dimenticaTabelleGarantite } = await import('./provision');

async function tabellaEsiste(nome: string): Promise<boolean> {
  const esito = await pglite.query<{ t: string | null }>(
    `SELECT to_regclass('${SCHEMA}.${nome}')::text AS t`
  );
  return esito.rows[0].t !== null;
}

async function colonneEsistono(
  tabella: string,
  colonne: string[]
): Promise<Record<string, boolean>> {
  const esito = await pglite.query<{ column_name: string }>(
    `SELECT column_name
       FROM information_schema.columns
      WHERE table_schema = '${SCHEMA}' AND table_name = '${tabella}'`
  );
  const presenti = new Set(esito.rows.map((r) => r.column_name));
  return Object.fromEntries(colonne.map((c) => [c, presenti.has(c)]));
}

beforeEach(async () => {
  // La memoria "DDL già garantito" è per processo: se non si azzera, la
  // seconda chiamata del test salterebbe proprio le CREATE da provare.
  dimenticaTabelleGarantite();

  await pglite.exec(`
    DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE;
    CREATE SCHEMA ${SCHEMA};
  `);
});

describe('assicuraTabellaDebitiEnte e la migrazione legacy', () => {
  it('su uno spazio nuovo chiamata due volte non rinomina la tabella appena creata', async () => {
    // È il caso della prova da zero: il provisioning crea `debiti_ente` e le
    // aggiunge `scenario_id`, poi il seed demo ripassa di qui. La seconda
    // chiamata non deve vedere una tabella "vecchia" in quella appena nata.
    await assicuraTabellaDebitiEnte(SCHEMA);
    await expect(assicuraTabellaDebitiEnte(SCHEMA)).resolves.toBeUndefined();

    expect(await tabellaEsiste('debiti_ente')).toBe(true);
    expect(await tabellaEsiste('debiti_ente_per_scenario_legacy')).toBe(false);
    expect(await colonneEsistono('debiti_ente', ['azienda_id', 'scenario_id', 'voce'])).toEqual({
      azienda_id: true,
      scenario_id: true,
      voce: true,
    });
  });

  it('su una tabella davvero vecchia rinomina in archivio e copia le righe, una volta sola', async () => {
    await pglite.exec(`
      CREATE TABLE ${SCHEMA}.aziende (id SERIAL PRIMARY KEY, ragione_sociale TEXT NOT NULL);
      CREATE TABLE ${SCHEMA}.scenari (
        id SERIAL PRIMARY KEY,
        azienda_id INTEGER NOT NULL REFERENCES ${SCHEMA}.aziende(id) ON DELETE CASCADE,
        nome TEXT NOT NULL
      );
      -- La forma per scenario: nessun azienda_id, l'azienda si ricava dallo scenario.
      CREATE TABLE ${SCHEMA}.debiti_ente (
        id SERIAL PRIMARY KEY,
        scenario_id INTEGER NOT NULL REFERENCES ${SCHEMA}.scenari(id) ON DELETE CASCADE,
        voce TEXT NOT NULL,
        importo NUMERIC NOT NULL DEFAULT 0,
        importo_versato NUMERIC,
        tipo TEXT NOT NULL DEFAULT 'CLE',
        note TEXT,
        data DATE,
        created_at TIMESTAMP NOT NULL DEFAULT now()
      );
      INSERT INTO ${SCHEMA}.aziende (id, ragione_sociale) VALUES (1, 'Alfa Demo S.r.l.');
      INSERT INTO ${SCHEMA}.scenari (id, azienda_id, nome) VALUES (1, 1, 'Accordo');
      INSERT INTO ${SCHEMA}.debiti_ente (scenario_id, voce, importo, tipo)
      VALUES (1, 'Contributi previdenziali scaduti', 12000, 'CLE');
    `);

    await assicuraTabellaDebitiEnte(SCHEMA);

    expect(await tabellaEsiste('debiti_ente_per_scenario_legacy')).toBe(true);
    const archivio = await pglite.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM ${SCHEMA}.debiti_ente_per_scenario_legacy`
    );
    expect(archivio.rows[0].n).toBe(1);

    // Le righe passano alla tabella nuova, con l'azienda presa dallo scenario.
    const copiate = await pglite.query<{ azienda_id: number; voce: string; importo: string }>(
      `SELECT azienda_id, voce, importo FROM ${SCHEMA}.debiti_ente ORDER BY id`
    );
    expect(copiate.rows).toEqual([
      {
        azienda_id: 1,
        voce: 'Contributi previdenziali scaduti',
        importo: '12000',
      },
    ]);

    // La riesecuzione non duplica e non riapre la migrazione.
    await expect(assicuraTabellaDebitiEnte(SCHEMA)).resolves.toBeUndefined();
    const dopo = await pglite.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM ${SCHEMA}.debiti_ente`
    );
    expect(dopo.rows[0].n).toBe(1);
  });
});
