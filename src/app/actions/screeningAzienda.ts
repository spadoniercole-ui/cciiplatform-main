'use server';

// Screening — solo spazi ENTE, a livello di Azienda. Si veda il
// commento in db/provision.ts (assicuraTabelleScreeningAzienda) per il
// perché. Genera una Check List su misura da XBRL + visura camerale +
// le direttrici dell'ente, prima ancora che arrivi una proposta.

import { perimetroPerPrompt } from '@/lib/revisore/perimetro';
import { correggiConRevisore, notaCorrezione } from '@/lib/revisore/correzioneServer';
import { APP_VERSION } from '@/lib/appVersion';
import { createHash } from 'node:crypto';
import {
  PROMPT_ESTRAZIONE_VISURA,
  avvisiDaFattiVisura,
  estraiJson,
  normalizzaFattiVisura,
  fattiVisuraPerPrompt,
  type FattiVisura,
} from '@/lib/visura/fatti';
import { registraDocumentoOrigineAction } from '@/app/actions/documentiOrigine';
import { istruzioniLessicoPerPrompt } from '@/lib/lessico/lessico';
import Anthropic from '@anthropic-ai/sdk';
import { clientAi } from '@/lib/ai/cliente';
import { erroreServizioEsterno, messaggioChiaveAiMancante } from '@/lib/serviziEsterni';
import { del, get } from '@/lib/blobStore';
import { pool } from '@/lib/db';
import {
  richiediAccessoAzienda,
  richiediAccessoSchema,
  messaggioErrore,
  verificaFileDelloSpazio,
  type ContestoAccessoSpazio,
} from '@/lib/autorizzazione';
import { puoValutareCompleta } from '@/lib/screening/prerequisitiValutazione';
import { assicuraTabelleScreeningAzienda } from '@/db/provision';
import { ottieniStoricoXbrlAzienda } from '@/app/actions/xbrlAzienda';
import { ottieniDebitiEnte } from '@/app/actions/debitiEnte';
import { ottieniDebitiVera } from '@/app/actions/posizioneVera';
import { ottieniCategorieTipoDebito } from '@/app/actions/categorieTipoDebito';
import { raggruppaPerTipoDebito, saldoRigaDebitoEnte } from '@/lib/debitiEnte/tipoDebito';
import { denunceDuplicateVera, insiemeEsclusi } from '@/lib/debitiEnte/duplicatiVera';
import { bloccoIstruzioniOperatore } from '@/lib/istruzioniOperatore';
import { ottieniEtichetteTipoDebito } from '@/app/actions/tipoDebitoConfig';
import { calcolaQuadroDirettrici, type QuadroDirettrici } from '@/lib/checklist/scoringDirettrici';
import { deveEliminareVisura } from '@/lib/screening/conservazioneVisura';
import { sincronizzaDirettriciDaProdotti } from '@/lib/prodotti/sincronizzaServer';
import {
  leggiIdentificativiEnte,
  testoIdentificativi,
  type IdentificativoEnte,
} from '@/lib/anagraficaEnte/identificativi';
import {
  calcolaRiscontri,
  type Riscontri,
  type BilancioRiscontri,
} from '@/lib/normativa/riscontri';
import type { SezioneChecklist, PesoDomanda } from '@/lib/checklist/ministeriale';

// Timeout esplicito, più stretto del limite di 300s di Vercel apposta:
// se una chiamata rallenta davvero, meglio che fallisca qui con un
// errore leggibile (gestito dal try/catch sotto) che essere uccisa
// dall'esterno da Vercel — quel tipo di interruzione non dà mai un
// messaggio comprensibile al browser, solo una connessione interrotta.
// maxRetries: 1 (non il default 2). Con due chiamate in parallelo e un
// limite di funzione di 180s, due retry a 150s l'uno sforerebbero il
// budget e la funzione verrebbe uccisa da Vercel PRIMA di rispondere —
// il browser resterebbe appeso (spinner infinito). Un solo retry copre il
// sovraccarico transitorio senza rischiare lo sforamento; a difesa
// ulteriore c'è comunque un AbortController con scadenza esplicita.
const OPZIONI_AI = { timeout: 150 * 1000, maxRetries: 1 } as const;

// Scadenza complessiva della generazione screening, sotto il maxDuration=180s
// della pagina: se le chiamate AI non rientrano, si abortisce e si restituisce
// un errore leggibile invece di far uccidere la funzione da Vercel (che al
// browser arriva come connessione interrotta → spinner infinito).
const SCADENZA_GENERAZIONE_MS = 150 * 1000;

function validaSchema(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

/**
 * Estrae l'array di domande dalla risposta AI di una sezione, in modo
 * TOLLERANTE al troncamento: prima prova il parse pulito di
 * `{ "domande": [...] }`; se fallisce (JSON tagliato a metà), recupera
 * comunque tutti gli oggetti-domanda COMPLETI presenti nel testo — quelli
 * emessi prima del taglio non vanno persi. Con l'architettura per-sezione
 * il troncamento è comunque improbabile, ma questa è la rete di sicurezza.
 */
function estraiDomandeDaJson(raw: string): { domanda?: unknown; peso?: unknown }[] {
  const pulito = (raw || '').replace(/```json|```/g, '').trim();
  try {
    const obj = JSON.parse(pulito);
    if (Array.isArray(obj?.domande)) return obj.domande;
    if (Array.isArray(obj)) return obj;
  } catch {
    // Salvataggio: recupera ogni oggetto {...} completo che contenga "domanda".
  }
  const risultati: { domanda?: unknown; peso?: unknown }[] = [];
  const oggetti = pulito.match(/\{[^{}]*"domanda"[^{}]*\}/g) || [];
  for (const o of oggetti) {
    try {
      const parsed = JSON.parse(o);
      if (parsed && typeof parsed.domanda === 'string') risultati.push(parsed);
    } catch {
      // oggetto incompleto (troncato a metà): saltato
    }
  }
  return risultati;
}

/** Una direttrice con i suoi "prodotti" — ancoraggi concreti e
 * verificabili (es. Cassa Integrazione, DURC, DICA) su cui l'AI genera
 * domande specifiche, invece di indovinare cosa chiedere da un nome di
 * direttrice generico. */
export interface DirettriceStrutturata {
  nome: string;
  prodotti: string[];
}

export async function ottieniDirettriciEnte(nomeSchema: string): Promise<{
  success: boolean;
  direttrici: DirettriceStrutturata[];
  error?: string;
}> {
  try {
    await richiediAccessoSchema(nomeSchema);
    if (!validaSchema(nomeSchema))
      return { success: false, direttrici: [], error: 'Nome schema non valido.' };
    const r = await pool.query(
      `SELECT direttrici_ente_strutturate FROM public.spazi WHERE nome_schema = $1`,
      [nomeSchema]
    );
    return { success: true, direttrici: r.rows[0]?.direttrici_ente_strutturate || [] };
  } catch (error: any) {
    console.error('[ottieniDirettriciEnte] Errore:', error);
    return {
      success: false,
      direttrici: [],
      error: `Impossibile caricare: ${error.message || error}`,
    };
  }
}

export async function aggiornaDirettriciEnteAction(
  nomeSchema: string,
  direttrici: DirettriceStrutturata[]
): Promise<{ success: boolean; error?: string }> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    // IL PRIMO BLOCCO SCRIVE SOLO I NOMI (0.161.0). I prodotti non si creano
    // più qui: hanno un blocco proprio, con il flag per la check list e le
    // domande. Una direttrice senza prodotti non sparisce — è una direttrice da
    // completare — e i prodotti che le appartengono si riallineano dalla loro
    // tabella subito dopo, così lo screening vede sempre la stessa fotografia.
    const pulite = direttrici.map((d) => ({ nome: d.nome.trim() })).filter((d) => d.nome);
    await pool.query(
      `UPDATE public.spazi SET direttrici_ente_strutturate = $1 WHERE nome_schema = $2`,
      [JSON.stringify(pulite), nomeSchema]
    );
    await sincronizzaDirettriciDaProdotti(nomeSchema);
    return { success: true };
  } catch (error: any) {
    console.error('[aggiornaDirettriciEnteAction] Errore:', error);
    return { success: false, error: `Impossibile salvare: ${error.message || error}` };
  }
}

export interface RispostaScreening {
  domandaId: string;
  risposta: boolean | null;
  note: string | null;
}

export interface StatoScreeningAzienda {
  esiste: boolean;
  /** Fatti estratti dalla visura (null se lo screening e' anteriore alla 0.109.89). */
  visuraFatti: FattiVisura | null;
  visuraImpronta: string | null;
  sezioni: SezioneChecklist[];
  risposte: RispostaScreening[];
  generatoIl: string | null;
  nomeFileVisura: string | null;
  quadro: QuadroDirettrici | null;
  relazioneTesto: string | null;
  /** AUTOMATICA = prima elaborazione al salvataggio dei parametri dell'ente. */
  origine: 'AUTOMATICA' | 'MANUALE' | null;
  /** Identificativi dell'ente (matricola, posizioni…) salvati per l'azienda. */
  identificativiEnte: IdentificativoEnte[];
}

