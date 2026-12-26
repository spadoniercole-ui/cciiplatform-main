// src/lib/demo/caricaPercorsoRedigente.ts
//
// CARICA L'AMBIENTE DI PROVA DELLA FASE REDIGENTE in uno schema tenant
// (punto 22). Stesso modello di `caricaPercorsoEnte.ts`: transazione unica,
// riconoscimento per ragione sociale, secondo caricamento senza duplicati.
//
// Non tocca il database dell'ente né la produzione: opera solo sullo schema
// dello spazio redigente che riceve.

import { pool } from '@/lib/db';
import {
  assicuraTabellaAziende,
  assicuraTabellaDocumentiCorredo,
  assicuraTabellaProposta,
  assicuraTabellaXbrlAzienda,
  assicuraTabelleParametriSpazio,
  assicuraTabelleScenari,
  assicuraTabelleScreeningAzienda,
} from '@/db/provision';
import { MODELLO_MINISTERIALE } from '@/lib/checklist/costanti';
import { costruisciBundleIndici } from '@/lib/xbrl/indici';
import {
  AZIENDA_DEMO_REDIGENTE,
  BILANCI_DEMO_REDIGENTE,
  DOCUMENTI_CORREDO_DEMO_REDIGENTE,
  PIANO_DEMO_REDIGENTE,
  PROPOSTA_DEMO_REDIGENTE,
  SCENARIO_DEMO_REDIGENTE,
  SCREENING_DEMO_REDIGENTE,
  TEST_PRATICO_DEMO_REDIGENTE,
  VISURA_DEMO_REDIGENTE,
  risposteChecklistDemoRedigente,
} from './percorsoRedigente';

export interface EsitoPercorsoRedigenteDemo {
  creati: number;
  esistenti: number;
  aziendaId: number;
  scenarioId: number | null;
}

const validaSchema = (nomeSchema: string) => /^[a-z0-9_]+$/.test(nomeSchema);

