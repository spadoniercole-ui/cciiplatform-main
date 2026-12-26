// src/lib/demo/percorsoRedigente.ts
//
// I DATI FITTIZI DELL'AMBIENTE DI PROVA DELLA FASE REDIGENTE (punto 22).
//
// Tutto qui dentro è inventato nel repository: nessun nome, importo o
// documento viene da un caso reale. L'azienda porta «Demo» nella ragione
// sociale, la PEC sta sotto `esempio.it`, il codice fiscale è una sequenza
// convenzionale. Il modulo è puro (niente database, niente React): il
// caricamento sta in `caricaPercorsoRedigente.ts`.

import { CHECKLIST_MINISTERIALE } from '@/lib/checklist/ministeriale';
import type { SezioneChecklist } from '@/lib/checklist/ministeriale';
import type { DatiFinanziariPeriodo } from '@/lib/xbrl/types';
import type { FattiVisura } from '@/lib/visura/fatti';
import type { TipoDocumentoCorredo } from '@/lib/documentiCorredo/costanti';
import type { ValoriPianoAzienda } from '@/lib/piano/pianoAziendale';
import type { AdesioneRiga } from '@/lib/proposta/inquadramento';

export const AZIENDA_DEMO_REDIGENTE = {
  ragioneSociale: 'Officina Meccanica Esempio Demo S.r.l.',
  codiceFiscale: '00000000104',
  partitaIva: '00000000104',
  codiceAteco: '25.62.00',
  formaGiuridica: 'Società a responsabilità limitata',
  indirizzo: 'Via dell’Esempio 22',
  citta: 'Pavia',
  provincia: 'PV',
  cap: '27100',
  capitaleSociale: 80_000,
  rappresentante: 'Paolo Esempio',
  ruoloRappresentante: 'Amministratore unico',
  numeroRea: 'PV-001104',
  pec: 'officina.esempio.demo@pec.esempio.it',
  annoCostituzione: 2012,
} as const;

export const SCENARIO_DEMO_REDIGENTE = {
  nome: 'Piano di risanamento — Officina Meccanica Esempio Demo S.r.l.',
  stato: 'BOZZA',
  tipoProposta: 'DA_DEFINIRE',
  origineProposta: 'Studio',
  tipoIstruttoria: 'PROPOSTA',
  strumentoProposta: 'ADR_57',
  dataDepositoProposta: '2026-11-20',
} as const;

export interface RigaPropostaDemoRedigente {
  categoria: string;
  dovuto: number;
  offerta: number;
  modalita: 'UNICA_SOLUZIONE' | 'RATEALE';
  rate: number | null;
  rango: string;
  adesione: AdesioneRiga | null;
  importoAderente: number | null;
  note: string;
}

export const PROPOSTA_DEMO_REDIGENTE: RigaPropostaDemoRedigente[] = [
  {
    categoria: 'Banca Popolare Esempio S.p.A.',
    dovuto: 480_000,
    offerta: 100,
    modalita: 'UNICA_SOLUZIONE',
    rate: null,
    rango: 'PRIVILEGIATO_IPOTECA',
    adesione: null,
    importoAderente: null,
    note: 'Riga dimostrativa del percorso di prova.',
  },
  {
    categoria: 'INPS',
    dovuto: 210_000,
    offerta: 45,
    modalita: 'RATEALE',
    rate: 48,
    rango: 'PRIVILEGIATO_GENERALE',
    adesione: 'PUBBLICO',
    importoAderente: null,
    note: 'Riga dimostrativa del percorso di prova.',
  },
  {
    categoria: 'Agenzia delle Entrate - Riscossione',
    dovuto: 110_000,
    offerta: 30,
    modalita: 'RATEALE',
    rate: 60,
    rango: 'PRIVILEGIATO_GENERALE',
    adesione: 'PUBBLICO',
    importoAderente: null,
    note: 'Riga dimostrativa del percorso di prova.',
  },
  {
    categoria: 'Fornitori chirografari dimostrativi',
    dovuto: 190_000,
    offerta: 25,
    modalita: 'UNICA_SOLUZIONE',
    rate: null,
    rango: 'CHIROGRAFARIO',
    adesione: 'ADERENTE',
    importoAderente: 150_000,
    note: 'Riga dimostrativa del percorso di prova.',
  },
];

