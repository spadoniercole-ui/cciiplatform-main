'use server';

// Titoli di credito dell'ente: lettura, salvataggio con riscontro sulle fonti
// ufficiali (Gazzetta Ufficiale e Normattiva per la norma; sito dell'ente per
// il riferimento interno), precaricamento INPS.
//
// Il riscontro non blocca più il salvataggio (0.133.4). La riga si scrive
// subito con i riscontri «in verifica» e la ricerca sulle fonti continua dopo
// la risposta, chiudendo la riga quando la fonte risponde. Gli esiti restano
// quelli concordati con Ercole (0.109.96):
//   CONFERMATO       -> la fonte conferma, e la fonte resta scritta sulla riga;
//   IN_CONTRASTO     -> la fonte dice altro: la riga resta salvata e segnalata,
//                       con il passo trovato, perché il lavoro non si perde;
//   NON_VERIFICABILE -> etichetta «da riscontrare» finche' un riscontro non la
//                       chiude. La conferma umana non serve più: nessuna riga
//                       viene salvata in silenzio senza il suo esito.
// Senza chiave AI (portable senza rete) il riscontro e' NON_VERIFICABILE.

import { after } from 'next/server';
import { richiediAccessoSchema } from '@/lib/autorizzazione';
import Anthropic from '@anthropic-ai/sdk';
import { clientAi } from '@/lib/ai/cliente';
import { erroreServizioEsterno, messaggioChiaveAiMancante } from '@/lib/serviziEsterni';
import { pool } from '@/lib/db';
import { assicuraTabelleParametriSpazio, assicuraTabelleTl } from '@/db/provision';
import { ottieniContestoAccessoSpazio } from '@/app/actions/spazi';
import { estraiJson } from '@/lib/visura/fatti';
import {
  DOMINI_NORMA,
  RISCONTRO_VUOTO,
  interpretaRiscontro,
  promptRiscontroInterno,
  promptRiscontroNorma,
  riscontroInCorso,
  riscontriDaEseguire,
  validaTitolo,
  type RiscontroFonte,
  type TitoloEnte,
} from '@/lib/titoliEnte/titoli';
import {
  normalizzaAttivitaRecupero,
  normalizzaDipendenza,
  validaAttivitaRecupero,
  validaDipendenza,
} from '@/lib/titoliEnte/recupero';
import { consumaQuotaAi } from '@/lib/limiteAi';
import { direttriceConfigurata, nomiDirettrici } from '@/lib/titoliEnte/direttrici';
import {
  confermaModificata,
  materiaSuggeritaPerDescrizione,
  normalizzaProposta,
  promptRicercaMateria,
  statoSenzaConferma,
  type MateriaEnte,
  type PropostaMateria,
  type StatoMateria,
} from '@/lib/titoliEnte/materie';

const OPZIONI_AI = { timeout: 60 * 1000, maxRetries: 1 } as const;

