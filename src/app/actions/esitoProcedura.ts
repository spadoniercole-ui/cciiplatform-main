'use server';

// L'ESITO DELLA PROCEDURA COME DATO (0.258.13).
//
// Un decreto dice come è finita la procedura, ma la piattaforma non lo
// registrava: «quante omologhe» non era una domanda a cui sapeva rispondere.
// Qui l'esito diventa una riga per scenario, con la data, il tribunale, il
// documento e chi l'ha registrato; ogni modifica lascia una riga nello storico.
//
// La lettura del decreto propone l'esito con il passo che lo afferma
// (`src/lib/esiti/lettura.ts`); il salvataggio è sempre una conferma umana.
// I conteggi per spazio si fanno sui dati dello spazio e non escono da lì: il
// tasso di omologa è del punto 17, qui si contano i casi.

import Anthropic from '@anthropic-ai/sdk';
import { clientAi } from '@/lib/ai/cliente';
import { pool } from '@/lib/db';
import { assicuraTabellaEsitoProcedura } from '@/db/provision';
import { richiediAccessoScenario } from '@/lib/autorizzazione';
import { verificaScenarioNonBloccato } from '@/app/actions/scenari';
import { consumaQuotaAi } from '@/lib/limiteAi';
import { erroreServizioEsterno, messaggioChiaveAiMancante } from '@/lib/serviziEsterni';
import { contaEsiti, type ConteggiEsiti } from '@/lib/esiti/conteggi';
import {
  esitoValido,
  normalizzaPropostaEsito,
  promptEsitoProvvedimento,
  type EsitoProcedura,
  type PropostaEsito,
} from '@/lib/esiti/lettura';
import type { Modulo } from '@/lib/moduliPermesso';

const MODULI: readonly Modulo[] = ['report', 'scenari'];
const OPZIONI_AI = { timeout: 150 * 1000, maxRetries: 1 } as const;
const DIMENSIONE_MASSIMA_FILE = 20 * 1024 * 1024;
const NUMERO_MASSIMO_FILE = 8;

const schemaValido = (nome: string) => /^[a-z0-9_]+$/.test(nome);

export interface EsitoRegistrato {
  esito: EsitoProcedura;
  dataProvvedimento: string | null;
  tribunale: string | null;
  documento: string | null;
  passo: string | null;
  note: string | null;
  registratoDa: string;
  registratoIl: string;
}

export interface VoceStoricoEsito {
  id: number;
  il: string;
  chi: string;
  da: EsitoProcedura | null;
  a: EsitoProcedura;
  daData: string | null;
  aData: string | null;
  daTribunale: string | null;
  aTribunale: string | null;
}

export interface StatoEsitoProcedura {
  success: boolean;
  esito: EsitoRegistrato | null;
  storico: VoceStoricoEsito[];
  conteggi: ConteggiEsiti | null;
  /** Ci sono i documenti del provvedimento, quindi si può proporre l'esito. */
  proponibile: boolean;
  error?: string;
}

export interface DatiEsito {
  esito: EsitoProcedura;
  dataProvvedimento: string | null;
  tribunale: string | null;
  documento: string | null;
  passo: string | null;
  note: string | null;
}

const testoPulito = (v: string | null, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  return t === '' ? null : t.slice(0, max);
};

const dataValida = (v: string | null): string | null => {
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
};

