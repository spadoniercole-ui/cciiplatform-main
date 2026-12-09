'use server';

// IL DOCX DEI DOCUMENTI GIÀ SCRITTI (0.258.0).
//
// Il motore DOCX della 0.257.20 non era collegato a niente: il professionista
// poteva leggere la relazione a schermo e stamparla in PDF, ma non aprirla in
// Word per correggerla. Qui il testo **già salvato** diventa un file.
//
// Non si rigenera nulla con l'AI: la relazione è l'ultima versione in
// `relazione_generazioni`, il corredo è la riga in `documenti_corredo`. Un
// download non deve costare una chiamata né cambiare il testo che si è letto.
//
// Il file porta in testa azienda e data e, in fondo, le variabili rimaste senza
// valore: un buco si vede nel documento, non sparisce.

import { pool } from '@/lib/db';
import { richiediAccessoScenario } from '@/lib/autorizzazione';
import { assicuraTabellaDocumentiCorredo, assicuraTabellaModelliDocumento } from '@/db/provision';
import { ottieniScenarioPerId } from '@/app/actions/scenari';
import { ottieniAziendaPerId } from '@/app/actions/aziende';
import {
  metaDocumentoCorredo,
  DOCUMENTI_CORREDO,
  type TipoDocumentoCorredo,
} from '@/lib/documentiCorredo/costanti';
import { daTesto } from '@/lib/documenti/daTesto';
import {
  risolviModello,
  type BloccoDocumento,
  type ModelloDocumento,
} from '@/lib/documenti/modello';
import { validaModelloDocumento } from '@/lib/documenti/modelliSpazio';
import { generaDocx } from '@/lib/documenti/docx';
import { ottieniQuadraturaRipartoAction } from '@/app/actions/quadraturaRiparto';
import { tabellaQuadraturaRiparto } from '@/lib/proposta/quadraturaRiparto';

export interface RisultatoDocumentoDocx {
  success: boolean;
  nomeFile?: string;
  /** Il file in base64: le azioni server non possono restituire un Buffer. */
  base64?: string;
  error?: string;
}