function validaSchema(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

/**
 * L'ufficio si salva con il nome che ha nelle direttrici (0.139.0). Le
 * direttrici sono l'unico punto in cui si scrive il nome di un ufficio: se il
 * browser ne manda una variante (maiuscole, spazi, accenti) si salva la grafia
 * configurata, così le posizioni di quell'ufficio non tornano a dividersi in due
 * documenti. Un nome che non è una direttrice si salva com'è.
 */
async function dipendenzaConNomeDirettrice(
  nomeSchema: string,
  dipendenza: string | null
): Promise<string | null> {
  if (!dipendenza) return null;
  try {
    const r = await pool.query(
      `SELECT direttrici_ente_strutturate FROM public.spazi WHERE nome_schema = $1`,
      [nomeSchema]
    );
    const direttrici = nomiDirettrici(
      (r.rows[0]?.direttrici_ente_strutturate as { nome: string }[] | null) ?? []
    );
    return direttriceConfigurata(dipendenza, direttrici) ?? dipendenza;
  } catch {
    return dipendenza;
  }
}

function daRiga(r: Record<string, unknown>): TitoloEnte {
  return {
    id: Number(r.id),
    codice: String(r.codice),
    atto: String(r.atto ?? ''),
    presuppostoGiuridico: String(r.presupposto_giuridico ?? ''),
    riferimentoInterno: (r.riferimento_interno as string | null) ?? null,
    effettoCalcolo: (r.effetto_calcolo as TitoloEnte['effettoCalcolo']) ?? 'NESSUNO',
    note: (r.note as string | null) ?? null,
    attivitaRecupero: (r.attivita_recupero as string | null) ?? null,
    dipendenza: (r.dipendenza as string | null) ?? null,
    riscontroNorma: (r.riscontro_norma as RiscontroFonte | null) ?? RISCONTRO_VUOTO,
    riscontroInterno: (r.riscontro_interno as RiscontroFonte | null) ?? RISCONTRO_VUOTO,
    materiaId: r.materia_id === null || r.materia_id === undefined ? null : Number(r.materia_id),
    tlId: r.tl_id === null || r.tl_id === undefined ? null : Number(r.tl_id),
    prodotto: (r.prodotto as string | null) ?? null,
  };
}

export async function ottieniTitoliEnteAction(nomeSchema: string): Promise<{
  success: boolean;
  titoli: TitoloEnte[];
  dominioEnte: string | null;
  lottoInCorso?: { id: string; inviatoIl: string | null } | null;
  error?: string;
}> {
  try {
    await richiediAccessoSchema(nomeSchema);
    if (!validaSchema(nomeSchema))
      return { success: false, titoli: [], dominioEnte: null, error: 'Nome schema non valido.' };
    await assicuraTabelleParametriSpazio(nomeSchema);
    const r = await pool.query(`SELECT * FROM "${nomeSchema}".titoli_ente ORDER BY codice`);
    const c = await pool.query(
      `SELECT dominio_ente, lotto_ricerca_id, lotto_ricerca_il FROM "${nomeSchema}".titoli_ente_config WHERE id = 1`
    );
    return {
      success: true,
      titoli: r.rows.map(daRiga),
      dominioEnte: c.rows[0]?.dominio_ente ?? null,
      lottoInCorso: c.rows[0]?.lotto_ricerca_id
        ? {
            id: String(c.rows[0].lotto_ricerca_id),
            inviatoIl: c.rows[0].lotto_ricerca_il
              ? new Date(c.rows[0].lotto_ricerca_il).toISOString()
              : null,
          }
        : null,
    };
  } catch (error: unknown) {
    console.error('[ottieniTitoliEnteAction]', error);
    return {
      success: false,
      titoli: [],
      dominioEnte: null,
      error: `Impossibile leggere i titoli: ${(error as Error).message || error}`,
    };
  }
}

/**
 * Importa l'anagrafica dei codici dell'ente (codice, descrizione): crea le
 * righe che mancano con la descrizione ufficiale come atto, aggiorna la
 * descrizione di quelle che esistono senza toccare presupposto, riferimento e
 * riscontri gia' fatti. Nessun precaricamento: l'anagrafica e' dell'ente.
 */
export async function importaAnagraficaCodiciAction(
  codiceSpazio: string,
  codici: { codice: string; descrizione: string }[]
): Promise<{ success: boolean; inseriti: number; aggiornati: number; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return {
        success: false,
        inseriti: 0,
        aggiornati: 0,
        error: 'Operazione riservata all’Admin di Spazio.',
      };
    if (codici.length === 0)
      return {
        success: false,
        inseriti: 0,
        aggiornati: 0,
        error: 'Nel file non ci sono righe con Codice e Descrizione.',
      };
    const nomeSchema = contesto.nomeSchema;
    await assicuraTabelleParametriSpazio(nomeSchema);
    let inseriti = 0;
    let aggiornati = 0;
    for (const c of codici) {
      const codice = c.codice.trim().slice(0, 12);
      if (!/^[A-Za-z0-9.\-/]{1,12}$/.test(codice)) continue;
      const r = await pool.query(
        `INSERT INTO "${nomeSchema}".titoli_ente (codice, atto) VALUES ($1, $2)
         ON CONFLICT (codice) DO UPDATE SET atto = CASE WHEN "${nomeSchema}".titoli_ente.atto = '' OR "${nomeSchema}".titoli_ente.atto = '(da precisare)' THEN EXCLUDED.atto ELSE "${nomeSchema}".titoli_ente.atto END, aggiornato_il = now()
         RETURNING (xmax = 0) AS nuovo`,
        [codice, c.descrizione.trim().slice(0, 200)]
      );
      if (r.rows[0]?.nuovo) inseriti += 1;
      else aggiornati += 1;
    }
    return { success: true, inseriti, aggiornati };
  } catch (error: unknown) {
    console.error('[importaAnagraficaCodiciAction]', error);
    return {
      success: false,
      inseriti: 0,
      aggiornati: 0,
      error: `Importazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

async function riscontraSuFonti(prompt: string, domini: string[]): Promise<RiscontroFonte> {
  const adesso = new Date().toISOString();
  const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
  if (!anthropic) {
    return {
      ...RISCONTRO_VUOTO,
      esito: 'NON_VERIFICABILE',
      motivo:
        'Riscontro automatico non disponibile in questo ambiente (nessuna chiave AI o nessuna rete).',
      eseguitoIl: adesso,
    };
  }
  try {
    const risposta = await anthropic.messages.create({
      model: 'claude-sonnet-5',
      max_tokens: 1200,
      thinking: { type: 'disabled' },
      tools: [
        { type: 'web_search_20250305', name: 'web_search', allowed_domains: domini, max_uses: 4 },
      ],
      messages: [{ role: 'user', content: prompt }],
    });
    const testo = risposta.content
      .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    return interpretaRiscontro(estraiJson(testo), adesso);
  } catch (e) {
    console.error('[riscontraSuFonti]', e);
    return {
      ...RISCONTRO_VUOTO,
      esito: 'NON_VERIFICABILE',
      motivo:
        erroreServizioEsterno(e, 'AI') ?? 'Fonte non raggiungibile o risposta non interpretabile.',
      eseguitoIl: adesso,
    };
  }
}

export interface EsitoSalvataggioTitolo {
  success: boolean;
  titolo?: TitoloEnte;
  /**
   * Le parti per cui la ricerca sulle fonti è partita DOPO il salvataggio: la
   * riga è già scritta, l'esito arriverà da solo (0.133.4).
   */
  inVerifica?: { norma: boolean; interno: boolean };
  error?: string;
}

/** Ciò che serve alla ricerca in secondo piano, fissato al salvataggio. */
interface LavoroRiscontro {
  nomeSchema: string;
  spazioId: number;
  utente: string;
  titoloId: number;
  atto: string;
  presupposto: string;
  riferimentoInterno: string | null;
  dominioEnte: string | null;
  norma: boolean;
  interno: boolean;
}

/**
 * LA RICERCA SULLE FONTI IN SECONDO PIANO (0.133.4).
 *
 * Prima il salvataggio aspettava la risposta del modello — fino a un minuto di
 * pulsante bloccato — e un errore o un timeout buttava via anche il lavoro
 * appena scritto. Ora la riga si salva subito con i riscontri «in verifica» e
 * questa funzione li chiude quando la fonte risponde, anche se chi ha salvato
 * ha già chiuso la pagina.
 *
 * Tre regole, e sono tutte qui:
 * 1. si riscrive solo se la riga è ancora quella che si stava verificando
 *    (atto, presupposto e riferimento invariati): se nel frattempo qualcuno
 *    l'ha corretta, quel riscontro è vecchio e non deve sovrascrivere il nuovo;
 * 2. il tetto d'uso si consuma qui, una volta per riga: senza, un ciclo di
 *    salvataggi in script sarebbe spesa illimitata;
 * 3. un guasto non sparisce nel nulla: diventa un esito «da riscontrare» con
 *    il motivo, così la riga dice perché non è stata verificata.
 */
async function eseguiRiscontroTitolo(lavoro: LavoroRiscontro): Promise<void> {
  const adesso = new Date().toISOString();
  const quota = await consumaQuotaAi(pool, 'RISCONTRO', {
    utente: lavoro.utente,
    spazioId: lavoro.spazioId,
  });
  const nonVerificabile = (motivo: string): RiscontroFonte => ({
    ...RISCONTRO_VUOTO,
    esito: 'NON_VERIFICABILE',
    motivo,
    eseguitoIl: adesso,
  });
  const senzaQuota =
    quota.error ?? 'Limite di verifiche automatiche raggiunto: la riga resta da riscontrare.';

  let riscontroNorma: RiscontroFonte | null = null;
  if (lavoro.norma) {
    riscontroNorma = quota.consentito
      ? await riscontraSuFonti(promptRiscontroNorma(lavoro.presupposto, lavoro.atto), DOMINI_NORMA)
      : nonVerificabile(senzaQuota);
  }
  let riscontroInterno: RiscontroFonte | null = null;
  if (lavoro.interno && lavoro.dominioEnte) {
    riscontroInterno = quota.consentito
      ? await riscontraSuFonti(
          promptRiscontroInterno(
            lavoro.riferimentoInterno ?? '',
            lavoro.presupposto,
            lavoro.dominioEnte
          ),
          [lavoro.dominioEnte]
        )
      : nonVerificabile(senzaQuota);
  }
  if (riscontroNorma?.esito === 'CONFERMATO' && !riscontroNorma.confermatoDa)
    riscontroNorma.confermatoDa = lavoro.utente;
  if (riscontroInterno?.esito === 'CONFERMATO' && !riscontroInterno.confermatoDa)
    riscontroInterno.confermatoDa = lavoro.utente;

  // COALESCE: la colonna che non è stata ricercata resta com'era, invece di
  // essere svuotata dal salvataggio di una sola delle due parti.
  await pool.query(
    `UPDATE "${lavoro.nomeSchema}".titoli_ente
        SET riscontro_norma = COALESCE($2::jsonb, riscontro_norma),
            riscontro_interno = COALESCE($3::jsonb, riscontro_interno),
            aggiornato_il = now()
      WHERE id = $1
        AND atto = $4
        AND presupposto_giuridico = $5
        AND COALESCE(riferimento_interno, '') = $6`,
    [
      lavoro.titoloId,
      riscontroNorma ? JSON.stringify(riscontroNorma) : null,
      riscontroInterno ? JSON.stringify(riscontroInterno) : null,
      lavoro.atto,
      lavoro.presupposto,
      lavoro.riferimentoInterno ?? '',
    ]
  );
}

/**
 * Salva un codice dell'anagrafica. Il salvataggio non aspetta più le fonti.
 *
 * Che cosa è cambiato della parte giuridica (atto, presupposto, riferimento
 * interno) lo decide `riscontriDaEseguire` in src/lib/titoliEnte/titoli.ts; la
 * procedura di recupero e le note dell'ente non contano, perché sono prassi e
 * non fonti da verificare. Se non c'è nulla da ricercare, la riga si salva e
 * basta — nessuna chiamata all'AI, nessuna attesa.
 */
export async function salvaTitoloEnteAction(
  codiceSpazio: string,
  titolo: TitoloEnte
): Promise<EsitoSalvataggioTitolo> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    const nomeSchema = contesto.nomeSchema;
    const errore = validaTitolo(titolo);
    if (errore) return { success: false, error: errore };
    const erroreAttivita = validaAttivitaRecupero(titolo.attivitaRecupero);
    if (erroreAttivita) return { success: false, error: erroreAttivita };
    const erroreDipendenza = validaDipendenza(titolo.dipendenza);
    if (erroreDipendenza) return { success: false, error: erroreDipendenza };
    if (titolo.tlId != null && (!Number.isInteger(titolo.tlId) || titolo.tlId <= 0))
      return { success: false, error: 'TS non valida.' };
    if ((titolo.prodotto ?? '').trim().length > 200)
      return { success: false, error: 'Il prodotto non può superare 200 caratteri.' };
    await assicuraTabelleParametriSpazio(nomeSchema);
    await assicuraTabelleTl(nomeSchema);

    const cfg = await pool.query(
      `SELECT dominio_ente FROM "${nomeSchema}".titoli_ente_config WHERE id = 1`
    );
    const dominioEnte: string | null = cfg.rows[0]?.dominio_ente ?? null;
    const precedente = titolo.id
      ? (await pool.query(`SELECT * FROM "${nomeSchema}".titoli_ente WHERE id = $1`, [titolo.id]))
          .rows[0]
      : null;
    const chi = contesto.email ?? contesto.modalita;

    const daEseguire = riscontriDaEseguire(precedente, titolo, dominioEnte);
    const partitoIl = new Date().toISOString();
    // Le parti che si stanno verificando portano «in verifica» fin d'ora; le
    // altre restano con l'esito che avevano.
    const riscontroNorma: RiscontroFonte =
      titolo.presuppostoGiuridico.trim() === ''
        ? RISCONTRO_VUOTO
        : daEseguire.norma
          ? riscontroInCorso(partitoIl)
          : (precedente?.riscontro_norma ?? RISCONTRO_VUOTO);
    const riscontroInterno: RiscontroFonte =
      !dominioEnte || (titolo.riferimentoInterno?.trim() || '') === ''
        ? RISCONTRO_VUOTO
        : daEseguire.interno
          ? riscontroInCorso(partitoIl)
          : (precedente?.riscontro_interno ?? RISCONTRO_VUOTO);

    // La procedura di recupero e la dipendenza si salvano con il titolo, ma non
    // entrano nel riscontro: sono prassi e recapiti dell'ente, non fonti da
    // verificare.
    const attivitaRecupero = normalizzaAttivitaRecupero(titolo.attivitaRecupero);
    const dipendenza = await dipendenzaConNomeDirettrice(
      nomeSchema,
      normalizzaDipendenza(titolo.dipendenza)
    );
    // La vestizione legale: la TS scelta, la direttrice (dipendenza) e il
    // prodotto. Il codice di partita resta la chiave della riga.
    const tlId = titolo.tlId ?? null;
    const prodotto = (titolo.prodotto ?? '').replace(/\s+/g, ' ').trim() || null;
    const r = await pool.query(
      `INSERT INTO "${nomeSchema}".titoli_ente (codice, atto, presupposto_giuridico, riferimento_interno, effetto_calcolo, note, riscontro_norma, riscontro_interno, attivita_recupero, dipendenza, tl_id, prodotto, aggiornato_il)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
       ON CONFLICT (codice) DO UPDATE SET atto = $2, presupposto_giuridico = $3, riferimento_interno = $4, effetto_calcolo = $5, note = $6, riscontro_norma = $7, riscontro_interno = $8, attivita_recupero = $9, dipendenza = $10, tl_id = $11, prodotto = $12, aggiornato_il = now()
       RETURNING *`,
      [
        titolo.codice.trim(),
        titolo.atto.trim(),
        titolo.presuppostoGiuridico.trim(),
        titolo.riferimentoInterno?.trim() || null,
        titolo.effettoCalcolo,
        titolo.note?.trim() || null,
        JSON.stringify(riscontroNorma),
        JSON.stringify(riscontroInterno),
        attivitaRecupero,
        dipendenza,
        tlId,
        prodotto,
      ]
    );
    const salvato = daRiga(r.rows[0]);
    if (salvato.id && (daEseguire.norma || daEseguire.interno)) {
      const lavoro: LavoroRiscontro = {
        nomeSchema,
        spazioId: contesto.spazioId,
        utente: chi,
        titoloId: salvato.id,
        atto: titolo.atto.trim(),
        presupposto: titolo.presuppostoGiuridico.trim(),
        riferimentoInterno: titolo.riferimentoInterno?.trim() || null,
        dominioEnte,
        norma: daEseguire.norma,
        interno: daEseguire.interno,
      };
      // after(): la risposta al browser parte subito, la ricerca continua nel
      // server. Se l'ambiente la interrompe (timeout della funzione, processo
      // chiuso) la riga resta «in verifica» e la scheda offre di riprenderla.
      after(async () => {
        try {
          await eseguiRiscontroTitolo(lavoro);
        } catch (e) {
          console.error('[salvaTitoloEnteAction] riscontro in secondo piano', e);
        }
      });
    }
    return { success: true, titolo: salvato, inVerifica: daEseguire };
  } catch (error: unknown) {
    console.error('[salvaTitoloEnteAction]', error);
    return {
      success: false,
      error: `Salvataggio non riuscito: ${(error as Error).message || error}`,
    };
  }
}

/**
 * Riprende a mano la verifica sulle fonti di una riga: serve quando la ricerca
 * in secondo piano non è arrivata (server interrotto, tetto d'uso raggiunto,
 * fonte muta) o quando si vuole rifarla subito dopo aver corretto un
 * riferimento. Fa lo stesso lavoro di `eseguiRiscontroTitolo`, ma dentro la
 * richiesta: qui l'esito si aspetta, e per questo è un'azione a sé — la scheda
 * la chiama solo su richiesta di una persona, mai al salvataggio.
 */
export async function riscontraTitoloAction(
  codiceSpazio: string,
  titoloId: number
): Promise<{ success: boolean; titolo?: TitoloEnte; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    if (!Number.isInteger(titoloId) || titoloId <= 0)
      return { success: false, error: 'Codice non valido.' };
    const nomeSchema = contesto.nomeSchema;
    await assicuraTabelleParametriSpazio(nomeSchema);
    const letto = await pool.query(`SELECT * FROM "${nomeSchema}".titoli_ente WHERE id = $1`, [
      titoloId,
    ]);
    if (letto.rows.length === 0) return { success: false, error: 'Codice non trovato.' };
    const titolo = daRiga(letto.rows[0]);
    const cfg = await pool.query(
      `SELECT dominio_ente FROM "${nomeSchema}".titoli_ente_config WHERE id = 1`
    );
    const dominioEnte: string | null = cfg.rows[0]?.dominio_ente ?? null;
    await eseguiRiscontroTitolo({
      nomeSchema,
      spazioId: contesto.spazioId,
      utente: contesto.email ?? contesto.modalita,
      titoloId,
      atto: titolo.atto,
      presupposto: titolo.presuppostoGiuridico,
      riferimentoInterno: titolo.riferimentoInterno,
      dominioEnte,
      norma: titolo.presuppostoGiuridico.trim() !== '',
      interno: !!dominioEnte && (titolo.riferimentoInterno?.trim() || '') !== '',
    });
    const dopo = await pool.query(`SELECT * FROM "${nomeSchema}".titoli_ente WHERE id = $1`, [
      titoloId,
    ]);
    return { success: true, titolo: daRiga(dopo.rows[0]) };
  } catch (error: unknown) {
    console.error('[riscontraTitoloAction]', error);
    return {
      success: false,
      error: `Verifica non riuscita: ${(error as Error).message || error}`,
    };
  }
}

/**
 * Salva SOLO la parte operativa di un codice: la procedura di recupero e la
 * dipendenza (l'ufficio a cui indirizzare la comunicazione). Azione separata
 * dal salvataggio del titolo perché non deve passare dal riscontro sulle fonti
 * (che riguarda presupposto, atto e riferimento interno) né dalla conferma
 * richiesta quando un riscontro è ancora «da riscontrare»: scrivere i passi
 * operativi e il destinatario non tocca la parte giuridica della riga.
 *
 * Le due voci stanno insieme perché sono le due metà della stessa domanda:
 * come si incassa e a chi si scrive. Salvarle in momenti diversi lascerebbe
 * righe con la procedura pronta e nessun destinatario.
 */
export async function salvaAttivitaRecuperoAction(
  codiceSpazio: string,
  titoloId: number,
  testo: string | null,
  dipendenza: string | null
): Promise<{
  success: boolean;
  attivitaRecupero?: string | null;
  dipendenza?: string | null;
  error?: string;
}> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    if (!Number.isInteger(titoloId) || titoloId <= 0)
      return { success: false, error: 'Codice non valido.' };
    const errore = validaAttivitaRecupero(testo);
    if (errore) return { success: false, error: errore };
    const erroreDipendenza = validaDipendenza(dipendenza);
    if (erroreDipendenza) return { success: false, error: erroreDipendenza };
    const normalizzato = normalizzaAttivitaRecupero(testo);
    const dipendenzaNormalizzata = await dipendenzaConNomeDirettrice(
      contesto.nomeSchema,
      normalizzaDipendenza(dipendenza)
    );
    await assicuraTabelleParametriSpazio(contesto.nomeSchema);
    const r = await pool.query(
      `UPDATE "${contesto.nomeSchema}".titoli_ente
          SET attivita_recupero = $2, dipendenza = $3, aggiornato_il = now()
        WHERE id = $1
        RETURNING attivita_recupero, dipendenza`,
      [titoloId, normalizzato, dipendenzaNormalizzata]
    );
    if (r.rows.length === 0) return { success: false, error: 'Codice non trovato.' };
    return {
      success: true,
      attivitaRecupero: (r.rows[0].attivita_recupero as string | null) ?? null,
      dipendenza: (r.rows[0].dipendenza as string | null) ?? null,
    };
  } catch (error: unknown) {
    console.error('[salvaAttivitaRecuperoAction]', error);
    return {
      success: false,
      error: `Salvataggio non riuscito: ${(error as Error).message || error}`,
    };
  }
}

export async function eliminaTitoloEnteAction(
  codiceSpazio: string,
  id: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    await pool.query(`DELETE FROM "${contesto.nomeSchema}".titoli_ente WHERE id = $1`, [id]);
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Eliminazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

export async function salvaDominioEnteAction(
  codiceSpazio: string,
  dominio: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    const d = dominio
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '');
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))
      return { success: false, error: 'Indicare un dominio, es. inps.it.' };
    await assicuraTabelleParametriSpazio(contesto.nomeSchema);
    await pool.query(
      `INSERT INTO "${contesto.nomeSchema}".titoli_ente_config (id, dominio_ente) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET dominio_ente = $1`,
      [d]
    );
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Salvataggio non riuscito: ${(error as Error).message || error}`,
    };
  }
}

