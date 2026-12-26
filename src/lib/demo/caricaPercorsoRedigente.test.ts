import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import {
  DOCUMENTI_CORREDO_DEMO_REDIGENTE,
  AZIENDA_DEMO_REDIGENTE,
  PROPOSTA_DEMO_REDIGENTE,
  SCENARIO_DEMO_REDIGENTE,
  risposteChecklistDemoRedigente,
} from './percorsoRedigente';
import { ambienteProvaRedigenteAttivo } from './ambienteProvaRedigente';

// Il seed della fase redigente è SQL vero: lo si prova su Postgres in memoria
// (PGlite), come il caricamento demo dell'ente. Il secondo caricamento non
// deve duplicare nulla.
const db = await PGlite.create();

const client = {
  query: (testo: string, parametri?: unknown[]) => db.query(testo, parametri),
  release: () => undefined,
};

vi.mock('@/lib/db', () => ({
  pool: {
    query: (testo: string, parametri?: unknown[]) => db.query(testo, parametri),
    connect: async () => client,
  },
}));

vi.mock('@/db/provision', () => ({
  assicuraTabellaAziende: async () => undefined,
  assicuraTabellaXbrlAzienda: async () => undefined,
  assicuraTabelleScreeningAzienda: async () => undefined,
  assicuraTabelleScenari: async () => undefined,
  assicuraTabelleParametriSpazio: async () => undefined,
  assicuraTabellaProposta: async () => undefined,
  assicuraTabellaDocumentiCorredo: async () => undefined,
}));

const { caricaPercorsoDemoRedigente } = await import('./caricaPercorsoRedigente');
const { caricaAmbienteProvaRedigenteAction } = await import('@/app/actions/ambienteProvaRedigente');

const SCHEMA = 'tenant_redigente';

beforeEach(async () => {
  await db.exec(`
    DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE;
    CREATE SCHEMA ${SCHEMA};
    CREATE TABLE ${SCHEMA}.aziende (
      id SERIAL PRIMARY KEY,
      ragione_sociale TEXT NOT NULL,
      codice_fiscale TEXT,
      partita_iva TEXT,
      codice_ateco TEXT,
      forma_giuridica TEXT,
      indirizzo_sede_legale TEXT,
      citta TEXT,
      provincia TEXT,
      cap TEXT,
      capitale_sociale NUMERIC,
      rappresentante_legale TEXT,
      ruolo_rappresentante_legale TEXT,
      numero_rea TEXT,
      pec TEXT,
      anno_costituzione INTEGER
    );
    CREATE TABLE ${SCHEMA}.xbrl_storico_azienda (
      id SERIAL PRIMARY KEY,
      azienda_id INTEGER NOT NULL,
      anno_bilancio INTEGER,
      nome_file TEXT,
      dati_finanziari JSONB,
      indici JSONB,
      altri_indici JSONB,
      situazione_debitoria JSONB,
      severity TEXT,
      note_fatti JSONB,
      note_impronta TEXT,
      note_estratte_il TIMESTAMP
    );
    CREATE TABLE ${SCHEMA}.azienda_screening (
      azienda_id INTEGER PRIMARY KEY,
      direttrici_usate JSONB,
      sezioni JSONB,
      relazione_testo TEXT,
      nome_file_visura TEXT,
      visura_fatti JSONB,
      visura_impronta TEXT,
      generato_il TIMESTAMP,
      origine TEXT
    );
    CREATE TABLE ${SCHEMA}.azienda_screening_risposte (
      azienda_id INTEGER NOT NULL,
      domanda_id TEXT NOT NULL,
      risposta BOOLEAN,
      note TEXT,
      updated_at TIMESTAMP,
      PRIMARY KEY (azienda_id, domanda_id)
    );
    CREATE TABLE ${SCHEMA}.azienda_test_pratico (
      azienda_id INTEGER PRIMARY KEY,
      debito_scaduto NUMERIC,
      di_cui_iscrizioni_a_ruolo NUMERIC,
      debito_riscadenziato_o_moratorie NUMERIC,
      linee_credito_non_rinnovabili NUMERIC,
      rate_finanziamenti_scadenza_2_anni NUMERIC,
      investimenti_iniziative_industriali NUMERIC,
      dismissioni_cespiti_o_rami NUMERIC,
      nuovi_conferimenti_e_finanziamenti NUMERIC,
      mol_netto_negativo_primo_anno NUMERIC,
      stralcio_ritenuto_ragionevole NUMERIC,
      mol_prospettico_normalizzato NUMERIC,
      investimenti_mantenimento_annui NUMERIC,
      imposte_reddito_annue NUMERIC,
      in_equilibrio_dal_secondo_anno BOOLEAN,
      updated_at TIMESTAMP
    );
    CREATE TABLE ${SCHEMA}.azienda_checklist_ministeriale_risposte (
      azienda_id INTEGER NOT NULL,
      domanda_id TEXT NOT NULL,
      risposta BOOLEAN,
      note TEXT,
      da_screening BOOLEAN,
      updated_at TIMESTAMP,
      PRIMARY KEY (azienda_id, domanda_id)
    );
    CREATE TABLE ${SCHEMA}.scenari (
      id SERIAL PRIMARY KEY,
      azienda_id INTEGER NOT NULL,
      nome TEXT NOT NULL,
      stato TEXT NOT NULL DEFAULT 'BOZZA',
      tipo_proposta TEXT NOT NULL DEFAULT 'DA_DEFINIRE',
      origine_proposta TEXT,
      tipo_istruttoria TEXT,
      strumento_proposta TEXT,
      data_deposito_proposta DATE,
      quota_altri_aderenti_manuale NUMERIC
    );
    CREATE TABLE ${SCHEMA}.proposta_creditori (
      id SERIAL PRIMARY KEY,
      scenario_id INTEGER NOT NULL,
      categoria_creditore TEXT NOT NULL,
      importo_dovuto NUMERIC,
      percentuale_offerta NUMERIC,
      modalita TEXT,
      numero_rate INTEGER,
      rango_legale TEXT,
      rilevante_per_ente BOOLEAN DEFAULT FALSE,
      adesione TEXT,
      importo_aderente NUMERIC,
      note TEXT
    );
    CREATE TABLE ${SCHEMA}.checklist_risposte (
      scenario_id INTEGER NOT NULL,
      modello_chiave TEXT NOT NULL,
      domanda_id TEXT NOT NULL,
      risposta BOOLEAN,
      note TEXT,
      updated_at TIMESTAMP,
      PRIMARY KEY (scenario_id, modello_chiave, domanda_id)
    );
    CREATE TABLE ${SCHEMA}.piano_aziendale (
      scenario_id INTEGER PRIMARY KEY,
      valori JSONB,
      origine TEXT,
      nome_file TEXT,
      documento_id INTEGER,
      note TEXT,
      salvato_il TIMESTAMP
    );
    CREATE TABLE ${SCHEMA}.tracciati_piano_aziendale (
      azienda_id INTEGER PRIMARY KEY,
      abbinamento JSONB,
      unita INTEGER,
      aggiornato_il TIMESTAMP
    );
    CREATE TABLE ${SCHEMA}.documenti_corredo (
      scenario_id INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      testo TEXT,
      generato_il TIMESTAMP,
      aggiornato_il TIMESTAMP,
      PRIMARY KEY (scenario_id, tipo)
    );
  `);
});