function validaSchema(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

/**
 * Il modello predefinito dello spazio per quel tipo, se c'è (0.258.10). Un
 * modello illeggibile non ferma il download: si avvisa e resta il percorso di
 * codice, che è la rete di sicurezza.
 */
async function modelloDiSpazio(
  nomeSchema: string,
  tipo: TipoDocumentoCorredo
): Promise<ModelloDocumento | null> {
  try {
    await assicuraTabellaModelliDocumento(nomeSchema);
    const esito = await pool.query(
      `SELECT contenuto FROM "${nomeSchema}".modelli_documento
        WHERE tipo = $1 AND predefinito
        ORDER BY aggiornato_il DESC LIMIT 1`,
      [tipo]
    );
    const contenuto = esito.rows[0]?.contenuto;
    return contenuto ? validaModelloDocumento(contenuto) : null;
  } catch (errore) {
    console.warn(
      '[documentiDocx] modello dello spazio non leggibile, resto sul percorso di codice:',
      (errore as Error)?.message
    );
    return null;
  }
}

function tipoValido(tipo: string): tipo is TipoDocumentoCorredo {
  return DOCUMENTI_CORREDO.some((d) => d.tipo === tipo);
}

function dueCifre(n: number): string {
  return String(n).padStart(2, '0');
}

/** La data di oggi, senza `toLocaleDateString`: il formato non deve dipendere dal runtime. */
function oggi(): string {
  const adesso = new Date();
  return `${adesso.getFullYear()}-${dueCifre(adesso.getMonth() + 1)}-${dueCifre(adesso.getDate())}`;
}

function dataItaliana(): string {
  const adesso = new Date();
  return `${dueCifre(adesso.getDate())}/${dueCifre(adesso.getMonth() + 1)}/${adesso.getFullYear()}`;
}

/** I caratteri che Windows non accetta in un nome di file diventano un trattino. */
function nomeFileSicuro(base: string): string {
  // I caratteri di controllo si filtrano per code point: una classe di
  // caratteri in una regex li renderebbe illeggibili (e lint li segnala).
  const NON_AMMESSI = '\\/:*?"<>|';
  let ripulito = '';
  for (const carattere of base) {
    const codice = carattere.codePointAt(0) ?? 0;
    ripulito += codice < 32 || NON_AMMESSI.includes(carattere) ? '-' : carattere;
  }
  const pulito = ripulito
    .replace(/\s+/g, ' ')
    .trim()
    // Windows non ammette punto o spazio in fondo al nome.
    .replace(/[. ]+$/, '')
    .slice(0, 120);
  return pulito || 'documento';
}

/**
 * Dal testo al modello pronto per il DOCX: intestazione con azienda e data,
 * corpo convertito, e in fondo le variabili che `risolviModello` ha lasciato
 * scoperte — così il buco resta visibile anche nel file.
 */
/** In fondo al documento, le variabili rimaste scoperte: il buco si vede. */
function conMancanti(esito: ReturnType<typeof risolviModello>): ModelloDocumento {
  if (esito.mancanti.length > 0) {
    const elenco = esito.mancanti.map((chiave) => `[${chiave}]`).join(', ');
    esito.modello.blocchi.push({
      tipo: 'paragrafo',
      testo: `Variabili senza valore: ${elenco}.`,
    });
  }
  return esito.modello;
}

function componiModello(testo: string, titolo: string, azienda: string): ModelloDocumento {
  const convertito = daTesto(testo, { titolo });
  const blocchi: BloccoDocumento[] = [
    { tipo: 'paragrafo', testo: '{{azienda}}', allineamento: 'destra' },
    { tipo: 'paragrafo', testo: '{{data}}', allineamento: 'destra' },
    ...convertito.blocchi,
  ];
  return conMancanti(
    risolviModello(
      { titolo: convertito.titolo || titolo, blocchi },
      { azienda, data: dataItaliana() }
    )
  );
}

/**
 * Il DOCX dal modello dello spazio: la forma è quella salvata, e il testo
 * dell'AI non entra (è la scelta del punto 2). Il generatore riempie solo
 * azienda e data; le altre variabili restano `[chiave]`, come nel percorso di
 * codice.
 */
function componiDaModelloSpazio(
  modello: ModelloDocumento,
  titolo: string,
  azienda: string
): ModelloDocumento {
  return conMancanti(
    risolviModello(
      { titolo: modello.titolo.trim() || titolo, blocchi: modello.blocchi },
      { azienda, data: dataItaliana() }
    )
  );
}

function costruisci(modello: ModelloDocumento) {
  return generaDocx(modello, { creatoIl: new Date(), autore: 'CCIIplatform' }).toString('base64');
}

/** Il DOCX dell'ultima relazione generata per lo scenario. */
export async function scaricaRelazioneDocx(
  nomeSchema: string,
  scenarioId: number
): Promise<RisultatoDocumentoDocx> {
  try {
    // Relazione o Proposta: la pagina che mostra il documento è una delle due.
    await richiediAccessoScenario(nomeSchema, scenarioId, { modulo: ['relazione', 'report'] });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };

    const scenarioRis = await ottieniScenarioPerId(nomeSchema, scenarioId);
    if (!scenarioRis.success || !scenarioRis.scenario) {
      return { success: false, error: scenarioRis.error || 'Scenario non trovato.' };
    }

    const relazione = await pool.query(
      `SELECT testo FROM "${nomeSchema}".relazione_generazioni
       WHERE scenario_id = $1 ORDER BY numero_versione DESC LIMIT 1`,
      [scenarioId]
    );
    const testo: string | null = relazione.rows[0]?.testo ?? null;
    if (!testo || testo.trim() === '') {
      return {
        success: false,
        error: 'La relazione non è ancora stata generata: generala prima di scaricare il DOCX.',
      };
    }

    const aziendaRis = await ottieniAziendaPerId(nomeSchema, scenarioRis.scenario.aziendaId);
    const azienda =
      aziendaRis.success && aziendaRis.azienda ? aziendaRis.azienda.ragioneSociale : '';

    // La tabella delle verifiche entra nel DOCX, non nel testo salvato: la
    // relazione resta quella che si è letta, e il controllo viaggia con il file.
    const quadraturaRis = await ottieniQuadraturaRipartoAction(nomeSchema, scenarioId).catch(
      () => null
    );
    const testoDocumento =
      quadraturaRis?.success && quadraturaRis.quadratura
        ? `${testo}\n\n${tabellaQuadraturaRiparto(quadraturaRis.quadratura)}`
        : testo;
    const modello = componiModello(testoDocumento, 'Relazione finale', azienda);
    return {
      success: true,
      nomeFile: nomeFileSicuro(`${azienda || 'azienda'}-relazione-${oggi()}`) + '.docx',
      base64: costruisci(modello),
    };
  } catch (error: any) {
    console.error('[scaricaRelazioneDocx] Errore:', error);
    return {
      success: false,
      error: `Impossibile creare il DOCX: ${error.message || error}`,
    };
  }
}