// ---------------------------------------------------------------------------
// Materie (0.109.98)
// ---------------------------------------------------------------------------

function materiaDaRiga(r: Record<string, unknown>): MateriaEnte {
  return {
    id: Number(r.id),
    nome: String(r.nome),
    codiciIndicativi: (r.codici_indicativi as string | null) ?? null,
    presuppostoGiuridico: (r.presupposto_giuridico as string | null) ?? null,
    riferimentiInterni: (r.riferimenti_interni as string | null) ?? null,
    proposta: (r.proposta as PropostaMateria | null) ?? null,
    stato: (r.stato as MateriaEnte['stato']) ?? 'DA_RICERCARE',
    confermataDa: (r.confermata_da as string | null) ?? null,
    confermataIl: r.confermata_il ? new Date(r.confermata_il as string).toISOString() : null,
    esitoRicerca: (r.esito_ricerca as string | null) ?? null,
  };
}

export async function ottieniMaterieEnteAction(
  nomeSchema: string
): Promise<{ success: boolean; materie: MateriaEnte[]; error?: string }> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema))
      return { success: false, materie: [], error: 'Nome schema non valido.' };
    await assicuraTabelleParametriSpazio(nomeSchema);
    const r = await pool.query(`SELECT * FROM "${nomeSchema}".materie_ente ORDER BY nome`);
    return { success: true, materie: r.rows.map(materiaDaRiga) };
  } catch (error: unknown) {
    return {
      success: false,
      materie: [],
      error: `Impossibile leggere le materie: ${(error as Error).message || error}`,
    };
  }
}

