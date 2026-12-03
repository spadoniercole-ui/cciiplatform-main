// src/lib/reportAzienda/report.ts
//
// IL REPORT DELL'AZIENDA — il documento che tiene insieme le due verifiche e
// la valutazione.
//
// Tre regole, e stanno tutte qui:
//  1. il report NON ricalcola nulla: legge le fonti e le compone. Se una
//     fonte manca, la sezione lo dice; non si inventa un numero;
//  2. la verifica amministrativa entra in SOLA LETTURA — il report la cita,
//     non la modifica e non la rilancia;
//  3. l'AI scrive solo la prosa dell'analisi, che arriva dallo screening già
//     passato dal revisore. Numeri, sezioni e avvisi li produce questo modulo,
//     puro e testabile senza database.
//
// Modulo neutro (niente 'use server'): importato dall'azione, dal componente
// e dai test.

import { markdownInHtml } from '@/lib/stampa/markdown';
import { NOME_DIMENSIONE } from '@/lib/iai/dimensioni';
import type { EsitoVerifica } from '@/lib/verifica/esito';
import { VOCI_MAPPA } from '@/lib/verificaAzienda/voci';
import type { Riscontri } from '@/lib/normativa/riscontri';
import type { FattiVisura } from '@/lib/visura/fatti';
import type { EsitoRaccomandazione } from '@/lib/verificaAmministrativa/raccomandazione';
import { ESITI_PROPOSTA, type EsitoProposta } from '@/lib/scenari/esitoProposta';
import {
  componiDecisioneFinale,
  NOTA_DECISIONE_FINALE,
  type FonteDecisioneFinale,
} from './decisioneFinale';
import {
  componiAllegati,
  htmlAllegati,
  htmlRiferimentoAllegati,
  type AllegatiReport,
} from './allegati';

// ---- Cosa includere ------------------------------------------------------

/** La relazione dell'analisi: si riusa, si rigenera, oppure resta fuori. */
export type SceltaAnalisi = 'RIUSA' | 'RIGENERA' | 'ESCLUDI';

export interface InclusioniReport {
  analisi: SceltaAnalisi;
  /** Il questionario per direttrici: materiale di lavoro, escluso di default. */
  questionario: boolean;
  riscontri: boolean;
  riferimenti: boolean;
  /**
   * Le spiegazioni delle sezioni, in coda al documento come allegati.
   * Escluse di default: il documento si legge per i dati, non per il metodo.
   */
  allegati: boolean;
}

/**
 * Il questionario e gli allegati sono esclusi di default: il primo è materiale
 * di lavoro dell'ufficio, i secondi servono a chi controlla il dato e non a chi
 * lo legge. Le altre voci entrano, salvo che l'operatore le spenga.
 */
export const INCLUSIONI_PREDEFINITE: InclusioniReport = {
  analisi: 'RIUSA',
  questionario: false,
  riscontri: true,
  riferimenti: true,
  allegati: false,
};

/**
 * Le inclusioni arrivano dal browser: si accettano solo i valori ammessi, e
 * un valore assente vale il default. Non è una formalità — è il confine fra
 * una scelta dell'operatore e un input qualsiasi.
 */
export function normalizzaInclusioni(v: unknown): InclusioniReport {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const analisi: SceltaAnalisi =
    o.analisi === 'RIGENERA' || o.analisi === 'ESCLUDI' ? o.analisi : 'RIUSA';
  return {
    analisi,
    questionario: o.questionario === true,
    riscontri: o.riscontri !== false,
    riferimenti: o.riferimenti !== false,
    allegati: o.allegati === true,
  };
}

// ---- Le fonti ------------------------------------------------------------

export interface FonteAmministrativa {
  etichetta: string;
  esito: string;
  copertura: string;
  verificataIl: string | null;
  debitoTotale: number | null;
  debitoFonte: string | null;
  debitoIl: string | null;
}

export interface FonteContabile {
  anniXbrl: number;
  visuraIl: string | null;
  parametriPresenti: boolean;
  completa: boolean;
}

export interface FonteScreening {
  esiste: boolean;
  generatoIl: string | null;
  relazioneTesto: string | null;
  impronta: string | null;
  nomeFileVisura: string | null;
  /** «Oggi», «in scadenza — 5 mesi»…: la validità è una convenzione di lavoro. */
  validita: string | null;
  fatti: FattiVisura | null;
}

export interface RigaProspetto {
  etichetta: string;
  valori: (number | null)[];
  forte: boolean;
}

export interface IndiceProspetto {
  codice: string;
  nome: string;
  soglia: string;
  valori: (number | null)[];
  esiti: (string | null)[];
}

export interface FonteProspetto {
  anni: (number | null)[];
  righe: RigaProspetto[];
  indici: IndiceProspetto[];
}

export interface DomandaQuestionario {
  id: string;
  domanda: string;
  /** «Sì» / «No» / null quando la domanda non ha ancora risposta. */
  risposta: 'Sì' | 'No' | null;
}

export interface SezioneQuestionario {
  titolo: string;
  domande: DomandaQuestionario[];
}

export interface ColonnaMappa {
  anno: number;
  tipo: 'STORICO' | 'PROIEZIONE';
  valori: Record<string, number | null>;
  debitoEnteInserito: number;
  indici: { codice: string; nome: string; soglia: string; valore: number | null; esito: string }[];
}

/** La simulazione SALVATA come base: il report la legge, non la ricalcola. */
export interface FonteMappa {
  profilo: string;
  annualita: number;
  debitoEnte: number;
  crescitaStoricaPct: number | null;
  crescitaApplicataPct: number | null;
  avvertenze: string[];
  salvataIl: string | null;
  colonne: ColonnaMappa[];
}

/** Le righe dell'art. 25-novies, già calcolate dal motore delle soglie. */
export interface FonteSoglie25 {
  righe: {
    ambito: string;
    descrizione: string;
    esposizione: number | null;
    esito: string;
    motivo: string;
    fonte: string | null;
    applicabile: boolean;
  }[];
  datiMancanti: string[];
  nonApplicabiliPerDatiMancanti: number;
}