export async function ottieniScreeningAzienda(
  nomeSchema: string,
  aziendaId: number
): Promise<{ success: boolean; stato: StatoScreeningAzienda; error?: string }> {
  const vuoto: StatoScreeningAzienda = {
    esiste: false,
    visuraFatti: null,
    visuraImpronta: null,
    sezioni: [],
    risposte: [],
    generatoIl: null,
    nomeFileVisura: null,
    quadro: null,
    relazioneTesto: null,
    origine: null,
    identificativiEnte: [],
  };
  try {
    await richiediAccessoAzienda(nomeSchema, aziendaId);
    if (!validaSchema(nomeSchema))
      return { success: false, stato: vuoto, error: 'Nome schema non valido.' };
    await assicuraTabelleScreeningAzienda(nomeSchema);

    const screeningRis = await pool.query(
      `SELECT sezioni, nome_file_visura, generato_il, relazione_testo, visura_fatti, visura_impronta, origine FROM "${nomeSchema}".azienda_screening WHERE azienda_id = $1`,
      [aziendaId]
    );
    const identificativiEnte = await leggiIdentificativiEnte(nomeSchema, aziendaId).catch(
      () => [] as IdentificativoEnte[]
    );
    if (screeningRis.rows.length === 0)
      return { success: true, stato: { ...vuoto, identificativiEnte } };

    const sezioni: SezioneChecklist[] = screeningRis.rows[0].sezioni;
    const risposteRis = await pool.query(
      `SELECT domanda_id, risposta, note FROM "${nomeSchema}".azienda_screening_risposte WHERE azienda_id = $1`,
      [aziendaId]
    );
    const risposte: RispostaScreening[] = risposteRis.rows.map((r) => ({
      domandaId: r.domanda_id,
      risposta: r.risposta,
      note: r.note,
    }));

    const mappaRisposte = new Map(risposte.map((r) => [r.domandaId, r]));
    const tutteRisposte = sezioni.every((sez) =>
      sez.domande.every((d) => {
        const r = mappaRisposte.get(d.id);
        return r && r.risposta !== null;
      })
    );
    let quadro: QuadroDirettrici | null = null;
    if (tutteRisposte && sezioni.some((s) => s.domande.length > 0)) {
      const mappaPerCalcolo: Record<string, { domandaId: string; risposta: boolean | null }> = {};
      for (const sez of sezioni) {
        for (const d of sez.domande) {
          mappaPerCalcolo[d.id] = {
            domandaId: d.id,
            risposta: mappaRisposte.get(d.id)?.risposta ?? null,
          };
        }
      }
      const direttriciRis = await ottieniDirettriciEnte(nomeSchema);
      quadro = calcolaQuadroDirettrici(
        sezioni,
        direttriciRis.success ? direttriciRis.direttrici : [],
        mappaPerCalcolo
      );
    }

    return {
      success: true,
      stato: {
        esiste: true,
        visuraFatti: screeningRis.rows[0].visura_fatti
          ? normalizzaFattiVisura(screeningRis.rows[0].visura_fatti)
          : null,
        visuraImpronta: screeningRis.rows[0].visura_impronta ?? null,
        sezioni,
        risposte,
        generatoIl: screeningRis.rows[0].generato_il,
        nomeFileVisura: screeningRis.rows[0].nome_file_visura,
        quadro,
        relazioneTesto: screeningRis.rows[0].relazione_testo,
        origine: screeningRis.rows[0].origine ?? null,
        identificativiEnte,
      },
    };
  } catch (error: any) {
    console.error('[ottieniScreeningAzienda] Errore:', error);
    return {
      success: false,
      stato: vuoto,
      error: `Impossibile caricare: ${error.message || error}`,
    };
  }
}

export interface RisultatoGenerazioneScreening {
  success: boolean;
  sezioni?: SezioneChecklist[];
  relazioneTesto?: string;
  error?: string;
}

const PESI_VALIDI: PesoDomanda[] = ['STRUTTURALE', 'RILEVANTE', 'DOCUMENTALE'];

export interface UltimoScreeningSpazio {
  aziendaId: number;
  ragioneSociale: string;
  partitaIva: string | null;
  codiceFiscale: string | null;
  generatoIl: string | null;
  relazioneTesto: string | null;
}

/**
 * Per la dashboard: l'ULTIMO report di Screening per ciascuna azienda. La
 * tabella azienda_screening tiene UNA riga per azienda (rigenerare fa UPDATE),
 * quindi qui esce sempre e solo l'ultimo — mai lo storico. Ordinati dal più
 * recente.
 */
export async function ottieniUltimiScreeningSpazio(
  nomeSchema: string
): Promise<{ success: boolean; screening: UltimoScreeningSpazio[]; error?: string }> {
  try {
    const contesto = await richiediAccessoSchema(nomeSchema);
    if (!validaSchema(nomeSchema)) {
      return { success: false, screening: [], error: 'Nome schema non valido.' };
    }
    await assicuraTabelleScreeningAzienda(nomeSchema);
    const r = await pool.query(
      `SELECT s.azienda_id, a.ragione_sociale, a.partita_iva, a.codice_fiscale,
              s.generato_il, s.relazione_testo
         FROM "${nomeSchema}".azienda_screening s
         JOIN "${nomeSchema}".aziende a ON a.id = s.azienda_id
        ORDER BY s.generato_il DESC NULLS LAST`
    );
    // Gli Operatori vedono solo le aziende assegnate.
    const righe =
      contesto.modalita === 'OPERATORE'
        ? r.rows.filter((x) => contesto.aziendeConsentite?.includes(Number(x.azienda_id)))
        : r.rows;
    return {
      success: true,
      screening: righe.map((x) => ({
        aziendaId: x.azienda_id,
        ragioneSociale: x.ragione_sociale,
        partitaIva: x.partita_iva ?? null,
        codiceFiscale: x.codice_fiscale ?? null,
        generatoIl: x.generato_il ? new Date(x.generato_il).toISOString() : null,
        relazioneTesto: x.relazione_testo ?? null,
      })),
    };
  } catch (error: any) {
    console.error('[ottieniUltimiScreeningSpazio] Errore:', error);
    return {
      success: false,
      screening: [],
      error: `Impossibile caricare: ${error.message || error}`,
    };
  }
}

/**
 * Riscontri normativi DETERMINISTICI per un'azienda: individua articoli e
 * soglie «movimentati» dai dati reali (bilancio XBRL, posizione ente, certificazione dei debiti).
 * Ricalcolato al volo dai dati correnti — nessuna inferenza dell'AI, nessuno
 * stato memorizzato: sempre coerente con i dati del momento. La logica di
 * confronto vive nella funzione pura calcolaRiscontri (src/lib/normativa).
 */
