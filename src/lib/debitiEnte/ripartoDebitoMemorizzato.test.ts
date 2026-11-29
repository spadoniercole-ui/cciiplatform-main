// IL RIPARTO ENTE/ADR, DALLA RIGA MEMORIZZATA FINO AL PROMPT (0.256.56).
//
// `crediti_agente` vive dentro query in stringa: il type-check non le guarda, e
// la lettura del piano ha un `catch` che restituisce zero righe. Un nome
// sbagliato non fallirebbe da nessuna parte — il riparto semplicemente non
// arriverebbe mai all'AI, e la riga «DI CHI È IL DEBITO» non comparirebbe.
//
// Qui la tabella la crea la provvigione dei tenant
// (`assicuraTabellaDebitoEnteMemorizzato`) e la riga la scrive
// `memorizzaDebitoEnte` con il suo INSERT: nessun CREATE TABLE copiato a mano,
// che resterebbe verde anche se la colonna cambiasse nome nel DDL vero.

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import type { ContestoElaborazione } from '@/lib/piano/elaborazioneAi';
import type { EsercizioStorico } from '@/lib/piano/piano';

const db = await PGlite.create();

vi.mock('@/lib/db', () => ({
  pool: { query: (testo: string, parametri?: unknown[]) => db.query(testo, parametri) },
}));

const { assicuraTabellaDebitoEnteMemorizzato, assicuraTabelleVera } =
  await import('@/db/provision');
const { leggiRipartoDebitoMemorizzato, memorizzaDebitoEnte } =
  await import('@/lib/debitiEnte/memorizzaDebitoEnte');
const { ripartoDebitoDelPiano, testoContesto } = await import('@/lib/piano/elaborazioneAi');

const SCHEMA = 'tenant_riparto';
const AZIENDA = 5;

const S: EsercizioStorico = {
  anno: 2025,
  ricaviVendite: 1_000_000,
  valoreProduzione: 1_050_000,
  costiProduzione: 950_000,
  ammortamenti: 50_000,
  oneriFinanziari: 20_000,
  utileEsercizio: 60_000,
  immobilizzazioni: 400_000,
  creditiClienti: 250_000,
  disponibilitaLiquide: 30_000,
  attivoCircolante: 400_000,
  totaleAttivo: 800_000,
  patrimonioNetto: 100_000,
  debitiBanche: 300_000,
  debitiFornitori: 200_000,
  debitiTributari: 50_000,
  debitiPrevidenziali: 80_000,
  totaleDebiti: 700_000,
};

/** Il resto del contesto; il riparto lo aggiunge la prova. */
const CONTESTO: Omit<ContestoElaborazione, 'ripartoDebito'> = {
  lato: 'DA_DEFINIRE',
  orizzonte: 3,
  storico: [S],
  crescita: { tasso: 2, descrizione: 'Crescita del settore 2%.' },
  rate: { ente: [10_000, 10_000, 10_000], altri: [0, 0, 0] },
};

/** Il prompt con il riparto letto dal database nel mezzo. */
const prompt = (riparto: { totale: number; adr: number }) =>
  testoContesto({ ...CONTESTO, ripartoDebito: ripartoDebitoDelPiano(riparto.totale, riparto.adr) });

beforeAll(async () => {
  await db.exec(`CREATE SCHEMA ${SCHEMA};`);
  // L'ordine della provvigione vera: prima le tabelle del debito (che creano
  // anche `aziende`), poi quelle della verifica amministrativa.
  await assicuraTabellaDebitoEnteMemorizzato(SCHEMA);
  await assicuraTabelleVera(SCHEMA);
  await db.query(`INSERT INTO ${SCHEMA}.aziende (id, ragione_sociale) VALUES ($1, $2)`, [
    AZIENDA,
    'Azienda del riparto',
  ]);
});

beforeEach(async () => {
  await db.query(`DELETE FROM ${SCHEMA}.debiti_vera`);
  await db.query(`DELETE FROM ${SCHEMA}.debiti_ente_memorizzati`);
});

/** Una riga della certificazione dei debiti, come la legge la memorizzazione. */
async function rigaVera(
  ambito: 'INPS' | 'AGENTE_RISCOSSIONE',
  voce: string,
  importo: number
): Promise<void> {
  await db.query(
    `INSERT INTO ${SCHEMA}.debiti_vera
       (azienda_id, sezione, ambito, voce, importo, categoria, stato, trattamento, periodo)
     VALUES ($1, $2, $2, $3, $4, $2, '', 'contabilizzato', '')`,
    [AZIENDA, ambito, voce, importo]
  );
}

describe('il riparto del debito memorizzato arriva al prompt', () => {
  it('una riga scritta da memorizzaDebitoEnte produce la riga «DI CHI È IL DEBITO»', async () => {
    await rigaVera('INPS', 'Contributi', 150_000);
    await rigaVera('AGENTE_RISCOSSIONE', 'Cartelle', 44_712);

    const scritto = await memorizzaDebitoEnte(SCHEMA, AZIENDA);
    expect(scritto).not.toBeNull();
    expect(scritto!.totale).toBe(194_712);
    expect(scritto!.creditiAgente).toBe(44_712);

    // La stessa lettura che fa l'azione del piano. Se `crediti_agente` non
    // fosse la colonna giusta, la funzione restituirebbe null e il prompt
    // resterebbe muto: è il caso che questa prova deve intercettare.
    const riparto = await leggiRipartoDebitoMemorizzato(SCHEMA, AZIENDA);
    expect(riparto).toEqual({ totale: 194_712, adr: 44_712 });

    expect(prompt(riparto!)).toContain(
      'DI CHI È IL DEBITO (euro): all’ente 150000, all’Agente della Riscossione (AdR, debiti già a ruolo) 44712.'
    );
  });

  it('senza posizioni a ruolo il piano ha un creditore solo e la riga non si scrive', async () => {
    await rigaVera('INPS', 'Contributi', 90_000);
    await memorizzaDebitoEnte(SCHEMA, AZIENDA);

    const riparto = await leggiRipartoDebitoMemorizzato(SCHEMA, AZIENDA);
    expect(riparto).toEqual({ totale: 90_000, adr: 0 });

    expect(prompt(riparto!)).not.toContain('DI CHI È IL DEBITO');
  });
});
