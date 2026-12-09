'use server';

// Acquisizione della proposta (ricevuta o da definire) di uno scenario:
// una riga per categoria di creditore (importo dovuto, % offerta,
// modalità), verifica automatica di ricevibilità contro i limiti
// configurati in Parametri di Spazio, e relazione finale con supporto AI
// che legge insieme: Check List (quadro qualitativo), Indici e dati XBRL
// (quadro quantitativo, filtrato secondo la configurazione della singola
// azienda) e verifica di ricevibilità. Se per l'azienda non è ancora
// stato caricato alcun bilancio XBRL, la relazione lo dichiara
// esplicitamente invece di inventare un quadro quantitativo.

import {
  richiediAccessoSchema,
  richiediAccessoScenario,
  verificaRigaConsentita,
} from '@/lib/autorizzazione';
import { perimetroPerPrompt } from '@/lib/revisore/perimetro';
import { correggiConRevisore, notaCorrezione } from '@/lib/revisore/correzioneServer';
import { istruzioniLessicoPerPrompt } from '@/lib/lessico/lessico';
import Anthropic from '@anthropic-ai/sdk';
import { clientAi } from '@/lib/ai/cliente';
import { erroreServizioEsterno, messaggioChiaveAiMancante } from '@/lib/serviziEsterni';
import { pool } from '@/lib/db';
import { assicuraTabellaProposta, assicuraTabellaSimulazioneRicevente } from '@/db/provision';
import {
  ottieniLimitiRicevibilita,
  ottieniLimitiRicevibilitaRango,
} from '@/app/actions/parametriSpazio';
import { ottieniRisposteChecklist } from '@/app/actions/checklist';
import { ottieniModelliChecklist } from '@/app/actions/checklistModelli';
import { ottieniConfigurazioneChecklist } from '@/app/actions/checklistConfig';
import {
  ottieniScenarioPerId,
  verificaScenarioNonBloccato,
  bloccaScenarioAction,
} from '@/app/actions/scenari';
import { aggiornaDatiSettoreSeNecessarioAction } from '@/app/actions/datiSettore';
import { ottieniStoricoXbrlAzienda, type BilancioStoricoAzienda } from '@/app/actions/xbrlAzienda';
import { ottieniAziendaPerId } from '@/app/actions/aziende';
import {
  generaConfrontoLiquidatorioSeNecessarioAction,
  generaConfrontoLiquidatorioRedigenteSeNecessarioAction,
  ottieniConfrontoLiquidatorio,
} from '@/app/actions/confrontoLiquidatorio';
import { salvaVersioneRelazioneAction } from '@/app/actions/scenarioSblocco';
import { ottieniIndiciAzienda } from '@/app/actions/aziendaConfig';
import type { RangoLegale } from '@/lib/proposta/rangoLegale';
import { raggruppaPerRango } from '@/lib/proposta/rangoLegale';
import { voceStrumento } from '@/lib/proposta/inquadramento';
import {
  contestoRelazioneRicevente,
  ISTRUZIONI_RELAZIONE_RICEVENTE,
} from '@/lib/relazione/contestoRicevente';
import { bloccoSituazioneRelazione } from '@/lib/relazione/situazione';
import { testoQuadroRedditi } from '@/lib/redditi/quadro';
import { leggiStoricoSituazione } from '@/lib/scenari/storicoSituazione';
import { ottienePosizioneAggiornata } from '@/app/actions/posizioneAggiornata';
import { ottieniDebitiVera } from '@/app/actions/posizioneVera';
import { ottieniDatiSettore } from '@/app/actions/datiSettore';
import { crescitaAzienda, crescitaDaSerie } from '@/lib/piano/automatico';
import { costruisciBundleIndici } from '@/lib/xbrl/indici';
import { sintesiPianoScenarioAction } from '@/app/actions/sintesiPiano';
import {
  verificaRicevibilitaEnte,
  verificaRicevibilitaRighe,
  type EsitoRicevibilita,
  type EsitoRigaProposta,
  type EstrazioneProposta,
  type ModalitaProposta,
  type RigaProposta,
} from '@/lib/proposta/ricevibilita';
import { CHECKLIST_MINISTERIALE } from '@/lib/checklist/ministeriale';
import { calcolaQuadroQualitativo } from '@/lib/checklist/scoring';
import { calcolaTrend, type PuntoStorico } from '@/lib/xbrl/trend';
import { ottieniFunzioniPlusSpazio } from '@/app/actions/funzioniPlus';

function validaSchema(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

export type { ModalitaProposta, RigaProposta } from '@/lib/proposta/ricevibilita';

export interface RisultatoElencoProposta {
  success: boolean;
  righe: RigaProposta[];
  error?: string;
}

export async function ottieniPropostaScenario(
  nomeSchema: string,
  scenarioId: number
): Promise<RisultatoElencoProposta> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId);
    if (!validaSchema(nomeSchema))
      return { success: false, righe: [], error: 'Nome schema non valido.' };
    await assicuraTabellaProposta(nomeSchema);

    const risultato = await pool.query(
      `SELECT id, scenario_id, categoria_creditore, importo_dovuto, percentuale_offerta, modalita, numero_rate, note, rango_legale, rilevante_per_ente
       FROM "${nomeSchema}".proposta_creditori WHERE scenario_id = $1 ORDER BY id ASC`,
      [scenarioId]
    );

    return {
      success: true,
      righe: risultato.rows.map((r) => ({
        id: r.id,
        scenarioId: r.scenario_id,
        categoriaCreditore: r.categoria_creditore,
        importoDovuto: Number(r.importo_dovuto),
        percentualeOfferta: Number(r.percentuale_offerta),
        modalita: r.modalita as ModalitaProposta,
        numeroRate: r.numero_rate,
        note: r.note,
        rangoLegale: (r.rango_legale as RangoLegale) || null,
        rilevantePerEnte: r.rilevante_per_ente,
      })),
    };
  } catch (error: any) {
    console.error('[ottieniPropostaScenario] Errore:', error);
    return {
      success: false,
      righe: [],
      error: `Impossibile caricare la proposta: ${error.message || error}`,
    };
  }
}

export interface RisultatoOperazioneProposta {
  success: boolean;
  error?: string;
}

export interface DatiRigaProposta {
  categoriaCreditore: string;
  importoDovuto: number;
  percentualeOfferta: number;
  modalita: ModalitaProposta;
  numeroRate: number | null;
  note: string | null;
  rangoLegale?: RangoLegale | null;
  /** Documento di origine (fascicolo di evidenza): l'Excel importato. Assente per le righe a mano. */
  documentoId?: number | null;
}