/** Il DOCX di un documento di corredo, dalla bozza salvata. */
export async function scaricaCorredoDocx(
  nomeSchema: string,
  scenarioId: number,
  tipo: string
): Promise<RisultatoDocumentoDocx> {
  try {
    // Il DOCX contiene il testo che la pagina mostra: chi lo legge lo può scaricare.
    await richiediAccessoScenario(nomeSchema, scenarioId);
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    if (!tipoValido(tipo)) return { success: false, error: 'Tipo di documento non valido.' };

    const scenarioRis = await ottieniScenarioPerId(nomeSchema, scenarioId);
    if (!scenarioRis.success || !scenarioRis.scenario) {
      return { success: false, error: scenarioRis.error || 'Scenario non trovato.' };
    }
    // I corredo sono un istituto del percorso Redigente: su una proposta
    // ricevuta non c'è nulla da scaricare.
    if (scenarioRis.scenario.tipoProposta === 'RICEVUTA') {
      return {
        success: false,
        error:
          'I documenti di corredo si redigono solo nel percorso Redigente, non per le proposte ricevute.',
      };
    }

    await assicuraTabellaDocumentiCorredo(nomeSchema);
    const documento = await pool.query(
      `SELECT testo FROM "${nomeSchema}".documenti_corredo
       WHERE scenario_id = $1 AND tipo = $2`,
      [scenarioId, tipo]
    );
    const testo: string | null = documento.rows[0]?.testo ?? null;

    const aziendaRis = await ottieniAziendaPerId(nomeSchema, scenarioRis.scenario.aziendaId);
    const azienda =
      aziendaRis.success && aziendaRis.azienda ? aziendaRis.azienda.ragioneSociale : '';

    const meta = metaDocumentoCorredo(tipo);
    // Se lo spazio ha un modello predefinito per questo tipo, il DOCX ha
    // quella forma; altrimenti resta il percorso di sempre (testo dell'AI).
    const modelloSpazio = await modelloDiSpazio(nomeSchema, tipo);
    // Il testo dell'AI serve solo al percorso di codice: con il modello dello
    // spazio si scarica anche se il documento non è mai stato generato (0.258.10).
    if (!modelloSpazio && (!testo || testo.trim() === '')) {
      return {
        success: false,
        error: 'Il documento non è ancora stato generato: generalo prima di scaricare il DOCX.',
      };
    }
    const modello = modelloSpazio
      ? componiDaModelloSpazio(modelloSpazio, meta.titolo, azienda)
      : componiModello(testo as string, meta.titolo, azienda);
    return {
      success: true,
      nomeFile: nomeFileSicuro(`${azienda || 'azienda'}-${tipo.toLowerCase()}-${oggi()}`) + '.docx',
      base64: costruisci(modello),
    };
  } catch (error: any) {
    console.error('[scaricaCorredoDocx] Errore:', error);
    return {
      success: false,
      error: `Impossibile creare il DOCX: ${error.message || error}`,
    };
  }
}
