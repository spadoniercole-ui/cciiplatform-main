import { describe, expect, it } from 'vitest';
import {
  confrontaRighe,
  estraiSchemaDaBackup,
  istruzioniDelBackup,
  righeAtteseNelBackup,
  schemaDellIstruzione,
  schemiTenantNelBackup,
} from './spazio';

// Il ritaglio di uno schema è la parte nuova che tocca un database vero: se
// prende un'istruzione di troppo porta via lo spazio sbagliato, se ne perde una
// lascia uno spazio a metà. Le forme delle istruzioni sono quelle del
// generatore (`genera.ts`), non quelle che sarebbe comodo avere.

const BACKUP = `-- ============================================================
-- CCIIPlatform — BACKUP COMPLETO DEL DATABASE
-- Versione applicazione: 0.257.0
-- Generato il: 2026-12-01T10:00:00.000Z
-- Schemi: 2 · Tabelle: 3 · Righe: 4
-- ============================================================
BEGIN;

CREATE SCHEMA IF NOT EXISTS "public";
CREATE SCHEMA IF NOT EXISTS "tenant_alfa";
CREATE SCHEMA IF NOT EXISTS "tenant_beta";

-- ---------- SEQUENZE (creazione) ----------
CREATE SEQUENCE IF NOT EXISTS "public"."spazi_id_seq";
CREATE SEQUENCE IF NOT EXISTS "tenant_alfa"."aziende_id_seq";
CREATE SEQUENCE IF NOT EXISTS "tenant_beta"."aziende_id_seq";

CREATE TABLE IF NOT EXISTS "public"."spazi" (
  "id" integer DEFAULT nextval('public.spazi_id_seq'::regclass) NOT NULL
);
CREATE TABLE IF NOT EXISTS "tenant_alfa"."aziende" (
  "id" integer NOT NULL,
  "nome" text
);
CREATE TABLE IF NOT EXISTS "tenant_alfa"."vuota" (
  "id" integer NOT NULL
);
CREATE TABLE IF NOT EXISTS "tenant_beta"."aziende" (
  "id" integer NOT NULL
);

-- ---------- DATI ----------
INSERT INTO "public"."spazi" ("id") VALUES (1);
INSERT INTO "tenant_alfa"."aziende" ("id", "nome") VALUES (1, 'Alfa Srl');
INSERT INTO "tenant_alfa"."aziende" ("id", "nome") VALUES (2, 'Alfa Due
su due righe');
INSERT INTO "tenant_beta"."aziende" ("id") VALUES (1);

-- ---------- VINCOLI ----------
ALTER TABLE tenant_alfa.aziende ADD CONSTRAINT aziende_pkey PRIMARY KEY (id);
ALTER TABLE tenant_beta.aziende ADD CONSTRAINT aziende_pkey PRIMARY KEY (id);

-- ---------- INDICI ----------
CREATE INDEX IF NOT EXISTS idx_alfa_nome ON tenant_alfa.aziende USING btree (nome);
CREATE INDEX IF NOT EXISTS idx_beta_id ON tenant_beta.aziende USING btree (id);

-- ---------- SEQUENZE (valore corrente) ----------
SELECT setval('tenant_alfa.aziende_id_seq', 2, true);

COMMIT;
`;

describe('lettura per istruzioni', () => {
  it('non si spezza sul a capo dentro un valore', () => {
    const istruzioni = istruzioniDelBackup(BACKUP);
    const conNomeSuDueRighe = istruzioni.find((i) => i.includes('Alfa Due'));
    expect(conNomeSuDueRighe).toBeDefined();
    expect(conNomeSuDueRighe).toContain('su due righe');
  });

  it('riconosce lo schema di ogni forma usata dal generatore', () => {
    const per = (inizio: string) =>
      schemaDellIstruzione(istruzioniDelBackup(BACKUP).find((i) => i.startsWith(inizio))!);
    expect(per('CREATE SCHEMA')).toBe('public');
    expect(per('CREATE SEQUENCE')).toBe('public');
    expect(per('CREATE TABLE')).toBe('public');
    expect(per('INSERT INTO')).toBe('public');
    expect(per('ALTER TABLE')).toBe('tenant_alfa');
    expect(per('CREATE INDEX')).toBe('tenant_alfa');
    expect(per("SELECT setval('tenant_alfa")).toBe('tenant_alfa');
  });
});

describe('schemiTenantNelBackup', () => {
  it('elenca solo gli spazi, in ordine', () => {
    expect(schemiTenantNelBackup(BACKUP)).toEqual(['tenant_alfa', 'tenant_beta']);
  });

  it('un backup senza spazi non ne inventa', () => {
    expect(schemiTenantNelBackup('CREATE SCHEMA "public";\nCOMMIT;')).toEqual([]);
  });
});

describe('estraiSchemaDaBackup', () => {
  it('prende solo le istruzioni dello schema scelto', () => {
    const r = estraiSchemaDaBackup(BACKUP, 'tenant_alfa');
    expect(r).not.toBeNull();
    expect(r!.sql).toContain('"tenant_alfa"."aziende"');
    expect(r!.sql).not.toContain('tenant_beta');
    expect(r!.sql).not.toContain('"public"."spazi"');
  });

  it('non rimette CREATE SCHEMA: lo schema lo ricrea chi esegue', () => {
    const r = estraiSchemaDaBackup(BACKUP, 'tenant_alfa');
    expect(r!.sql).not.toMatch(/CREATE SCHEMA/i);
  });

  it('uno schema che non c’è non produce un ritaglio vuoto', () => {
    expect(estraiSchemaDaBackup(BACKUP, 'tenant_gamma')).toBeNull();
  });
});

describe('righeAtteseNelBackup', () => {
  it('conta tutte le righe del file', () => {
    expect([...righeAtteseNelBackup(BACKUP).values()].reduce((a, b) => a + b, 0)).toBe(4);
  });

  it('include le tabelle VUOTE: una tabella mancante non vale «zero righe»', () => {
    const m = righeAtteseNelBackup(BACKUP);
    expect(m.get('tenant_alfa.vuota')).toBe(0);
    // Le tabelle del file sono quelle create, vuote comprese: è questo che
    // rende inutile contare le tabelle a parte.
    expect(m.size).toBe(4);
  });

  it('si può limitare a uno schema', () => {
    const m = righeAtteseNelBackup(BACKUP, 'tenant_alfa');
    expect(m.get('tenant_alfa.aziende')).toBe(2);
    expect(m.has('tenant_beta.aziende')).toBe(false);
  });
});

describe('confrontaRighe', () => {
  const attese = new Map([
    ['tenant_alfa.aziende', 2],
    ['tenant_alfa.debiti', 0],
  ]);

  it('un ripristino completo non produce differenze', () => {
    const lette = new Map([
      ['tenant_alfa.aziende', 2],
      ['tenant_alfa.debiti', 0],
    ]);
    expect(confrontaRighe(attese, lette)).toEqual([]);
  });

  it('segnala la tabella con meno righe del file', () => {
    const lette = new Map([
      ['tenant_alfa.aziende', 1],
      ['tenant_alfa.debiti', 0],
    ]);
    expect(confrontaRighe(attese, lette)).toEqual([
      { tabella: 'tenant_alfa.aziende', attese: 2, lette: 1 },
    ]);
  });

  it('una tabella sparita vale -1, e non si confonde con «zero righe»', () => {
    const lette = new Map([['tenant_alfa.debiti', 0]]);
    expect(confrontaRighe(attese, lette)).toEqual([
      { tabella: 'tenant_alfa.aziende', attese: 2, lette: -1 },
    ]);
  });
});