async function conta(tabella: string): Promise<number> {
  const r = await db.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM ${SCHEMA}.${tabella}`);
  return r.rows[0].n;
}

describe('ambiente di prova redigente — seed', () => {
  it('crea una volta sola azienda, scenario e passi compilati', async () => {
    const primo = await caricaPercorsoDemoRedigente(SCHEMA);

    expect(primo.creati).toBe(1);
    expect(primo.esistenti).toBe(0);
    expect(primo.scenarioId).toBeGreaterThan(0);

    expect(await conta('aziende')).toBe(1);
    expect(await conta('scenari')).toBe(1);
    expect(await conta('xbrl_storico_azienda')).toBe(2);
    expect(await conta('azienda_screening')).toBe(1);
    expect(await conta('azienda_screening_risposte')).toBe(4);
    expect(await conta('azienda_test_pratico')).toBe(1);
    expect(await conta('azienda_checklist_ministeriale_risposte')).toBe(
      risposteChecklistDemoRedigente().length
    );
    expect(await conta('checklist_risposte')).toBe(risposteChecklistDemoRedigente().length);
    expect(await conta('proposta_creditori')).toBe(PROPOSTA_DEMO_REDIGENTE.length);
    expect(await conta('piano_aziendale')).toBe(1);
    expect(await conta('tracciati_piano_aziendale')).toBe(1);
    expect(await conta('documenti_corredo')).toBe(DOCUMENTI_CORREDO_DEMO_REDIGENTE.length);

    const scenario = await db.query<{
      tipo_proposta: string;
      tipo_istruttoria: string;
      strumento_proposta: string;
    }>(`SELECT tipo_proposta, tipo_istruttoria, strumento_proposta FROM ${SCHEMA}.scenari`);
    expect(scenario.rows[0].tipo_proposta).toBe(SCENARIO_DEMO_REDIGENTE.tipoProposta);
    expect(scenario.rows[0].tipo_proposta).not.toBe('RICEVUTA');
    expect(scenario.rows[0].tipo_istruttoria).toBe('PROPOSTA');

    const adesioni = await db.query<{ adesione: string | null }>(
      `SELECT adesione FROM ${SCHEMA}.proposta_creditori ORDER BY id`
    );
    expect(adesioni.rows.map((r) => r.adesione)).toEqual([
      null,
      'PUBBLICO',
      'PUBBLICO',
      'ADERENTE',
    ]);
  });

  it('un secondo caricamento non duplica le righe', async () => {
    const primo = await caricaPercorsoDemoRedigente(SCHEMA);
    const secondo = await caricaPercorsoDemoRedigente(SCHEMA);

    expect(secondo.creati).toBe(0);
    expect(secondo.esistenti).toBe(1);
    expect(secondo.aziendaId).toBe(primo.aziendaId);
    expect(secondo.scenarioId).toBe(primo.scenarioId);

    expect(await conta('aziende')).toBe(1);
    expect(await conta('scenari')).toBe(1);
    expect(await conta('xbrl_storico_azienda')).toBe(2);
    expect(await conta('proposta_creditori')).toBe(PROPOSTA_DEMO_REDIGENTE.length);
    expect(await conta('documenti_corredo')).toBe(DOCUMENTI_CORREDO_DEMO_REDIGENTE.length);
    expect(await conta('checklist_risposte')).toBe(risposteChecklistDemoRedigente().length);
  });
});

describe('ambiente di prova redigente — guardia e dati fittizi', () => {
  it('si attiva solo con PORTABLE=1 o Preview con interruttore esplicito', () => {
    expect(ambienteProvaRedigenteAttivo({ PORTABLE: '1' } as unknown as NodeJS.ProcessEnv)).toBe(
      true
    );
    expect(
      ambienteProvaRedigenteAttivo({
        VERCEL_ENV: 'preview',
        AMBIENTE_PROVA_REDIGENTE: '1',
      } as unknown as NodeJS.ProcessEnv)
    ).toBe(true);
    expect(
      ambienteProvaRedigenteAttivo({
        VERCEL_ENV: 'production',
        AMBIENTE_PROVA_REDIGENTE: '1',
      } as unknown as NodeJS.ProcessEnv)
    ).toBe(false);
    expect(ambienteProvaRedigenteAttivo({} as unknown as NodeJS.ProcessEnv)).toBe(false);
  });

  it('senza PORTABLE=1 l’azione rifiuta il caricamento', async () => {
    const salvato = {
      PORTABLE: process.env.PORTABLE,
      VERCEL_ENV: process.env.VERCEL_ENV,
      AMBIENTE_PROVA_REDIGENTE: process.env.AMBIENTE_PROVA_REDIGENTE,
    };
    delete process.env.PORTABLE;
    delete process.env.VERCEL_ENV;
    delete process.env.AMBIENTE_PROVA_REDIGENTE;
    try {
      const esito = await caricaAmbienteProvaRedigenteAction('REDIGENTE-LOCALE-2026-001');
      expect(esito.success).toBe(false);
      expect(esito.error).toContain('non è attivo');
    } finally {
      if (salvato.PORTABLE !== undefined) process.env.PORTABLE = salvato.PORTABLE;
      if (salvato.VERCEL_ENV !== undefined) process.env.VERCEL_ENV = salvato.VERCEL_ENV;
      if (salvato.AMBIENTE_PROVA_REDIGENTE !== undefined)
        process.env.AMBIENTE_PROVA_REDIGENTE = salvato.AMBIENTE_PROVA_REDIGENTE;
    }
  });

  it('i documenti di prova non contengono nomi o importi di casi reali', () => {
    expect(AZIENDA_DEMO_REDIGENTE.ragioneSociale).toContain('Demo');
    expect(AZIENDA_DEMO_REDIGENTE.pec.endsWith('@pec.esempio.it')).toBe(true);
    expect(AZIENDA_DEMO_REDIGENTE.codiceFiscale).toBe('00000000104');

    for (const doc of DOCUMENTI_CORREDO_DEMO_REDIGENTE) {
      expect(doc.testo.toLowerCase()).toContain('dati fittizi');
      expect(doc.testo).toContain(AZIENDA_DEMO_REDIGENTE.ragioneSociale);
      expect(doc.testo).not.toMatch(
        /Meccanica Valsesia|Tessitura Lario|Logistica Padana|Meccanica Lombarda|Mario Rossi|Pietro Bianchi/
      );
    }
  });
});