const dati = (parziale: Partial<DatiFinanziariPeriodo>): DatiFinanziariPeriodo => ({
  ricaviVendite: 0,
  valoreProduzione: 0,
  costiProduzione: 0,
  ebit: 0,
  ammortamenti: 0,
  ebitda: 0,
  oneriFinanziari: 0,
  utileEsercizio: 0,
  totaleAttivo: 0,
  attivoCircolante: 0,
  disponibilitaLiquide: 0,
  immobilizzazioni: 0,
  patrimonioNetto: 0,
  totaleDebiti: 0,
  debitiBanche: 0,
  debitiFornitori: 0,
  debitiTributari: 0,
  debitiPrevidenziali: 0,
  passivoCorrente: 0,
  creditiClienti: 0,
  ...parziale,
});

export const BILANCI_DEMO_REDIGENTE: {
  anno: number;
  nomeFile: string;
  dati: DatiFinanziariPeriodo;
}[] = [
  {
    anno: 2025,
    nomeFile: 'bilancio-demo-2025.xbrl',
    dati: dati({
      ricaviVendite: 1_250_000,
      valoreProduzione: 1_320_000,
      costiProduzione: 1_270_000,
      costiPersonale: 520_000,
      salariStipendi: 390_000,
      oneriSociali: 130_000,
      ebit: 50_000,
      ammortamenti: 70_000,
      ebitda: 120_000,
      oneriFinanziari: 38_000,
      utileEsercizio: 8_000,
      totaleAttivo: 1_450_000,
      attivoCircolante: 820_000,
      disponibilitaLiquide: 45_000,
      immobilizzazioni: 630_000,
      patrimonioNetto: 280_000,
      totaleDebiti: 1_050_000,
      debitiBanche: 480_000,
      debitiFornitori: 190_000,
      debitiTributari: 110_000,
      debitiPrevidenziali: 210_000,
      passivoCorrente: 720_000,
      creditiClienti: 430_000,
    }),
  },
  {
    anno: 2024,
    nomeFile: 'bilancio-demo-2024.xbrl',
    dati: dati({
      ricaviVendite: 1_180_000,
      valoreProduzione: 1_240_000,
      costiProduzione: 1_200_000,
      costiPersonale: 500_000,
      salariStipendi: 375_000,
      oneriSociali: 125_000,
      ebit: 40_000,
      ammortamenti: 68_000,
      ebitda: 108_000,
      oneriFinanziari: 36_000,
      utileEsercizio: 4_000,
      totaleAttivo: 1_400_000,
      attivoCircolante: 790_000,
      disponibilitaLiquide: 38_000,
      immobilizzazioni: 610_000,
      patrimonioNetto: 290_000,
      totaleDebiti: 1_000_000,
      debitiBanche: 470_000,
      debitiFornitori: 180_000,
      debitiTributari: 105_000,
      debitiPrevidenziali: 195_000,
      passivoCorrente: 690_000,
      creditiClienti: 410_000,
    }),
  },
];

export const VISURA_DEMO_REDIGENTE = {
  denominazione: AZIENDA_DEMO_REDIGENTE.ragioneSociale,
  codiceFiscale: AZIENDA_DEMO_REDIGENTE.codiceFiscale,
  partitaIva: AZIENDA_DEMO_REDIGENTE.partitaIva,
  formaGiuridica: AZIENDA_DEMO_REDIGENTE.formaGiuridica,
  indirizzo: AZIENDA_DEMO_REDIGENTE.indirizzo,
  citta: AZIENDA_DEMO_REDIGENTE.citta,
  provincia: AZIENDA_DEMO_REDIGENTE.provincia,
  cap: AZIENDA_DEMO_REDIGENTE.cap,
  capitaleSociale: AZIENDA_DEMO_REDIGENTE.capitaleSociale,
  annoCostituzione: AZIENDA_DEMO_REDIGENTE.annoCostituzione,
  rappresentante: AZIENDA_DEMO_REDIGENTE.rappresentante,
  ruoloRappresentante: AZIENDA_DEMO_REDIGENTE.ruoloRappresentante,
  oggettoSociale:
    'Lavorazione meccanica di precisione per conto terzi. Dati fittizi dell’ambiente di prova.',
  addetti: 18,
} as unknown as FattiVisura;

