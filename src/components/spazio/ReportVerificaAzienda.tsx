'use client';

// IL NUOVO REPORT — la pagina «Verifica azienda» diventa il documento.
//
// Le schede della pagina dicono tutto in colori, numeri e poche parole:
// questo e il report. Sostituisce la montagna di prosa: i testi del vecchio
// report restano la fonte delle Conclusioni, che l'AI riduce a poche righe.
// L'operatore sceglie quali allegati accludere prima di stampare.

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { FileText, Loader2, Printer, RefreshCw } from 'lucide-react';
import { generaConclusioniReportAction } from '@/app/actions/reportVerificaAzienda';
import { FotografiaComplessivaView } from './FotografiaComplessiva';
import { VOCI_PROIEZIONE } from '@/lib/contabile/proiezione';
import { RANGHI } from '@/lib/triage/scenari';
import { indiciVisibili, valoreIndice } from '@/lib/xbrl/indiciVisibili';
import { breakEvenAccordo } from '@/lib/posizionePratica/breakEven';
import {
  formattaDecimale,
  formattaEuro,
  formattaPercentuale,
  formattaSoglia,
} from '@/lib/formato/numeri';
import type { FotografiaVerificaAzienda } from '@/lib/verificaAzienda/fotografia';
import type { FotografiaComplessiva } from '@/lib/verificaAzienda/interpolazione';
import type {
  AsseContabileVerificaAzienda,
  RiepilogoNota,
} from '@/lib/verificaAzienda/letturaVerifica';
import type { PianoInEssere } from '@/lib/posizionePratica/pianoInEssere';
import type { EsitoChecklist } from '@/lib/checklistDocumentale/stato';

const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';

const num = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaDecimale(n, 2) : 'n/d';

const pct = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaPercentuale(n) : '—';

const STATO_PIANO: Record<string, string> = {
  RISPETTATO: 'rispettato',
  IN_RITARDO: 'in ritardo',
  SOSPESO: 'sospeso',
  NON_DISPONIBILE: 'non disponibile',
};

function fonteImporto(r: {
  codice: string;
  fonte: string;
  calcolabile: boolean;
  motivo: string | null;
}): string {
  if (r.calcolabile) {
    return r.codice === 'ACCORDO'
      ? 'soglia minima stabilita dall’ente per il riscontro della proposta; non è un recupero'
      : r.fonte;
  }
  const motivo = (r.motivo ?? 'dati insufficienti')
    .replace(/accertato/gi, 'certificato')
    .replace(/Parametri di Spazio/gi, 'parametri dell’ente')
    .replace(/triage/gi, 'parametri dell’ente');
  return `Non si calcola: ${motivo}.`;
}

export interface ReportAmministrativa {
  etichetta: string;
  esito: string;
  copertura: string;
  verificataIl: string | null;
  debitoTotale: number | null;
  debitoFonte: string | null;
  debitoIl: string | null;
}

export interface ReportContabile {
  anniXbrl: number;
  visuraIl: string | null;
  parametriPresenti: boolean;
  completa: boolean;
}

export interface ReportQuestionario {
  titolo: string;
  domande: {
    id: string;
    domanda: string;
    risposta: string;
    rispostaNegativa?: 'SI' | 'NO' | null;
    lettura?: 'POSITIVA' | 'NEGATIVA' | null;
  }[];
}

export interface ReportAnalisiChecklist {
  etichetta: string;
  dettaglio: string;
  totale: number;
  risposte: number;
  mancanti: number;
  chiuse: number;
  positive: number;
  negative: number;
  percentualeNegative: number | null;
  direttrici: {
    titolo: string;
    prodotti: number;
    percentualeProdotti: number;
    voci: number;
    risposte: number;
    positive: number;
    negative: number;
    percentualeNegative: number | null;
  }[];
  criticita: { direttrice: string; prodotto: string; domanda: string; risposta: string }[];
  mancanze: string[];
}

interface AllegatiScelti {
  analisi: boolean;
  checklist: boolean;
  note: boolean;
  questionario: boolean;
}

const VOCI_ALLEGATI: { chiave: keyof AllegatiScelti; etichetta: string; descrizione: string }[] = [
  {
    chiave: 'analisi',
    etichetta: 'Analisi di inquadramento',
    descrizione:
      'Il testo della relazione di inquadramento, se generato. Può essere precedente al report e non è aggiornato.',
  },
  {
    chiave: 'checklist',
    etichetta: 'Checklist documentale',
    descrizione: 'I 29 documenti richiesti al debitore (percorso Redigente), con stato e note.',
  },
  {
    chiave: 'note',
    etichetta: 'Note «Come si legge»',
    descrizione: 'Le spiegazioni dei blocchi, per chi controlla il dato.',
  },
  {
    chiave: 'questionario',
    etichetta: 'Questionario per direttrici',
    descrizione: 'Le domande della check list dei prodotti, raggruppate per direttrice.',
  },
];