/**
 * Uno scenario dell'azienda con l'esito che si sta valutando. Il report lo
 * cita com'è: l'esito è un'ipotesi dichiarata, non un calcolo del documento.
 */
/**
 * Che cosa resta all'ente in questo atto. Sono i numeri del confronto con il
 * provvedimento/la proposta, già calcolati in istruttoria: il report li cita e
 * non li rifà. Null quando l'atto non ha un confronto (scenario in corso,
 * documento non ancora letto).
 */
export interface EsitoEnteAtto {
  creditoEnte: number;
  /** Quanto l'atto riconosce all'ente (per l'accordo è il dovuto su cui offre). */
  ammesso: number;
  recupero: number | null;
  perdita: number | null;
  tempiMesi: number | null;
  /** Percentuale offerta dall'accordo, quando l'atto è una proposta. */
  offertaPct?: number | null;
  /** Numero di rate dell'offerta, se rateale. */
  rate?: number | null;
}

export interface FonteProposta {
  scenarioId: number;
  nome: string;
  /** L'atto, in forma leggibile: proposta, decreto, cram down. */
  situazione: string;
  esito: EsitoProposta | null;
  archiviato: boolean;
  ente?: EsitoEnteAtto | null;
}

export interface FontiReport {
  ragioneSociale: string;
  partitaIva: string | null;
  codiceFiscale: string | null;
  identificativi: { etichetta: string; valore: string }[];
  amministrativa: FonteAmministrativa | null;
  contabile: FonteContabile | null;
  /**
   * L'esito della verifica contabile: uno solo, con le dimensioni che lo
   * spiegano. Prima il documento ne citava due (semaforo e indice 0-100).
   */
  esito?: EsitoVerifica | null;
  screening: FonteScreening | null;
  prospetto: FonteProspetto | null;
  riscontri: Riscontri | null;
  soglie25: FonteSoglie25 | null;
  mappa: FonteMappa | null;
  questionario: SezioneQuestionario[] | null;
  /**
   * La raccomandazione della verifica amministrativa, già composta dalle sue
   * regole: il report la riporta com’è e non la ricalcola.
   */
  raccomandazione?: EsitoRaccomandazione | null;
  /** Gli scenari dell'azienda, con l'esito della proposta se dichiarato. */
  proposte?: FonteProposta[] | null;
  /**
   * I fatti che chiudono il documento: piano, impraticabilità, confronto fra
   * le due procedure e documentazione mancante. Assente quando la lettura non
   * si compone: il blocco non compare, invece di comparire vuoto.
   */
  decisione?: FonteDecisioneFinale | null;
}

// ---- Il report composto --------------------------------------------------

export interface VociReport {
  etichetta: string;
  valore: string;
}

export type SezioneReport =
  | { id: string; titolo: string; tipo: 'voci'; voci: VociReport[]; nota: string | null }
  | { id: string; titolo: string; tipo: 'elenco'; voci: VociReport[]; nota: string | null }
  | { id: string; titolo: string; tipo: 'testo'; testo: string; nota: string | null }
  | {
      id: string;
      titolo: string;
      tipo: 'prospetto';
      anni: (number | null)[];
      righe: RigaProspetto[];
      indici: IndiceProspetto[];
      nota: string | null;
    }
  | {
      id: string;
      titolo: string;
      tipo: 'mappa';
      anni: number[];
      tipi: ('STORICO' | 'CALCOLATO' | 'PROIEZIONE')[];
      righe: RigaProspetto[];
      debitiInseriti: number[];
      indici: IndiceProspetto[];
      nota: string | null;
    };

export interface ReportComposto {
  ragioneSociale: string;
  generatoIl: string | null;
  versione: string | null;
  impronta: string | null;
  inclusioni: InclusioniReport;
  avvisi: string[];
  sezioni: SezioneReport[];
}

const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? `${Math.round(n).toLocaleString('it-IT')} €` : '—';

const numero = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n)
    ? n.toLocaleString('it-IT', { maximumFractionDigits: 2 })
    : 'n/d';

const data = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('it-IT');
};

const valoreONonDisponibile = (v: string | null | undefined) =>
  v && v.trim() ? v : 'non disponibile';

/** Gli esiti dell'art. 25-novies, in parole: mai «segnalazione dovuta». */
const esito25 = (e: string) =>
  e === 'sopra'
    ? 'presupposti oggettivi rilevati'
    : e === 'sotto'
      ? 'presupposti oggettivi non rilevati'
      : 'esito non esprimibile';

// ---- Composizione --------------------------------------------------------

export interface EsitoComposizione {
  avvisi: string[];
  sezioni: SezioneReport[];
}

/**
 * Compone le sezioni dalle fonti e dalle inclusioni scelte. Funzione PURA:
 * stesse fonti e stesse inclusioni danno lo stesso documento, in qualunque
 * momento e su qualunque macchina.
 */