export async function salvaMateriaEnteAction(
  codiceSpazio: string,
  materia: { id: number | null; nome: string; codiciIndicativi: string | null }
): Promise<{ success: boolean; id?: number; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    const nome = materia.nome.trim();
    if (!nome) return { success: false, error: 'Indicare il nome della materia.' };
    await assicuraTabelleParametriSpazio(contesto.nomeSchema);
    // Cambiare il nome invalida la proposta: si ricerca di nuovo.
    const r = materia.id
      ? await pool.query(
          `UPDATE "${contesto.nomeSchema}".materie_ente
              SET nome = $2, codici_indicativi = $3,
                  stato = CASE WHEN nome <> $2 AND stato <> 'CONFERMATA' THEN 'DA_RICERCARE' ELSE stato END,
                  aggiornato_il = now()
            WHERE id = $1 RETURNING id`,
          [materia.id, nome, materia.codiciIndicativi?.trim() || null]
        )
      : await pool.query(
          `INSERT INTO "${contesto.nomeSchema}".materie_ente (nome, codici_indicativi) VALUES ($1, $2)
           ON CONFLICT (nome) DO UPDATE SET codici_indicativi = EXCLUDED.codici_indicativi RETURNING id`,
          [nome, materia.codiciIndicativi?.trim() || null]
        );
    return { success: true, id: Number(r.rows[0].id) };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Salvataggio non riuscito: ${(error as Error).message || error}`,
    };
  }
}

export async function eliminaMateriaEnteAction(
  codiceSpazio: string,
  id: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    await pool.query(
      `UPDATE "${contesto.nomeSchema}".titoli_ente SET materia_id = NULL WHERE materia_id = $1`,
      [id]
    );
    // La materia perde le associazioni alle TS: le TS restano nel catalogo,
    // perché lo stesso prodotto si lavora su più materie (0.157.0).
    await assicuraTabelleTl(contesto.nomeSchema);
    await pool.query(`DELETE FROM "${contesto.nomeSchema}".materia_tl WHERE materia_id = $1`, [id]);
    await pool.query(`DELETE FROM "${contesto.nomeSchema}".materie_ente WHERE id = $1`, [id]);
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Eliminazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

/**
 * Ricerca dell'AI per UNA materia (il client la chiama in sequenza per tutte
 * quelle «da ricercare»: un solo clic, una barra di avanzamento, nessun
 * timeout del server). Ricerca sul sito dell'ente piu' Normattiva e Gazzetta.
 */
export async function ricercaMateriaAction(
  codiceSpazio: string,
  materiaId: number
): Promise<{ success: boolean; materia?: MateriaEnte; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    const nomeSchema = contesto.nomeSchema;
    const cfg = await pool.query(
      `SELECT dominio_ente FROM "${nomeSchema}".titoli_ente_config WHERE id = 1`
    );
    const dominio: string | null = cfg.rows[0]?.dominio_ente ?? null;
    if (!dominio)
      return { success: false, error: 'Indicare prima il sito istituzionale dell’ente.' };
    const m = await pool.query(`SELECT * FROM "${nomeSchema}".materie_ente WHERE id = $1`, [
      materiaId,
    ]);
    if (m.rows.length === 0) return { success: false, error: 'Materia non trovata.' };
    const materia = materiaDaRiga(m.rows[0]);
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic)
      return {
        success: false,
        error: messaggioChiaveAiMancante(),
      };
    const domini = [dominio, ...DOMINI_NORMA];
    let testo = '';
    try {
      const risposta = await anthropic.messages.create({
        model: 'claude-sonnet-5',
        max_tokens: 2500,
        thinking: { type: 'disabled' },
        tools: [
          { type: 'web_search_20250305', name: 'web_search', allowed_domains: domini, max_uses: 4 },
        ],
        messages: [
          {
            role: 'user',
            content: promptRicercaMateria(materia.nome, materia.codiciIndicativi, dominio),
          },
        ],
      });
      testo = risposta.content
        .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('\n');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const amichevole = erroreServizioEsterno(e, 'AI');
      console.error('[ricercaMateriaAction]', msg);
      await pool.query(
        `UPDATE "${nomeSchema}".materie_ente SET esito_ricerca = $2, aggiornato_il = now() WHERE id = $1`,
        [
          materiaId,
          `Ricerca del ${new Date().toLocaleString('it-IT')}: ${amichevole ?? `rifiutata dal servizio AI — ${msg.slice(0, 200)}`}`,
        ]
      );
      return {
        success: false,
        error: amichevole ?? `La ricerca è stata rifiutata dal servizio AI: ${msg.slice(0, 200)}`,
      };
    }
    const adesso = new Date();
    const quando = adesso.toLocaleString('it-IT');
    const json = estraiJson(testo);
    const proposta = normalizzaProposta(json, adesso.toISOString(), domini);
    if (!proposta) {
      // Anche «nulla trovato» e' un esito: si registra il motivo, non il silenzio.
      const motivo = json
        ? `Ricerca del ${quando} su ${dominio}: nessuna circolare o norma trovata per questa materia. Provare con codici indicativi o con un nome più vicino a quello usato dall’ente nelle circolari, oppure compilare a mano.`
        : `Ricerca del ${quando}: il modello ha risposto ma non nel formato atteso (inizio: «${testo.replace(/\s+/g, ' ').slice(0, 120)}»). Riprovare.`;
      const r0 = await pool.query(
        `UPDATE "${nomeSchema}".materie_ente SET proposta = NULL, esito_ricerca = $2, aggiornato_il = now() WHERE id = $1 RETURNING *`,
        [materiaId, motivo]
      );
      return { success: true, materia: materiaDaRiga(r0.rows[0]) };
    }
    const r = await pool.query(
      `UPDATE "${nomeSchema}".materie_ente SET proposta = $2, esito_ricerca = $3, stato = CASE WHEN stato = 'CONFERMATA' THEN stato ELSE 'PROPOSTA' END, aggiornato_il = now() WHERE id = $1 RETURNING *`,
      [
        materiaId,
        JSON.stringify(proposta),
        `Ricerca del ${quando} su ${dominio}: proposta prodotta.`,
      ]
    );
    return { success: true, materia: materiaDaRiga(r.rows[0]) };
  } catch (error: unknown) {
    return { success: false, error: `Ricerca non riuscita: ${(error as Error).message || error}` };
  }
}

/**
 * Quanti codici cadono in una materia. Il numero serve all'interfaccia per dire
 * la conseguenza di una conferma corretta o tolta: «N codici leggono questo
 * presupposto». Se la tabella dei titoli non esiste ancora (spazio nuovo) il
 * conto è zero, e non è un errore.
 */
async function contaCodiciDellaMateria(nomeSchema: string, materiaId: number): Promise<number> {
  try {
    const r = await pool.query(
      `SELECT count(*)::int AS n FROM "${nomeSchema}".titoli_ente WHERE materia_id = $1`,
      [materiaId]
    );
    return Number(r.rows[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

/**
 * Conferma umana: presupposto e riferimenti (eventualmente corretti) diventano
 * quelli della materia.
 *
 * LA CORREZIONE ARRIVA SUBITO AI CODICI (0.139.10). Il riscontro di un codice
 * che cade nella materia non è una copia scritta una volta: è il riscontro
 * della materia, riletto a ogni caricamento. Corretto qui il presupposto, la
 * riga di ogni codice che non ha un esito suo mostra da subito il testo nuovo —
 * e il numero dei codici coperti torna al chiamante, così la pagina lo dice
 * invece di lasciarlo dedurre.
 */
export async function confermaMateriaEnteAction(
  codiceSpazio: string,
  materiaId: number,
  presuppostoGiuridico: string,
  riferimentiInterni: string
): Promise<{ success: boolean; corretta?: boolean; codici?: number; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    if (!presuppostoGiuridico.trim())
      return { success: false, error: 'Indicare il presupposto giuridico prima di confermare.' };
    const nomeSchema = contesto.nomeSchema;
    const precedente = (
      await pool.query(`SELECT * FROM "${nomeSchema}".materie_ente WHERE id = $1`, [materiaId])
    ).rows[0];
    if (!precedente) return { success: false, error: 'Materia non trovata.' };
    const prima = materiaDaRiga(precedente);
    const corretta =
      prima.stato === 'CONFERMATA' &&
      confermaModificata(prima, { presuppostoGiuridico, riferimentiInterni });
    await pool.query(
      `UPDATE "${nomeSchema}".materie_ente
          SET presupposto_giuridico = $2, riferimenti_interni = $3, stato = 'CONFERMATA', confermata_da = $4, confermata_il = now(), aggiornato_il = now()
        WHERE id = $1`,
      [
        materiaId,
        presuppostoGiuridico.trim(),
        riferimentiInterni.trim() || null,
        contesto.email ?? contesto.modalita,
      ]
    );
    return {
      success: true,
      corretta,
      codici: await contaCodiciDellaMateria(nomeSchema, materiaId),
    };
  } catch (error: unknown) {
    return { success: false, error: `Conferma non riuscita: ${(error as Error).message || error}` };
  }
}

/**
 * TOGLIERE LA CONFERMA (0.139.10).
 *
 * Una materia confermata copre i codici che vi cadono, e la pagina dei titoli
 * lo mostra con un verde che arriva dalla materia. Se quella conferma non si
 * poteva ritirare, il verde restava per sempre: una conferma data per errore,
 * o un presupposto che va rifatto dopo una correzione normativa, lasciavano i
 * codici «riscontrati» su una materia che nessuno aveva più confermato.
 *
 * Qui lo stato torna alla proposta (se c'è una ricerca da rileggere) o alla
 * ricerca, e la data e il nome della conferma si cancellano: non si può
 * risultare confermati da una persona che non ha confermato. Il presupposto
 * resta scritto — è lavoro, non una firma — così si può correggere e
 * riconfermare senza rifare la ricerca.
 *
 * NESSUN RISCONTRO DA CANCELLARE SUI CODICI. Il verde dei codici non è una
 * copia salvata: si legge dalla materia a ogni caricamento (vedi
 * `riscontroMateria.ts`). Cambiato lo stato qui, i codici che non hanno un
 * esito proprio tornano al loro — ed è per questo che la pagina ricarica le
 * materie subito dopo, senza aspettare un refresh.
 */
export async function annullaConfermaMateriaEnteAction(
  codiceSpazio: string,
  materiaId: number
): Promise<{ success: boolean; stato?: StatoMateria; codici?: number; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    const nomeSchema = contesto.nomeSchema;
    await assicuraTabelleParametriSpazio(nomeSchema);
    const riga = (
      await pool.query(`SELECT * FROM "${nomeSchema}".materie_ente WHERE id = $1`, [materiaId])
    ).rows[0];
    if (!riga) return { success: false, error: 'Materia non trovata.' };
    const materia = materiaDaRiga(riga);
    if (materia.stato !== 'CONFERMATA')
      return {
        success: false,
        error: 'La materia non è confermata: non c’è una conferma da togliere.',
      };
    const stato = statoSenzaConferma(materia);
    await pool.query(
      `UPDATE "${nomeSchema}".materie_ente
          SET stato = $2, confermata_da = NULL, confermata_il = NULL, aggiornato_il = now()
        WHERE id = $1`,
      [materiaId, stato]
    );
    return {
      success: true,
      stato,
      codici: await contaCodiciDellaMateria(nomeSchema, materiaId),
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Conferma non tolta: ${(error as Error).message || error}`,
    };
  }
}

