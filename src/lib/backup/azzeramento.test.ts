import { describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { azzeraSpaziETabelle, type EsecutoreAzzeramento } from './azzeramento';

// L'AZZERAMENTO, PROVATO SU UN DATABASE VERO.
//
// Il difetto che questo test impedisce è preciso: la lista scritta a mano
// lasciava in piedi le tabelle nate dopo di lei, e fra quelle c'era
// `backup_frammenti`, che contiene pezzi di backup completi con le credenziali
// della piattaforma. Qui una tabella che nessun elenco conosceva deve sparire
// come le altre.

function esecutore(db: PGlite): EsecutoreAzzeramento {
  return {
    async query(sql: string, params?: unknown[]) {
      const r =
        params && params.length ? await db.query(sql, params as never[]) : await db.query(sql);
      return { rows: (r.rows ?? []) as Record<string, unknown>[] };
    },
  };
}

describe('azzeraSpaziETabelle', () => {
  it('elimina gli schemi degli spazi e svuota ogni tabella di public, anche quelle nate dopo', async () => {
    const db = await PGlite.create();
    try {
      const e = esecutore(db);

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
      await db.close();
    }
  });

  it('su un database senza spazi non inventa schemi, e riporta solo le tabelle presenti', async () => {
    const db = await PGlite.create();
    try {
      const e = esecutore(db);
      await e.query('CREATE TABLE public.sessioni (id serial PRIMARY KEY)');

      const esito = await azzeraSpaziETabelle(e);

      expect(esito.schemi).toEqual([]);
      expect(esito.tabelle).toEqual(['sessioni']);
    } finally {
      await db.close();
    }
  });
});