async function leggiStato(
  nomeSchema: string,
  scenarioId: number
): Promise<{
  esito: EsitoRegistrato | null;
  storico: VoceStoricoEsito[];
  conteggi: ConteggiEsiti;
  proponibile: boolean;
}> {
  const [riga, storico, spazio, istruttoria] = await Promise.all([
    pool.query(
      `SELECT esito, to_char(data_provvedimento, 'YYYY-MM-DD') AS data_provvedimento,
              tribunale, documento, passo, note, registrato_da, registrato_il
         FROM "${nomeSchema}".esito_procedura
        WHERE scenario_id = $1`,
      [scenarioId]
    ),
    pool.query(
      `SELECT id, esito_precedente, esito_nuovo,
              to_char(data_precedente, 'YYYY-MM-DD') AS data_precedente,
              to_char(data_nuova, 'YYYY-MM-DD') AS data_nuova,
              tribunale_precedente, tribunale_nuovo, registrato_da, registrato_il
         FROM "${nomeSchema}".esito_procedura_storico
        WHERE scenario_id = $1
        ORDER BY id DESC`,
      [scenarioId]
    ),
    pool.query(
      `SELECT esito, to_char(data_provvedimento, 'YYYY-MM-DD') AS data_provvedimento
         FROM "${nomeSchema}".esito_procedura`
    ),
    pool
      .query(`SELECT documenti FROM "${nomeSchema}".istruttoria_giudice WHERE scenario_id = $1`, [
        scenarioId,
      ])
      .catch(() => ({ rows: [] as Record<string, unknown>[] })),
  ]);

  const r = riga.rows[0] as Record<string, unknown> | undefined;
  const esito: EsitoRegistrato | null =
    r && esitoValido(r.esito)
      ? {
          esito: r.esito,
          dataProvvedimento: (r.data_provvedimento as string | null) ?? null,
          tribunale: (r.tribunale as string | null) ?? null,
          documento: (r.documento as string | null) ?? null,
          passo: (r.passo as string | null) ?? null,
          note: (r.note as string | null) ?? null,
          registratoDa: String(r.registrato_da ?? ''),
          registratoIl: r.registrato_il ? new Date(r.registrato_il as string).toISOString() : '',
        }
      : null;

  const voci: VoceStoricoEsito[] = (storico.rows as Record<string, unknown>[])
    .filter((v) => esitoValido(v.esito_nuovo))
    .map((v) => ({
      id: Number(v.id),
      il: v.registrato_il ? new Date(v.registrato_il as string).toISOString() : '',
      chi: String(v.registrato_da ?? ''),
      da: esitoValido(v.esito_precedente) ? v.esito_precedente : null,
      a: v.esito_nuovo as EsitoProcedura,
      daData: (v.data_precedente as string | null) ?? null,
      aData: (v.data_nuova as string | null) ?? null,
      daTribunale: (v.tribunale_precedente as string | null) ?? null,
      aTribunale: (v.tribunale_nuovo as string | null) ?? null,
    }));

  const documenti = Array.isArray(istruttoria.rows[0]?.documenti)
    ? (istruttoria.rows[0].documenti as unknown[])
    : [];

  return {
    esito,
    storico: voci,
    conteggi: contaEsiti(
      (spazio.rows as Record<string, unknown>[])
        .filter((v) => esitoValido(v.esito))
        .map((v) => ({
          esito: v.esito as EsitoProcedura,
          dataProvvedimento: (v.data_provvedimento as string | null) ?? null,
        }))
    ),
    proponibile: documenti.length > 0,
  };
}

/** Lo stato dell'esito per lo scenario, con la storia e i conteggi dello spazio. */
export async function ottieniEsitoProceduraAction(
  nomeSchema: string,
  scenarioId: number
): Promise<StatoEsitoProcedura> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId, { modulo: MODULI, livello: 'LETTURA' });
    if (!schemaValido(nomeSchema)) {
      return {
        success: false,
        esito: null,
        storico: [],
        conteggi: null,
        proponibile: false,
        error: 'Nome schema non valido.',
      };
    }
    await assicuraTabellaEsitoProcedura(nomeSchema);
    return { success: true, ...(await leggiStato(nomeSchema, scenarioId)) };
  } catch (error: unknown) {
    return {
      success: false,
      esito: null,
      storico: [],
      conteggi: null,
      proponibile: false,
      error: `Lettura non riuscita: ${(error as Error).message || error}`,
    };
  }
}

