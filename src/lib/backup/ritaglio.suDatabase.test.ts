import { describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { generaScriptBackup, type Esecutore } from './genera';
import { intestazione } from './formato';
import { rimuoviTransazione } from './leggi';
import { estraiSchemaDaBackup, schemiTenantNelBackup } from './spazio';
import { eseguiRitaglio } from './ritaglio';
import type { Client } from './orchestrazione';

// IL RIPRISTINO DI UN SOLO SPAZIO, PROVATO SU UN DATABASE VERO (0.257.0).
//
// `spazio.test.ts` verifica che il ritaglio contenga le istruzioni giuste, ma
// lo guarda come testo. È il pezzo nuovo che tocca davvero il database: finché
// nessuno lo esegue, «contiene le istruzioni giuste» non vuol dire «ricostruisce
// lo spazio». Qui si fa il giro intero con PGlite:
//
//   due spazi popolati → backup → ritaglio di UNO → esecuzione in un database
//   vuoto → confronto di tabelle e righe, tabella per tabella, riga per riga.
//
// Si prova anche il rovescio, che è ciò che rende l'operazione accettabile:
// l'altro spazio non viene toccato, e un file incompleto viene fermato dalla
// verifica delle righe mentre il database è ancora quello di prima.

/** PGlite non è `pg`: `query` esegue UNA istruzione, `exec` ne esegue molte. */
function clientSu(db: PGlite): Client {
  return {
    async query(sql: string, params?: unknown[]) {
      if (params && params.length > 0) {
        return (await db.query(sql, params as never[])) as {
          rows: Record<string, unknown>[];
        };
      }
      // Il ritaglio arriva come script unico: punto e virgola multipli.
      const puntiEVirgola = (sql.match(/;/g) ?? []).length;
      if (puntiEVirgola > 1) {
        await db.exec(sql);
        return { rows: [] };
      }
      return (await db.query(sql)) as { rows: Record<string, unknown>[] };
    },
    release() {},
  };
}

function esecutore(db: PGlite): Esecutore {
  return async (sql, params) => {
    const r =
      params && params.length ? await db.query(sql, params as never[]) : await db.query(sql);
    return (r.rows ?? []) as Record<string, unknown>[];
  };
}

async function dueSpaziPopolati(): Promise<PGlite> {
  const db = await PGlite.create();
  await db.exec(`
    CREATE SCHEMA tenant_alfa;
    CREATE SCHEMA tenant_beta;

    CREATE TABLE public.spazi (
      id SERIAL PRIMARY KEY,
      nome TEXT NOT NULL,
      nome_schema TEXT NOT NULL UNIQUE
    );

    CREATE TABLE tenant_alfa.aziende (
      id SERIAL PRIMARY KEY,
      ragione_sociale TEXT NOT NULL,
      -- Un valore con a capo, punto e virgola e apice: è il caso in cui una
      -- lettura riga per riga spezzerebbe l'istruzione a metà.
      nota TEXT,
      alias TEXT[] NOT NULL DEFAULT '{}'
    );
    CREATE TABLE tenant_alfa.scenari (
      id SERIAL PRIMARY KEY,
      azienda_id INTEGER NOT NULL REFERENCES tenant_alfa.aziende(id) ON DELETE CASCADE,
      titolo TEXT NOT NULL
    );

    CREATE TABLE tenant_beta.aziende (
      id SERIAL PRIMARY KEY,
      ragione_sociale TEXT NOT NULL
    );
    CREATE TABLE tenant_beta.scenari (
      id SERIAL PRIMARY KEY,
      azienda_id INTEGER NOT NULL REFERENCES tenant_beta.aziende(id) ON DELETE CASCADE,
      titolo TEXT NOT NULL
    );

    INSERT INTO public.spazi (nome, nome_schema) VALUES
      ('Ente Alfa', 'tenant_alfa'),
      ('Ente Beta', 'tenant_beta');

    INSERT INTO tenant_alfa.aziende (ragione_sociale, nota, alias) VALUES
      ('Alfa S.r.l.', 'riga uno; con punto e virgola
e un a capo', ARRAY['alfa','uno']),
      ('Alfa Due S.p.A.', NULL, '{}');
    INSERT INTO tenant_alfa.scenari (azienda_id, titolo) VALUES
      (1, 'Primo scenario'), (1, 'Secondo scenario'), (2, 'Terzo scenario');

    INSERT INTO tenant_beta.aziende (ragione_sociale) VALUES ('Beta S.r.l.');
    INSERT INTO tenant_beta.scenari (azienda_id, titolo) VALUES (1, 'Scenario di Beta');
  `);
  return db;
}

/** Lo stesso file che produce la Server Action: intestazione + BEGIN/COMMIT. */
async function fileDiBackup(db: PGlite): Promise<string> {
  const g = await generaScriptBackup(esecutore(db));
  return (
    intestazione({
      versioneApp: '0.257.0',
      generatoIl: new Date().toISOString(),
      schemi: g.schemi.length,
      tabelle: g.inventario.length,
      righe: g.righeTotali,
      cifrato: false,
    }) +
    'BEGIN;\n\n' +
    g.sql +
    '\n\nCOMMIT;\n'
  );
}

/** Tutte le righe di una tabella, in un ordine stabile. */
async function righeDi(db: PGlite, tabella: string): Promise<Record<string, unknown>[]> {
  const r = await db.query<Record<string, unknown>>(`SELECT * FROM ${tabella} ORDER BY id`);
  return r.rows;
}

async function schemiPresenti(db: PGlite): Promise<string[]> {
  const r = await db.query<{ nspname: string }>(
    `SELECT nspname FROM pg_catalog.pg_namespace WHERE nspname LIKE 'tenant\\_%' ORDER BY nspname`
  );
  return r.rows.map((x) => x.nspname);
}

describe('ripristino di un solo spazio su un database vero', () => {
  it('ricostruisce lo spazio scelto in un database vuoto, riga per riga', async () => {
    const originale = await dueSpaziPopolati();
    const testo = await fileDiBackup(originale);

    // Il file contiene due spazi...
    expect(schemiTenantNelBackup(testo)).toEqual(['tenant_alfa', 'tenant_beta']);

    // ...e il ritaglio ne prende uno solo.
    const ritaglio = estraiSchemaDaBackup(testo, 'tenant_alfa');
    expect(ritaglio).not.toBeNull();
    expect(ritaglio!.sql).not.toContain('tenant_beta');
    expect(ritaglio!.sql).not.toContain('"public"');

    // Database di destinazione: VUOTO, senza nemmeno lo schema.
    const destinazione = await PGlite.create();
    expect(await schemiPresenti(destinazione)).toEqual([]);

    const esito = await eseguiRitaglio(
      clientSu(destinazione),
      'tenant_alfa',
      rimuoviTransazione(ritaglio!.sql)
    );
    await destinazione.exec('COMMIT');

    // La verifica delle righe non trova differenze, e le tabelle sono quelle.
    expect(esito.incoerenti).toEqual([]);
    expect(esito.tabelle).toBe(2);
    expect(await schemiPresenti(destinazione)).toEqual(['tenant_alfa']);

    // Righe identiche all'originale, non solo contate: il valore con a capo e
    // punto e virgola deve essere tornato com'era.
    expect(await righeDi(destinazione, 'tenant_alfa.aziende')).toEqual(
      await righeDi(originale, 'tenant_alfa.aziende')
    );
    expect(await righeDi(destinazione, 'tenant_alfa.scenari')).toEqual(
      await righeDi(originale, 'tenant_alfa.scenari')
    );
    expect(await righeDi(destinazione, 'tenant_alfa.aziende')).toHaveLength(2);
    expect(await righeDi(destinazione, 'tenant_alfa.scenari')).toHaveLength(3);

    // E lo spazio ripristinato è OPERATIVO: la sequenza riparte da dove era,
    // la chiave esterna è tornata, il vincolo di unicità pure.
    const nuovo = await destinazione.query<{ id: number }>(
      `INSERT INTO tenant_alfa.aziende (ragione_sociale) VALUES ('Dopo il ripristino') RETURNING id`
    );
    expect(nuovo.rows[0].id).toBe(3);
    await expect(
      destinazione.exec(
        `INSERT INTO tenant_alfa.scenari (azienda_id, titolo) VALUES (999, 'orfano')`
      )
    ).rejects.toThrow();

    await originale.close();
    await destinazione.close();
  }, 90000);

  it('non tocca l’altro spazio, che nel frattempo può avere dati nuovi', async () => {
    // È la ragione per cui questa funzione esiste: riportare indietro un ente
    // senza riportare indietro gli altri.
    const originale = await dueSpaziPopolati();
    const testo = await fileDiBackup(originale);
    const ritaglio = estraiSchemaDaBackup(testo, 'tenant_alfa');

    // L'installazione di oggi: Beta ha una riga in più rispetto al backup e
    // Alfa è ridotta male.
    const oggi = await dueSpaziPopolati();
    await oggi.exec(`
      INSERT INTO tenant_beta.aziende (ragione_sociale) VALUES ('Beta Due S.r.l.');
      DROP TABLE tenant_alfa.scenari CASCADE;
      DELETE FROM tenant_alfa.aziende WHERE id = 2;
    `);
    const betaPrima = await righeDi(oggi, 'tenant_beta.aziende');

    const esito = await eseguiRitaglio(
      clientSu(oggi),
      'tenant_alfa',
      rimuoviTransazione(ritaglio!.sql)
    );
    await oggi.exec('COMMIT');

    expect(esito.incoerenti).toEqual([]);

    // Alfa è tornata com'era nel backup, tabella cancellata compresa.
    expect(await righeDi(oggi, 'tenant_alfa.aziende')).toEqual(
      await righeDi(originale, 'tenant_alfa.aziende')
    );
    expect(await righeDi(oggi, 'tenant_alfa.scenari')).toEqual(
      await righeDi(originale, 'tenant_alfa.scenari')
    );

    // Beta è rimasta quella di oggi: due aziende, non una.
    expect(await righeDi(oggi, 'tenant_beta.aziende')).toEqual(betaPrima);
    expect(await righeDi(oggi, 'tenant_beta.aziende')).toHaveLength(2);

    await originale.close();
    await oggi.close();
  }, 90000);

  it('uno script che lascia meno righe di quelle che dichiara viene fermato, e il ROLLBACK tiene', async () => {
    // Il caso che il confronto esiste per intercettare: lo script gira, ma una
    // tabella finisce con meno righe dei suoi INSERT. Qui la riga viene tolta
    // DOPO l'inserimento — è il modo di simulare un backup che perde dati senza
    // far fallire l'esecuzione: un INSERT mancante non è una perdita per il
    // confronto, perché il conteggio nasce dallo script stesso (la troncatura
    // del file la intercetta `leggiBackup`, confrontando l'intestazione).
    const originale = await dueSpaziPopolati();
    const testo = await fileDiBackup(originale);
    const ritaglio = estraiSchemaDaBackup(testo, 'tenant_alfa');
    expect(ritaglio).not.toBeNull();

    const completo = rimuoviTransazione(ritaglio!.sql);
    const mutilato = `${completo}\nDELETE FROM "tenant_alfa"."scenari" WHERE "id" = 3;`;

    const destinazione = await dueSpaziPopolati();
    const alfaPrima = await righeDi(destinazione, 'tenant_alfa.scenari');
    expect(alfaPrima).toHaveLength(3);

    const esito = await eseguiRitaglio(clientSu(destinazione), 'tenant_alfa', mutilato);
    expect(esito.incoerenti).toEqual([{ tabella: 'tenant_alfa.scenari', attese: 3, lette: 2 }]);

    await destinazione.exec('ROLLBACK');

    // Annullato davvero: Alfa ha ancora le sue righe, non quelle del file.
    expect(await righeDi(destinazione, 'tenant_alfa.scenari')).toEqual(alfaPrima);
    expect(await righeDi(destinazione, 'tenant_alfa.aziende')).toHaveLength(2);

    await originale.close();
    await destinazione.close();
  }, 90000);
});