const NOTE_SPIEGAZIONI: { titolo: string; testo: string }[] = [
  {
    titolo: 'Come si legge la verifica azienda',
    testo:
      'La verifica amministrativa legge il credito vantato e la situazione dell’azienda; la verifica contabile legge i bilanci depositati e le annualità calcolate. La fotografia aziendale mette insieme queste due letture: le colonne del prospetto contabile e, sul credito vantato, i tre scenari dell’ente.',
  },
  {
    titolo: 'Asse della contabile',
    testo:
      '«Storico» è il dato depositato nel bilancio. «Calcolato» è il dato costruito per differenza dal prospetto contabile fino all’anno della verifica: non è un bilancio depositato né una previsione.',
  },
  {
    titolo: 'Come si leggono gli indici',
    testo:
      'Gli indici sono quelli abilitati dall’ente e si calcolano sui dati del bilancio. Il DSCR non si calcola dal bilancio depositato: serve il servizio del debito, che non è un dato di bilancio.',
  },
  {
    titolo: 'Come si leggono i tre scenari',
    testo:
      'L’accordo non è un recupero: misura la capacità dell’azienda di rispondere del credito con la cassa che ha e con quella che l’esercizio produce. La soglia di riscontro è la percentuale minima che la proposta deve rispettare. Le percentuali di liquidazione e cram down sono i parametri dell’ente; quando il rango del credito non è indicato, le due procedure si calcolano sulle quote classificate della certificazione. La perdita è calcolata sul credito intero e le quote non classificate restano fuori dal calcolo.',
  },
  {
    titolo: 'Validità della fotografia',
    testo:
      'Il documento è messo a disposizione della direzione dell’ente per le valutazioni del caso. La fotografia riporta i bilanci depositati e le annualità calcolate per differenza dal prospetto contabile, senza aggiungere previsioni; la verifica amministrativa resta il dato del credito vantato. Nessuna conclusione giuridica.',
  },
];

function PassoTitolo({
  numero,
  titolo,
  obiettivo,
}: {
  numero: number;
  titolo: string;
  obiettivo?: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-300 text-[10px] font-bold text-slate-600">
        {numero}
      </span>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">{titolo}</p>
        {obiettivo && <p className="text-[11px] text-slate-500 leading-relaxed">{obiettivo}</p>}
      </div>
    </div>
  );
}

function Foglio({ children, nuovaPagina = true }: { children: ReactNode; nuovaPagina?: boolean }) {
  return (
    <section
      className={`rounded-xl border border-slate-200 bg-white p-5 space-y-3 ${
        nuovaPagina ? 'salto-pagina' : ''
      } print:rounded-none print:border-0 print:p-0`}
    >
      {children}
    </section>
  );
}

