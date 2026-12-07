import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { azzeraSpaziETabelle, type EsecutoreAzzeramento } from './azzeramento';

// L'AZZERAMENTO, PROVATO SU UN DATABASE VERO.
//
// Il difetto che questo test impedisce è preciso: la lista scritta a mano
// lasciava in piedi le tabelle nate dopo di lei, e fra quelle c'era
// `backup_frammenti`, che contiene pezzi di backup completi con le credenziali
// della piattaforma. Qui una tabella che nessun elenco conosceva deve sparire
// come le altre.
//
// UN'ISTANZA SOLA, E I TEST SI PULISCONO DIETRO (0.258.10). `PGlite.create()`
// costa quanto un avvio di Postgres: due istanze, una per test, portavano il
// file sopra i 5 s del timeout predefinito quando la suite girava sotto carico,
// e la prova falliva per l'orologio e non per il codice. L'istanza è ora una
// sola, creata nel `beforeAll`; ogni test lascia `public` come l'ha trovato,
// così restano isolati senza pagare due avvii. I timeout sono dichiarati perché
// il costo dipende dalla macchina, non da ciò che si sta verificando: nessun
// `expect` è stato toccato.
//
// I timeout dichiarati non addolciscono la prova: se l'azzeramento smettesse di
// svuotare o di eliminare, l'asserzione fallisce come prima.

const TIMEOUT_MS = 60_000;

function esecutore(db: PGlite): EsecutoreAzzeramento {
  return {
    async query(sql: string, params?: unknown[]) {
      const r =
        params && params.length ? await db.query(sql, params as never[]) : await db.query(sql);
      return { rows: (r.rows ?? []) as Record<string, unknown>[] };
    },
  };
}

let db: PGlite;

beforeAll(async () => {
  db = await PGlite.create();
}, TIMEOUT_MS);

afterAll(async () => {
  await db.close();
}, TIMEOUT_MS);

describe('azzeraSpaziETabelle', () => {
  it(
    'elimina gli schemi degli spazi e svuota ogni tabella di public, anche quelle nate dopo',
    async () => {
      const e = esecutore(db);
      try {
        await e.query('CREATE SCHEMA tenant_alfa');
        await e.query('CREATE TABLE tenant_alfa.aziende (id serial PRIMARY KEY)');
        await e.query('INSERT INTO tenant_alfa.aziende DEFAULT VALUES');

        await e.query('CREATE TABLE public.spazi (id serial PRIMARY KEY, codice text)');
        await e.query("INSERT INTO public.spazi (codice) VALUES ('alfa')");

        // La tabella che la vecchia lista non conosceva: sono le credenziali
        // della piattaforma, e un ambiente «pulito» non può conservarle.
        await e.query('CREATE TABLE public.backup_frammenti (id text, contenuto text)');
        await e.query("INSERT INTO public.backup_frammenti (id, contenuto) VALUES ('x', 'hash')");

        const esito = await azzeraSpaziETabelle(e);

        expect(esito.schemi).toEqual(['tenant_alfa']);
        expect(esito.tabelle).toEqual(['backup_frammenti', 'spazi']);

        const spazi = await e.query('SELECT count(*)::int AS n FROM public.spazi');
        const frammenti = await e.query('SELECT count(*)::int AS n FROM public.backup_frammenti');
        expect(spazi.rows[0].n).toBe(0);
        expect(frammenti.rows[0].n).toBe(0);

        const schema = await e.query(
          "SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'tenant_alfa'"
        );
        expect(schema.rows).toHaveLength(0);

        // Le strutture restano: l'applicazione le usa subito dopo, senza ricrearle.
        const struttura = await e.query(
          "SELECT 1 FROM pg_catalog.pg_tables WHERE schemaname = 'public' AND tablename = 'spazi'"
        );
        expect(struttura.rows).toHaveLength(1);
      } finally {
        // Si tolgono solo le tabelle create qui: il test successivo deve vedere
        // un `public` vuoto come lo vedeva con l'istanza nuova.
        await e.query('DROP TABLE IF EXISTS public.backup_frammenti');
        await e.query('DROP TABLE IF EXISTS public.spazi');
        await e.query('DROP SCHEMA IF EXISTS tenant_alfa CASCADE');
      }
    },
    TIMEOUT_MS
  );

  it(
    'su un database senza spazi non inventa schemi, e riporta solo le tabelle presenti',
    async () => {
      const e = esecutore(db);
      try {
        await e.query('CREATE TABLE public.sessioni (id serial PRIMARY KEY)');

        const esito = await azzeraSpaziETabelle(e);

        expect(esito.schemi).toEqual([]);
        expect(esito.tabelle).toEqual(['sessioni']);
      } finally {
        await e.query('DROP TABLE IF EXISTS public.sessioni');
      }
    },
    TIMEOUT_MS
  );
});