/** Registra o corregge l'esito. La scrittura è sempre una conferma umana. */
export async function salvaEsitoProceduraAction(
  nomeSchema: string,
  scenarioId: number,
  dati: DatiEsito
): Promise<StatoEsitoProcedura> {
  try {
    const contesto = await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: MODULI,
      livello: 'SCRITTURA',
    });
    if (!schemaValido(nomeSchema)) {
      return {
        success: false,
        esito: null,
        storico: [],
        conteggi: null,
        proponibile: false,
        error: 'Nome schema non valido.',
      };
    }
    if (!esitoValido(dati?.esito)) {
      return {
        success: false,
        esito: null,
        storico: [],
        conteggi: null,
        proponibile: false,
        error: 'Esito non valido: scegli fra omologata, rigettata, in corso e altro.',
      };
    }
    const data = dataValida(dati.dataProvvedimento);
    if (dati.dataProvvedimento !== null && data === null) {
      return {
        success: false,
        esito: null,
        storico: [],
        conteggi: null,
        proponibile: false,
        error: 'Data del provvedimento non valida.',
      };
    }
    const bloccato = await verificaScenarioNonBloccato(nomeSchema, scenarioId);
    if (bloccato) {
      return {
        success: false,
        esito: null,
        storico: [],
        conteggi: null,
        proponibile: false,
        error: bloccato,
      };
    }

    const chi = contesto.email || `spazio:${contesto.spazioId}`;
    await assicuraTabellaEsitoProcedura(nomeSchema);
    const precedente = await pool.query(
      `SELECT esito, to_char(data_provvedimento, 'YYYY-MM-DD') AS data_provvedimento, tribunale
         FROM "${nomeSchema}".esito_procedura WHERE scenario_id = $1`,
      [scenarioId]
    );
    const prima = precedente.rows[0] as Record<string, unknown> | undefined;
    const tribunale = testoPulito(dati.tribunale, 120);

    await pool.query(
      `INSERT INTO "${nomeSchema}".esito_procedura
         (scenario_id, esito, data_provvedimento, tribunale, documento, passo, note,
          registrato_da, registrato_il)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
       ON CONFLICT (scenario_id) DO UPDATE SET
         esito = EXCLUDED.esito,
         data_provvedimento = EXCLUDED.data_provvedimento,
         tribunale = EXCLUDED.tribunale,
         documento = EXCLUDED.documento,
         passo = EXCLUDED.passo,
         note = EXCLUDED.note,
         registrato_da = EXCLUDED.registrato_da,
         registrato_il = now()`,
      [
        scenarioId,
        dati.esito,
        data,
        tribunale,
        testoPulito(dati.documento, 200),
        testoPulito(dati.passo, 400),
        testoPulito(dati.note, 500),
        chi,
      ]
    );

    // La storia comincia dalla seconda scrittura: la prima non ha un «da».
    const cambiato =
      prima !== undefined &&
      (prima.esito !== dati.esito ||
        (prima.data_provvedimento ?? null) !== data ||
        (prima.tribunale ?? null) !== tribunale);
    if (cambiato) {
      await pool.query(
        `INSERT INTO "${nomeSchema}".esito_procedura_storico
           (scenario_id, esito_precedente, esito_nuovo, data_precedente, data_nuova,
            tribunale_precedente, tribunale_nuovo, registrato_da)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          scenarioId,
          String(prima!.esito ?? '') || null,
          dati.esito,
          (prima!.data_provvedimento as string | null) ?? null,
          data,
          (prima!.tribunale as string | null) ?? null,
          tribunale,
          chi,
        ]
      );
    }

    return { success: true, ...(await leggiStato(nomeSchema, scenarioId)) };
  } catch (error: unknown) {
    return {
      success: false,
      esito: null,
      storico: [],
      conteggi: null,
      proponibile: false,
      error: `Salvataggio non riuscito: ${(error as Error).message || error}`,
    };
  }
}

async function scaricaPdf(
  nome: string,
  url: string
): Promise<{ nome: string; base64: string } | null> {
  const { get } = await import('@/lib/blobStore');
  const blob = await get(url, { access: 'private' }).catch(() => null);
  if (!blob || blob.statusCode !== 200) return null;
  const buffer = Buffer.from(await new Response(blob.stream).arrayBuffer());
  if (buffer.length === 0 || buffer.length > DIMENSIONE_MASSIMA_FILE) return null;
  const base64 = buffer.toString('base64');
  if (!Buffer.from(base64.slice(0, 20), 'base64').toString('latin1').startsWith('%PDF-')) {
    return null;
  }
  return { nome, base64 };
}

function testoRisposta(blocchi: Anthropic.Messages.ContentBlock[]): string {
  return blocchi
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

function jsonDaTesto(testo: string): unknown {
  const pulito = testo
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  const inizio = pulito.indexOf('{');
  const fine = pulito.lastIndexOf('}');
  if (inizio < 0 || fine <= inizio) throw new Error('La risposta non contiene un oggetto JSON.');
  return JSON.parse(pulito.slice(inizio, fine + 1));
}

/**
 * Legge i documenti del provvedimento e propone l'esito. Non salva nulla: la
 * proposta arriva alla pagina e diventa un dato solo con la conferma.
 */
export async function proponiEsitoProceduraAction(
  nomeSchema: string,
  scenarioId: number
): Promise<{ success: boolean; proposta?: PropostaEsito; error?: string }> {
  try {
    const contesto = await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: MODULI,
      livello: 'SCRITTURA',
    });
    if (!schemaValido(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic) return { success: false, error: messaggioChiaveAiMancante() };
    await assicuraTabellaEsitoProcedura(nomeSchema);

    const riga = await pool.query(
      `SELECT documenti FROM "${nomeSchema}".istruttoria_giudice WHERE scenario_id = $1`,
      [scenarioId]
    );
    const grezzi = Array.isArray(riga.rows[0]?.documenti)
      ? (riga.rows[0].documenti as Record<string, unknown>[])
      : [];
    const documenti = grezzi
      .filter((d) => typeof d?.nome === 'string' && typeof d?.url === 'string')
      .slice(0, NUMERO_MASSIMO_FILE) as { nome: string; url: string }[];
    if (documenti.length === 0) {
      return {
        success: false,
        error:
          'Nessun documento del provvedimento nel fascicolo: registra l’esito a mano, oppure leggi prima il decreto.',
      };
    }

    const scaricati = (await Promise.all(documenti.map((d) => scaricaPdf(d.nome, d.url)))).filter(
      (d): d is { nome: string; base64: string } => d !== null
    );
    if (scaricati.length === 0) {
      return {
        success: false,
        error: 'I documenti del provvedimento non sono più leggibili: registra l’esito a mano.',
      };
    }

    const quota = await consumaQuotaAi(pool, 'RISCONTRO', {
      utente: contesto.email || `spazio:${contesto.spazioId}`,
      spazioId: contesto.spazioId,
    });
    if (!quota.consentito) {
      return { success: false, error: quota.error || 'Limite di analisi raggiunto.' };
    }

    let risposta: Anthropic.Messages.Message;
    try {
      risposta = await anthropic.messages.create({
        model: 'claude-sonnet-5',
        max_tokens: 1200,
        messages: [
          {
            role: 'user',
            content: [
              ...scaricati.map((d) => ({
                type: 'document' as const,
                source: {
                  type: 'base64' as const,
                  media_type: 'application/pdf' as const,
                  data: d.base64,
                },
                title: d.nome,
              })),
              { type: 'text', text: promptEsitoProvvedimento() },
            ],
          },
        ],
      });
    } catch (error) {
      console.error('[proponiEsitoProceduraAction] AI:', error);
      return {
        success: false,
        error:
          erroreServizioEsterno(error, 'AI') ||
          'Il servizio AI non è raggiungibile in questo momento. Riprova tra poco.',
      };
    }

    let proposta: PropostaEsito | null = null;
    try {
      proposta = normalizzaPropostaEsito(jsonDaTesto(testoRisposta(risposta.content)));
    } catch (error) {
      console.error('[proponiEsitoProceduraAction] Risposta non leggibile:', error);
      return {
        success: false,
        error: 'La lettura non ha restituito dati leggibili. Registra l’esito a mano.',
      };
    }
    if (!proposta) {
      return {
        success: false,
        error:
          'Nel provvedimento non c’è una frase che afferma l’esito: registralo a mano, con il documento che lo dice.',
      };
    }
    return { success: true, proposta };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Proposta non riuscita: ${(error as Error).message || error}`,
    };
  }
}