const SEZIONI_SCREENING_DEMO = [
  {
    numero: '1',
    titolo: 'Posizione verso l’ente e piani di rientro',
    domande: [
      {
        id: 'RD1.1',
        domanda:
          'L’impresa ha definito un piano di rientro per la posizione debitoria verso l’ente?',
        aCuraDi: 'azienda',
        peso: 'ALTA',
        indicazioneSeNo: 'Sì = piano presente; No = piano assente.',
      },
      {
        id: 'RD1.2',
        domanda: 'Le rate scadute del piano di rientro sono state versate nei termini?',
        aCuraDi: 'azienda',
        peso: 'MEDIA',
        indicazioneSeNo: 'Sì = versamenti regolari; No = rate scadute.',
      },
    ],
  },
  {
    numero: '2',
    titolo: 'Comunicazioni e trasparenza documentale',
    domande: [
      {
        id: 'RD2.1',
        domanda: 'Le comunicazioni verso l’ente risultano aggiornate?',
        aCuraDi: 'azienda',
        peso: 'MEDIA',
        indicazioneSeNo: 'Sì = comunicazioni aggiornate; No = comunicazioni ferme.',
      },
      {
        id: 'RD2.2',
        domanda: 'Il bilancio dell’ultimo esercizio è stato depositato nei termini?',
        aCuraDi: 'azienda',
        peso: 'ALTA',
        indicazioneSeNo: 'Sì = deposito regolare; No = deposito mancante o tardivo.',
      },
    ],
  },
] as unknown as SezioneChecklist[];

export const SCREENING_DEMO_REDIGENTE = {
  direttrici: [
    { nome: 'Gestione del credito', prodotti: ['Piani di rientro', 'Comunicazioni'] },
    { nome: 'Trasparenza documentale', prodotti: ['Bilanci', 'Visura'] },
  ],
  sezioni: SEZIONI_SCREENING_DEMO,
  risposte: [
    { domandaId: 'RD1.1', risposta: true, note: 'Piano dimostrativo già predisposto nella demo.' },
    {
      domandaId: 'RD1.2',
      risposta: false,
      note: 'Risposta dimostrativa: una rata scaduta nel piano fittizio.',
    },
    { domandaId: 'RD2.1', risposta: true, note: null },
    { domandaId: 'RD2.2', risposta: true, note: null },
  ],
  relazione:
    'Relazione di screening dimostrativa — dati fittizi. L’impresa presenta un’esposizione verso l’ente di 210.000 euro e un piano di rientro dimostrativo con una rata scaduta. Il bilancio 2025 mostra ricavi per 1.250.000 euro e un patrimonio netto di 280.000 euro. Nessun dato reale è contenuto in questo testo.',
};

export const TEST_PRATICO_DEMO_REDIGENTE = {
  debito: {
    debitoScaduto: 310_000,
    diCuiIscrizioniARuolo: 110_000,
    debitoRiscadenziatoOMoratorie: 220_000,
    lineeCreditoNonRinnovabili: 90_000,
    rateFinanziamentiScadenza2Anni: 240_000,
    investimentiIniziativeIndustriali: 80_000,
    dismissioniCespitiORami: 40_000,
    nuoviConferimentiEFinanziamenti: 60_000,
    molNettoNegativoPrimoAnno: 0,
    stralcioRitenutoRagionevole: 0,
  },
  flussi: {
    molProspetticoNormalizzato: 165_000,
    investimentiMantenimentoAnnui: 55_000,
    imposteRedditoAnnue: 18_000,
    inEquilibrioDalSecondoAnno: true,
  },
};

export const PIANO_DEMO_REDIGENTE: ValoriPianoAzienda = {
  ricaviVendite: { '2026': 1_320_000, '2027': 1_410_000, '2028': 1_480_000 },
  altriRicavi: { '2026': 25_000, '2027': 25_000, '2028': 25_000 },
  costiOperativi: { '2026': 1_080_000, '2027': 1_140_000, '2028': 1_190_000 },
  ammortamenti: { '2026': 72_000, '2027': 74_000, '2028': 76_000 },
  oneriFinanziari: { '2026': 35_000, '2027': 31_000, '2028': 27_000 },
  investimenti: { '2026': 80_000, '2027': 80_000, '2028': 70_000 },
  creditiClienti: { '2026': 450_000, '2027': 470_000, '2028': 490_000 },
  debitiFornitori: { '2026': 185_000, '2027': 190_000, '2028': 195_000 },
  debitiBanche: { '2026': 440_000, '2027': 390_000, '2028': 340_000 },
  apportiSoci: { '2026': 50_000 },
};