/** Carica o ritrova l'ambiente di prova nello schema dato. Idempotente. */
export async function caricaPercorsoDemoRedigente(
  nomeSchema: string
): Promise<EsitoPercorsoRedigenteDemo> {
  if (!validaSchema(nomeSchema)) {
    throw new Error('Nome schema non valido.');
  }

  await Promise.all([
    assicuraTabellaAziende(nomeSchema),
    assicuraTabellaXbrlAzienda(nomeSchema),
    assicuraTabelleScreeningAzienda(nomeSchema),
    assicuraTabelleScenari(nomeSchema),
    assicuraTabelleParametriSpazio(nomeSchema),
    assicuraTabellaProposta(nomeSchema),
    assicuraTabellaDocumentiCorredo(nomeSchema),
  ]);

  const s = nomeSchema;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const es = await client.query(
      `SELECT id FROM "${s}".aziende WHERE ragione_sociale = $1 LIMIT 1`,
      [AZIENDA_DEMO_REDIGENTE.ragioneSociale]
    );
    if (es.rows.length > 0) {
      const aziendaId = Number(es.rows[0].id);
      const sc = await client.query(
        `SELECT id FROM "${s}".scenari WHERE azienda_id = $1 AND nome = $2 LIMIT 1`,
        [aziendaId, SCENARIO_DEMO_REDIGENTE.nome]
      );
      await client.query('COMMIT');
      return {
        creati: 0,
        esistenti: 1,
        aziendaId,
        scenarioId: sc.rows.length > 0 ? Number(sc.rows[0].id) : null,
      };
    }

    const az = await client.query(
      `INSERT INTO "${s}".aziende
         (ragione_sociale, codice_fiscale, partita_iva, codice_ateco, forma_giuridica,
          indirizzo_sede_legale, citta, provincia, cap, capitale_sociale,
          rappresentante_legale, ruolo_rappresentante_legale, numero_rea, pec, anno_costituzione)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [
        AZIENDA_DEMO_REDIGENTE.ragioneSociale,
        AZIENDA_DEMO_REDIGENTE.codiceFiscale,
        AZIENDA_DEMO_REDIGENTE.partitaIva,
        AZIENDA_DEMO_REDIGENTE.codiceAteco,
        AZIENDA_DEMO_REDIGENTE.formaGiuridica,
        AZIENDA_DEMO_REDIGENTE.indirizzo,
        AZIENDA_DEMO_REDIGENTE.citta,
        AZIENDA_DEMO_REDIGENTE.provincia,
        AZIENDA_DEMO_REDIGENTE.cap,
        AZIENDA_DEMO_REDIGENTE.capitaleSociale,
        AZIENDA_DEMO_REDIGENTE.rappresentante,
        AZIENDA_DEMO_REDIGENTE.ruoloRappresentante,
        AZIENDA_DEMO_REDIGENTE.numeroRea,
        AZIENDA_DEMO_REDIGENTE.pec,
        AZIENDA_DEMO_REDIGENTE.annoCostituzione,
      ]
    );
    const aziendaId = Number(az.rows[0].id);

    // Bilanci XBRL: due anni, con indici calcolati dallo stesso motore.
    for (const bilancio of BILANCI_DEMO_REDIGENTE) {
      const bundle = costruisciBundleIndici(bilancio.dati);
      await client.query(
        `INSERT INTO "${s}".xbrl_storico_azienda
           (azienda_id, anno_bilancio, nome_file, dati_finanziari, indici, altri_indici,
            situazione_debitoria, severity, note_fatti, note_impronta, note_estratte_il)
         VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8,$9::jsonb,$10,$11)`,
        [
          aziendaId,
          bilancio.anno,
          bilancio.nomeFile,
          JSON.stringify(bilancio.dati),
          JSON.stringify(bundle.indici),
          JSON.stringify(bundle.altriIndici),
          JSON.stringify(bundle.situazioneDebitoria),
          bundle.severity,
          JSON.stringify([]),
          null,
          null,
        ]
      );
    }

    // Visura e questionario di screening a livello azienda.
    await client.query(
      `INSERT INTO "${s}".azienda_screening
         (azienda_id, direttrici_usate, sezioni, relazione_testo, nome_file_visura,
          visura_fatti, visura_impronta, generato_il, origine)
       VALUES ($1,$2::jsonb,$3::jsonb,$4,$5,$6::jsonb,$7,now(),$8)
       ON CONFLICT (azienda_id) DO NOTHING`,
      [
        aziendaId,
        JSON.stringify(SCREENING_DEMO_REDIGENTE.direttrici),
        JSON.stringify(SCREENING_DEMO_REDIGENTE.sezioni),
        SCREENING_DEMO_REDIGENTE.relazione,
        'visura-demo-officina.pdf',
        JSON.stringify(VISURA_DEMO_REDIGENTE),
        '0000000000000000000000000000000000000000000000000000000000000000',
        'DEMO',
      ]
    );
    for (const r of SCREENING_DEMO_REDIGENTE.risposte) {
      await client.query(
        `INSERT INTO "${s}".azienda_screening_risposte
           (azienda_id, domanda_id, risposta, note, updated_at)
         VALUES ($1,$2,$3,$4,now())
         ON CONFLICT (azienda_id, domanda_id) DO NOTHING`,
        [aziendaId, r.domandaId, r.risposta, r.note]
      );
    }

    // Test pratico.
    const tp = TEST_PRATICO_DEMO_REDIGENTE;
    await client.query(
      `INSERT INTO "${s}".azienda_test_pratico
         (azienda_id, debito_scaduto, di_cui_iscrizioni_a_ruolo,
          debito_riscadenziato_o_moratorie, linee_credito_non_rinnovabili,
          rate_finanziamenti_scadenza_2_anni, investimenti_iniziative_industriali,
          dismissioni_cespiti_o_rami, nuovi_conferimenti_e_finanziamenti,
          mol_netto_negativo_primo_anno, stralcio_ritenuto_ragionevole,
          mol_prospettico_normalizzato, investimenti_mantenimento_annui,
          imposte_reddito_annue, in_equilibrio_dal_secondo_anno, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,now())
       ON CONFLICT (azienda_id) DO NOTHING`,
      [
        aziendaId,
        tp.debito.debitoScaduto,
        tp.debito.diCuiIscrizioniARuolo,
        tp.debito.debitoRiscadenziatoOMoratorie,
        tp.debito.lineeCreditoNonRinnovabili,
        tp.debito.rateFinanziamentiScadenza2Anni,
        tp.debito.investimentiIniziativeIndustriali,
        tp.debito.dismissioniCespitiORami,
        tp.debito.nuoviConferimentiEFinanziamenti,
        tp.debito.molNettoNegativoPrimoAnno,
        tp.debito.stralcioRitenutoRagionevole,
        tp.flussi.molProspetticoNormalizzato,
        tp.flussi.investimentiMantenimentoAnnui,
        tp.flussi.imposteRedditoAnnue,
        tp.flussi.inEquilibrioDalSecondoAnno,
      ]
    );

    // Check List Ministeriale a livello azienda.
    const risposte = risposteChecklistDemoRedigente();
    for (const r of risposte) {
      await client.query(
        `INSERT INTO "${s}".azienda_checklist_ministeriale_risposte
           (azienda_id, domanda_id, risposta, note, da_screening, updated_at)
         VALUES ($1,$2,$3,$4,FALSE,now())
         ON CONFLICT (azienda_id, domanda_id) DO NOTHING`,
        [aziendaId, r.domandaId, r.risposta, r.note]
      );
    }

    // Scenario del percorso redigente (tipo proposta diverso da RICEVUTA).
    const sc = await client.query(
      `INSERT INTO "${s}".scenari
         (azienda_id, nome, stato, tipo_proposta, origine_proposta, tipo_istruttoria,
          strumento_proposta, data_deposito_proposta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [
        aziendaId,
        SCENARIO_DEMO_REDIGENTE.nome,
        SCENARIO_DEMO_REDIGENTE.stato,
        SCENARIO_DEMO_REDIGENTE.tipoProposta,
        SCENARIO_DEMO_REDIGENTE.origineProposta,
        SCENARIO_DEMO_REDIGENTE.tipoIstruttoria,
        SCENARIO_DEMO_REDIGENTE.strumentoProposta,
        SCENARIO_DEMO_REDIGENTE.dataDepositoProposta,
      ]
    );
    const scenarioId = Number(sc.rows[0].id);

    // Proposta ai creditori con l'inquadramento già compilato.
    for (const r of PROPOSTA_DEMO_REDIGENTE) {
      await client.query(
        `INSERT INTO "${s}".proposta_creditori
           (scenario_id, categoria_creditore, importo_dovuto, percentuale_offerta,
            modalita, numero_rate, rango_legale, rilevante_per_ente, adesione,
            importo_aderente, note)
         VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,$8,$9,$10)`,
        [
          scenarioId,
          r.categoria,
          r.dovuto,
          r.offerta,
          r.modalita,
          r.rate,
          r.rango,
          r.adesione,
          r.importoAderente,
          r.note,
        ]
      );
    }

    // Check List Ministeriale copiata nello scenario.
    for (const r of risposte) {
      await client.query(
        `INSERT INTO "${s}".checklist_risposte
           (scenario_id, modello_chiave, domanda_id, risposta, note, updated_at)
         VALUES ($1,$2,$3,$4,$5,now())
         ON CONFLICT (scenario_id, modello_chiave, domanda_id) DO NOTHING`,
        [scenarioId, MODELLO_MINISTERIALE, r.domandaId, r.risposta, r.note]
      );
    }

    // Piano aziendale e memoria dell'abbinamento.
    await client.query(
      `INSERT INTO "${s}".piano_aziendale
         (scenario_id, valori, origine, nome_file, documento_id, note, salvato_il)
       VALUES ($1,$2::jsonb,'manuale',NULL,NULL,$3,now())
       ON CONFLICT (scenario_id) DO NOTHING`,
      [
        scenarioId,
        JSON.stringify(PIANO_DEMO_REDIGENTE),
        'Piano dimostrativo — dati fittizi, nessun dato reale.',
      ]
    );
    await client.query(
      `INSERT INTO "${s}".tracciati_piano_aziendale
         (azienda_id, abbinamento, unita, aggiornato_il)
       VALUES ($1,'{}'::jsonb,1,now())
       ON CONFLICT (azienda_id) DO NOTHING`,
      [aziendaId]
    );

    // Documenti di corredo.
    for (const d of DOCUMENTI_CORREDO_DEMO_REDIGENTE) {
      await client.query(
        `INSERT INTO "${s}".documenti_corredo
           (scenario_id, tipo, testo, generato_il, aggiornato_il)
         VALUES ($1,$2,$3,now(),now())
         ON CONFLICT (scenario_id, tipo) DO NOTHING`,
        [scenarioId, d.tipo, d.testo]
      );
    }

    await client.query('COMMIT');
    return { creati: 1, esistenti: 0, aziendaId, scenarioId };
  } catch (errore) {
    await client.query('ROLLBACK');
    throw errore;
  } finally {
    client.release();
  }
}