export function ReportVerificaAzienda({
  nomeSchema,
  aziendaId,
  ragioneSociale,
  codice,
  tipoSpazio = 'NON_ENTE',
  versione,
  generatoIl,
  amministrativa,
  contabile,
  pianoInEssere,
  complessiva,
  fotografia,
  nota,
  asse,
  indiciAbilitati,
  analisi,
  questionario,
  checklist,
  analisiChecklist,
  sintesiIniziale,
}: {
  nomeSchema: string;
  aziendaId: number;
  ragioneSociale: string;
  codice: string | null;
  tipoSpazio?: 'ENTE' | 'NON_ENTE';
  versione: string;
  generatoIl: string;
  amministrativa: ReportAmministrativa | null;
  contabile: ReportContabile | null;
  pianoInEssere: PianoInEssere | null;
  complessiva: FotografiaComplessiva | null;
  fotografia: FotografiaVerificaAzienda | null;
  nota: RiepilogoNota | null;
  asse: AsseContabileVerificaAzienda | null;
  indiciAbilitati: string[];
  analisi: string | null;
  questionario: ReportQuestionario[];
  checklist: EsitoChecklist | null;
  analisiChecklist: ReportAnalisiChecklist | null;
  sintesiIniziale: string;
}) {
  const vociAllegati = VOCI_ALLEGATI.filter(
    (v) => v.chiave !== 'checklist' || tipoSpazio === 'NON_ENTE'
  );
  const [allegati, setAllegati] = useState<AllegatiScelti>({
    analisi: false,
    checklist: false,
    note: false,
    questionario: false,
  });
  const [nessunaSelezione, setNessunaSelezione] = useState(false);
  const sceltaAllegati = nessunaSelezione || Object.values(allegati).some(Boolean);
  const [conclusione, setConclusione] = useState(sintesiIniziale);
  const [origine, setOrigine] = useState<'INIZIALE' | 'AI' | 'DETERMINISTICA'>('INIZIALE');
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);

  const genera = async () => {
    setInCorso(true);
    setErrore(null);
    setAvviso(null);
    const r = await generaConclusioniReportAction(nomeSchema, aziendaId);
    setInCorso(false);
    if (!r.success || !r.conclusione) {
      setErrore(r.error ?? 'Conclusioni non generate. Resta il testo iniziale.');
      return;
    }
    setConclusione(r.conclusione);
    setOrigine(r.origine === 'AI' ? 'AI' : 'DETERMINISTICA');
    setAvviso(r.avviso ?? null);
  };

  const anni = fotografia?.anni ?? [];
  const notaMostrata =
    nota && ((nota.continuita ?? '').trim().length > 0 || (nota.piani ?? '').trim().length > 0)
      ? nota
      : null;
  const indiciRiga = indiciVisibili(
    indiciAbilitati,
    anni[0]?.indici ?? [],
    anni[0]?.altriIndici ?? []
  );
  const be = fotografia
    ? breakEvenAccordo({
        credito: fotografia.credito,
        disponibilita: fotografia.capacita.disponibilita,
        flusso: fotografia.capacita.flusso,
        liquidazioneNetta:
          fotografia.scenari.find((s) => s.codice === 'LIQUIDAZIONE')?.recupero ?? null,
        cramDownNetto: fotografia.scenari.find((s) => s.codice === 'CRAM_DOWN')?.recupero ?? null,
      })
    : null;
  const direttricePiuCritica =
    analisiChecklist && analisiChecklist.direttrici.length > 0
      ? ([...analisiChecklist.direttrici]
          .filter((d) => d.percentualeNegative !== null && d.negative > 0)
          .sort((a, b) => (b.percentualeNegative ?? 0) - (a.percentualeNegative ?? 0))[0] ?? null)
      : null;
  type ChiavePasso =
    'verifiche' | 'complessiva' | 'fotografia' | 'scenari' | 'nota' | 'checklist' | 'conclusioni';
  const passiVisibili: ChiavePasso[] = ['verifiche'];
  if (complessiva || analisiChecklist) passiVisibili.push('complessiva');
  passiVisibili.push('fotografia');
  if (fotografia && fotografia.scenari.length > 0) passiVisibili.push('scenari');
  if (notaMostrata) passiVisibili.push('nota');
  if (analisiChecklist) passiVisibili.push('checklist');
  passiVisibili.push('conclusioni');
  const numeroPasso = (chiave: ChiavePasso) => passiVisibili.indexOf(chiave) + 1;
  const righeConclusione = conclusione.split('\n').filter((r) => r.trim().length > 0);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 print:hidden">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Allegati da accludere alla stampa
        </p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          <label
            key="nessuna"
            className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={nessunaSelezione}
              onChange={(e) => {
                const attiva = e.target.checked;
                setNessunaSelezione(attiva);
                if (attiva)
                  setAllegati({
                    analisi: false,
                    checklist: false,
                    note: false,
                    questionario: false,
                  });
              }}
              className="mt-0.5"
            />
            <span>
              <span className="font-bold">Nessuna selezione</span>
              <span className="block text-[10px] text-slate-500 mt-0.5">
                Stampa il report senza allegati. Le altre voci si oscurano.
              </span>
            </span>
          </label>
          {vociAllegati.map((v) => (
            <label
              key={v.chiave}
              className={`flex items-start gap-2 text-xs text-slate-700 ${nessunaSelezione ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <input
                type="checkbox"
                checked={allegati[v.chiave]}
                disabled={nessunaSelezione}
                onChange={(e) => {
                  const attiva = e.target.checked;
                  if (attiva) setNessunaSelezione(false);
                  setAllegati((a) => ({ ...a, [v.chiave]: attiva }));
                }}
                className="mt-0.5"
              />
              <span>
                <span className="font-bold">{v.etichetta}</span>
                <span className="block text-[10px] text-slate-500 mt-0.5">{v.descrizione}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void genera()}
            disabled={inCorso || !sceltaAllegati}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {inCorso ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
            {origine === 'AI' ? 'Rigenera conclusioni (AI)' : 'Genera conclusioni (AI)'}
          </button>
          {!sceltaAllegati && (
            <span className="text-[10px] text-amber-800">
              Scegli prima gli allegati (anche «Nessuna selezione») per attivare le conclusioni AI.
            </span>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-700 hover:border-blue-400 hover:text-blue-700"
          >
            <Printer className="w-3 h-3" /> Stampa / PDF
          </button>
          <span className="text-[10px] text-slate-500">
            Dalla stampa del browser scegli «Salva come PDF».
          </span>
        </div>
        {errore && (
          <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {errore}
          </p>
        )}
        {avviso && (
          <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
            {avviso}
          </p>
        )}
      </div>

      <div className="mx-auto max-w-4xl space-y-4 text-slate-900 print:max-w-none print:space-y-0">
        <Foglio nuovaPagina={false}>
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h1 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600 print:hidden" /> Verifica azienda —{' '}
                {ragioneSociale}
              </h1>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Report · piattaforma {versione} · generato il {generatoIl}
              </p>
            </div>
            {codice && (
              <Link
                href={`/spazio/${codice}/aziende/${aziendaId}`}
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 hover:text-blue-800 print:hidden"
              >
                Anagrafica azienda
              </Link>
            )}
          </div>

          <PassoTitolo
            numero={numeroPasso('verifiche')}
            titolo="Le due verifiche, ciascuna con il suo stato"
            obiettivo="Sapere che cosa dicono la verifica amministrativa (il credito e la situazione dell’azienda) e la contabile (i numeri depositati), e se sono complete."
          />
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 break-inside-avoid">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Verifica amministrativa
                </h2>
                {amministrativa && (
                  <span
                    className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                      amministrativa.esito === 'ROSSO'
                        ? 'bg-red-50 text-red-700'
                        : amministrativa.esito === 'GIALLO'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {amministrativa.etichetta}
                  </span>
                )}
              </div>
              {amministrativa ? (
                <>
                  <p className="text-[11px] text-slate-500">
                    Copertura {amministrativa.copertura}
                    {amministrativa.verificataIl
                      ? ` · verificata il ${new Date(
                          amministrativa.verificataIl
                        ).toLocaleDateString('it-IT')}`
                      : ''}
                  </p>
                  <p className="text-xs text-slate-700">
                    Credito vantato:{' '}
                    <strong className="text-base tabular-nums">
                      {euro(amministrativa.debitoTotale)}
                    </strong>
                    {amministrativa.debitoFonte ? (
                      <span className="block text-[10px] text-slate-500 mt-0.5">
                        {amministrativa.debitoFonte}
                        {amministrativa.debitoIl
                          ? ` · memorizzato il ${amministrativa.debitoIl}`
                          : ''}
                      </span>
                    ) : (
                      <span className="block text-[10px] text-amber-800 mt-0.5">
                        Credito vantato non ancora memorizzato: la verifica amministrativa non è
                        chiusa.
                      </span>
                    )}
                  </p>
                </>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Nessun esito disponibile: la verifica amministrativa non è ancora stata eseguita.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 break-inside-avoid">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Verifica contabile
              </h2>
              {contabile ? (
                <>
                  <p className="text-[11px] text-slate-500">
                    {contabile.anniXbrl > 0
                      ? `${contabile.anniXbrl} annualità XBRL`
                      : 'Nessun bilancio XBRL caricato'}
                    {contabile.visuraIl
                      ? ` · visura ${contabile.visuraIl}`
                      : ' · visura da acquisire'}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Parametri ente:{' '}
                    <span className="font-bold">
                      {contabile.parametriPresenti ? 'compilati' : 'da compilare'}
                    </span>
                  </p>
                  <p
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      contabile.completa ? 'text-emerald-700' : 'text-amber-800'
                    }`}
                  >
                    {contabile.completa ? 'Dato storico completo' : 'Dato storico da completare'}
                  </p>
                </>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Nessun dato storico disponibile: visura, parametri e bilanci si acquisiscono nella
                  verifica contabile.
                </p>
              )}
            </div>
          </div>
        </Foglio>

        {(complessiva || analisiChecklist) && (
          <Foglio>
            <PassoTitolo
              numero={numeroPasso('complessiva')}
              titolo="Fotografia complessiva"
              obiettivo="Incrociare le due letture in una sola: che cosa dicono l’amministrativa e la contabile, dove concordano e dove divergono."
            />
            {complessiva && <FotografiaComplessivaView complessiva={complessiva} />}
            {analisiChecklist && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1 break-inside-avoid">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Check list dei prodotti
                </p>
                <p className="text-[11px] font-bold text-slate-900">
                  {analisiChecklist.etichetta} · {analisiChecklist.risposte}/
                  {analisiChecklist.totale} risposte
                  {analisiChecklist.mancanti > 0
                    ? ` · ${analisiChecklist.mancanti} senza risposta`
                    : ''}
                </p>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {analisiChecklist.positive} lette come positive · {analisiChecklist.negative}{' '}
                  lette come negative
                  {analisiChecklist.percentualeNegative !== null
                    ? ` (${analisiChecklist.percentualeNegative}% delle domande chiuse)`
                    : ''}
                  {direttricePiuCritica
                    ? ` · direttrice con la quota più alta di risposte negative: ${direttricePiuCritica.titolo} (${direttricePiuCritica.negative} negative su ${direttricePiuCritica.positive + direttricePiuCritica.negative} risposte chiuse, ${direttricePiuCritica.percentualeNegative}%)`
                    : ' · nessuna risposta negativa'}
                  .
                </p>
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  Analisi completa al passo {numeroPasso('checklist')}.
                </p>
              </div>
            )}
          </Foglio>
        )}

        <Foglio>
          <PassoTitolo
            numero={numeroPasso('fotografia')}
            titolo="Fotografia — colonne del prospetto contabile"
            obiettivo="Leggere anno per anno i valori depositati e le annualità calcolate per differenza dal prospetto contabile, con gli indici e la loro soglia."
          />
          {asse && (
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Asse della contabile: base {asse.annoBase ?? '—'}, ultimo bilancio{' '}
              {asse.annoUltimoBilancio ?? '—'}, verifica {asse.annoVerifica}
              {asse.annualitaCalcolate.length > 0
                ? ` · annualità calcolate: ${asse.annualitaCalcolate.join(', ')}`
                : ''}
            </p>
          )}
          {fotografia?.motivo && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              {fotografia.motivo}
            </p>
          )}
          {anni.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-[9px] uppercase text-slate-400 border-b border-slate-200">
                      <th className="text-left py-1.5 pr-2">Voce</th>
                      {anni.map((c) => (
                        <th key={c.anno} className="text-right py-1.5 px-1 whitespace-nowrap">
                          {c.anno}
                          <span
                            className={`block text-[8px] font-normal ${
                              c.tipo === 'CALCOLATO' ? 'text-blue-500' : 'text-slate-400'
                            }`}
                          >
                            {c.tipo === 'CALCOLATO' ? 'calcolato' : 'storico'}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {VOCI_PROIEZIONE.map((v) => (
                      <tr key={String(v.chiave)}>
                        <td className="py-1 pr-2 text-slate-600">{v.etichetta}</td>
                        {anni.map((c) => (
                          <td
                            key={c.anno}
                            className="py-1 px-1 text-right tabular-nums text-slate-800"
                          >
                            {euro(c.dati[v.chiave] as number | undefined)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-[10px] text-slate-500 leading-relaxed">
                La crescita dei debiti verso l’ente è costruita per differenza dal prospetto
                contabile e non è un dato depositato. Il totale dei debiti comprende i debiti già
                esposti in bilancio e la crescita accumulata.
              </p>

              {indiciRiga.length > 0 && (
                <div className="overflow-x-auto pt-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Indici per colonna
                  </p>
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="text-[9px] uppercase text-slate-400 border-b border-slate-200">
                        <th className="text-left py-1.5 pr-2">Indice</th>
                        <th className="text-right py-1.5 px-1">Soglia</th>
                        {anni.map((c) => (
                          <th key={c.anno} className="text-right py-1.5 px-1">
                            {c.anno}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {indiciRiga.map((ind) => (
                        <tr key={ind.codice}>
                          <td className="py-1 pr-2 text-slate-700">
                            <span className="font-mono text-[9px] text-slate-400 mr-1">
                              {ind.codice}
                            </span>
                            {ind.nome}
                          </td>
                          <td className="py-1 px-1 text-right text-slate-500 text-[10px]">
                            {formattaSoglia(ind.soglia)}
                          </td>
                          {anni.map((c) => {
                            const val = valoreIndice(c, ind.codice);
                            return (
                              <td
                                key={c.anno}
                                title={val?.note ?? ind.motivoNonCalcolabile}
                                className={`py-1 px-1 text-right tabular-nums ${
                                  val?.esito === 'VIOLATO'
                                    ? 'text-red-700 font-bold'
                                    : val?.esito === 'OK'
                                      ? 'text-emerald-700'
                                      : 'text-slate-400'
                                }`}
                              >
                                {val ? num(val.valore) : ind.motivoNonCalcolabile ? 'n/d' : '—'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Foglio>

        {fotografia && fotografia.scenari.length > 0 && (
          <Foglio>
            <PassoTitolo
              numero={numeroPasso('scenari')}
              titolo="Tre scenari sul credito vantato"
              obiettivo="Misurare la capacità di risposta dell’azienda all’accordo e stimare il recupero in liquidazione e in cram down con le percentuali dell’ente."
            />
            <p className="text-[11px] text-slate-600">
              Credito vantato: <strong className="tabular-nums">{euro(fotografia.credito)}</strong>
              {fotografia.rango
                ? ` · rango ${RANGHI.find((r) => r.codice === fotografia.rango)?.etichetta ?? fotografia.rango}`
                : ' · rango non indicato'}
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {fotografia.scenari.map((s) => {
                const bordo =
                  s.codice === 'ACCORDO'
                    ? 'border-blue-200 bg-blue-50/60'
                    : s.codice === 'LIQUIDAZIONE'
                      ? 'border-amber-200 bg-amber-50/50'
                      : 'border-slate-200 bg-white';
                return (
                  <div
                    key={s.codice}
                    className={`rounded-xl border p-3 space-y-1.5 break-inside-avoid ${bordo}`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        {s.nome}
                      </p>
                      {s.percentuale !== null && (
                        <span className="text-[10px] text-slate-500 tabular-nums">
                          {pct(s.percentuale)}
                        </span>
                      )}
                    </div>
                    {s.calcolabile ? (
                      <>
                        {s.codice === 'ACCORDO' ? (
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {s.dettaglio}
                          </p>
                        ) : (
                          <>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <p className="text-[9px] uppercase tracking-wider text-slate-400">
                                  Recupero stimato
                                </p>
                                <p className="text-sm font-bold tabular-nums text-slate-900">
                                  {euro(s.recupero)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[9px] uppercase tracking-wider text-slate-400">
                                  Perdita sul credito intero
                                </p>
                                <p
                                  className={`text-sm font-bold tabular-nums ${
                                    (s.perdita ?? 0) > 0 ? 'text-red-700' : 'text-emerald-700'
                                  }`}
                                >
                                  {euro(s.perdita)}
                                </p>
                              </div>
                            </div>
                            <p className="text-[10px] text-slate-500 leading-relaxed">
                              {s.dettaglio}
                              {!s.dettaglio.includes('credito intero') &&
                                ' Stima sulle percentuali dell’ente; la perdita è calcolata sul credito intero.'}
                            </p>
                          </>
                        )}
                      </>
                    ) : (
                      <p className="text-[10px] text-amber-800 leading-relaxed">
                        Non calcolabile: {s.motivo ?? 'dati incompleti'}.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {(fotografia.importiPercentuali ?? []).length > 0 && (
              <div className="overflow-hidden rounded-lg border border-slate-200 break-inside-avoid">
                <table className="w-full text-[11px]">
                  <thead className="bg-slate-50 text-[9px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="p-2 text-left font-bold">Confronto</th>
                      <th className="p-2 text-right font-bold">%</th>
                      <th className="p-2 text-right font-bold">Importo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(fotografia.importiPercentuali ?? []).map((r) => (
                      <tr key={r.codice} className="border-t border-slate-100">
                        <td className="p-2 align-top">
                          <span className="block font-bold text-slate-800">
                            {r.codice === 'ACCORDO'
                              ? 'Soglia di riscontro dell’accordo'
                              : r.etichetta}
                          </span>
                          <span className="block text-[9px] text-slate-500">{fonteImporto(r)}</span>
                        </td>
                        <td className="p-2 text-right align-top tabular-nums text-slate-600">
                          {pct(r.percentuale)}
                        </td>
                        <td className="p-2 text-right align-top font-bold tabular-nums text-slate-900">
                          {r.calcolabile
                            ? euro(r.importo)
                            : r.intervallo
                              ? `da ${euro(r.intervallo.importoDa)} a ${euro(r.intervallo.importoA)}`
                              : 'non calcolabile'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {fotografia.confronto && (
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {fotografia.confronto.testo}
              </p>
            )}

            {be && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 break-inside-avoid">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Punto di pareggio
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-400">
                      Recupero minimo
                    </p>
                    <p className="text-[12px] font-bold tabular-nums text-slate-900">
                      {euro(be.recuperoMinimo)}
                    </p>
                    <p className="text-[9px] text-slate-500">
                      {be.proceduraConfronto ?? 'nessuna procedura calcolabile'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-400">
                      Credito non coperto dalla cassa
                    </p>
                    <p className="text-[12px] font-bold tabular-nums text-slate-900">
                      {euro(be.scoperto)}
                    </p>
                    <p className="text-[9px] text-slate-500">
                      deficit di cassa {euro(be.deficitCassa)} · flusso necessario{' '}
                      {euro(be.flussoNecessario)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase tracking-wider text-slate-400">
                      Piano in essere
                    </p>
                    <p className="text-[12px] font-bold text-slate-900">
                      {pianoInEssere ? STATO_PIANO[pianoInEssere.stato] : 'non disponibile'}
                    </p>
                    <p className="text-[9px] text-slate-500">
                      {pianoInEssere?.dettaglio ?? 'nessun flusso dell’ente configurato'}
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-slate-600 leading-relaxed">{be.dettaglio}</p>
                {pianoInEssere?.avvertenza && (
                  <p className="text-[10px] text-amber-900 leading-relaxed">
                    {pianoInEssere.avvertenza}
                  </p>
                )}
              </div>
            )}

            {fotografia.avvertenze.map((a, i) => (
              <p
                key={i}
                className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5"
              >
                {a}
              </p>
            ))}
          </Foglio>
        )}

        {notaMostrata && (
          <Foglio>
            <PassoTitolo
              numero={numeroPasso('nota')}
              titolo={`Nota integrativa — ${notaMostrata.anno ?? 'ultimo bilancio'}`}
              obiettivo="Leggere il contesto dichiarato dagli amministratori: continuità, piani e intenzioni. Spiega i numeri, non li cambia."
            />
            {notaMostrata.continuita?.trim() && (
              <p className="text-[11px] text-slate-700 leading-relaxed">
                <strong>Continuità:</strong> {notaMostrata.continuita}
              </p>
            )}
            {notaMostrata.piani?.trim() && (
              <p className="text-[11px] text-slate-700 leading-relaxed">
                <strong>Piani e intenzioni:</strong> {notaMostrata.piani}
              </p>
            )}
          </Foglio>
        )}

        {analisiChecklist && (
          <Foglio>
            <PassoTitolo
              numero={numeroPasso('checklist')}
              titolo="Check list dei prodotti — analisi"
              obiettivo="Leggere le risposte della check list dei prodotti, direttrice per direttrice: quote dei prodotti, risposte lette come positive e negative."
            />
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 break-inside-avoid">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Qualificazione
                </p>
                <p className="text-[12px] font-bold text-slate-900">{analisiChecklist.etichetta}</p>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {analisiChecklist.risposte}/{analisiChecklist.totale} risposte
                  {analisiChecklist.mancanti > 0
                    ? ` · ${analisiChecklist.mancanti} senza risposta`
                    : ''}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 break-inside-avoid">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Risposte lette
                </p>
                <p className="text-[12px] font-bold tabular-nums text-slate-900">
                  {analisiChecklist.positive} lette come positive · {analisiChecklist.negative}{' '}
                  lette come negative
                </p>
                <p className="text-[10px] text-slate-600">
                  {analisiChecklist.percentualeNegative !== null
                    ? `${analisiChecklist.percentualeNegative}% negative su ${analisiChecklist.chiuse} domande chiuse`
                    : 'Nessuna risposta chiusa da contare'}
                </p>
              </div>
              <div
                className={`rounded-lg border p-3 break-inside-avoid ${
                  direttricePiuCritica
                    ? 'border-red-300 bg-red-50/70'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <p
                  className={`text-[9px] font-bold uppercase tracking-wider ${
                    direttricePiuCritica ? 'text-red-700' : 'text-slate-500'
                  }`}
                >
                  Direttrice con la quota più alta di risposte negative
                </p>
                <p
                  className={`text-[12px] font-bold ${
                    direttricePiuCritica ? 'text-red-800' : 'text-slate-900'
                  }`}
                >
                  {direttricePiuCritica
                    ? `${direttricePiuCritica.titolo} (${direttricePiuCritica.percentualeNegative}%)`
                    : 'Nessuna risposta negativa'}
                </p>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {direttricePiuCritica
                    ? `${direttricePiuCritica.negative} negative su ${direttricePiuCritica.positive + direttricePiuCritica.negative} risposte chiuse`
                    : 'Le risposte chiuse non segnalano criticità.'}
                </p>
              </div>
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              {analisiChecklist.dettaglio}
            </p>
            {analisiChecklist.direttrici.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-[9px] uppercase text-slate-400 border-b border-slate-200">
                      <th className="text-left py-1.5 pr-2">Direttrice</th>
                      <th className="text-right py-1.5 px-1">Prodotti</th>
                      <th className="text-right py-1.5 px-1">Quota prodotti</th>
                      <th className="text-right py-1.5 px-1">Risposte</th>
                      <th className="text-right py-1.5 px-1">Lette positive</th>
                      <th className="text-right py-1.5 px-1">Lette negative</th>
                      <th className="text-right py-1.5 px-1">% negative</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {analisiChecklist.direttrici.map((d) => {
                      const critica = direttricePiuCritica?.titolo === d.titolo;
                      return (
                        <tr key={d.titolo} className={critica ? 'bg-red-50' : ''}>
                          <td
                            className={`py-1 pr-2 ${
                              critica ? 'font-bold text-red-800' : 'text-slate-700'
                            }`}
                          >
                            {d.titolo}
                            {critica && (
                              <span className="ml-1.5 rounded bg-red-100 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-red-700">
                                quota più alta
                              </span>
                            )}
                          </td>
                          <td className="py-1 px-1 text-right tabular-nums text-slate-700">
                            {d.prodotti}
                          </td>
                          <td className="py-1 px-1 text-right tabular-nums text-slate-700">
                            {pct(d.percentualeProdotti)}
                          </td>
                          <td className="py-1 px-1 text-right tabular-nums text-slate-700">
                            {d.risposte}/{d.voci}
                          </td>
                          <td className="py-1 px-1 text-right tabular-nums text-emerald-700">
                            {d.positive}
                          </td>
                          <td className="py-1 px-1 text-right tabular-nums text-red-700">
                            {d.negative}
                          </td>
                          <td
                            className={`py-1 px-1 text-right tabular-nums ${
                              critica ? 'font-bold text-red-700' : 'text-slate-700'
                            }`}
                          >
                            {d.percentualeNegative !== null ? `${d.percentualeNegative}%` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="text-[9px] text-slate-500 leading-relaxed pt-1">
                  Quota prodotti: prodotti in check list della direttrice sul totale dei prodotti in
                  check list. % negative: risposte chiuse lette come negative sul totale delle
                  risposte chiuse della direttrice. La polarità delle risposte è quella configurata
                  per ogni prodotto.
                </p>
              </div>
            )}
            {analisiChecklist.criticita.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Risposte lette come negative
                </p>
                <ul className="space-y-0.5">
                  {analisiChecklist.criticita.slice(0, 12).map((c, i) => (
                    <li key={i} className="text-[11px] text-slate-700 leading-relaxed">
                      <span className="block text-slate-900">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                          Direttrice
                        </span>{' '}
                        <strong>{c.direttrice}</strong>
                        <span className="text-slate-400"> · </span>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                          Prodotto
                        </span>{' '}
                        <strong>{c.prodotto}</strong>
                      </span>
                      <span className="block text-slate-700">
                        {c.domanda} — <strong>{c.risposta}</strong>
                      </span>
                    </li>
                  ))}
                </ul>
                {analisiChecklist.criticita.length > 12 && (
                  <p className="text-[10px] text-slate-500">
                    Altre {analisiChecklist.criticita.length - 12} risposte negative: vedi
                    l’allegato «Questionario per direttrici».
                  </p>
                )}
              </div>
            )}
            {analisiChecklist.mancanze.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Domande senza risposta
                </p>
                <ul className="space-y-0.5">
                  {analisiChecklist.mancanze.map((m, i) => (
                    <li key={i} className="text-[11px] text-amber-900 leading-relaxed">
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-[9px] text-slate-400 leading-relaxed">
              La check list è un orientamento per la lettura: non è una verifica formale e non dà
              giudizi legali. La decisione resta all’ente.
            </p>
          </Foglio>
        )}

        <Foglio>
          <PassoTitolo
            numero={numeroPasso('conclusioni')}
            titolo="Conclusioni"
            obiettivo="La sintesi del report: esito, numeri, lacune, scenari. I numeri vengono dal report; il testo è una sintesi."
          />
          <ul className="space-y-1.5">
            {righeConclusione.map((riga, i) => {
              const parti = riga.split(' — ');
              const etichetta = parti.length > 1 ? parti[0] : null;
              const testo = etichetta ? parti.slice(1).join(' — ') : riga;
              return (
                <li key={i} className="flex gap-2 text-xs leading-relaxed text-slate-700">
                  <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  <span>
                    {etichetta ? (
                      <>
                        <strong className="text-slate-900">{etichetta}</strong> — {testo}
                      </>
                    ) : (
                      testo
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-[9px] text-slate-400 leading-relaxed">
            Sintesi dei dati della verifica: non è una conclusione giuridica. La decisione resta
            all’ente.
          </p>
        </Foglio>

        {allegati.note && (
          <Foglio>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Allegato — Come si legge
            </h2>
            {NOTE_SPIEGAZIONI.map((n, i) => (
              <div key={i} className="break-inside-avoid">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {n.titolo}
                </p>
                <p className="text-[11px] text-slate-600 leading-relaxed">{n.testo}</p>
              </div>
            ))}
          </Foglio>
        )}

        {allegati.analisi && (
          <Foglio>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Allegato — Analisi di inquadramento
            </h2>
            <p className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5 leading-relaxed">
              Questa analisi è stata generata prima del report e può contenere testi non allineati.
              Ai fini del documento valgono i dati e le conclusioni del report.
            </p>
            {analisi ? (
              <div className="whitespace-pre-wrap text-[11px] text-slate-700 leading-relaxed">
                {analisi}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                Nessuna analisi di inquadramento generata per questa azienda.
              </p>
            )}
          </Foglio>
        )}

        {allegati.checklist && tipoSpazio === 'NON_ENTE' && (
          <Foglio>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Allegato — Checklist documentale
            </h2>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              La checklist riguarda i file caricati nel fascicolo documentale, non i dati già
              acquisiti: bilanci XBRL, certificazione dei debiti e visura restano validi anche se
              una voce risulta «MANCANTE». Si compila nello scenario del percorso Redigente, in
              Lavorazione → Documenti e Relazione → Checklist documentale del debitore.
            </p>
            {checklist ? (
              <>
                <p className="text-[10px] text-slate-500">
                  File caricati {checklist.ricevute} su {checklist.attese} attesi · non pertinenti{' '}
                  {checklist.nonPertinenti} · completezza {pct(checklist.percentuale)}
                </p>
                {checklist.sezioni.map((s) => (
                  <div key={s.sezione.codice} className="space-y-1 break-inside-avoid">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      {s.sezione.titolo}
                    </p>
                    <table className="w-full text-[11px]">
                      <tbody className="divide-y divide-slate-100">
                        {s.voci.map((v) => (
                          <tr key={v.codice}>
                            <td className="py-1 pr-2 text-slate-700">{v.titolo}</td>
                            <td className="py-1 pr-2 text-right whitespace-nowrap text-[10px] font-bold text-slate-700">
                              {v.stato === 'RICEVUTO'
                                ? 'RICEVUTO'
                                : v.stato === 'NON_PERTINENTE'
                                  ? 'NON PERTINENTE'
                                  : 'MANCANTE'}
                            </td>
                            <td className="py-1 text-[10px] text-slate-500">{v.note ?? ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </>
            ) : (
              <p className="text-[11px] text-slate-400">
                Checklist documentale non disponibile per questa azienda.
              </p>
            )}
          </Foglio>
        )}

        {allegati.questionario && (
          <Foglio>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Allegato — Questionario per direttrici
            </h2>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Le domande della check list dei prodotti, raggruppate per direttrice. Le risposte si
              compilano nel triage (verifica amministrativa).
            </p>
            {questionario.length > 0 ? (
              questionario.map((sez) => (
                <div key={sez.titolo} className="space-y-1 break-inside-avoid">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    {sez.titolo}
                  </p>
                  <ul className="space-y-0.5">
                    {sez.domande.map((d) => (
                      <li key={d.id} className="text-[11px] text-slate-700 leading-relaxed">
                        <span className="font-mono text-[10px] text-slate-400 mr-1">{d.id}</span>
                        {d.domanda} — <strong>{d.risposta}</strong>
                        {d.lettura && (
                          <span className="ml-1.5 rounded border border-slate-200 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                            letta come {d.lettura === 'NEGATIVA' ? 'negativa' : 'positiva'}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p className="text-[11px] text-slate-400">
                Nessuna domanda in check list per questa azienda. La check list dei prodotti si
                compila nel triage (verifica amministrativa).
              </p>
            )}
          </Foglio>
        )}
      </div>
    </div>
  );
}