export interface DocumentoCorredoDemoRedigente {
  tipo: TipoDocumentoCorredo;
  testo: string;
}

export const DOCUMENTI_CORREDO_DEMO_REDIGENTE: DocumentoCorredoDemoRedigente[] = [
  {
    tipo: 'ASSEVERAZIONE',
    testo:
      '# Asseverazione della proposta\n\nDocumento dimostrativo — dati fittizi dell’ambiente di prova redigente.\n\nIl sottoscritto professionista assevera che la proposta di «Officina Meccanica Esempio Demo S.r.l.» si fonda sul piano dimostrativo allegato, con ricavi previsti per 1.320.000 euro nel primo anno e un piano di rientro verso l’ente di 48 rate.\n\nNessun dato reale, nome o importo appartiene a un caso di specie.\n\n## Documenti considerati\n\n- Bilancio dimostrativo 2024 e 2025\n- Piano aziendale dimostrativo\n- Posizione verso l’ente di 210.000 euro (valore fittizio)',
  },
  {
    tipo: 'CONVOCAZIONE',
    testo:
      '# Convocazione all’incontro\n\nDocumento dimostrativo — dati fittizi dell’ambiente di prova redigente.\n\nÈ convocato un incontro dimostrativo con i creditori di «Officina Meccanica Esempio Demo S.r.l.» per illustrare la proposta e il piano di risanamento.\n\n## Ordine del giorno\n\n- Presentazione dell’azienda e della posizione debitoria\n- Illustrazione delle offerte ai creditori\n- Calendario dei versamenti\n\nLa data e il luogo sono segnaposto dimostrativi e non corrispondono a un incontro reale.',
  },
  {
    tipo: 'VERBALE',
    testo:
      '# Verbale dell’incontro\n\nDocumento dimostrativo — dati fittizi dell’ambiente di prova redigente.\n\n## Presenti\n\n- «Officina Meccanica Esempio Demo S.r.l.» — amministratore unico\n- Professionista incaricato\n- Creditori dimostrativi\n\n## Punti trattati\n\n- Proposta ai creditori con quattro righe dimostrative\n- Piano aziendale 2026–2028\n- Test pratico e checklist ministeriale\n\n## Accordi raggiunti\n\nNessun accordo reale: il verbale serve solo a mostrare il documento di corredo. Per i punti non discussi si scrive «non risulta».',
  },
  {
    tipo: 'MEMORIA',
    testo:
      '# Memoria illustrativa\n\nDocumento dimostrativo — dati fittizi dell’ambiente di prova redigente.\n\nLa memoria illustra in sintesi la proposta di «Officina Meccanica Esempio Demo S.r.l.»: offerta ai creditori, piano di sviluppo, sostenibilità del debito e documenti di corredo.\n\n## Dati dimostrativi\n\n- Ricavi 2025: 1.250.000 euro\n- Patrimonio netto 2025: 280.000 euro\n- Debito verso l’ente: 210.000 euro\n\nTutti gli importi sono inventati nel repository e servono solo alla dimostrazione.',
  },
];

/** Le 56 risposte fisse della Check List Ministeriale per la demo redigente. */
export function risposteChecklistDemoRedigente(): {
  domandaId: string;
  risposta: boolean;
  note: string | null;
}[] {
  let conteggio = 0;
  return CHECKLIST_MINISTERIALE.flatMap((sezione) =>
    sezione.domande.map((domanda) => {
      const indice = conteggio++;
      const risposta = indice % 9 !== 0;
      return {
        domandaId: domanda.id,
        risposta,
        note: risposta
          ? 'Risposta dimostrativa del percorso di prova.'
          : 'Risposta dimostrativa: punto da completare nel piano.',
      };
    })
  );
}