export async function aggiungiRigaPropostaAction(
  nomeSchema: string,
  scenarioId: number,
  dati: DatiRigaProposta
): Promise<RisultatoOperazioneProposta> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: ['report'],
      livello: 'SCRITTURA',
    });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    const messaggioBloccato = await verificaScenarioNonBloccato(nomeSchema, scenarioId);
    if (messaggioBloccato) return { success: false, error: messaggioBloccato };
    if (!dati.categoriaCreditore.trim()) {
      return { success: false, error: 'La categoria di creditore è obbligatoria.' };
    }
    if (dati.percentualeOfferta < 0 || dati.percentualeOfferta > 100) {
      return { success: false, error: 'La percentuale offerta deve essere tra 0 e 100.' };
    }

    await assicuraTabellaProposta(nomeSchema);
    const righeEsistentiRis = await pool.query(
      `SELECT COUNT(*) AS n FROM "${nomeSchema}".proposta_creditori WHERE scenario_id = $1`,
      [scenarioId]
    );
    const primaRiga = Number(righeEsistentiRis.rows[0]?.n || 0) === 0;

    await pool.query(
      `INSERT INTO "${nomeSchema}".proposta_creditori
         (scenario_id, categoria_creditore, importo_dovuto, percentuale_offerta, modalita, numero_rate, note, rango_legale, documento_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        scenarioId,
        dati.categoriaCreditore.trim(),
        dati.importoDovuto,
        dati.percentualeOfferta,
        dati.modalita,
        dati.numeroRate,
        dati.note,
        dati.rangoLegale || null,
        dati.documentoId ?? null,
      ]
    );

    // Automazione — solo la prima riga di uno scenario Ricevuta la
    // innesca, mai un ciclo o un loop: vedi il commento in
    // datiSettore.ts sul perché non è più severo di così (limite
    // ISTAT condiviso da tutti gli spazi). Non blocca la risposta
    // all'utente né la fa fallire se qualcosa va storto — è
    // un'automazione silenziosa, non un'azione che l'utente ha chiesto.
    if (primaRiga) {
      const scenarioRis = await ottieniScenarioPerId(nomeSchema, scenarioId);
      if (scenarioRis.success && scenarioRis.scenario?.tipoProposta === 'RICEVUTA') {
        // Await necessario — in ambiente serverless una chiamata senza
        // attendere rischia di non completare mai (il processo termina
        // prima che la promise si risolva). Compromesso accettato: la
        // prima riga di uno scenario Ricevuta può essere un po' più
        // lenta delle successive.
        await aggiornaDatiSettoreSeNecessarioAction(nomeSchema, scenarioRis.scenario.aziendaId);
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error('[aggiungiRigaPropostaAction] Errore:', error);
    return { success: false, error: `Impossibile aggiungere la riga: ${error.message || error}` };
  }
}

export async function eliminaRigaPropostaAction(
  nomeSchema: string,
  id: number
): Promise<RisultatoOperazioneProposta> {
  try {
    const contesto = await richiediAccessoSchema(nomeSchema, {
      modulo: ['report'],
      livello: 'SCRITTURA',
    });
    await verificaRigaConsentita(contesto, 'proposta_creditori', id);
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    const rigaRis = await pool.query(
      `SELECT scenario_id FROM "${nomeSchema}".proposta_creditori WHERE id = $1`,
      [id]
    );
    if (rigaRis.rows.length > 0) {
      const messaggioBloccato = await verificaScenarioNonBloccato(
        nomeSchema,
        rigaRis.rows[0].scenario_id
      );
      if (messaggioBloccato) return { success: false, error: messaggioBloccato };
    }
    await pool.query(`DELETE FROM "${nomeSchema}".proposta_creditori WHERE id = $1`, [id]);
    return { success: true };
  } catch (error: any) {
    console.error('[eliminaRigaPropostaAction] Errore:', error);
    return { success: false, error: `Impossibile eliminare la riga: ${error.message || error}` };
  }
}

/**
 * Elimina TUTTE le righe di uno scenario in un colpo solo — usata prima
 * di un reimport Excel per sostituire il contenuto invece di accodarlo:
 * senza questo, importare due volte lo stesso file raddoppia (triplica,
 * ecc.) ogni riga, perché l'import non ha mai avuto modo di sapere che
 * quei dati erano già presenti.
 */
export async function eliminaTuttaPropostaAction(
  nomeSchema: string,
  scenarioId: number
): Promise<RisultatoOperazioneProposta> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: ['report'],
      livello: 'SCRITTURA',
    });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    const messaggioBloccato = await verificaScenarioNonBloccato(nomeSchema, scenarioId);
    if (messaggioBloccato) return { success: false, error: messaggioBloccato };
    await pool.query(`DELETE FROM "${nomeSchema}".proposta_creditori WHERE scenario_id = $1`, [
      scenarioId,
    ]);
    return { success: true };
  } catch (error: any) {
    console.error('[eliminaTuttaPropostaAction] Errore:', error);
    return {
      success: false,
      error: `Impossibile eliminare le righe esistenti: ${error.message || error}`,
    };
  }
}

/**
 * Segna quale riga interessa all'ente destinatario di questa proposta —
 * una e una sola: impostarla su una riga toglie automaticamente il flag
 * da qualunque altra riga dello stesso scenario. La mutua esclusività è
 * garantita qui, non solo nell'interfaccia: due query, non una
 * condizionale lato client di cui fidarsi.
 */
export async function impostaRigaRilevanteAction(
  nomeSchema: string,
  scenarioId: number,
  rigaId: number,
  rilevante: boolean
): Promise<RisultatoOperazioneProposta> {
  try {
    const contesto = await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: ['report'],
      livello: 'SCRITTURA',
    });
    await verificaRigaConsentita(contesto, 'proposta_creditori', rigaId);
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };

    if (rilevante) {
      await pool.query(
        `UPDATE "${nomeSchema}".proposta_creditori SET rilevante_per_ente = FALSE WHERE scenario_id = $1`,
        [scenarioId]
      );
    }
    await pool.query(
      `UPDATE "${nomeSchema}".proposta_creditori SET rilevante_per_ente = $2 WHERE id = $1`,
      [rigaId, rilevante]
    );
    return { success: true };
  } catch (error: any) {
    console.error('[impostaRigaRilevanteAction] Errore:', error);
    return {
      success: false,
      error: `Impossibile aggiornare la riga rilevante: ${error.message || error}`,
    };
  }
}

/**
 * Modifica una riga già esistente — senza questa, l'unico modo per
 * correggere un valore era eliminare la riga e ricrearla (o reimportare
 * l'intero file da capo).
 */
export async function modificaRigaPropostaAction(
  nomeSchema: string,
  id: number,
  dati: DatiRigaProposta
): Promise<RisultatoOperazioneProposta> {
  try {
    const contesto = await richiediAccessoSchema(nomeSchema, {
      modulo: ['report'],
      livello: 'SCRITTURA',
    });
    await verificaRigaConsentita(contesto, 'proposta_creditori', id);
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    const rigaRis = await pool.query(
      `SELECT scenario_id FROM "${nomeSchema}".proposta_creditori WHERE id = $1`,
      [id]
    );
    if (rigaRis.rows.length > 0) {
      const messaggioBloccato = await verificaScenarioNonBloccato(
        nomeSchema,
        rigaRis.rows[0].scenario_id
      );
      if (messaggioBloccato) return { success: false, error: messaggioBloccato };
    }
    if (!dati.categoriaCreditore.trim()) {
      return { success: false, error: 'La categoria di creditore è obbligatoria.' };
    }
    if (dati.percentualeOfferta < 0 || dati.percentualeOfferta > 100) {
      return { success: false, error: 'La percentuale offerta deve essere tra 0 e 100.' };
    }

    await pool.query(
      `UPDATE "${nomeSchema}".proposta_creditori
       SET categoria_creditore = $2, importo_dovuto = $3, percentuale_offerta = $4,
           modalita = $5, numero_rate = $6, note = $7, rango_legale = $8
       WHERE id = $1`,
      [
        id,
        dati.categoriaCreditore.trim(),
        dati.importoDovuto,
        dati.percentualeOfferta,
        dati.modalita,
        dati.numeroRate,
        dati.note,
        dati.rangoLegale || null,
      ]
    );
    return { success: true };
  } catch (error: any) {
    console.error('[modificaRigaPropostaAction] Errore:', error);
    return { success: false, error: `Impossibile modificare la riga: ${error.message || error}` };
  }
}

// ============================================================================
// Verifica di ricevibilità: confronta ogni riga della proposta con i
// limiti configurati per quella categoria di creditore (fallback su
// "Generale" se la categoria non ha un limite specifico).
// ============================================================================

export type { EsitoRigaProposta, EsitoRicevibilita } from '@/lib/proposta/ricevibilita';

export interface RisultatoVerificaRicevibilita {
  success: boolean;
  esito?: EsitoRicevibilita;
  error?: string;
}

export async function verificaRicevibilitaProposta(
  nomeSchema: string,
  scenarioId: number,
  tipoSpazio?: 'ENTE' | 'NON_ENTE'
): Promise<RisultatoVerificaRicevibilita> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId);
    const [propostaRisultato, limitiRisultato, limitiRangoRisultato] = await Promise.all([
      ottieniPropostaScenario(nomeSchema, scenarioId),
      ottieniLimitiRicevibilita(nomeSchema, tipoSpazio),
      ottieniLimitiRicevibilitaRango(nomeSchema),
    ]);

    if (!propostaRisultato.success) {
      return { success: false, error: propostaRisultato.error };
    }
    if (!limitiRisultato.success) {
      return { success: false, error: limitiRisultato.error };
    }

    // Per gli spazi ENTE, un solo limite (la soglia dell'ente stesso, si
    // veda CATEGORIA_SENTINELLA_ENTE) — applicato non più a una riga
    // scelta manualmente, ma ai dati che l'AI ha estratto dal PDF della
    // proposta di cram down (vedi analizzaDocumentiRiceventeAction):
    // l'importo offerto non si inserisce più a mano.
    if (tipoSpazio === 'ENTE') {
      const limiteEnte = limitiRisultato.limiti[0];
      // Lettura diretta invece di importare da simulazioneRicevente.ts:
      // quel file importa già da qui (ottieniPropostaScenario), un
      // import nell'altro senso creerebbe un ciclo.
      // La tabella può non esistere ancora se lo spazio non ha mai usato la simulazione.
      await assicuraTabellaSimulazioneRicevente(nomeSchema);
      const estrazioneRis = await pool.query(
        `SELECT importo_dovuto_estratto, percentuale_offerta_estratta, modalita_estratta,
                numero_rate_estratto, estrazione_riuscita, motivo_estrazione_mancata,
                importo_capitale_estratto, percentuale_capitale_estratta
         FROM "${nomeSchema}".simulazione_ricevente WHERE scenario_id = $1`,
        [scenarioId]
      );
      // Una riga con le sole dichiarazioni della lista di controllo (nessuna
      // analisi ancora eseguita) non è un'estrazione fallita.
      const rigaDb = estrazioneRis.rows[0];
      const estrazione: EstrazioneProposta | null =
        rigaDb && rigaDb.estrazione_riuscita !== null
          ? {
              estrazioneRiuscita: rigaDb.estrazione_riuscita ?? false,
              importoDovuto:
                rigaDb.importo_dovuto_estratto !== null
                  ? Number(rigaDb.importo_dovuto_estratto)
                  : null,
              percentualeOfferta:
                rigaDb.percentuale_offerta_estratta !== null
                  ? Number(rigaDb.percentuale_offerta_estratta)
                  : null,
              modalita: rigaDb.modalita_estratta as ModalitaProposta | null,
              numeroRate: rigaDb.numero_rate_estratto,
              motivoMancata: rigaDb.motivo_estrazione_mancata,
              importoCapitale:
                rigaDb.importo_capitale_estratto !== null &&
                rigaDb.importo_capitale_estratto !== undefined
                  ? Number(rigaDb.importo_capitale_estratto)
                  : null,
              percentualeOffertaCapitale:
                rigaDb.percentuale_capitale_estratta !== null &&
                rigaDb.percentuale_capitale_estratta !== undefined
                  ? Number(rigaDb.percentuale_capitale_estratta)
                  : null,
            }
          : null;

      return {
        success: true,
        esito: verificaRicevibilitaEnte(scenarioId, estrazione, limiteEnte),
      };
    }

    // Corrispondenza categoria → alias → rango legale → Generale e
    // confronto con le soglie: logica pura in src/lib/proposta/ricevibilita.ts.
    return {
      success: true,
      esito: verificaRicevibilitaRighe(
        propostaRisultato.righe,
        limitiRisultato.limiti,
        limitiRangoRisultato.limiti
      ),
    };
  } catch (error: any) {
    console.error('[verificaRicevibilitaProposta] Errore:', error);
    return {
      success: false,
      error: `Impossibile eseguire il riscontro con i parametri: ${error.message || error}`,
    };
  }
}

// ============================================================================
// Relazione finale con supporto AI: legge insieme quadro qualitativo della
// Check List e riscontro della proposta con i parametri configurati.
// ============================================================================

export interface RisultatoRelazioneProposta {
  success: boolean;
  relazione?: string;
  troncata?: boolean;
  error?: string;
}

// timeout esplicito + maxRetries: 1 (non il default 2): evita che un retry
// lento sfori il limite della funzione serverless e la faccia uccidere da
// Vercel (spinner infinito lato browser).
const OPZIONI_AI = { timeout: 150 * 1000, maxRetries: 1 } as const;

/**
 * Costruisce il blocco testuale del quadro quantitativo per il prompt,
 * filtrato secondo gli indici abilitati per QUESTA azienda — mai tutti e
 * 9 indiscriminatamente. Onesto sull'assenza di dati: se non c'è ancora
 * un bilancio XBRL caricato per l'azienda, lo dichiara invece di
 * ometterlo o lasciare che il modello lo inventi.
 */
function costruisciBloccoQuantitativo(
  ultimoBilancio: BilancioStoricoAzienda | null,
  codiciAbilitati: Set<string>,
  trend: ReturnType<typeof calcolaTrend> | null
): string {
  if (!ultimoBilancio) {
    return 'QUADRO QUANTITATIVO (XBRL): Nessun bilancio XBRL caricato per questa azienda finora.';
  }

  const indiciVisibili = [...ultimoBilancio.indici, ...ultimoBilancio.altriIndici].filter((i) =>
    codiciAbilitati.has(i.codice)
  );

  const righeIndici =
    indiciVisibili.length > 0
      ? indiciVisibili
          .map(
            (i) =>
              `- ${i.codice} (${i.nome}): valore ${typeof i.valore === 'number' ? i.valore.toLocaleString('it-IT', { maximumFractionDigits: 2 }) : i.valore}, soglia ${i.soglia}, esito ${i.esito}`
          )
          .join('\n')
      : 'Nessun indice abilitato per questa azienda (configurabile in Aziende → questa azienda → Indici).';

  const debitoria = ultimoBilancio.situazioneDebitoria;

  let blocco = `QUADRO QUANTITATIVO (XBRL) — bilancio anno ${ultimoBilancio.annoBilancio ?? 'non determinato'} (file: ${ultimoBilancio.nomeFile ?? 'n/d'}):
Severità complessiva: ${ultimoBilancio.severity}
Indici (solo quelli abilitati per questa azienda):
${righeIndici}
Situazione debitoria: banche € ${debitoria.debitiBanche.toLocaleString('it-IT')}, fornitori € ${debitoria.debitiFornitori.toLocaleString('it-IT')}, tributari € ${debitoria.debitiTributari.toLocaleString('it-IT')}, previdenziali € ${debitoria.debitiPrevidenziali.toLocaleString('it-IT')}, totale € ${debitoria.totaleDebiti.toLocaleString('it-IT')}
PFN: € ${debitoria.pfn.toLocaleString('it-IT')} — Disponibilità liquide: € ${debitoria.disponibilitaLiquide.toLocaleString('it-IT')}`;

  if (trend) {
    const andamentoVisibile = trend.andamentoIndici.filter((a) => codiciAbilitati.has(a.codice));
    blocco += `\nAndamento storico: direzione ${trend.direzioneSeverity}`;
    if (trend.segnalazioni.length > 0) {
      blocco += `; segnalazioni: ${trend.segnalazioni.join('; ')}`;
    }
    if (andamentoVisibile.length > 0) {
      blocco += `\nSerie storica indici abilitati: ${andamentoVisibile
        .map(
          (a) =>
            `${a.codice} [${a.serie.map((p) => (typeof p.valore === 'number' ? p.valore.toFixed(2) : p.valore)).join(' → ')}]`
        )
        .join('; ')}`;
    }
  }

  return blocco;
}

export async function generaRelazionePropostaAction(
  nomeSchema: string,
  scenarioId: number
): Promise<RisultatoRelazioneProposta> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: ['relazione'],
      livello: 'SCRITTURA',
    });
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic) {
      return { success: false, error: messaggioChiaveAiMancante() };
    }
    const plusRis = await ottieniFunzioniPlusSpazio(nomeSchema);
    if (!plusRis.funzioni.relazioneAi) {
      return {
        success: false,
        error: 'La Relazione AI non è inclusa nella licenza di questo spazio.',
      };
    }

    // Lo scenario va ottenuto prima delle altre chiamate — serve a
    // sapere se lo spazio è ENTE, per passarlo a
    // verificaRicevibilitaProposta. Senza questo, la chiamata andava
    // sempre nel ramo generico (righe manuali, sempre vuoto per
    // Ricevuta), bloccando la Relazione con "aggiungi una riga" prima
    // ancora di arrivare al controllo giusto qui sotto.
    const scenarioRisultato = await ottieniScenarioPerId(nomeSchema, scenarioId);
    if (!scenarioRisultato.success || !scenarioRisultato.scenario) {
      return { success: false, error: scenarioRisultato.error || 'Scenario non trovato.' };
    }
    const isRicevuta = scenarioRisultato.scenario.tipoProposta === 'RICEVUTA';

    // La ricevibilità è ESCLUSIVA del percorso Ricevente (ENTE): è l'ente
    // che fissa le soglie e giudica la proposta ricevuta. Nel Redigente non
    // esiste — la relazione presenta la PROPOSTA (struttura per categoria e
    // rango, sostenibilità dal quadro qualitativo/quantitativo e dalla
    // Simulazione), non un verdetto di ricevibilità. Perciò l'esito si
    // calcola solo per RICEVUTA; per il Redigente si prendono le sole righe.
    let esito: EsitoRicevibilita | null = null;
    let righeProposta: RigaProposta[] = [];

    const [risposteRisultato, configRisultato] = await Promise.all([
      ottieniRisposteChecklist(nomeSchema, scenarioId),
      ottieniConfigurazioneChecklist(nomeSchema),
    ]);

    if (scenarioRisultato.scenario.bloccatoIl) {
      return {
        success: false,
        error:
          "Questo scenario è in sola lettura permanente — la Relazione è già stata generata. Per una nuova valutazione, apri un nuovo scenario — oppure, se serve correggere un errore su questo, l'Admin di Spazio può sbloccarlo qui sotto.",
      };
    }

    if (isRicevuta) {
      const esitoRisultato = await verificaRicevibilitaProposta(nomeSchema, scenarioId, 'ENTE');
      if (!esitoRisultato.success || !esitoRisultato.esito) {
        return {
          success: false,
          error: esitoRisultato.error || 'Impossibile eseguire il riscontro con i parametri.',
        };
      }
      // Per RICEVUTA la riga sintetica è sempre presente (costruita
      // dall'estrazione AI): il gate vero è se l'estrazione è stata fatta.
      if (esitoRisultato.esito.datiDisponibili === false) {
        return {
          success: false,
          error: 'Carica e analizza la proposta di cram down prima di generare la relazione.',
        };
      }
      esito = esitoRisultato.esito;
      righeProposta = esito.righe;
    } else {
      const propostaRis = await ottieniPropostaScenario(nomeSchema, scenarioId);
      if (!propostaRis.success) {
        return { success: false, error: propostaRis.error || 'Impossibile leggere la proposta.' };
      }
      if (propostaRis.righe.length === 0) {
        return {
          success: false,
          error: 'Aggiungi almeno una riga alla proposta prima di generare la relazione.',
        };
      }
      righeProposta = propostaRis.righe;
    }
    // Gate di flusso completo: la Relazione AI è l'ultimo passo, non un
    // extra generabile in qualsiasi momento. Stesso controllo mostrato
    // visivamente in RelazioneAiScenario.tsx — qui è quello che conta
    // davvero, l'interfaccia è solo una comodità.
    // Per RICEVUTA la Check List scenario non esiste più (sostituita
    // dallo Screening in Azienda, fatto una volta sola) — questo
    // controllo resta valido solo per il Redigente.
    if (
      scenarioRisultato.scenario.tipoProposta !== 'RICEVUTA' &&
      (!risposteRisultato.success || risposteRisultato.risposte.length === 0)
    ) {
      return {
        success: false,
        error: 'Compila almeno una domanda della Check List prima di generare la relazione.',
      };
    }

    const scenario = scenarioRisultato.scenario;

    // Quadro quantitativo: ultimo bilancio XBRL salvato per QUESTA azienda
    // (gli scenari sono aziendali, lo storico è condiviso tra tutti gli
    // scenari della stessa azienda), filtrato secondo gli indici che
    // l'Admin di Spazio ha confermato per questa specifica azienda — mai
    // tutti e 9 indiscriminatamente.
    const [storicoRisultato, indiciAziendaRisultato, aziendaRisultato] = await Promise.all([
      ottieniStoricoXbrlAzienda(nomeSchema, scenario.aziendaId),
      ottieniIndiciAzienda(nomeSchema, scenario.aziendaId),
      ottieniAziendaPerId(nomeSchema, scenario.aziendaId),
    ]);
    const storico = storicoRisultato.success ? storicoRisultato.storico : [];
    if (storico.length === 0) {
      return {
        success: false,
        error: 'Carica almeno un bilancio XBRL per questa azienda prima di generare la relazione.',
      };
    }
    const codiciAbilitati = new Set(
      (indiciAziendaRisultato.success ? indiciAziendaRisultato.indici : [])
        .filter((i) => i.abilitato)
        .map((i) => i.codice)
    );
    const ultimoBilancio = storico.length > 0 ? storico[storico.length - 1] : null;

    let trend: ReturnType<typeof calcolaTrend> | null = null;
    if (storico.length >= 2) {
      const punti: PuntoStorico[] = storico.map((s) => ({
        anno: s.annoBilancio,
        indici: s.indici,
        severity: s.severity,
        situazioneDebitoria: s.situazioneDebitoria,
      }));
      trend = calcolaTrend(punti.slice(0, -1), punti[punti.length - 1]);
    }

    const sezioni =
      configRisultato.success && configRisultato.configurazione
        ? configRisultato.configurazione.sezioni
        : CHECKLIST_MINISTERIALE;
    const risposteMappa: Record<string, { domandaId: string; risposta: boolean | null }> = {};
    if (risposteRisultato.success) {
      for (const r of risposteRisultato.risposte) risposteMappa[r.domandaId] = r;
    }
    const pesiNumerici = configRisultato.configurazione?.pesiNumerici;
    const soglie = configRisultato.configurazione
      ? {
          solido: configRisultato.configurazione.soglie.solido,
          daRafforzare: configRisultato.configurazione.soglie.daRafforzare,
        }
      : undefined;
    const quadro = calcolaQuadroQualitativo(sezioni, risposteMappa, pesiNumerici, soglie);

    // Check list custom attive di questo spazio: stesso motore di
    // punteggio, stessi pesi/soglie, sezioni proprie — una "fotografia"
    // per ciascuna, non solo per la Ministeriale.
    const modelliRisultato = await ottieniModelliChecklist(nomeSchema);
    const quadriCustom: { nome: string; quadro: ReturnType<typeof calcolaQuadroQualitativo> }[] =
      [];
    if (modelliRisultato.success) {
      for (const modello of modelliRisultato.modelli) {
        const risposteModelloRisultato = await ottieniRisposteChecklist(
          nomeSchema,
          scenarioId,
          String(modello.id)
        );
        if (!risposteModelloRisultato.success || risposteModelloRisultato.risposte.length === 0) {
          continue; // check list custom mai avviata: non aggiunge nulla alla relazione
        }
        const mappaModello: Record<string, { domandaId: string; risposta: boolean | null }> = {};
        for (const r of risposteModelloRisultato.risposte) mappaModello[r.domandaId] = r;
        quadriCustom.push({
          nome: modello.nome,
          quadro: calcolaQuadroQualitativo(modello.sezioni, mappaModello, pesiNumerici, soglie),
        });
      }
    }

    // Testi che cambiano tra i due percorsi: la ricevibilità esiste solo
    // per il Ricevente. Nel Redigente la relazione presenta la proposta e
    // la sua sostenibilità, senza alcun verdetto di ricevibilità.
    const regolaAnalisi = isRicevuta
      ? 'quadro qualitativo della Check List, quadro quantitativo da XBRL se presente, e riscontro della proposta con i parametri configurati'
      : 'quadro qualitativo della Check List, quadro quantitativo da XBRL se presente, e la proposta ai creditori così come strutturata';
    const sintesiTesto = isRicevuta
      ? "esito complessivo: proposta coerente o non coerente con i parametri configurati, e perché, tenendo conto sia del quadro qualitativo sia di quello quantitativo se disponibile — se è indicata una RIGA RILEVANTE PER L'ENTE DESTINATARIO, apri con l'esito su quella riga specifica, prima di tutto il resto"
      : 'esito complessivo sulla sostenibilità e sulla convenienza del piano proposto, e perché, tenendo conto sia del quadro qualitativo sia di quello quantitativo se disponibile';
    const sezione2Titolo = isRicevuta
      ? 'RISCONTRO CON I PARAMETRI CONFIGURATI PER CATEGORIA DI CREDITORE E PER RANGO LEGALE (dettaglio riga per riga, poi il riepilogo per rango — prededucibili, privilegiati, chirografari, postergati: sono le famiglie che contano in un confronto con la liquidazione giudiziale)'
      : 'STRUTTURA DELLA PROPOSTA PER CATEGORIA DI CREDITORE E PER RANGO LEGALE (dettaglio riga per riga di quanto offerto, poi il riepilogo per rango — prededucibili, privilegiati, chirografari, postergati: le famiglie che contano in un confronto con la liquidazione giudiziale)';

    const systemInstruction = `
Stai redigendo una BOZZA DI LAVORO di supporto per un Dottore Commercialista esperto in composizione negoziata della crisi d'impresa e nel Codice della Crisi d'Impresa e dell'Insolvenza (D.Lgs. 14/2019, come modificato dal D.Lgs. 136/2024) — non sei tu il professionista, e questa bozza non è un giudizio professionale: lo diventa solo se e quando un professionista la rivede e la assevera.

REGOLE TASSATIVE DI REDAZIONE:
1. Analizza i dati forniti (${regolaAnalisi}). Non inventare cifre né dati non presenti nell'input.
2. Se per questa azienda NON è stato ancora caricato alcun bilancio XBRL, dichiaralo esplicitamente nella sezione quantitativa invece di ometterla o di inventare valori: "Nessun bilancio XBRL caricato per questa azienda" è una risposta corretta e sufficiente in quel caso.
3. Se un bilancio XBRL è presente, leggi gli indici SOLO tra quelli effettivamente forniti (sono già filtrati secondo la configurazione scelta per questa azienda — non commentare indici assenti dall'elenco fornito).
4. Tono peritale, rigoroso, destinato alla presentazione ai creditori interessati — ma sempre nei termini di una bozza da rivedere, mai come se il giudizio fosse già definitivo.
5. Formato Markdown, 900-1300 parole, articolato in queste sezioni:
   1. SINTESI ESECUTIVA (${sintesiTesto})
   2. ${sezione2Titolo}
   2bis. CONFRONTO CON LO SCENARIO LIQUIDATORIO — il testo per questa sezione è già fornito qui sotto (CONFRONTO CON LO SCENARIO LIQUIDATORIO — GIÀ RICERCATO), generato con ricerca web separatamente: riportalo, integrandolo nel tono della relazione, senza riscriverlo da zero né aggiungere numeri che non ci sono già. Se il testo fornito segnala che la ricerca non è ancora disponibile, dichiara questa sezione come "non ancora disponibile" invece di inventare un confronto.
   3. QUADRO QUALITATIVO (CHECK LIST) (${isRicevuta ? 'la Check List dello Screening, generata sulle direttrici dell’ente: per un ente è questo lo strumento qualitativo, non la Check List Ministeriale — non citarla' : 'Ministeriale, e ogni check list aggiuntiva fornita — ciascuna con la propria etichetta; criticità strutturali aperte, se presenti'})
   4. QUADRO QUANTITATIVO (INDICI E DATI DI BILANCIO XBRL) (indici forniti, severità, situazione debitoria/PFN, andamento storico se disponibile — o la dichiarazione esplicita di assenza dati)
   5. RACCOMANDAZIONI OPERATIVE (che tengano conto di tutti i quadri insieme, non separatamente)
6. Chiudi SEMPRE con una sezione finale "AVVERTENZA" (poche righe, non conteggiata nel limite di parole sopra): dichiara esplicitamente che questa relazione è un output automatico generato sulla base dei parametri configurati in Parametri di Spazio, non un giudizio professionale, e che spetta al professionista incaricato valutarla nel merito e decidere se asseverarla.
`;

    // Mai cercato in diretta qui — troppo lento per un lancio a mano.
    // Generato silenziosamente a ogni chiusura di un livello del
    // Brogliaccio (Ricevente) o alla generazione del Brogliaccio
    // Redigente (vedi confrontoLiquidatorio.ts), letto già pronto.
    // Vale ora per entrambi i percorsi: da quando il Brogliaccio
    // Redigente esiste davvero, anche lì il confronto viene ricercato e
    // parcheggiato, quindi la Relazione lo usa come per il Ricevente.
    const bloccoConfrontoLiquidatorio = await (async () => {
      let ris = await ottieniConfrontoLiquidatorio(nomeSchema, scenarioId);
      // Il Brogliaccio non c'è più in nessuno dei due percorsi: se il
      // confronto non è già pronto lo si prepara adesso.
      if (!(ris.success && ris.testo)) {
        if (isRicevuta)
          await generaConfrontoLiquidatorioSeNecessarioAction(
            nomeSchema,
            scenarioId,
            scenario.aziendaId
          );
        else
          await generaConfrontoLiquidatorioRedigenteSeNecessarioAction(
            nomeSchema,
            scenarioId,
            scenario.aziendaId
          );
        ris = await ottieniConfrontoLiquidatorio(nomeSchema, scenarioId);
      }
      if (ris.success && ris.testo) {
        return `\nCONFRONTO CON LO SCENARIO LIQUIDATORIO — GIÀ RICERCATO (${ris.generatoIl ? `generato il ${new Date(ris.generatoIl).toLocaleDateString('it-IT')}` : 'data non disponibile'}):\n${ris.testo}\n`;
      }
      return '\nCONFRONTO CON LO SCENARIO LIQUIDATORIO — GIÀ RICERCATO: non ancora generato (la ricerca non è riuscita) — dichiara questa sezione come non ancora disponibile.\n';
    })();

    // Raccomandazioni — solo Redigente: dal piano di sviluppo (motore
    // deterministico e autoverifica sul piano di settore), non più dalla
    // vecchia simulazione a levette. Import dinamico: pianoSviluppo importa
    // da questo file.
    const bloccoRaccomandazioni = await (async () => {
      if (scenario.tipoProposta === 'RICEVUTA') return '';
      try {
        const { sintesiPianoScenarioAction } = await import('@/app/actions/sintesiPiano');
        const piano = await sintesiPianoScenarioAction(
          nomeSchema,
          scenarioId,
          scenario.aziendaId,
          'DA_DEFINIRE'
        );
        if (!piano.disponibile) {
          return `\nRACCOMANDAZIONI DAL PIANO DI SVILUPPO: ${piano.testo} Nella sezione Raccomandazioni segnala che, senza il piano, non è possibile indicare ipotesi concrete da rivedere.\n`;
        }
        return `\nRACCOMANDAZIONI DAL PIANO DI SVILUPPO — dati calcolati dalla piattaforma, da riportare fedelmente e senza cifre diverse:\n${piano.testo}\nNella sezione 5 RACCOMANDAZIONI OPERATIVE: ${piano.vincoli.length ? 'indica i vincoli che scattano e le ipotesi da rivedere per superarli, senza inventare leve o valori non presenti qui sopra' : 'indica che con le ipotesi attuali nessun vincolo scatta'}; richiama le ipotesi che l’autoverifica segnala da documentare.\n`;
      } catch (erroreRacc) {
        console.error('[generaRelazionePropostaAction] Raccomandazioni non calcolate:', erroreRacc);
        return '';
      }
    })();

    const rigaRilevante = esito?.righe.find((r) => r.rilevantePerEnte);
    const focusEnte =
      isRicevuta && rigaRilevante
        ? `\nRIGA RILEVANTE PER L'ENTE DESTINATARIO DI QUESTA PROPOSTA: "${rigaRilevante.categoriaCreditore}" (dovuto € ${rigaRilevante.importoDovuto.toLocaleString('it-IT')}, offerta ${rigaRilevante.percentualeOfferta}%, ${rigaRilevante.ricevibile ? 'COERENTE CON I PARAMETRI CONFIGURATI' : 'NON COERENTE CON I PARAMETRI CONFIGURATI'} — ${rigaRilevante.motivazione}). Questo ente valuta SOLO la propria posizione, non l'intera proposta: la Sintesi Esecutiva deve aprire con l'esito su QUESTA riga specifica; le altre righe/categorie servono solo come contesto per giudicare se il piano nel suo complesso regge, non sono oggetto di valutazione per questo destinatario.\n`
        : '';

    // Blocco proposta: con verdetto di ricevibilità solo per il Ricevente;
    // per il Redigente è la sola struttura dell'offerta, senza verdetto.
    const bloccoProposta = isRicevuta
      ? `RISCONTRO CON I PARAMETRI CONFIGURATI (per categoria di creditore):
${righeProposta
  .map((r) => {
    const e = r as EsitoRigaProposta;
    return `- ${r.categoriaCreditore}: dovuto € ${r.importoDovuto.toLocaleString('it-IT')}, offerta ${r.percentualeOfferta}%, modalità ${r.modalita === 'UNICA_SOLUZIONE' ? 'unica soluzione' : 'rateale'}${r.numeroRate ? ` (${r.numeroRate} rate)` : ''} — ${e.ricevibile ? 'COERENTE CON I PARAMETRI CONFIGURATI' : 'NON COERENTE CON I PARAMETRI CONFIGURATI'} (${e.motivazione})`;
  })
  .join('\n')}

ESITO COMPLESSIVO: ${esito && esito.complessivamenteRicevibile ? 'COERENTE CON I PARAMETRI CONFIGURATI' : 'NON COERENTE CON I PARAMETRI CONFIGURATI'}`
      : `PROPOSTA AI CREDITORI (per categoria di creditore) — quanto lo studio propone di offrire:
${righeProposta
  .map(
    (r) =>
      `- ${r.categoriaCreditore}: dovuto € ${r.importoDovuto.toLocaleString('it-IT')}, offerta ${r.percentualeOfferta}%, modalità ${r.modalita === 'UNICA_SOLUZIONE' ? 'unica soluzione' : 'rateale'}${r.numeroRate ? ` (${r.numeroRate} rate)` : ''}`
  )
  .join('\n')}`;

    // Inquadramento confermato dall'istruttore: lo strumento si chiama con
    // il suo nome (prima la relazione titolava «composizione negoziata» una
    // proposta di accordo ex art. 57).
    const inqRis = await pool
      .query(
        `SELECT strumento_proposta, data_deposito_proposta, quota_altri_aderenti_manuale
           FROM "${nomeSchema}".scenari WHERE id = $1`,
        [scenarioId]
      )
      .catch(() => ({ rows: [] as Record<string, unknown>[] }));
    const inq = inqRis.rows[0] ?? {};
    const voceInq = voceStrumento(inq.strumento_proposta as string | null);
    const bloccoInquadramento = voceInq
      ? `\nINQUADRAMENTO CONFERMATO DALL'ISTRUTTORE: ${voceInq.etichetta} (${voceInq.riferimento})${
          inq.data_deposito_proposta
            ? `, deposito il ${String(inq.data_deposito_proposta).split('-').reverse().join('/')}`
            : ''
        }${
          inq.quota_altri_aderenti_manuale !== null &&
          inq.quota_altri_aderenti_manuale !== undefined
            ? `, quota degli altri aderenti ${(Number(inq.quota_altri_aderenti_manuale) * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`
            : ''
        }. Usa SOLO questo nome per lo strumento, nel titolo e nel testo.\n`
      : '\nINQUADRAMENTO: strumento non ancora confermato — non attribuire alla proposta uno strumento specifico.\n';

    // QUADRO QUALITATIVO DELL'ENTE: LA CHECK LIST DEI PRODOTTI (0.168.0).
    // È l'unica check list della parte ricevente: le domande sono quelle
    // scritte sui prodotti con il flag attivo, le risposte sono di questa
    // azienda. La vecchia check list generata dallo screening non si legge più:
    // due questionari sullo stesso fatto davano due letture diverse.
    let bloccoQualitativoEnte = '';
    if (isRicevuta) {
      const { leggiChecklistProdottiAzienda } = await import('@/lib/prodotti/checklistAzienda');
      const sintesi = await leggiChecklistProdottiAzienda(nomeSchema, scenario.aziendaId);
      bloccoQualitativoEnte =
        !sintesi || sintesi.totale === 0
          ? 'QUADRO QUALITATIVO (CHECK LIST DEI PRODOTTI): nessun prodotto è in check list per questa azienda — non inventare un quadro qualitativo.'
          : `QUADRO QUALITATIVO (CHECK LIST DEI PRODOTTI): ${sintesi.etichetta} — ${sintesi.risposte} risposte su ${sintesi.totale} domande, ${sintesi.si} «sì» e ${sintesi.no} «no» sulle domande a risposta chiusa. ${sintesi.dettaglio}${
              sintesi.mancanti > 0
                ? ` Restano ${sintesi.mancanti} domande senza risposta: dichiarale come verifiche non ancora compiute, non come risposte negative.`
                : ''
            }`;
    }

    // Relazione di chiusura del Ricevente: il contesto di ciò che è cambiato
    // dallo screening (src/lib/relazione/contestoRicevente.ts).
    const contestoRicevente = isRicevuta
      ? await (async () => {
          const [scrDel, posRis, veraRis, settRis, analisiRis, giudRis] = await Promise.all([
            pool
              .query(
                `SELECT generato_il FROM "${nomeSchema}".azienda_screening WHERE azienda_id = $1`,
                [scenario.aziendaId]
              )
              .catch(() => ({ rows: [] as Record<string, unknown>[] })),
            ottienePosizioneAggiornata(nomeSchema, scenarioId),
            ottieniDebitiVera(nomeSchema, scenario.aziendaId),
            ottieniDatiSettore(nomeSchema, scenario.aziendaId),
            pool
              .query(
                `SELECT analisi FROM "${nomeSchema}".simulazione_ricevente WHERE scenario_id = $1`,
                [scenarioId]
              )
              .catch(() => ({ rows: [] as Record<string, unknown>[] })),
            import('@/app/actions/giudizioRicevente').then((m) =>
              m.calcolaGiudizioFinaleRicevente(nomeSchema, scenarioId)
            ),
          ]);
          const pa = posRis.success && posRis.esiste ? posRis.posizione : null;
          const bundlePa = pa ? costruisciBundleIndici(pa.dati) : null;
          const vera =
            veraRis.success && veraRis.righe.length > 0
              ? veraRis.righe
                  .filter(
                    (r) =>
                      r.trattamento === 'contabilizzato' || r.trattamento === 'da_contabilizzare'
                  )
                  .reduce((a, r) => a + r.importo, 0)
              : null;
          const crescSett =
            settRis.success && settRis.punti.length > 0 ? crescitaDaSerie(settRis.punti) : null;
          const crescAz = crescitaAzienda(
            storico
              .filter((x) => x.annoBilancio)
              .map((x) => ({
                anno: x.annoBilancio as number,
                ricaviVendite: x.datiFinanziari.ricaviVendite,
              }))
              .sort((x, y) => y.anno - x.anno)
          );
          const piano = scenario.simulazioneAttiva
            ? await sintesiPianoScenarioAction(
                nomeSchema,
                scenarioId,
                scenario.aziendaId,
                'RICEVUTA',
                settRis.success
                  ? {
                      punti: settRis.punti,
                      descrizione: settRis.info ? `ATECO ${settRis.info.gruppo}` : null,
                    }
                  : null
              ).catch(() => null)
            : null;
          const g = giudRis.success ? giudRis.giudizio : null;
          return contestoRelazioneRicevente({
            screeningDel: scrDel.rows[0]?.generato_il
              ? new Date(scrDel.rows[0].generato_il as string).toISOString()
              : null,
            ultimoBilancio: ultimoBilancio
              ? {
                  anno: ultimoBilancio.annoBilancio,
                  dati: ultimoBilancio.datiFinanziari,
                  indici: [...ultimoBilancio.indici, ...ultimoBilancio.altriIndici],
                }
              : null,
            posizioneAggiornata:
              pa && bundlePa
                ? {
                    data: pa.dataRiferimento,
                    dati: pa.dati,
                    indici: [...bundlePa.indici, ...bundlePa.altriIndici],
                  }
                : null,
            debitoEnteVera: vera,
            esito:
              g && g.livello !== 'non_disponibile'
                ? { etichetta: g.etichetta, motivazione: g.motivazione }
                : null,
            letturaCritica: (analisiRis.rows[0]?.analisi as string | null) ?? null,
            crescitaSettore: crescSett ? crescSett.tasso : null,
            crescitaAzienda: crescAz ? crescAz.tasso : null,
            sintesiPiano: piano && piano.disponibile ? piano.testo : null,
          });
        })()
      : '';

    // Situazione e cronologia sono un dato deterministico: non lo ricostruisce
    // il modello, lo riporta. Entra nel prompt perché la Relazione è il
    // documento che esce dalla piattaforma e deve dire per intero che cosa si
    // stava valutando e come ci si è arrivati.
    const bloccoSituazione = bloccoSituazioneRelazione({
      situazione: scenario.tipoIstruttoria ?? 'PROPOSTA',
      storico: await leggiStoricoSituazione(nomeSchema, scenarioId, 50).catch(() => []),
    });

    // QUADRO REDDITUALE DEL NUCLEO (0.258.12): un dato dell'azienda, non del
    // modello. La tabella si riproduce nel documento così com'è (dopo il testo
    // del modello), e il modello la legge per commentarla — senza stimare i
    // buchi: `[mancante]` resta un dato mancante, non zero.
    let tabellaRedditi = '';
    const bloccoRedditi = await (async () => {
      try {
        const { ottieniNucleoFamiliareAction } = await import('@/app/actions/nucleoFamiliare');
        const redditiRis = await ottieniNucleoFamiliareAction(nomeSchema, scenario.aziendaId);
        if (!redditiRis.success || !redditiRis.nucleo || redditiRis.nucleo.redditi.length === 0)
          return '';
        tabellaRedditi = testoQuadroRedditi(redditiRis.nucleo.quadro);
        return `\nQUADRO REDDITUALE DEL NUCLEO FAMILIARE — dato inserito dalla piattaforma, da riportare fedelmente:\n${tabellaRedditi}\nLa tabella è già nel documento: commentala nella sezione quantitativa solo se aggiunge qualcosa, senza ripeterla e senza stimare i redditi mancanti.\n`;
      } catch (errore) {
        console.error('[generaRelazionePropostaAction] Redditi del nucleo non letti:', errore);
        return '';
      }
    })();

    const userPrompt = `
SCENARIO: ${scenario.nome} (${scenario.ragioneSocialeAzienda})
CODICE ATECO DELL'AZIENDA: ${aziendaRisultato.success && aziendaRisultato.azienda?.codiceAteco ? aziendaRisultato.azienda.codiceAteco : 'non indicato — se manca, la ricerca settoriale nella sezione 2bis non può essere mirata, dichiaralo esplicitamente invece di generalizzare'}
TIPO PROPOSTA: ${scenario.tipoProposta === 'RICEVUTA' ? 'Ricevuta da' : 'Da definire —'} ${scenario.origineProposta}
${isRicevuta ? bloccoInquadramento : ''}${focusEnte}${bloccoConfrontoLiquidatorio}${bloccoRaccomandazioni}
${bloccoProposta}

RIEPILOGO PER RANGO LEGALE (famiglie della liquidazione giudiziale): ${raggruppaPerRango(
      righeProposta
    )
      .map(
        (r) =>
          `${r.etichetta}: € ${r.totaleDovuto.toLocaleString('it-IT')} dovuti, € ${r.totaleOfferto.toLocaleString('it-IT', { maximumFractionDigits: 0 })} offerti (${r.creditori.join(', ')})`
      )
      .join('; ')}

${
  isRicevuta
    ? bloccoQualitativoEnte
    : `QUADRO QUALITATIVO CHECK LIST MINISTERIALE: ${quadro.etichetta}${quadro.percentualeCriticitaComplessiva !== null ? ` (criticità pesata ${quadro.percentualeCriticitaComplessiva}%)` : ' (nessuna domanda ancora risposta)'}
CRITICITÀ STRUTTURALI ANCORA APERTE: ${
        quadro.criticitaStrutturaliAperte.length > 0
          ? quadro.criticitaStrutturaliAperte
              .map((c) => `${c.id} (${c.sezione}): ${c.domanda}`)
              .join('; ')
          : 'Nessuna'
      }
${
  quadriCustom.length > 0
    ? '\n' +
      quadriCustom
        .map(
          (qc) =>
            `QUADRO QUALITATIVO "${qc.nome}": ${qc.quadro.etichetta}${qc.quadro.percentualeCriticitaComplessiva !== null ? ` (criticità pesata ${qc.quadro.percentualeCriticitaComplessiva}%)` : ''}`
        )
        .join('\n')
    : ''
}`
}

${isRicevuta ? contestoRicevente : costruisciBloccoQuantitativo(ultimoBilancio, codiciAbilitati, trend)}

${bloccoSituazione}${bloccoRedditi}

Elabora la relazione di valutazione della proposta seguendo la struttura prescritta.
`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-5',
      max_tokens: 6000,
      thinking: { type: 'disabled' },
      system:
        (isRicevuta ? ISTRUZIONI_RELAZIONE_RICEVENTE : systemInstruction) +
        perimetroPerPrompt('RELAZIONE') +
        istruzioniLessicoPerPrompt(),
      messages: [{ role: 'user', content: userPrompt }],
    });

    const bloccoTesto = response.content.find(
      (blocco): blocco is Anthropic.TextBlock => blocco.type === 'text'
    );
    if (!bloccoTesto?.text) {
      return { success: false, error: 'Nessun testo restituito dal modello AI.' };
    }

    // Passata correttiva del revisore (i rilievi bloccanti tornano al modello
    // per una riscrittura mirata), poi ogni generazione è una versione a sé,
    // mai sovrascritta — utile per entrambi i percorsi.
    const esitoCorr = await correggiConRevisore(anthropic, bloccoTesto.text, 'RELAZIONE_SCENARIO');
    const testoFinale = notaCorrezione(esitoCorr) + esitoCorr.testo;
    // La tabella dei redditi è un dato, non un testo del modello: si aggiunge
    // al documento così come è stata calcolata, con i buchi dichiarati.
    const testoConRedditi = tabellaRedditi
      ? `${testoFinale}\n\n## Quadro reddituale del nucleo familiare\n\n${tabellaRedditi}\n\nSezione aggiunta dalla piattaforma sul dato inserito nel fascicolo: non è un giudizio del modello.\n`
      : testoFinale;
    await salvaVersioneRelazioneAction(nomeSchema, scenarioId, testoConRedditi);

    // Solo Ricevente: la generazione riuscita della relazione è il
    // momento in cui lo scenario si congela in sola lettura permanente
    // — per una nuova valutazione serve un nuovo scenario, oppure
    // l'Admin di Spazio può sbloccarlo esplicitamente (con motivo
    // tracciato) per rigenerare. Il Redigente non ha questo
    // comportamento.
    if (scenarioRisultato.scenario.tipoProposta === 'RICEVUTA') {
      await bloccaScenarioAction(nomeSchema, scenarioId);
    }

    return {
      success: true,
      relazione: testoConRedditi,
      troncata: response.stop_reason === 'max_tokens',
    };
  } catch (error: any) {
    console.error('[generaRelazionePropostaAction] Errore:', error);
    return {
      success: false,
      error:
        erroreServizioEsterno(error, 'AI') ??
        `Errore durante la generazione della relazione: ${error.message || error}`,
    };
  }
}