export async function calcolaRiscontriNormativiAzienda(
  nomeSchema: string,
  aziendaId: number
): Promise<{ success: boolean; riscontri: Riscontri | null; error?: string }> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) {
      return { success: false, riscontri: null, error: 'Nome schema non valido.' };
    }
    const [storicoRis, debitiRis, veraRis, categorieRis] = await Promise.all([
      ottieniStoricoXbrlAzienda(nomeSchema, aziendaId),
      ottieniDebitiEnte(nomeSchema, aziendaId),
      ottieniDebitiVera(nomeSchema, aziendaId),
      ottieniCategorieTipoDebito(nomeSchema),
    ]);

    // Bilancio: il piu recente disponibile.
    let bilancio: BilancioRiscontri | null = null;
    if (storicoRis.success && storicoRis.storico.length > 0) {
      const recente = [...storicoRis.storico].sort(
        (a, b) => (b.annoBilancio ?? 0) - (a.annoBilancio ?? 0)
      )[0];
      const d = recente.datiFinanziari;
      const violati = [...recente.indici, ...recente.altriIndici]
        .filter((i) => i.esito === 'VIOLATO')
        .map((i) => i.nome);
      bilancio = {
        anno: recente.annoBilancio,
        totaleAttivo: d.totaleAttivo,
        ricaviVendite: d.ricaviVendite,
        valoreProduzione: d.valoreProduzione,
        totaleDebiti: d.totaleDebiti,
        debitiTributari: d.debitiTributari,
        debitiPrevidenziali: d.debitiPrevidenziali,
        ebitda: d.ebitda,
        patrimonioNetto: d.patrimonioNetto,
        utileEsercizio: d.utileEsercizio,
        indiciViolati: violati,
        severity: recente.severity,
      };
    }

    // Esposizione ente: somma dei saldi delle sole categorie che contribuiscono.
    let esposizioneEnte: number | null = null;
    if (debitiRis.success && debitiRis.righe.length > 0) {
      const noContrib = new Set(
        (categorieRis.success ? categorieRis.categorie : [])
          .filter((c) => c.contribuisce === false)
          .map((c) => c.codice)
      );
      esposizioneEnte = debitiRis.righe
        .filter((r) => !noContrib.has(r.tipo))
        .reduce((acc, r) => acc + saldoRigaDebitoEnte(r), 0);
    }

    // Esposizione della certificazione dei debiti: contabilizzato + da_contabilizzare (esclude potenziale).
    //
    // La stessa obbligazione può comparire due volte nel file — «F24 non
    // presentato» e «Denunce non trasmesse», stesso periodo e stesso importo —
    // e sommarle entrambe dichiarerebbe un debito che non esiste (vedi
    // `duplicatiVera.ts`). Si sconta la riga denunce: la cifra resta quella del
    // F24, che è la riga che entra nella base della soglia INPS.
    let esposizioneVera: number | null = null;
    if (veraRis.success && veraRis.righe.length > 0) {
      const doppie = insiemeEsclusi(denunceDuplicateVera(veraRis.righe));
      esposizioneVera = veraRis.righe
        .filter((_, i) => !doppie.has(i))
        .filter((r) => r.trattamento === 'contabilizzato' || r.trattamento === 'da_contabilizzare')
        .reduce((acc, r) => acc + r.importo, 0);
    }

    // Tutti i bilanci caricati, non solo l'ultimo: l'impresa minore si
    // misura sui tre esercizi.
    const dimensioniPerAnno =
      storicoRis.success && storicoRis.storico.length > 0
        ? storicoRis.storico.map((x) => ({
            anno: x.annoBilancio,
            totaleAttivo: x.datiFinanziari.totaleAttivo,
            ricavi:
              x.datiFinanziari.ricaviVendite > 0
                ? x.datiFinanziari.ricaviVendite
                : x.datiFinanziari.valoreProduzione,
          }))
        : [];
    const riscontri = calcolaRiscontri({
      bilancio,
      esposizioneEnte,
      esposizioneVera,
      dimensioniPerAnno,
    });
    return { success: true, riscontri };
  } catch (error: any) {
    console.error('[calcolaRiscontriNormativiAzienda] Errore:', error);
    return {
      success: false,
      riscontri: null,
      error: `Impossibile calcolare i riscontri: ${error.message || error}`,
    };
  }
}