export function componiReport(fonti: FontiReport, inclusioni: InclusioniReport): EsitoComposizione {
  const avvisi: string[] = [];
  const sezioni: SezioneReport[] = [];

  // 1. Identikit: anagrafica dell'azienda e fatti della visura. Nessuna
  // interpretazione — sono dati riferiti ai documenti.
  const identikit: VociReport[] = [
    { etichetta: 'Ragione sociale', valore: fonti.ragioneSociale },
    { etichetta: 'Partita IVA', valore: valoreONonDisponibile(fonti.partitaIva) },
    { etichetta: 'Codice fiscale', valore: valoreONonDisponibile(fonti.codiceFiscale) },
  ];
  if (fonti.identificativi.length > 0) {
    identikit.push({
      etichetta: 'Identificativi presso l’ente',
      valore: fonti.identificativi.map((i) => `${i.etichetta}: ${i.valore}`).join(' · '),
    });
  }
  const f = fonti.screening?.fatti ?? null;
  if (f) {
    const vociFatti: [string, string | null][] = [
      ['Forma giuridica', f.formaGiuridica],
      ['Sede legale', f.sedeLegale],
      ['Costituzione', data(f.dataCostituzione)],
      ['Durata', f.durata],
      ['Stato attività', f.statoAttivita],
      ['Capitale sociale', f.capitaleSociale === null ? null : euro(f.capitaleSociale)],
      [
        'Addetti',
        f.addetti === null
          ? null
          : `${f.addetti.numero}${f.addetti.riferimento ? ` (${f.addetti.riferimento})` : ''}`,
      ],
      ['Data della visura', data(f.dataVisura)],
    ];
    for (const [etichetta, valore] of vociFatti) {
      if (valore !== null && valore !== '') identikit.push({ etichetta, valore });
    }
    if (f.procedureConcorsuali.length > 0) {
      identikit.push({
        etichetta: 'Procedure concorsuali in visura',
        valore: f.procedureConcorsuali
          .map(
            (p) =>
              `${p.tipo}${p.data ? ` del ${data(p.data)}` : ''}${
                p.stato ? ` (${p.stato})` : ''
              }${p.tribunale ? ` — ${p.tribunale}` : ''}`
          )
          .join('; '),
      });
    }
  }
  if (fonti.screening?.nomeFileVisura) {
    identikit.push({
      etichetta: 'Visura acquisita',
      valore: `${fonti.screening.nomeFileVisura}${
        fonti.screening.impronta ? ` — impronta ${fonti.screening.impronta.slice(0, 12)}…` : ''
      }`,
    });
  }
  sezioni.push({
    id: 'identikit',
    titolo: 'Identikit dell’impresa',
    tipo: 'voci',
    voci: identikit,
    nota: 'Anagrafica e fatti della visura: sono dati riferiti ai documenti, non valutazioni.',
  });

  // 2. Esito amministrativo: in sola lettura. Se manca, si dice — non si
  // scrive zero, che sarebbe un debito inesistente.
  const amm = fonti.amministrativa;
  if (amm) {
    const voci: VociReport[] = [
      { etichetta: 'Esito', valore: `${amm.etichetta} (${amm.esito})` },
      { etichetta: 'Copertura', valore: amm.copertura },
      { etichetta: 'Verificata il', valore: valoreONonDisponibile(data(amm.verificataIl)) },
      { etichetta: 'Debito dell’ente', valore: euro(amm.debitoTotale) },
    ];
    if (amm.debitoFonte) voci.push({ etichetta: 'Fonte del debito', valore: amm.debitoFonte });
    if (amm.debitoIl) voci.push({ etichetta: 'Memorizzato il', valore: amm.debitoIl });
    if (amm.debitoTotale === null) {
      avvisi.push(
        'La verifica amministrativa è chiusa ma non ha consegnato un debito: il report non iscrive alcuna cifra dell’ente.'
      );
    }
    sezioni.push({
      id: 'amministrativa',
      titolo: 'Esito della verifica amministrativa',
      tipo: 'voci',
      voci,
      nota: 'In sola lettura: il report cita l’esito e non lo modifica. La verifica si chiude e si rinnova nella sua scheda.',
    });
  } else {
    avvisi.push(
      'La verifica amministrativa non è ancora stata eseguita: il report non riporta l’esito né il debito dell’ente.'
    );
    sezioni.push({
      id: 'amministrativa',
      titolo: 'Esito della verifica amministrativa',
      tipo: 'voci',
      voci: [],
      nota: 'Non disponibile: la verifica amministrativa non è ancora stata eseguita.',
    });
  }

  // 2-bis. Supporto decisionale: la raccomandazione composta dalle regole
  //      della verifica amministrativa. Sta subito dopo l'esito perché è la
  //      lettura che dall'esito discende: prima i fatti, poi la strada da
  //      valutare, poi i numeri che la sostengono. Non è numerata: è una
  //      lettura dell'esito, non un capitolo a sé.
  if (fonti.raccomandazione) {
    const r = fonti.raccomandazione;
    // I percorsi entrano uno per uno, con chi decide: nel documento non si
    // può leggere «accordo con cram down» come se fossero la stessa cosa.
    const righePercorsi: string[] = [];
    for (const p of r.percorsi) {
      righePercorsi.push(
        `— ${p.etichetta}${p.codice === r.percorsoConsigliato ? ' (primo confronto)' : ''}`
      );
      righePercorsi.push(`  Decide: ${p.chiDecide}.`);
      righePercorsi.push(`  ${p.natura}`);
      for (const voce of p.presupposti) righePercorsi.push(`  · ${voce}`);
      if (p.esiti) {
        righePercorsi.push('  Esiti possibili della proposta:');
        for (const e of p.esiti)
          righePercorsi.push(`    · ${e.etichetta} — decide ${e.chiDecide}. ${e.descrizione}`);
      }
      for (const l of p.limiti) righePercorsi.push(`  Limite: ${l}`);
    }
    const testo = [
      r.titolo,
      '',
      r.sintesi,
      '',
      'Motivi',
      ...r.motivi.map((m) => `— ${m}`),
      '',
      'I percorsi, distinti',
      ...righePercorsi,
      '',
      r.nonEquiparabili,
      '',
      'Limiti della lettura',
      ...r.limiti.map((l) => `— ${l}`),
    ].join('\n');
    sezioni.push({
      id: 'raccomandazione',
      titolo: 'Supporto decisionale',
      tipo: 'testo',
      testo,
      nota: 'Ordine di priorità fra le strade possibili, non una conclusione giuridica: la scelta resta all’ente.',
    });
  }

  // 2-bis-bis. LA DECISIONE CHE RESTA (0.247.0).
  //
  // È l'ultima cosa che chi legge cerca: se lo scenario sta in piedi e, se non
  // ci sta, quale strada lascia all'ente la perdita minore. I fatti sono già
  // tutti nel documento — piano, patrimonio netto, indici, recuperi delle due
  // procedure — ma sparsi in capitoli diversi: qui si mettono in fila, con la
  // documentazione mancante pesata. Il testo si compone nel modulo puro.
  if (fonti.decisione) {
    const d = componiDecisioneFinale(fonti.decisione);
    sezioni.push({
      id: 'decisione',
      titolo: d.titolo,
      tipo: 'testo',
      testo: d.righe.join('\n\n'),
      nota: NOTA_DECISIONE_FINALE,
    });
  }

  // 2-ter. GLI ATTI IN VALUTAZIONE (0.231.0).
  //
  // La natura dell'atto sta sullo scenario: un'azienda può valutare l'accordo
  // e, in alternativa, la liquidazione o il cram down. Elencarli uno sotto
  // l'altro come «proposte» faceva sembrare che fossero proposte diverse della
  // stessa cosa, e lasciava fuori il fatto che le verifiche sono dell'azienda.
  // Quando gli atti sono più di uno il documento li mette INSIEME, in un
  // confronto, e dice che cosa li distingue — l'atto, non l'impresa.
  if (fonti.proposte && fonti.proposte.length > 0) {
    const piuDiUno = fonti.proposte.length > 1;
    const voci: VociReport[] = fonti.proposte.map((p) => {
      const esito = p.esito ? ESITI_PROPOSTA.find((e) => e.codice === p.esito) : null;
      // I numeri dell'atto per l'ente: sono quelli del confronto in
      // istruttoria, citati come stanno.
      // Due modi di leggere lo stesso dato: l'accordo offre una percentuale
      // sul dovuto, il provvedimento riconosce un importo e una percentuale di
      // realizzo. Il documento dice quello che l'atto contiene, senza
      // uniformare per forza due cose diverse.
      const cifre = p.ente
        ? (p.ente.offertaPct !== null && p.ente.offertaPct !== undefined
            ? [
                `offerta ${p.ente.offertaPct}% di ${euro(p.ente.creditoEnte)}`,
                p.ente.recupero === null ? null : `${euro(p.ente.recupero)} all’ente`,
                p.ente.rate ? `${p.ente.rate} rate` : null,
                p.ente.perdita === null ? null : `perdita ${euro(p.ente.perdita)}`,
              ]
            : [
                `ente: riconosciuti ${euro(p.ente.ammesso)} su ${euro(p.ente.creditoEnte)}`,
                p.ente.recupero === null ? null : `recupero atteso ${euro(p.ente.recupero)}`,
                p.ente.perdita === null ? null : `perdita ${euro(p.ente.perdita)}`,
                p.ente.tempiMesi === null ? null : `tempi stimati ${p.ente.tempiMesi} mesi`,
              ]
          )
            .filter(Boolean)
            .join(' · ')
        : null;
      return {
        etichetta: p.nome,
        valore: [
          p.situazione,
          esito ? `esito: ${esito.etichetta} — decide ${esito.chiDecide}` : 'esito non dichiarato',
          p.archiviato ? 'archiviato' : null,
          cifre,
        ]
          .filter(Boolean)
          .join(' · '),
      };
    });

    // CHE COSA CAMBIA FRA GLI ATTI (0.232.0). Con due atti il documento non si
    // limita a elencarli: dice la differenza, usando solo i numeri che ha già.
    if (piuDiUno) {
      const conRecupero = fonti.proposte.filter(
        (p): p is FonteProposta & { ente: EsitoEnteAtto } =>
          Boolean(p.ente) && p.ente!.recupero !== null
      );
      if (conRecupero.length > 1) {
        const ordinati = [...conRecupero].sort(
          (x, y) => (y.ente.recupero ?? 0) - (x.ente.recupero ?? 0)
        );
        const migliore = ordinati[0];
        const peggiore = ordinati[ordinati.length - 1];
        const delta = (migliore.ente.recupero ?? 0) - (peggiore.ente.recupero ?? 0);
        const tempi = conRecupero
          .filter((p) => p.ente.tempiMesi !== null)
          .map((p) => `${p.situazione}: ${p.ente.tempiMesi} mesi`);
        voci.push({
          etichetta: 'Che cosa cambia fra gli atti',
          valore: [
            `il recupero atteso per l’ente va da ${euro(peggiore.ente.recupero)} (${peggiore.situazione}) a ${euro(migliore.ente.recupero)} (${migliore.situazione}), con una differenza di ${euro(delta)}`,
            tempi.length > 0 ? `tempi dichiarati — ${tempi.join('; ')}` : null,
          ]
            .filter(Boolean)
            .join(' · '),
        });
      } else if (fonti.proposte.some((p) => p.ente)) {
        voci.push({
          etichetta: 'Che cosa cambia fra gli atti',
          valore:
            'un solo atto ha un confronto con i crediti dell’ente: la differenza si potrà dire quando anche gli altri avranno i loro documenti letti.',
        });
      }
    }
    sezioni.push({
      id: 'proposte',
      titolo: piuDiUno ? 'Gli atti in valutazione' : 'Atto in valutazione',
      tipo: 'voci',
      voci,
      nota: piuDiUno
        ? `Sono ${fonti.proposte.length} atti alternativi della stessa azienda: la differenza sta nell’atto, non nell’impresa. Verifica amministrativa, contabile e aziendale sono dell’azienda e valgono per tutti gli atti; ogni atto porta il suo esito dichiarato, che resta un’ipotesi da valutare. L’accordo passa dal voto dei creditori, il cram down dal provvedimento del giudice.`
        : 'Esito dichiarato nello scenario: è un’ipotesi da valutare, non una previsione. La definizione dell’accordo passa dal voto dei creditori; il cram down dal provvedimento del giudice.',
    });
  }

  // 3. Verifica contabile: il dato depositato, con il prospetto se c'è.
  const cont = fonti.contabile;
  if (cont) {
    const voci: VociReport[] = [
      {
        etichetta: 'Annualità XBRL in archivio',
        valore: cont.anniXbrl > 0 ? String(cont.anniXbrl) : 'nessuna',
      },
      { etichetta: 'Visura storica', valore: valoreONonDisponibile(data(cont.visuraIl)) },
      {
        etichetta: 'Parametri dell’ente',
        valore: cont.parametriPresenti ? 'compilati' : 'da compilare',
      },
      { etichetta: 'Dato storico', valore: cont.completa ? 'completo' : 'da completare' },
    ];
    if (!cont.completa) {
      avvisi.push(
        'Il dato storico non è completo (visura, parametri dell’ente e almeno un bilancio XBRL): le sezioni contabili vanno lette come parziali.'
      );
    }
    sezioni.push({
      id: 'contabile',
      titolo: 'Verifica contabile',
      tipo: 'voci',
      voci,
      nota: 'Il dato depositato, senza modifiche: la proiezione è materia della verifica azienda.',
    });
  } else {
    avvisi.push('La verifica contabile non è ancora stata aperta per questa azienda.');
    sezioni.push({
      id: 'contabile',
      titolo: 'Verifica contabile',
      tipo: 'voci',
      voci: [],
      nota: 'Non disponibile: nessun dato storico acquisito.',
    });
  }

  // 3-bis. L'ESITO DELLA VERIFICA — uno solo.
  //
  // Il documento riporta ciò che la schermata mostra: il semaforo (fatti
  // accertati, dati che mancano, copertura) e, sotto, le cinque dimensioni che
  // lo spiegano. Prima qui arrivavano due letture diverse — il semaforo e
  // l'indice composito 0-100 — e chi leggeva doveva scegliere quale credere.
  if (fonti.esito) {
    const e = fonti.esito;
    const parolaEsito =
      e.giudizio.esito === 'ROSSO'
        ? 'attenzione alta'
        : e.giudizio.esito === 'GIALLO'
          ? 'attenzione'
          : 'attenzione contenuta';
    const righe: string[] = [
      `${e.giudizio.etichetta} (${parolaEsito})`,
      '',
      `Fattore determinante: ${e.giudizio.fattoreDeterminante}.`,
      `Copertura informativa: ${e.giudizio.copertura.determinate} dimensioni su ${e.giudizio.copertura.totali}${
        e.giudizio.copertura.determinate < e.giudizio.copertura.totali
          ? ' — il giudizio è limitato ai dati disponibili'
          : ''
      }.`,
      '',
      'Accertato',
      ...(e.giudizio.accertato.length > 0
        ? e.giudizio.accertato.map((x) => `— ${x}`)
        : ['— nessun elemento accertato.']),
      '',
      'Da accertare',
      ...(e.giudizio.daAccertare.length > 0
        ? e.giudizio.daAccertare.map((x) => `— ${x}`)
        : ['— nulla da integrare.']),
    ];
    if (e.dimensioni.length > 0) {
      righe.push('', 'Dove si concentra l’attenzione (spiegazione, non punteggio)');
      for (const c of e.dimensioni) {
        righe.push(
          `— ${c.dimensione} · ${NOME_DIMENSIONE[c.dimensione]}: ${
            c.motivi.length > 0 ? c.motivi.join('; ') : 'nessun determinante'
          }${c.lacune.length > 0 ? `. Lacune: ${c.lacune.join('; ')}` : ''}`
        );
      }
    }
    sezioni.push({
      id: 'esito',
      titolo: 'Esito della verifica contabile',
      tipo: 'testo',
      testo: righe.join('\n'),
      nota: 'Un solo giudizio: i presupposti di legge e il patrimonio netto negativo sono fatti e non si compensano con una dimensione favorevole. Le cinque dimensioni spiegano l’esito, non lo sostituiscono.',
    });
  } else if (fonti.contabile) {
    avvisi.push(
      'L’esito della verifica contabile non è calcolabile con i dati disponibili: il documento riporta i dati ma non il giudizio.'
    );
  }

  if (fonti.prospetto && fonti.prospetto.righe.length > 0) {
    sezioni.push({
      id: 'prospetto',
      titolo: 'Prospetto contabile depositato',
      tipo: 'prospetto',
      anni: fonti.prospetto.anni,
      righe: fonti.prospetto.righe,
      indici: fonti.prospetto.indici,
      nota: 'Valori dei bilanci XBRL in archivio. Gli indici sono quelli abilitati nello spazio.',
    });
  }

  // 4. La mappa della verifica azienda entra solo se esiste una simulazione
  // SALVATA come base: quella è la proiezione che l'operatore ha scelto. Senza
  // base non si ricalcola nulla — si dichiara che la mappa non c'è, perché una
  // proiezione «al volo» dentro un documento emesso non sarebbe la stessa cosa.
  if (fonti.mappa && fonti.mappa.colonne.length > 0) {
    const m = fonti.mappa;
    const indici: IndiceProspetto[] = [];
    for (const colonna of m.colonne) {
      for (const i of colonna.indici) {
        if (indici.some((x) => x.codice === i.codice)) continue;
        indici.push({
          codice: i.codice,
          nome: i.nome,
          soglia: i.soglia,
          valori: m.colonne.map((c) => c.indici.find((x) => x.codice === i.codice)?.valore ?? null),
          esiti: m.colonne.map((c) => c.indici.find((x) => x.codice === i.codice)?.esito ?? null),
        });
      }
    }
    // La base è la fotografia della verifica aziendale (0.240.0): non ha una
    // traiettoria propria, quindi non si citano crescite applicate.
    const fotografia = m.profilo === 'Fotografia contabile';
    const testata = [
      fotografia
        ? `${m.profilo} · ${m.annualita} annualità`
        : `Profilo ${m.profilo} · ${m.annualita} annualità di proiezione`,
      !fotografia && m.crescitaApplicataPct !== null
        ? `crescita applicata ai ricavi ${m.crescitaApplicataPct}%`
        : null,
      !fotografia && m.crescitaStoricaPct !== null
        ? `crescita storica composta ${m.crescitaStoricaPct}%`
        : null,
      m.salvataIl ? `salvata come base il ${data(m.salvataIl)}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    const primaProiezione = m.colonne.find((c) => c.tipo === 'PROIEZIONE');
    sezioni.push({
      id: 'mappa',
      titolo: 'Verifica azienda — mappa a colonne',
      tipo: 'mappa',
      anni: m.colonne.map((c) => c.anno),
      tipi: m.colonne.map((c) => c.tipo),
      righe: VOCI_MAPPA.map((v) => ({
        etichetta: v.etichetta,
        forte: Boolean(v.forte),
        valori: m.colonne.map((c) => c.valori[v.chiave] ?? null),
      })),
      debitiInseriti: m.colonne.map((c) => c.debitoEnteInserito),
      indici,
      nota: `${testata}.${
        primaProiezione
          ? fotografia
            ? ` Le annualità segnate come proiezione sono quelle costruite dai differenziali sulla base; il debito dell’ente è nella voce che il prospetto contabile porta in ${primaProiezione.anno}.`
            : ` Il debito dell’ente entra come «di cui» dei costi della produzione nella prima annualità proiettata (${primaProiezione.anno}); gli anni storici sono quelli depositati, senza modifiche.`
          : ''
      }${m.avvertenze.length > 0 ? ` ${m.avvertenze.join(' ')}` : ''}`,
    });
  } else {
    avvisi.push(
      'Nessuna simulazione è salvata come base della verifica azienda: il report non riporta la mappa a colonne.'
    );
  }

  // 4. Analisi di inquadramento: l'unico testo dell'AI, e solo quello.
  if (inclusioni.analisi !== 'ESCLUDI') {
    const scr = fonti.screening;
    if (scr && scr.relazioneTesto) {
      const nota = [
        scr.generatoIl ? `Generata il ${data(scr.generatoIl)}` : null,
        scr.validita ? `validità: ${scr.validita}` : null,
        scr.impronta ? `impronta della visura ${scr.impronta.slice(0, 12)}…` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      sezioni.push({
        id: 'analisi',
        titolo: 'Analisi di inquadramento',
        tipo: 'testo',
        testo: scr.relazioneTesto,
        // I numeri stanno nelle tabelle delle sezioni precedenti: qui c’è la
        // lettura. Dirlo evita che il documento sembri dire due volte le
        // stesse cifre — e che chi legge cerchi la versione «giusta» fra le
        // due.
        nota: [
          nota,
          'Lettura dell’analisi: i valori sono quelli delle sezioni precedenti, non una seconda misura.',
        ]
          .filter(Boolean)
          .join(' · '),
      });
      // UN’ANALISI VECCHIA NON SI SPACCA PER NUOVA (0.230.0). La relazione è
      // generata prima che la verifica amministrativa chiuda: nel documento
      // può dire che il debito non c’è mentre la sezione 2 lo riporta, ed è
      // esattamente l’incongruenza che si vedeva nel report della SANMICHELE.
      // Non si riscrive la relazione; si dichiara che è anteriore ai dati.
      const generata = scr.generatoIl ? new Date(scr.generatoIl).getTime() : null;
      const dopo = [fonti.amministrativa?.verificataIl, fonti.amministrativa?.debitoIl]
        .filter((d): d is string => Boolean(d))
        .map((d) => new Date(d).getTime())
        .filter((t) => Number.isFinite(t));
      if (generata && Number.isFinite(generata) && dopo.some((t) => t > generata)) {
        avvisi.push(
          'L’analisi di inquadramento è stata generata prima della verifica amministrativa o del debito memorizzato: alcune sue affermazioni possono non tenere conto dei dati che il report riporta. Va riletta o rigenerata prima di allegarla.'
        );
      }
      if (scr.validita && /da rivedere|scadenza/i.test(scr.validita)) {
        avvisi.push(
          `La valutazione non è aggiornata (${scr.validita}): va rigenerata sui documenti correnti prima di usarla come fotografia di oggi.`
        );
      }
    } else {
      avvisi.push(
        'Nessuna analisi disponibile: la valutazione completa non è ancora stata generata per questa azienda.'
      );
      sezioni.push({
        id: 'analisi',
        titolo: 'Analisi di inquadramento',
        tipo: 'testo',
        testo: '',
        nota: 'Non disponibile: nessuna relazione generata.',
      });
    }
  } else {
    avvisi.push('L’analisi di inquadramento è stata esclusa da questo report: restano i dati.');
  }

  // 5. Riscontri normativi: aritmetica sulle soglie, nessuna inferenza.
  if (inclusioni.riscontri) {
    const r = fonti.riscontri;
    if (r) {
      const voci: VociReport[] = [];
      for (const a of r.articoli) {
        voci.push({
          etichetta: `Art. ${a.numero} — ${a.categoria}`,
          valore: a.motivo,
        });
      }
      for (const s of r.soglie) {
        voci.push({
          etichetta: s.parametro,
          valore: `${euro(s.valoreRilevato)} · ${s.soglia} · ${
            s.esito === 'sopra'
              ? 'oltre soglia'
              : s.esito === 'sotto'
                ? 'sotto soglia'
                : 'da verificare'
          } · ${s.fonte}${s.cautela ? ` — ${s.cautela}` : ''}`,
        });
      }
      for (const i of r.indicatori) {
        voci.push({ etichetta: i.nome, valore: `${i.dettaglio} (art. ${i.articolo})` });
      }
      // Le soglie dell'art. 25-novies: il superamento si dichiara, l'obbligo
      // di segnalazione no — il requisito dei novanta giorni non è nei dati.
      const s25 = fonti.soglie25;
      if (s25) {
        for (const riga of s25.righe.filter((x) => x.applicabile)) {
          voci.push({
            etichetta: `Art. 25-novies — ${riga.ambito}`,
            valore: `${euro(riga.esposizione)} · ${esito25(riga.esito)} · ${riga.motivo}${
              riga.fonte ? ` · ${riga.fonte}` : ''
            }`,
          });
        }
        if (s25.nonApplicabiliPerDatiMancanti > 0) {
          voci.push({
            etichetta: 'Art. 25-novies — soglie non applicate',
            valore: `${s25.nonApplicabiliPerDatiMancanti} ${
              s25.nonApplicabiliPerDatiMancanti === 1
                ? 'soglia resta fuori dal confronto'
                : 'soglie restano fuori dal confronto'
            } per un dato che le seleziona mancante: non sono «sotto soglia».`,
          });
        }
      }
      const qualifica25 = s25
        ? ' Il superamento di una soglia dell’art. 25-novies non accerta lo stato di crisi né attesta l’obbligo di segnalazione: il requisito dei novanta giorni non è verificabile dai dati.'
        : '';
      sezioni.push({
        id: 'riscontri',
        titolo: 'Riscontri normativi',
        tipo: 'elenco',
        voci,
        nota: `Calcolo deterministico sui dati disponibili.${
          r.datiMancanti.length > 0
            ? ` Non verificato automaticamente: ${r.datiMancanti.join('; ')}.`
            : ''
        } Il rilevamento di un segnale non accerta lo stato di crisi.${qualifica25}`,
      });
    } else {
      sezioni.push({
        id: 'riscontri',
        titolo: 'Riscontri normativi',
        tipo: 'elenco',
        voci: [],
        nota: 'Non calcolabili sui dati disponibili.',
      });
    }
  }

  // 6. Questionario: allegato di lavoro, solo se richiesto.
  if (inclusioni.questionario) {
    const q = fonti.questionario;
    if (q && q.length > 0) {
      const voci: VociReport[] = q.map((sezione) => ({
        etichetta: sezione.titolo,
        valore: sezione.domande
          .map((d) => `${d.id}. ${d.domanda} — ${d.risposta ?? 'senza risposta'}`)
          .join('\n'),
      }));
      sezioni.push({
        id: 'questionario',
        titolo: 'Allegato — Questionario per direttrici',
        tipo: 'elenco',
        voci,
        nota: 'Allegato di lavoro: le domande sono mirate alle direttrici dell’ente per questa azienda.',
      });
    } else {
      sezioni.push({
        id: 'questionario',
        titolo: 'Allegato — Questionario per direttrici',
        tipo: 'elenco',
        voci: [],
        nota: 'Nessun questionario generato.',
      });
    }
  }

  // 7. Riferimenti e metodo: che cosa è entrato nel documento e da dove.
  if (inclusioni.riferimenti) {
    const righe: string[] = [
      'Fonti utilizzate: verifica amministrativa (esito e debito memorizzato), verifica contabile (visura, parametri dell’ente, bilanci XBRL, esito e sue cinque dimensioni), relazione di inquadramento e questionario.',
      'I numeri sono prodotti dal motore deterministico della piattaforma; l’assistente scrive la sola analisi di inquadramento, già passata dal revisore.',
      'Il report non conclude nel merito, non accerta lo stato di crisi e non sostituisce la valutazione dell’organo competente.',
    ];
    if (fonti.screening?.impronta) {
      righe.push(`Impronta della visura usata: ${fonti.screening.impronta}`);
    }
    if (fonti.screening?.generatoIl) {
      righe.push(`Valutazione generata il ${data(fonti.screening.generatoIl)}.`);
    }
    sezioni.push({
      id: 'riferimenti',
      titolo: 'Riferimenti e metodo',
      tipo: 'testo',
      testo: righe.map((x) => `- ${x}`).join('\n'),
      nota: null,
    });
  }

  return { avvisi, sezioni: numeraSezioni(sezioni) };
}

/**
 * LA NUMERAZIONE SI ASSEGNA ALLA FINE, NELL’ORDINE IN CUI LE SEZIONI STANNO
 * (0.229.0). Prima era scritta a mano nei titoli: «1. Identikit», «2. Esito
 * della verifica amministrativa», «3. Verifica contabile», «4. Verifica
 * azienda», «5. Analisi», «6. Riscontri» — mentre fra il 2 e il 3 entravano
 * tre sezioni senza numero (supporto decisionale, proposte, prospetto). Il
 * documento contava fino a sei e mostrava nove titoli: chi lo legge non sa se
 * «Supporto decisionale» è un capitolo o una nota del capitolo 2. Ora il numero
 * è quello della posizione, e le sezioni non numerate sono solo l’allegato di
 * lavoro e i riferimenti di metodo, che non sono capitoli della valutazione.
 */
function numeraSezioni(sezioni: SezioneReport[]): SezioneReport[] {
  let n = 0;
  return sezioni.map((s) => {
    const senzaNumero = s.titolo.startsWith('Allegato') || s.titolo === 'Riferimenti e metodo';
    if (senzaNumero) return s;
    n += 1;
    return { ...s, titolo: `${n}. ${s.titolo}` };
  });
}

// ---- Stampa --------------------------------------------------------------

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function prospettoHtml(sezione: Extract<SezioneReport, { tipo: 'prospetto' }>): string {
  const intestazioni = sezione.anni.map((a) => (a === null ? 'n/d' : String(a)));
  const righe = sezione.righe
    .map(
      (r) =>
        `<tr${r.forte ? ' class="tot"' : ''}><td>${esc(r.etichetta)}</td>${r.valori
          .map((v) => `<td class="num">${euro(v)}</td>`)
          .join('')}</tr>`
    )
    .join('');
  const indici = sezione.indici
    .map(
      (i) =>
        `<tr><td>${esc(i.codice)} — ${esc(i.nome)}</td><td>${esc(i.soglia)}</td>${i.valori
          .map(
            (v, k) =>
              `<td class="num">${v === null ? '—' : numero(v)}${
                i.esiti[k] === 'VIOLATO' ? ' (oltre soglia)' : ''
              }</td>`
          )
          .join('')}</tr>`
    )
    .join('');
  return `
    <table><thead><tr><th>Voce</th>${intestazioni
      .map((a) => `<th class="num">${esc(a)}</th>`)
      .join('')}</tr></thead><tbody>${righe}</tbody></table>
    ${
      sezione.indici.length > 0
        ? `<h3 style="font-size:12px">Indici per annualità</h3>
           <table><thead><tr><th>Indice</th><th>Soglia</th>${intestazioni
             .map((a) => `<th class="num">${esc(a)}</th>`)
             .join('')}</tr></thead><tbody>${indici}</tbody></table>`
        : ''
    }`;
}

function mappaHtml(sezione: Extract<SezioneReport, { tipo: 'mappa' }>): string {
  const intestazioni = sezione.anni.map(
    (a, k) => `${a}${sezione.tipi[k] === 'PROIEZIONE' ? ' (proiezione)' : ''}`
  );
  const indiceCosti = sezione.righe.findIndex((r) => r.etichetta === 'Costi della produzione');
  const righe = sezione.righe
    .map((r, idx) => {
      const principale = `<tr${r.forte ? ' class="tot"' : ''}><td>${esc(r.etichetta)}</td>${r.valori
        .map((v) => `<td class="num">${euro(v)}</td>`)
        .join('')}</tr>`;
      const sotto =
        idx === indiceCosti
          ? `<tr><td style="padding-left:14px;font-style:italic">di cui debito dell’ente</td>${sezione.debitiInseriti
              .map((d) => `<td class="num">${d > 0 ? euro(d) : '—'}</td>`)
              .join('')}</tr>`
          : '';
      return principale + sotto;
    })
    .join('');
  const indici = sezione.indici
    .map(
      (i) =>
        `<tr><td>${esc(i.codice)} — ${esc(i.nome)}</td><td>${esc(i.soglia)}</td>${i.valori
          .map(
            (v, k) =>
              `<td class="num">${v === null ? '—' : numero(v)}${
                i.esiti[k] === 'VIOLATO' ? ' (oltre soglia)' : ''
              }</td>`
          )
          .join('')}</tr>`
    )
    .join('');
  return `
    <table><thead><tr><th>Voce</th>${intestazioni
      .map((a) => `<th class="num">${esc(a)}</th>`)
      .join('')}</tr></thead><tbody>${righe}</tbody></table>
    ${
      sezione.indici.length > 0
        ? `<h3 style="font-size:12px">Indici per annualità</h3>
           <table><thead><tr><th>Indice</th><th>Soglia</th>${intestazioni
             .map((a) => `<th class="num">${esc(a)}</th>`)
             .join('')}</tr></thead><tbody>${indici}</tbody></table>`
        : ''
    }`;
}

function sezioneHtml(s: SezioneReport, allegati: AllegatiReport, allegatiAcclusi: boolean): string {
  const titolo = `<h2 style="font-size:14px;margin-top:24px">${esc(s.titolo)}</h2>`;
  // La nota non sta sotto la tabella: è un allegato, e qui resta il rimando.
  // Il rimando dice anche se l'allegato è accluso, così chi legge su carta sa
  // se il perché c'è o se sta altrove.
  const codice = allegati.perSezione[s.id];
  const nota = codice
    ? `<p class="note">Come si legge: allegato ${esc(codice)}${
        allegatiAcclusi ? '' : ' (non accluso a questa stampa)'
      }.</p>`
    : '';
  if (s.tipo === 'testo') {
    return `${titolo}${s.testo ? `<div class="md">${markdownInHtml(s.testo)}</div>` : ''}${nota}`;
  }
  if (s.tipo === 'prospetto') {
    return `${titolo}${prospettoHtml(s)}${nota}`;
  }
  if (s.tipo === 'mappa') {
    return `${titolo}${mappaHtml(s)}${nota}`;
  }
  if (s.voci.length === 0) return `${titolo}${nota}`;
  if (s.tipo === 'elenco') {
    return `${titolo}<ul>${s.voci
      .map((v) => `<li><strong>${esc(v.etichetta)}</strong> — ${esc(v.valore)}</li>`)
      .join('')}</ul>${nota}`;
  }
  return `${titolo}<table><tbody>${s.voci
    .map((v) => `<tr><td>${esc(v.etichetta)}</td><td>${esc(v.valore)}</td></tr>`)
    .join('')}</tbody></table>${nota}`;
}

/**
 * Il corpo HTML della stampa: solo dai dati del report composto. Il testo
 * dell'analisi passa da `markdownInHtml`, che escapa prima di convertire;
 * tutto il resto è escapato qui.
 */
export function htmlReport(r: ReportComposto): string {
  const avvisi =
    r.avvisi.length > 0
      ? `<div style="border:1px solid #fcd34d;background:#fffbeb;padding:10px 12px;margin:0 0 18px"><strong>Da leggere prima</strong><ul>${r.avvisi
          .map((a) => `<li>${esc(a)}</li>`)
          .join('')}</ul></div>`
      : '';
  const allegati = componiAllegati(r.sezioni);
  // Gli allegati entrano solo se l'operatore li ha scelti. Altrimenti resta il
  // rimando: il documento dice dove sta il perché senza stamparlo per tutti.
  const acclusi = r.inclusioni?.allegati === true;
  const sezioni = r.sezioni.map((s) => sezioneHtml(s, allegati, acclusi)).join('\n');
  const codaAllegati = acclusi ? htmlAllegati(allegati) : htmlRiferimentoAllegati(allegati);
  const piede = `<p class="note">Versione ${esc(r.versione ?? 'n/d')}${
    r.impronta ? ` · impronta del contenuto ${esc(r.impronta.slice(0, 16))}…` : ''
  }</p>`;
  return `${avvisi}${sezioni}${codaAllegati}${piede}`;
}