/** Un codice cade in una materia (null = da assegnare). */
export async function assegnaMateriaCodiceAction(
  codiceSpazio: string,
  titoloId: number,
  materiaId: number | null
): Promise<{ success: boolean; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    await pool.query(
      `UPDATE "${contesto.nomeSchema}".titoli_ente SET materia_id = $2, aggiornato_il = now() WHERE id = $1`,
      [titoloId, materiaId]
    );
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Assegnazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

/** Propone la materia dei codici ancora senza, dalla descrizione ufficiale; l'ente corregge. */
export async function suggerisciMaterieCodiciAction(
  codiceSpazio: string
): Promise<{ success: boolean; assegnati: number; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, assegnati: 0, error: 'Operazione riservata all’Admin di Spazio.' };
    const s = contesto.nomeSchema;
    const materie = (await pool.query(`SELECT id, nome FROM "${s}".materie_ente`)).rows.map(
      (r) => ({ id: Number(r.id), nome: String(r.nome) })
    );
    const codici = (
      await pool.query(`SELECT id, atto FROM "${s}".titoli_ente WHERE materia_id IS NULL`)
    ).rows;
    let assegnati = 0;
    for (const c of codici) {
      const m = materiaSuggeritaPerDescrizione(String(c.atto ?? ''), materie);
      if (m !== null) {
        await pool.query(`UPDATE "${s}".titoli_ente SET materia_id = $2 WHERE id = $1`, [c.id, m]);
        assegnati += 1;
      }
    }
    return { success: true, assegnati };
  } catch (error: unknown) {
    return {
      success: false,
      assegnati: 0,
      error: `Assegnazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

// ---------------------------------------------------------------------------
// Ricerca in differita (0.109.101): un lotto a meta' prezzo, esito entro ore
// ---------------------------------------------------------------------------

/** Invia in un lotto tutte le materie non confermate e senza proposta. */
export async function avviaRicercaDifferitaAction(
  codiceSpazio: string
): Promise<{ success: boolean; materie?: number; lottoId?: string; error?: string }> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic)
      return {
        success: false,
        error: messaggioChiaveAiMancante(),
      };
    const nomeSchema = contesto.nomeSchema;
    const cfg = await pool.query(
      `SELECT dominio_ente, lotto_ricerca_id FROM "${nomeSchema}".titoli_ente_config WHERE id = 1`
    );
    const dominio: string | null = cfg.rows[0]?.dominio_ente ?? null;
    if (!dominio)
      return { success: false, error: 'Indicare prima il sito istituzionale dell’ente.' };
    if (cfg.rows[0]?.lotto_ricerca_id)
      return {
        success: false,
        error:
          'C’è già una ricerca in differita in corso: verificane l’esito prima di avviarne un’altra.',
      };
    const m = await pool.query(
      `SELECT * FROM "${nomeSchema}".materie_ente WHERE stato <> 'CONFERMATA' AND proposta IS NULL ORDER BY nome`
    );
    if (m.rows.length === 0) return { success: false, error: 'Nessuna materia da ricercare.' };
    const domini = [dominio, ...DOMINI_NORMA];
    const lotto = await anthropic.messages.batches.create({
      requests: m.rows.map((r) => ({
        custom_id: `materia-${r.id}`,
        params: {
          model: 'claude-sonnet-5',
          max_tokens: 2500,
          tools: [
            {
              type: 'web_search_20250305',
              name: 'web_search',
              allowed_domains: domini,
              max_uses: 4,
            },
          ],
          messages: [
            {
              role: 'user',
              content: promptRicercaMateria(String(r.nome), r.codici_indicativi ?? null, dominio),
            },
          ],
        },
      })),
    });
    await pool.query(
      `INSERT INTO "${nomeSchema}".titoli_ente_config (id, dominio_ente, lotto_ricerca_id, lotto_ricerca_il) VALUES (1, $1, $2, now())
       ON CONFLICT (id) DO UPDATE SET lotto_ricerca_id = $2, lotto_ricerca_il = now()`,
      [dominio, lotto.id]
    );
    const quando = new Date().toLocaleString('it-IT');
    await pool.query(
      `UPDATE "${nomeSchema}".materie_ente SET esito_ricerca = $1, aggiornato_il = now() WHERE stato <> 'CONFERMATA' AND proposta IS NULL`,
      [
        `Ricerca in differita inviata il ${quando}: l’esito arriva entro qualche ora, con «Verifica l’esito della ricerca in differita».`,
      ]
    );
    return { success: true, materie: m.rows.length, lottoId: lotto.id };
  } catch (error: unknown) {
    const msg = (error as Error).message || String(error);
    return {
      success: false,
      error:
        erroreServizioEsterno(error, 'AI') ??
        `Invio in differita non riuscito: ${msg.slice(0, 200)}`,
    };
  }
}

/** Legge l'esito del lotto: se e' concluso, applica le proposte materia per materia. */
export async function verificaRicercaDifferitaAction(codiceSpazio: string): Promise<{
  success: boolean;
  stato?: 'IN_CORSO' | 'CONCLUSA';
  proposte?: number;
  aVuoto?: number;
  error?: string;
}> {
  try {
    const contesto = await ottieniContestoAccessoSpazio(codiceSpazio);
    if (!contesto || contesto.modalita === 'OPERATORE')
      return { success: false, error: 'Operazione riservata all’Admin di Spazio.' };
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic)
      return { success: false, error: 'Servizio AI non disponibile in questo ambiente.' };
    const nomeSchema = contesto.nomeSchema;
    const cfg = await pool.query(
      `SELECT dominio_ente, lotto_ricerca_id FROM "${nomeSchema}".titoli_ente_config WHERE id = 1`
    );
    const lottoId: string | null = cfg.rows[0]?.lotto_ricerca_id ?? null;
    const dominio: string = cfg.rows[0]?.dominio_ente ?? '';
    if (!lottoId) return { success: false, error: 'Nessuna ricerca in differita in corso.' };
    const lotto = await anthropic.messages.batches.retrieve(lottoId);
    if (lotto.processing_status !== 'ended') return { success: true, stato: 'IN_CORSO' };
    const domini = [dominio, ...DOMINI_NORMA];
    const adesso = new Date();
    const quando = adesso.toLocaleString('it-IT');
    let proposte = 0;
    let aVuoto = 0;
    for await (const esito of await anthropic.messages.batches.results(lottoId)) {
      const id = Number(esito.custom_id.replace('materia-', ''));
      if (!Number.isFinite(id)) continue;
      if (esito.result.type !== 'succeeded') {
        aVuoto += 1;
        await pool.query(
          `UPDATE "${nomeSchema}".materie_ente SET esito_ricerca = $2, aggiornato_il = now() WHERE id = $1`,
          [
            id,
            `Ricerca in differita del ${quando}: esito «${esito.result.type}». Riprovare o compilare a mano.`,
          ]
        );
        continue;
      }
      const testo = esito.result.message.content
        .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('\n');
      const json = estraiJson(testo);
      const proposta = normalizzaProposta(json, adesso.toISOString(), domini);
      if (!proposta) {
        aVuoto += 1;
        await pool.query(
          `UPDATE "${nomeSchema}".materie_ente SET proposta = NULL, esito_ricerca = $2, aggiornato_il = now() WHERE id = $1`,
          [
            id,
            json
              ? `Ricerca in differita del ${quando}: nessuna circolare o norma trovata. Provare con codici indicativi o un nome più vicino a quello delle circolari, oppure compilare a mano.`
              : `Ricerca in differita del ${quando}: risposta non nel formato atteso. Riprovare.`,
          ]
        );
        continue;
      }
      proposte += 1;
      await pool.query(
        `UPDATE "${nomeSchema}".materie_ente SET proposta = $2, esito_ricerca = $3, stato = CASE WHEN stato = 'CONFERMATA' THEN stato ELSE 'PROPOSTA' END, aggiornato_il = now() WHERE id = $1`,
        [id, JSON.stringify(proposta), `Ricerca in differita del ${quando}: proposta prodotta.`]
      );
    }
    await pool.query(
      `UPDATE "${nomeSchema}".titoli_ente_config SET lotto_ricerca_id = NULL, lotto_ricerca_il = NULL WHERE id = 1`
    );
    return { success: true, stato: 'CONCLUSA', proposte, aVuoto };
  } catch (error: unknown) {
    const msg = (error as Error).message || String(error);
    return {
      success: false,
      error: erroreServizioEsterno(error, 'AI') ?? `Verifica non riuscita: ${msg.slice(0, 200)}`,
    };
  }
}