export async function generaScreeningAziendaAction(
  nomeSchema: string,
  aziendaId: number,
  visuraUrl: string,
  nomeFileVisura: string,
  istruzioniOperatore?: string,
  /** AUTOMATICA quando parte dal salvataggio dei parametri dell'ente. */
  origine: 'AUTOMATICA' | 'MANUALE' = 'MANUALE',
  /** L'operatore ha scelto di procedere senza bilancio XBRL (0.248.0). */
  procediSenzaBilancio = false
): Promise<RisultatoGenerazioneScreening> {
  // Verifica fuori dal try: il `finally` sotto elimina il blob `visuraUrl`
  // e non deve mai girare per un chiamante non autorizzato.
  let contesto: ContestoAccessoSpazio | null = null;
  try {
    contesto = await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    verificaFileDelloSpazio(contesto, visuraUrl);
  } catch (error) {
    return { success: false, error: messaggioErrore(error, 'Operazione non autorizzata.') };
  }
  if (!contesto) return { success: false, error: 'Operazione non autorizzata.' };
  let generazioneRiuscita = false;
  try {
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic) {
      return {
        success: false,
        error: messaggioChiaveAiMancante(),
      };
    }
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };

    // IL VINCOLO È IL DATO CONTABILE (0.248.0).
    //
    // La valutazione completa dell'ente non parte senza una base contabile: la
    // contabile nuova porta il bilancio alla Data verifica, e senza quel dato
    // l'analisi confronterebbe un'altra fotografia. Il vincolo però non è più
    // stretto di così: chi ha i bilanci in archivio non resta fermo. La
    // condizione è la presenza della contabile — almeno un bilancio XBRL,
    // oppure la dichiarazione esplicita dell'operatore di procedere senza
    // (l'assenza resta scritta nella relazione). La prima elaborazione
    // automatica non ha vincoli: avviene nel triage, senza un operatore davanti.
    if (contesto.tipoSpazio === 'ENTE' && origine === 'MANUALE') {
      const xbrl = await ottieniStoricoXbrlAzienda(nomeSchema, aziendaId).catch(() => null);
      const anniContabile = xbrl?.success
        ? xbrl.storico.filter((b) => b.annoBilancio !== null).length
        : 0;
      const condizioni = puoValutareCompleta({
        tipoSpazio: 'ENTE',
        origine: 'MANUALE',
        anniContabile,
        senzaBilancio: procediSenzaBilancio,
      });
      if (!condizioni.puo) {
        return { success: false, error: condizioni.motivo ?? 'Valutazione non avviabile.' };
      }
    }

    // VINCOLO: nessuna elaborazione senza almeno un parametro dell'ente.
    // Da quel momento l'azienda si riconosce con i riferimenti interni
    // dell'ente (matricola, posizioni…) e non più con quelli camerali; uno
    // screening generato prima li perde, e ritrovare i documenti
    // dell'azienda diventa una ricerca ogni volta. Prima il vincolo stava
    // solo nell'interfaccia, e il triage lo scavalcava.
    const identificativi = await leggiIdentificativiEnte(nomeSchema, aziendaId);
    if (identificativi.length === 0) {
      return {
        success: false,
        error:
          'Prima dello screening salva almeno un parametro dell’ente per questa azienda (Posizione Ente › Anagrafica Ente: matricola, posizione…). La visura resta disponibile: al salvataggio la prima elaborazione parte da sola.',
      };
    }

    // Il file è già su Vercel Blob (caricato direttamente dal browser,
    // vedi il Route Handler blob-upload) — questa funzione lo scarica da
    // lì per convertirlo in base64. Il corpo di QUESTA chiamata contiene
    // solo l'URL, pochi byte: il limite di 4,5MB di Vercel per il corpo
    // di una funzione (non aggirabile da configurazione, vedi la stessa
    // correzione già fatta per Simulazione Ricevente) non si applica più
    // qui. Lo store è privato — un fetch() diretto sull'URL fallirebbe
    // (richiede autenticazione), serve get() del SDK, che autentica da
    // sola con le credenziali OIDC già presenti sull'istanza.
    const risultatoGet = await get(visuraUrl, { access: 'private' });
    if (!risultatoGet || risultatoGet.statusCode !== 200) {
      return { success: false, error: 'Impossibile scaricare la visura dallo storage.' };
    }
    const buffer = Buffer.from(await new Response(risultatoGet.stream).arrayBuffer());
    const visuraBase64 = buffer.toString('base64');
    const visuraImpronta = createHash('sha256').update(buffer).digest('hex');

    const intestazione = Buffer.from(visuraBase64.slice(0, 20), 'base64').toString('latin1');
    if (!intestazione.startsWith('%PDF-')) {
      return { success: false, error: 'Il fascicolo storico deve essere un PDF valido.' };
    }

    await assicuraTabelleScreeningAzienda(nomeSchema);

    const [direttriciRis, storicoRis, debitiRis, veraRis, categorieRis] = await Promise.all([
      ottieniDirettriciEnte(nomeSchema),
      ottieniStoricoXbrlAzienda(nomeSchema, aziendaId),
      ottieniDebitiEnte(nomeSchema, aziendaId),
      ottieniDebitiVera(nomeSchema, aziendaId),
      ottieniCategorieTipoDebito(nomeSchema),
    ]);

    const direttriciTutte = direttriciRis.direttrici;
    if (!direttriciTutte || direttriciTutte.length === 0) {
      return {
        success: false,
        error:
          'Le direttrici di questo ente non sono ancora impostate — vai su Parametri di Spazio prima di generare uno screening.',
      };
    }
    // Nessun limite artificiale: lo screening copre TUTTE le direttrici e i
    // prodotti che l'ente ha configurato. L'ampiezza del questionario è
    // governata direttamente da quell'elenco (editor Direttrici Ente), non da
    // parametri numerici separati — con la generazione per-sezione non c'è più
    // rischio di troncamento, quindi non serve limitare.
    const direttrici = direttriciTutte;

    const blocchiContesto: string[] = [];
    // Riferimenti INTERNI dell'ente: con questi l'azienda si ritrova negli
    // archivi dell'ente. La relazione li cita come identificativi.
    blocchiContesto.push(
      `Identificativi dell'azienda presso l'ente (usali per riferirti all'azienda insieme alla denominazione; non sono dati camerali): ${testoIdentificativi(identificativi)}.`
    );
    if (storicoRis.success && storicoRis.storico.length > 0) {
      const ordinatoDesc = [...storicoRis.storico].sort(
        (a, b) => (b.annoBilancio || 0) - (a.annoBilancio || 0)
      );
      const ultimo = ordinatoDesc[0];
      const precedente = ordinatoDesc[1];
      const d = ultimo.datiFinanziari;
      const formatta = (n: number) => `€ ${n.toLocaleString('it-IT')}`;
      // I FATTI al posto dell'etichetta di colore. Prima qui si passava
      // "Severità CCII: YELLOW", e l'AI se la portava dentro il testo della
      // relazione: un dato travestito da parola, per giunta in inglese. La
      // sintesi visiva ora sta in testata; qui vanno solo i fatti.
      const nomiViolati = [...ultimo.indici, ...ultimo.altriIndici]
        .filter((i) => i.esito === 'VIOLATO')
        .map((i) => i.nome);

      // Prima solo 5 macro-aggregati su 22 campi già disponibili — il
      // resto del bilancio (immobilizzazioni, disponibilità liquide,
      // scomposizione dei debiti, ecc.) non arrivava mai all'AI. Ora
      // tutto quello che il parser XBRL ha già estratto.
      blocchiContesto.push(
        `Bilancio XBRL anno ${ultimo.annoBilancio ?? 'n/d'} — Conto economico: ricavi vendite ${formatta(d.ricaviVendite)}, valore produzione ${formatta(d.valoreProduzione)}, costi produzione ${formatta(d.costiProduzione)}, EBIT ${formatta(d.ebit)}, ammortamenti ${formatta(d.ammortamenti)}, EBITDA ${formatta(d.ebitda)}, oneri finanziari ${formatta(d.oneriFinanziari)}, utile/perdita d'esercizio ${formatta(d.utileEsercizio)}.`
      );
      blocchiContesto.push(
        `Stato patrimoniale — Attivo: totale attivo ${formatta(d.totaleAttivo)}, immobilizzazioni ${formatta(d.immobilizzazioni)}, attivo circolante ${formatta(d.attivoCircolante)}, disponibilità liquide ${formatta(d.disponibilitaLiquide)}, crediti verso clienti ${formatta(d.creditiClienti)}.`
      );
      blocchiContesto.push(
        `Stato patrimoniale — Passivo: patrimonio netto ${formatta(d.patrimonioNetto)}, totale debiti ${formatta(d.totaleDebiti)} (di cui verso banche ${formatta(d.debitiBanche)}, verso fornitori ${formatta(d.debitiFornitori)}, tributari ${formatta(d.debitiTributari)}, previdenziali ${formatta(d.debitiPrevidenziali)}), passivo corrente ${formatta(d.passivoCorrente)}. Indici CCII oltre soglia: ${nomiViolati.length === 0 ? 'nessuno' : `${nomiViolati.length} (${nomiViolati.join(', ')})`}.`
      );
      if (precedente) {
        const dp = precedente.datiFinanziari;
        blocchiContesto.push(
          `Confronto con l'esercizio precedente (${precedente.annoBilancio ?? 'n/d'}): ricavi ${formatta(dp.ricaviVendite)} → ${formatta(d.ricaviVendite)}, patrimonio netto ${formatta(dp.patrimonioNetto)} → ${formatta(d.patrimonioNetto)}, totale debiti ${formatta(dp.totaleDebiti)} → ${formatta(d.totaleDebiti)}, utile/perdita ${formatta(dp.utileEsercizio)} → ${formatta(d.utileEsercizio)}.`
        );
      }
      const indiciTesto = ultimo.indici
        .map(
          (i) =>
            `${i.nome}: ${i.valore} (${i.esito === 'VIOLATO' ? 'oltre la soglia di riferimento' : i.esito === 'OK' ? 'entro la soglia di riferimento' : 'non calcolabile'})`
        )
        .join('; ');
      if (indiciTesto)
        blocchiContesto.push(
          `Indici diagnostici di bilancio (strumenti operativi: il sistema degli indici dell’originario art. 13 CCII è abrogato e questi valori NON sono parametri normativi né prova di crisi): ${indiciTesto}.`
        );
    } else {
      blocchiContesto.push('Nessun bilancio XBRL ancora caricato per questa azienda.');
    }

    // La Situazione Debitoria dell'ente vive ad Azienda, non più a
    // Scenario — disponibile prima ancora che esista una proposta,
    // esattamente il momento in cui si genera lo Screening.
    if (debitiRis.success && debitiRis.righe.length > 0) {
      const etichetteTipoRis = await ottieniEtichetteTipoDebito(nomeSchema);
      const mappaEtichette = etichetteTipoRis.success
        ? Object.fromEntries(etichetteTipoRis.etichette.map((e) => [e.codice, e.etichetta]))
        : {};
      const riepilogoDebiti = raggruppaPerTipoDebito(debitiRis.righe, mappaEtichette);
      const formatta = (n: number) => `€ ${n.toLocaleString('it-IT')}`;
      const totaleLordo = riepilogoDebiti.reduce((acc, r) => acc + r.totale, 0);
      const totaleSaldo = riepilogoDebiti.reduce((acc, r) => acc + r.totaleSaldo, 0);
      const perTipoTesto = riepilogoDebiti
        .filter((r) => r.numeroRighe > 0)
        .map((r) => `${r.etichetta}: ${formatta(r.totaleSaldo)} (${r.numeroRighe} voci)`)
        .join('; ');
      blocchiContesto.push(
        totaleLordo === totaleSaldo
          ? `Situazione Debitoria dichiarata dall'ente: saldo € ${formatta(totaleSaldo)} su ${debitiRis.righe.length} voci — per tipo: ${perTipoTesto}.`
          : `Situazione Debitoria dichiarata dall'ente: saldo € ${formatta(totaleSaldo)} (lordo € ${formatta(totaleLordo)}, una quota risulta già versata) su ${debitiRis.righe.length} voci — per tipo: ${perTipoTesto}.`
      );
    } else {
      blocchiContesto.push(
        "Situazione Debitoria dell'ente non ancora inserita per questa azienda."
      );
    }

    // Verifica certo-per-certo (Certificazione dei debiti): confronto tra quanto
    // l'ente ha CONTABILIZZATO (Situazione Debitoria) e quanto risulta nel file
    // di verifica (certificazione dei debiti), per categoria. Il delta è il non contabilizzato che,
    // con la proposta, andrà contabilizzato — un dato chiave per la relazione.
    if (veraRis.success && veraRis.righe.length > 0) {
      const formatta = (n: number) => `€ ${n.toLocaleString('it-IT')}`;
      const etichettaCat = (cod: string) =>
        categorieRis.categorie.find((c) => c.codice === cod)?.etichetta || cod;
      const neutre = new Set(
        (categorieRis.success ? categorieRis.categorie : [])
          .filter((c) => !c.contribuisce)
          .map((c) => c.codice)
      );
      const codici = Array.from(
        new Set([
          ...(debitiRis.success ? debitiRis.righe.map((r) => r.tipo) : []),
          ...veraRis.righe.map((r) => r.categoria),
        ])
      );
      // Solo i trattamenti con importo noto (contabilizzato, da_contabilizzare)
      // alimentano gli importi; "potenziale" ha importo ignoto, "ignora" è escluso.
      // Un importo scritto due volte nel file (F24 e denunce dello stesso
      // periodo) è lo stesso debito: entra nelle somme una volta sola, così il
      // certo-per-certo e l'esposizione non raccontano due storie diverse.
      const duplicati = denunceDuplicateVera(veraRis.righe);
      const doppie = insiemeEsclusi(duplicati);
      const righeImporto = veraRis.righe
        .filter((_, i) => !doppie.has(i))
        .filter((r) => r.trattamento === 'contabilizzato' || r.trattamento === 'da_contabilizzare');
      const perCat = codici.map((cod) => {
        const contab = (debitiRis.success ? debitiRis.righe : [])
          .filter((r) => r.tipo === cod)
          .reduce((a, r) => a + r.importo, 0);
        const vera = righeImporto
          .filter((r) => r.categoria === cod)
          .reduce((a, r) => a + r.importo, 0);
        return { cod, contab, vera, delta: vera - contab, neutra: neutre.has(cod) };
      });
      const testoPerCat = perCat
        .map(
          (x) =>
            `${etichettaCat(x.cod)}${x.neutra ? ' (neutra)' : ''}: contabilizzato ${formatta(x.contab)}, certificazione dei debiti ${formatta(x.vera)}${x.neutra ? '' : `, delta ${formatta(x.delta)}`}`
        )
        .join('; ');
      const deltaTotale = perCat.filter((x) => !x.neutra).reduce((a, x) => a + x.delta, 0);
      // Senza Situazione Debitoria caricata il confronto «contabilizzato 0 vs
      // certificazione dei debiti …» non è un delta: è l'assenza di uno dei due termini. Allo
      // Screening è il caso normale (la Situazione Debitoria appartiene allo
      // scenario), e il PDF diceva che tutto il debito era «non contabilizzato».
      const contabCaricato = debitiRis.success && debitiRis.righe.length > 0;
      if (contabCaricato) {
        blocchiContesto.push(
          `Verifica certo-per-certo (Certificazione dei debiti, dal file di verifica dell'ente): ${testoPerCat}. Delta complessivo non contabilizzato: ${formatta(deltaTotale)} — è la quota che il file di verifica riporta oltre a quanto l'ente ha già contabilizzato, e che in presenza di proposta dovrà essere contabilizzata.`
        );
      } else {
        blocchiContesto.push(
          `Situazione Debitoria contabilizzata non ancora caricata: il confronto certo-per-certo con il file di verifica non è eseguibile in questa fase e si farà nello scenario. NON descrivere il debito come «non contabilizzato» per questo motivo.`
        );
      }

      // Esposizione totale verso l'ente = contabilizzato + da contabilizzare
      // (perimetro non neutro): il debito complessivo dell'azienda verso l'ente.
      const veraNonNeutra = righeImporto.filter((r) => !neutre.has(r.categoria));
      const espContab = veraNonNeutra
        .filter((r) => r.trattamento === 'contabilizzato')
        .reduce((a, r) => a + r.importo, 0);
      const espDaContab = veraNonNeutra
        .filter((r) => r.trattamento === 'da_contabilizzare')
        .reduce((a, r) => a + r.importo, 0);
      blocchiContesto.push(
        `Esposizione totale dell'azienda verso l'ente (dal file di verifica): ${formatta(espContab + espDaContab)} — comprensiva sia del già contabilizzato (${formatta(espContab)}) sia del da contabilizzare (${formatta(espDaContab)}). È il debito complessivo, non solo la quota già a ruolo.`
      );
      // L'ambiguità va dichiarata, non solo corretta: chi confronta questo
      // numero con la somma delle righe del file deve sapere qual è la
      // differenza e perché.
      if (duplicati.righe > 0) {
        blocchiContesto.push(
          `Attenzione, doppia scrittura nel file: ${duplicati.righe} ${
            duplicati.righe === 1 ? 'importo compare' : 'importi compaiono'
          } due volte — come «F24 non presentato» e come «Denunce non trasmesse», nello stesso periodo (${duplicati.periodi.join(', ')}) e per lo stesso importo (${formatta(duplicati.totale)}). È la stessa obbligazione descritta due volte: nell'esposizione è contata una volta sola. Non presentarla come debito aggiuntivo.`
        );
      }

      // Da contabilizzare (trattamento da_contabilizzare), per stato di lavorazione.
      const nonContab = righeImporto.filter((r) => r.trattamento === 'da_contabilizzare');
      if (nonContab.length > 0) {
        const perDicitura = Array.from(
          nonContab.reduce((m, r) => {
            const k = r.stato || 'senza stato';
            m.set(k, (m.get(k) || 0) + r.importo);
            return m;
          }, new Map<string, number>())
        )
          .map(([dicitura, tot]) => `${dicitura}: ${formatta(tot)}`)
          .join('; ');
        const totNonContab = nonContab.reduce((a, r) => a + r.importo, 0);
        blocchiContesto.push(
          `Debiti non ancora contabilizzati secondo la certificazione dei debiti (certi ma non ancora esigibili, da lavorare per renderli tali): totale ${formatta(totNonContab)}, per stato di lavorazione: ${perDicitura}.`
        );
      }

      // Potenziali a importo ignoto (trattamento potenziale): natura presente
      // ma importo non ancora quantificato (es. Denunce non trasmesse).
      const potenziali = veraRis.righe.filter((r) => r.trattamento === 'potenziale');
      if (potenziali.length > 0) {
        const perNatura = Array.from(
          potenziali.reduce((m, r) => {
            m.set(r.voce, (m.get(r.voce) || 0) + 1);
            return m;
          }, new Map<string, number>())
        )
          .map(([natura, n]) => `${natura} (${n})`)
          .join('; ');
        blocchiContesto.push(
          `Posizioni potenziali a importo IGNOTO secondo la certificazione dei debiti (natura presente ma importo non ancora quantificato — possibili passività future da monitorare): ${perNatura}. Vanno segnalate esplicitamente come rischio non ancora quantificabile.`
        );
      }
    }

    const contestoTesto = blocchiContesto.join('\n');
    // Istruzioni libere dell'operatore per questo singolo lancio (usa-e-getta).
    const istruzioniBlocco = bloccoIstruzioniOperatore(istruzioniOperatore);

    // Regola di polarità condivisa da ogni sezione — l'invariante che tiene
    // il punteggio coerente: "Sì" sempre favorevole all'azienda.
    const REGOLA_POLARITA = `REGOLA VINCOLANTE SULLA FORMULAZIONE — nessuna eccezione: ogni domanda deve essere scritta in modo che "Sì" sia SEMPRE la risposta favorevole all'azienda, e "No" SEMPRE quella sfavorevole.
- SBAGLIATO (Sì = cattiva notizia): "Risultano versamenti scaduti negli ultimi 12 mesi?"
- CORRETTO (Sì = buona notizia, stessa domanda capovolta): "La posizione è priva di versamenti scaduti negli ultimi 12 mesi?"
Prima di scrivere ciascuna domanda, chiediti: "se rispondo Sì, è una buona notizia per l'azienda?" Se no, riformulala al negativo.`;

    /**
     * Genera UNA sezione (le domande di UNA direttrice) con una chiamata
     * dedicata e output piccolo: così il troncamento è strutturalmente
     * impossibile, qualunque sia il numero totale di direttrici/domande.
     * Non invia il PDF (le domande sono ancorate a direttrici/prodotti e ai
     * dati finanziari già estratti, non alla visura): chiamate leggere,
     * veloci, parallelizzabili senza far esplodere banda e token.
     */
    const generaSezione = async (
      d: { nome: string; prodotti: string[] },
      numero: number,
      signal: AbortSignal
    ): Promise<SezioneChecklist | null> => {
      // Tetto di domande PER QUESTA sezione derivato dai suoi prodotti (1-2 a
      // testa), con un massimo di sicurezza per tenere ogni chiamata piccola.
      const perSezioneMax = Math.min(12, Math.max(2, d.prodotti.length * 2));
      const prompt = `Sei un assistente che aiuta un ente creditore a costruire la sezione di un questionario di screening per un'azienda, PRIMA che arrivi una proposta di composizione negoziata della crisi. La sezione riguarda UNA sola direttrice dell'ente.

DIRETTRICE: "${d.nome}"
PRODOTTI/PROCEDURE concreti a cui ancorare le domande (mai una domanda generica sulla direttrice nel suo complesso, sempre su uno di questi):
${d.prodotti.map((p) => `- ${p}`).join('\n')}

DATI GIÀ RACCOLTI SULL'AZIENDA:
${contestoTesto}

Genera da 1 a 2 domande per prodotto, MA non più di ${perSezioneMax} domande in tutto per questa sezione. Ogni domanda deve essere qualcosa che un funzionario dell'ente può verificare nei PROPRI sistemi interni per QUESTA azienda specifica — mai un giudizio generico sull'azienda che richiederebbe un'interazione diretta con essa (evita governance, competenza del management, clima interno).

${REGOLA_POLARITA}${istruzioniBlocco}

Rispondi SOLO con JSON valido, nessun testo prima o dopo, in questo formato esatto:
{ "domande": [ { "domanda": "Testo della domanda", "peso": "RILEVANTE" } ] }
Peso ammesso: STRUTTURALE, RILEVANTE o DOCUMENTALE.`;

      const resp = await anthropic.messages.create(
        {
          model: 'claude-sonnet-5',
          // Ampiamente sufficiente per una singola sezione (poche domande):
          // il modello termina molto prima, il troncamento non si verifica.
          max_tokens: 2000,
          thinking: { type: 'disabled' },
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
        },
        { signal }
      );

      const raw = resp.content
        .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('\n');

      const domandeGrezze = estraiDomandeDaJson(raw);
      const domande = domandeGrezze
        .slice(0, perSezioneMax)
        .map((x, k) => ({
          id: `${numero}.${k + 1}`,
          domanda: String(x.domanda || '').trim(),
          peso: (PESI_VALIDI.includes(x.peso as PesoDomanda)
            ? (x.peso as PesoDomanda)
            : 'RILEVANTE') as PesoDomanda,
          aCuraDi: 'esperto' as const,
        }))
        .filter((q) => q.domanda.length > 0);

      if (domande.length === 0) return null;
      return { numero: String(numero), titolo: d.nome, domande };
    };

    // Carenza di bilancio: l'analisi si può lanciare comunque (flag lato UI),
    // ma la relazione deve ACQUISIRE ed EVIDENZIARE, contestualizzandola,
    // l'assenza del bilancio — non fingere numeri che non ci sono.
    const senzaBilancio = !(storicoRis.success && storicoRis.storico.length > 0);
    const avvisoCarenzaBilancio = senzaBilancio
      ? `

ATTENZIONE — BILANCIO XBRL ASSENTE: per questa azienda non è stato caricato alcun bilancio XBRL. Devi:
- Aprire la relazione con un avviso esplicito che il bilancio non è disponibile e che l'analisi è quindi PRELIMINARE e PARZIALE, condotta sui soli dati a disposizione (fascicolo storico, Situazione Debitoria, Certificazione dei debiti).
- Nel paragrafo 2 (posizione economico-patrimoniale) NON inventare numeri: dichiara che non è valutabile dai dati di bilancio in assenza dello stesso, e ricava solo ciò che è deducibile dal fascicolo storico.
- Nel paragrafo 4 (scenario liquidatorio) segnala che l'ancoraggio quantitativo non è possibile senza bilancio e va rifatto appena disponibile.
- Nel paragrafo 6 mettere in cima, tra ciò che manca, il caricamento del bilancio XBRL come priorità.
Contestualizza sempre l'assenza: cosa se ne può dire lo stesso e cosa resta sospeso finché il bilancio non arriva.`
      : '';

    const promptRelazione = `Sei un assistente che scrive una relazione di analisi preliminare per un ente creditore, PRIMA che arrivi una proposta di composizione negoziata della crisi — una fotografia di partenza basata sul bilancio XBRL (se disponibile), sul fascicolo storico allegato, e sulla Situazione Debitoria già dichiarata dall'ente.

DATI GIÀ RACCOLTI:
${contestoTesto}
${avvisoCarenzaBilancio}

Scrivi una relazione con questi paragrafi, in prosa, non elenchi puntati:
1. Identikit dell'impresa (dal fascicolo storico: anagrafica, oggetto, storia, stato, organi).
2. Posizione economico-patrimoniale (dal bilancio): sintesi di conto economico e stato patrimoniale, indici essenziali.
3. Struttura del debito: quello che emerge dal bilancio, quello che l'ente stesso ha già dichiarato di avere a credito (Situazione Debitoria contabilizzata) e, se presente, la Verifica certo-per-certo contro la Certificazione dei debiti — commenta esplicitamente il delta per categoria (Debito, AVA), cioè il non contabilizzato che emerge dal file di verifica e che con la proposta andrà contabilizzato; segnala se i quadri sono coerenti o se qualcosa non torna.
4. Scenario liquidatorio di base — l'ancoraggio del test di convenienza (art. 63/88 CCII): cosa otterrebbe l'ente in una liquidazione, a spanne, dai soli dati di bilancio.
5. Eventuali segnali di incoerenza da segnalare (es. continuità aziendale dichiarata in tensione con i numeri, se presente).
6. Cosa manca e va aggiornato prima di poter valutare la proposta — il ponte esplicito verso i dati correnti che arriveranno con la proposta stessa.

Non usare MAI etichette di colore (verde, giallo, rosso, GREEN, YELLOW, RED) né semafori a parole: la sintesi visiva è mostrata a parte, in testata alla relazione. Qui si scrivono i fatti e il loro significato.
Non dare un giudizio legale definitivo — è una base istruttoria per chi dovrà poi leggere la proposta, non un responso.${istruzioniBlocco}`;

    const bloccoDocumento = {
      type: 'document' as const,
      source: {
        type: 'base64' as const,
        media_type: 'application/pdf' as const,
        data: visuraBase64,
      },
      title: nomeFileVisura,
      cache_control: { type: 'ephemeral' as const },
    };

    // AbortController con scadenza esplicita: se le chiamate non rientrano nel
    // budget, si abortisce e si restituisce un errore leggibile invece di
    // lasciare che Vercel uccida la funzione (spinner infinito lato UI).
    const controller = new AbortController();
    const timerScadenza = setTimeout(() => controller.abort(), SCADENZA_GENERAZIONE_MS);

    // Tutto in parallelo: una sezione per direttrice + la relazione. Ogni
    // sezione è indipendente e piccola; allSettled garantisce che il
    // fallimento di una NON butti via le altre — si salva quello che c'è.
    let esitiSezioni: PromiseSettledResult<SezioneChecklist | null>[];
    let esitoRelazione: PromiseSettledResult<Anthropic.Messages.Message>;
    let esitoFatti: PromiseSettledResult<Anthropic.Messages.Message>;
    let visuraFatti: FattiVisura | null = null;
    try {
      // PRIMA i fatti della visura (chiamata breve, JSON chiuso): cosi' la
      // relazione li riceve come DATI e ogni generazione parte dagli stessi
      // fatti, invece di rileggere la visura e coglierne ogni volta di diversi.
      esitoFatti = (
        await Promise.allSettled([
          anthropic.messages.create(
            {
              model: 'claude-sonnet-5',
              max_tokens: 2500,
              thinking: { type: 'disabled' },
              messages: [
                {
                  role: 'user',
                  content: [bloccoDocumento, { type: 'text', text: PROMPT_ESTRAZIONE_VISURA }],
                },
              ],
            },
            { signal: controller.signal }
          ),
        ])
      )[0];
      if (esitoFatti.status === 'fulfilled') {
        const json = estraiJson(
          esitoFatti.value.content
            .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
            .map((b) => b.text)
            .join('\n')
        );
        if (json) visuraFatti = normalizzaFattiVisura(json);
      }
      const blocchoFattiPerPrompt = visuraFatti
        ? `\n\nFATTI GIÀ ESTRATTI DALLA VISURA (usa QUESTI, come dati; la visura allegata serve solo per i dettagli non riportati qui):\n${fattiVisuraPerPrompt(visuraFatti)}\n`
        : '';

      const [sezRis, relRis] = await Promise.all([
        Promise.allSettled(direttrici.map((d, i) => generaSezione(d, i + 1, controller.signal))),
        Promise.allSettled([
          anthropic.messages.create(
            {
              model: 'claude-sonnet-5',
              // La relazione è l'unico output libero e lungo: tetto ampio, ma
              // fisso — non serve un parametro utente (il questionario, ora
              // spezzato per sezione, non ha più alcun limite da regolare).
              max_tokens: 8000,
              thinking: { type: 'disabled' },
              messages: [
                {
                  role: 'user',
                  content: [
                    bloccoDocumento,
                    {
                      type: 'text',
                      text:
                        promptRelazione +
                        blocchoFattiPerPrompt +
                        perimetroPerPrompt('SCREENING') +
                        istruzioniLessicoPerPrompt(),
                    },
                  ],
                },
              ],
            },
            { signal: controller.signal }
          ),
        ]),
      ]);
      esitiSezioni = sezRis;
      esitoRelazione = relRis[0];
    } finally {
      clearTimeout(timerScadenza);
    }

    // Assembla le sezioni riuscite, in ordine di direttrice.
    const sezioni: SezioneChecklist[] = [];
    let sezioniFallite = 0;
    for (const esito of esitiSezioni) {
      if (esito.status === 'fulfilled' && esito.value) sezioni.push(esito.value);
      else sezioniFallite += 1;
    }

    if (sezioni.length === 0) {
      const scaduto = controller.signal.aborted;
      return {
        success: false,
        error: scaduto
          ? 'La generazione ha superato il tempo massimo disponibile — riprova.'
          : "L'assistente non è riuscito a generare il questionario — riprova tra poco.",
      };
    }

    // La relazione è secondaria: se fallita/scaduta, si salva comunque il
    // questionario con una nota al posto della relazione.
    const corpoRelazione =
      esitoRelazione.status === 'fulfilled'
        ? esitoRelazione.value.content
            .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
            .map((b) => b.text)
            .join('\n')
        : 'Relazione di inquadramento non disponibile (la generazione non è riuscita a completarla in tempo). Puoi rigenerare lo screening per riprovare.';
    // Avviso deterministico in testa quando l'analisi è stata lanciata senza
    // bilancio: garantito anche se il modello non lo ripetesse.
    // Fatti della visura: se l'estrazione e' fallita, visuraFatti e' null (mai
    // un oggetto vuoto spacciato per «nessun fatto»).
    // Avvisi deterministici in testa: garantiti anche se il modello tacesse.
    const avvisiVisura = visuraFatti
      ? avvisiDaFattiVisura(visuraFatti, new Date().toISOString().slice(0, 10))
      : [];
    const testaAvvisiVisura =
      avvisiVisura.length > 0
        ? `AVVISI DALLA VISURA (rilevati dalla piattaforma, non accertati)\n${avvisiVisura.map((a) => `- ${a.testo}`).join('\n')}\n\n`
        : '';

    const relazioneTesto = senzaBilancio
      ? `⚠️ ANALISI PRELIMINARE — BILANCIO XBRL ASSENTE\nQuesta relazione è stata generata senza bilancio XBRL: è quindi parziale e basata sui soli dati disponibili (fascicolo storico, Situazione Debitoria, Certificazione dei debiti). Caricare il bilancio e rigenerare per l'inquadramento economico-patrimoniale completo.\n\n${corpoRelazione}`
      : corpoRelazione;
    // Passata correttiva del revisore: i rilievi bloccanti tornano al modello
    // per una riscrittura mirata; cio' che resta viene riportato nel PDF.
    let relazioneCorretta = relazioneTesto;
    if (anthropic && relazioneTesto.trim()) {
      const esitoCorr = await correggiConRevisore(
        anthropic,
        relazioneTesto,
        'RELAZIONE_SCREENING',
        {
          signal: controller.signal,
        }
      );
      relazioneCorretta = notaCorrezione(esitoCorr) + esitoCorr.testo;
    }
    const relazioneConAvvisi = testaAvvisiVisura + relazioneCorretta;

    await pool.query(
      `INSERT INTO "${nomeSchema}".azienda_screening (azienda_id, direttrici_usate, sezioni, relazione_testo, nome_file_visura, visura_fatti, visura_impronta, generato_il, origine)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now(), $8)
       ON CONFLICT (azienda_id) DO UPDATE SET direttrici_usate = $2, sezioni = $3, relazione_testo = $4, nome_file_visura = $5, visura_fatti = $6, visura_impronta = $7, generato_il = now(), origine = $8`,
      [
        aziendaId,
        JSON.stringify(direttrici),
        JSON.stringify(sezioni),
        relazioneConAvvisi,
        nomeFileVisura,
        visuraFatti ? JSON.stringify(visuraFatti) : null,
        visuraImpronta,
        origine,
      ]
    );
    // Storico: ogni generazione resta, con versione della piattaforma e
    // impronta della visura. Tre PDF prodotti da tre versioni diverse non sono
    // piu' «versioni parallele» indistinguibili (rilievo di Libra).
    await pool.query(
      `INSERT INTO "${nomeSchema}".azienda_screening_storico
         (azienda_id, relazione_testo, sezioni, nome_file_visura, visura_impronta, visura_fatti, app_version)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        aziendaId,
        relazioneConAvvisi,
        JSON.stringify(sezioni),
        nomeFileVisura,
        visuraImpronta,
        visuraFatti ? JSON.stringify(visuraFatti) : null,
        APP_VERSION,
      ]
    );
    // Documento di origine nel fascicolo di evidenza.
    await registraDocumentoOrigineAction(nomeSchema, aziendaId, 'VISURA', {
      nomeFile: nomeFileVisura,
      dimensione: buffer.length,
      impronta: visuraImpronta,
    });
    await pool.query(
      `DELETE FROM "${nomeSchema}".azienda_screening_risposte WHERE azienda_id = $1`,
      [aziendaId]
    );

    if (sezioniFallite > 0) {
      console.warn(
        `[generaScreeningAziendaAction] ${sezioniFallite}/${direttrici.length} sezioni non generate (le altre salvate).`
      );
    }

    generazioneRiuscita = true;
    return { success: true, sezioni, relazioneTesto };
  } catch (error: any) {
    console.error('[generaScreeningAziendaAction] Errore:', error);
    return {
      success: false,
      error:
        erroreServizioEsterno(error, 'AI') ??
        `Impossibile generare lo screening: ${error.message || error}`,
    };
  } finally {
    // I documenti non si conservano: il file su Blob non deve restare lì.
    //
    // MA la visura TRATTENUTA dal triage fa eccezione se la generazione è
    // FALLITA. L'eliminazione stava in questo `finally` senza distinguere
    // l'esito: bastava una generazione non riuscita — crediti esauriti, AI
    // non raggiungibile — perché la visura appena fornita venisse distrutta
    // lo stesso, e la si dovesse ricaricare a mano. Cioè proprio nel caso in
    // cui la conservazione serviva.
    //
    // La regola corretta: si distrugge quando il documento ha finito il suo
    // lavoro, non quando il lavoro è stato tentato.
    const eraTrattenuta = await visuraEraTrattenuta(nomeSchema, aziendaId, visuraUrl);
    if (deveEliminareVisura(generazioneRiuscita, eraTrattenuta)) {
      try {
        await del(visuraUrl);
        // Insieme al file si azzera il riferimento: un puntatore a un file
        // eliminato è peggio di nessun puntatore, perché la schermata direbbe
        // "visura disponibile" e la generazione fallirebbe.
        const { dimenticaVisuraTriageAction } = await import('@/app/actions/visuraTriage');
        await dimenticaVisuraTriageAction(nomeSchema, aziendaId);
      } catch (erroreEliminazione) {
        console.error(
          '[generaScreeningAziendaAction] Errore eliminazione blob:',
          erroreEliminazione
        );
      }
    }
  }
}

export async function salvaRispostaScreeningAction(
  nomeSchema: string,
  aziendaId: number,
  domandaId: string,
  risposta: boolean | null,
  note: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    await assicuraTabelleScreeningAzienda(nomeSchema);
    await pool.query(
      `INSERT INTO "${nomeSchema}".azienda_screening_risposte (azienda_id, domanda_id, risposta, note, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (azienda_id, domanda_id) DO UPDATE SET risposta = $3, note = $4, updated_at = now()`,
      [aziendaId, domandaId, risposta, note]
    );
    return { success: true };
  } catch (error: any) {
    console.error('[salvaRispostaScreeningAction] Errore:', error);
    return { success: false, error: `Impossibile salvare: ${error.message || error}` };
  }
}

/**
 * Modifica il TESTO di una singola domanda generata dello Screening
 * (icona matita in Check List). Le domande vivono nel JSON
 * `azienda_screening.sezioni`, quindi si riscrive quel JSON. L'`id` della
 * domanda NON cambia: le risposte già date (chiave azienda_id+domanda_id)
 * restano agganciate correttamente, nessuna migrazione necessaria.
 */
export async function aggiornaTestoDomandaScreeningAction(
  nomeSchema: string,
  aziendaId: number,
  domandaId: string,
  nuovoTesto: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    const testo = (nuovoTesto || '').trim();
    if (!testo) return { success: false, error: 'Il testo della domanda non può essere vuoto.' };

    await assicuraTabelleScreeningAzienda(nomeSchema);
    const ris = await pool.query(
      `SELECT sezioni FROM "${nomeSchema}".azienda_screening WHERE azienda_id = $1`,
      [aziendaId]
    );
    if (ris.rows.length === 0) {
      return { success: false, error: 'Nessuno screening trovato per questa azienda.' };
    }

    const sezioni: SezioneChecklist[] = ris.rows[0].sezioni || [];
    let trovata = false;
    for (const sez of sezioni) {
      for (const d of sez.domande || []) {
        if (d.id === domandaId) {
          d.domanda = testo;
          trovata = true;
        }
      }
    }
    if (!trovata) {
      return { success: false, error: 'Domanda non trovata nello screening.' };
    }

    await pool.query(
      `UPDATE "${nomeSchema}".azienda_screening SET sezioni = $2 WHERE azienda_id = $1`,
      [aziendaId, JSON.stringify(sezioni)]
    );
    return { success: true };
  } catch (error: any) {
    console.error('[aggiornaTestoDomandaScreeningAction] Errore:', error);
    return { success: false, error: `Impossibile salvare: ${error.message || error}` };
  }
}

/** Solo per il badge sulla scheda "Screening" — conteggio leggero, non
 * ricalcola il quadro qualitativo completo (quello serve solo quando si
 * apre davvero la pagina). Usata nel layout, chiamata a ogni
 * caricamento di una pagina Azienda: deve restare veloce. */
export async function ottieniConteggioScreeningPendente(
  nomeSchema: string,
  aziendaId: number
): Promise<{ esiste: boolean; totali: number; risposte: number }> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { esiste: false, totali: 0, risposte: 0 };
    await assicuraTabelleScreeningAzienda(nomeSchema);

    const screeningRis = await pool.query(
      `SELECT sezioni FROM "${nomeSchema}".azienda_screening WHERE azienda_id = $1`,
      [aziendaId]
    );
    if (screeningRis.rows.length === 0) return { esiste: false, totali: 0, risposte: 0 };

    const sezioni: SezioneChecklist[] = screeningRis.rows[0].sezioni;
    const totali = sezioni.reduce((acc, s) => acc + s.domande.length, 0);

    const risposteRis = await pool.query(
      `SELECT COUNT(*) AS n FROM "${nomeSchema}".azienda_screening_risposte WHERE azienda_id = $1 AND risposta IS NOT NULL`,
      [aziendaId]
    );
    const risposte = Number(risposteRis.rows[0]?.n || 0);

    return { esiste: true, totali, risposte };
  } catch (error: any) {
    console.error('[ottieniConteggioScreeningPendente] Errore:', error);
    return { esiste: false, totali: 0, risposte: 0 };
  }
}

export interface RisultatoCorrezionePolarita {
  success: boolean;
  domandeCorrette: number;
  risposteInvertite: number;
  error?: string;
}

/** Corregge retroattivamente la polarità delle domande già generate
 * (prima che la regola "Sì = sempre favorevole" fosse imposta nel
 * prompt) — non rigenera tutto da capo, non serve il documento
 * originale: riformula solo le domande con polarità sbagliata,
 * mantenendo stessi id e stessa sostanza. Le risposte già date a una
 * domanda la cui polarità viene invertita sono invertite a loro volta
 * — altrimenti un "Sì" dato alla vecchia formulazione ("Risultano
 * versamenti scaduti?") resterebbe "Sì" anche sulla nuova
 * formulazione capovolta ("La posizione è priva di versamenti
 * scaduti?"), cambiando il fatto che rappresenta. */
export async function correggiPolaritaScreeningAction(
  nomeSchema: string,
  aziendaId: number
): Promise<RisultatoCorrezionePolarita> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic) {
      return {
        success: false,
        domandeCorrette: 0,
        risposteInvertite: 0,
        error: messaggioChiaveAiMancante(),
      };
    }
    if (!validaSchema(nomeSchema)) {
      return {
        success: false,
        domandeCorrette: 0,
        risposteInvertite: 0,
        error: 'Nome schema non valido.',
      };
    }
    await assicuraTabelleScreeningAzienda(nomeSchema);

    const screeningRis = await pool.query(
      `SELECT sezioni FROM "${nomeSchema}".azienda_screening WHERE azienda_id = $1`,
      [aziendaId]
    );
    if (screeningRis.rows.length === 0) {
      return {
        success: false,
        domandeCorrette: 0,
        risposteInvertite: 0,
        error: 'Nessuno screening ancora generato per questa azienda.',
      };
    }
    const sezioni: SezioneChecklist[] = screeningRis.rows[0].sezioni;
    const elencoDomande = sezioni.flatMap((s) =>
      s.domande.map((d) => ({ id: d.id, domanda: d.domanda }))
    );

    const prompt = `Ricevi un elenco di domande Sì/No di un questionario di screening. La regola vincolante è: "Sì" deve essere SEMPRE la risposta favorevole all'azienda, "No" sempre quella sfavorevole. Alcune domande, generate prima che questa regola fosse imposta, potrebbero avere la polarità invertita (es. "Risultano versamenti scaduti?" — un Sì qui è una cattiva notizia, quindi sbagliata).

Per ciascuna domanda: se la polarità è già corretta, ripetila identica. Se è invertita, riformulala al negativo mantenendo la stessa sostanza (stesso fatto verificabile, es. "Risultano versamenti scaduti negli ultimi 12 mesi?" diventa "La posizione è priva di versamenti scaduti negli ultimi 12 mesi?").

Domande:
${elencoDomande.map((d) => `${d.id}: ${d.domanda}`).join('\n')}

Rispondi SOLO con JSON valido, nessun testo prima o dopo, in questo formato esatto — un elemento per ogni domanda, stesso ordine e stessi id:
{
  "domande": [
    { "id": "1.1", "domanda": "Testo finale della domanda (identico o riformulato)", "polaritaInvertita": false }
  ]
}`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-5',
      max_tokens: 6000,
      thinking: { type: 'disabled' },
      messages: [{ role: 'user', content: prompt }],
    });
    const testoGrezzo = response.content
      .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .replace(/```json|```/g, '')
      .trim();

    let corrette: { id: string; domanda: string; polaritaInvertita: boolean }[];
    try {
      corrette = JSON.parse(testoGrezzo).domande;
    } catch (erroreParsing) {
      console.error('[correggiPolaritaScreeningAction] Parsing fallito:', {
        stopReason: response.stop_reason,
        testo: testoGrezzo.slice(0, 300),
        erroreParsing: erroreParsing instanceof Error ? erroreParsing.message : erroreParsing,
      });
      return {
        success: false,
        domandeCorrette: 0,
        risposteInvertite: 0,
        error: "L'assistente non ha restituito una correzione leggibile — riprova.",
      };
    }

    const mappaCorrezioni = new Map(corrette.map((c) => [c.id, c]));
    const sezioniCorrette: SezioneChecklist[] = sezioni.map((s) => ({
      ...s,
      domande: s.domande.map((d) => {
        const c = mappaCorrezioni.get(d.id);
        return c ? { ...d, domanda: c.domanda } : d;
      }),
    }));
    const idInvertiti = corrette.filter((c) => c.polaritaInvertita).map((c) => c.id);

    await pool.query(
      `UPDATE "${nomeSchema}".azienda_screening SET sezioni = $2 WHERE azienda_id = $1`,
      [aziendaId, JSON.stringify(sezioniCorrette)]
    );

    let risposteInvertite = 0;
    if (idInvertiti.length > 0) {
      const risultatoInversione = await pool.query(
        `UPDATE "${nomeSchema}".azienda_screening_risposte
         SET risposta = NOT risposta, updated_at = now()
         WHERE azienda_id = $1 AND domanda_id = ANY($2) AND risposta IS NOT NULL`,
        [aziendaId, idInvertiti]
      );
      risposteInvertite = risultatoInversione.rowCount || 0;
    }

    return {
      success: true,
      domandeCorrette: idInvertiti.length,
      risposteInvertite,
    };
  } catch (error: any) {
    console.error('[correggiPolaritaScreeningAction] Errore:', error);
    return {
      success: false,
      domandeCorrette: 0,
      risposteInvertite: 0,
      error:
        erroreServizioEsterno(error, 'AI') ??
        `Impossibile correggere la polarità: ${error.message || error}`,
    };
  }
}

/**
 * La visura in uso è quella trattenuta dal triage?
 *
 * Serve a distinguere due casi che nel `finally` si somigliavano: un file
 * caricato adesso per questa generazione — che si elimina comunque — e la
 * visura conservata dal triage, che su una generazione fallita deve
 * sopravvivere.
 */
async function visuraEraTrattenuta(
  nomeSchema: string,
  aziendaId: number,
  url: string
): Promise<boolean> {
  try {
    const { ottieniVisuraTriageAction } = await import('@/app/actions/visuraTriage');
    const r = await ottieniVisuraTriageAction(nomeSchema, aziendaId);
    return !!r.visura && r.visura.url === url;
  } catch {
    return false;
  }
}

export interface VoceStoricoScreening {
  id: number;
  generatoIl: string;
  appVersion: string | null;
  nomeFileVisura: string | null;
  visuraImpronta: string | null;
  relazioneTesto: string | null;
}

/** Le generazioni precedenti dello Screening, dalla piu' recente. */
export async function ottieniStoricoScreeningAction(
  nomeSchema: string,
  aziendaId: number
): Promise<{ success: boolean; voci: VoceStoricoScreening[]; error?: string }> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema))
      return { success: false, voci: [], error: 'Nome schema non valido.' };
    await assicuraTabelleScreeningAzienda(nomeSchema);
    const r = await pool.query(
      `SELECT id, generato_il, app_version, nome_file_visura, visura_impronta, relazione_testo
         FROM "${nomeSchema}".azienda_screening_storico WHERE azienda_id = $1
        ORDER BY generato_il DESC, id DESC LIMIT 20`,
      [aziendaId]
    );
    return {
      success: true,
      voci: r.rows.map((x) => ({
        id: Number(x.id),
        generatoIl:
          x.generato_il instanceof Date ? x.generato_il.toISOString() : String(x.generato_il),
        appVersion: x.app_version ?? null,
        nomeFileVisura: x.nome_file_visura ?? null,
        visuraImpronta: x.visura_impronta ?? null,
        relazioneTesto: x.relazione_testo ?? null,
      })),
    };
  } catch (error: unknown) {
    console.error('[ottieniStoricoScreeningAction] Errore:', error);
    return {
      success: false,
      voci: [],
      error: `Impossibile leggere lo storico: ${(error as Error).message || error}`,
    };
  }
}
