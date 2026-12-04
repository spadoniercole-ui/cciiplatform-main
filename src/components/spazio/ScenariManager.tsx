'use client';

// Gestione Scenari: selezione azienda → elenco/creazione dei suoi scenari
// → ingresso nel contesto di uno scenario (Check List, e in futuro Indici,
// XBRL, Report). Un unico punto di ingresso, non più un selettore
// duplicato in ogni singola pagina di analisi.

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, FolderOpen, Building2, Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import { ottieniAziende, type Azienda } from '@/app/actions/aziende';
import {
  ottieniScenari,
  creaScenarioAction,
  archiviaScenarioAction,
  eliminaScenarioAction,
  type Scenario,
} from '@/app/actions/scenari';
import { verificheDisponibiliAziendaAction } from '@/app/actions/verificheScenario';
import { ottieniSimulazioneBaseAction } from '@/app/actions/verificaAzienda';
import type { TipoProposta } from '@/lib/origineProposta';
import { etichettaIstruttoria } from '@/lib/giudice/lettura';
import { useDemo } from '@/components/spazio/DemoUploadProvider';
import { useFinestraModale } from './useFinestraModale';

type Situazione = 'PROPOSTA' | 'DECRETO_LIQUIDAZIONE' | 'CRAM_DOWN';

/** La verifica da cui parte lo scenario: azienda (con simulazione) o sola amministrativa. */
type BaseVerifica = 'AZIENDALE' | 'AMMINISTRATIVA';

// Le tre situazioni che lo scenario può valutare. L'accordo transattivo è la
// proposta dell'azienda (il tipo storico «PROPOSTA»): decreto e cram down sono
// atti del tribunale, e non hanno bisogno di una seconda scelta d'origine.
const SITUAZIONI: { codice: Situazione; etichetta: string; aiuto: string }[] = [
  {
    codice: 'PROPOSTA',
    etichetta: 'Accordo transattivo',
    aiuto: 'Proposta dell’azienda: si valuta nel merito.',
  },
  {
    codice: 'DECRETO_LIQUIDAZIONE',
    etichetta: 'Liquidazione giudiziale',
    aiuto: 'Decreto del tribunale: si misura il recupero.',
  },
  {
    codice: 'CRAM_DOWN',
    etichetta: 'Cram down',
    aiuto: 'Omologazione: si misura il soddisfacimento.',
  },
];

interface Props {
  codiceSpazio: string;
  nomeSchema: string;
  /** Se presente (Operatore/Consultatore), limita le aziende selezionabili a queste. */
  aziendeConsentite?: number[];
  /** ENTE non redige mai proposte, le riceve sempre — condiziona la scelta di default in creazione, vedi sotto. */
  tipoSpazio: 'ENTE' | 'NON_ENTE';
}

/** Timeout esplicito: stesso principio già applicato in ChecklistManager —
 * una chiamata sospesa senza mai risolversi né rifiutarsi non viene
 * intercettata da un try/catch, va forzata a scadere. */
function conTimeout<T>(promessa: Promise<T>, secondi: number, messaggio: string): Promise<T> {
  return Promise.race([
    promessa,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(messaggio)), secondi * 1000)),
  ]);
}

export function ScenariManager({ codiceSpazio, nomeSchema, aziendeConsentite, tipoSpazio }: Props) {
  const router = useRouter();
  const demo = useDemo();
  const [aziende, setAziende] = useState<Azienda[]>([]);
  const [aziendaSelezionata, setAziendaSelezionata] = useState<number | null>(null);
  const [scenari, setScenari] = useState<Scenario[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [caricamentoScenari, setCaricamentoScenari] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  const [mostraForm, setMostraForm] = useState(false);
  const [nomeNuovo, setNomeNuovo] = useState('');
  const [tipoNuovo, setTipoNuovo] = useState<TipoProposta>(
    tipoSpazio === 'ENTE' ? 'RICEVUTA' : 'DA_DEFINIRE'
  );
  const [origineNuova, setOrigineNuova] = useState(tipoSpazio === 'ENTE' ? 'Azienda' : 'Studio');
  const [situazioneNuova, setSituazioneNuova] = useState<Situazione>('PROPOSTA');
  const [simulazioneAttivaNuova, setSimulazioneAttivaNuova] = useState(false);
  // La verifica di base decide il percorso: azienda (amministrativa +
  // contabile, con la simulazione salvata) per l'accordo transattivo, sola
  // amministrativa per liquidazione e cram down.
  const [baseNuova, setBaseNuova] = useState<BaseVerifica>('AMMINISTRATIVA');
  const [basePronta, setBasePronta] = useState(false);
  const [disponibilita, setDisponibilita] = useState<{
    amministrativa: boolean;
    contabile: boolean;
  } | null>(null);
  const [mostraArchiviati, setMostraArchiviati] = useState(false);
  const [scenarioDaEliminare, setScenarioDaEliminare] = useState<Scenario | null>(null);
  const [confermaNome, setConfermaNome] = useState('');
  const [azioneInCorso, setAzioneInCorso] = useState<number | null>(null);

  // La conferma di eliminazione è una finestra: fuoco dentro, pagina ferma,
  // Tab trattenuto e, alla chiusura, fuoco di ritorno al cestino che l'ha
  // aperta. Esc equivale ad «Annulla». Il fuoco va sul campo del nome, che è
  // la condizione per poter eliminare: chi ha aperto la finestra scrive subito.
  const {
    pannello: pannelloEliminazione,
    idTitolo: idTitoloEliminazione,
    primoComando: campoConfermaNome,
  } = useFinestraModale(scenarioDaEliminare !== null, () => {
    setScenarioDaEliminare(null);
    setConfermaNome('');
  });

  const caricaAziende = async () => {
    try {
      const risultato = await conTimeout(
        ottieniAziende(nomeSchema),
        15,
        'Richiesta delle aziende scaduta: verifica la connessione e riprova.'
      );
      if (risultato.success) {
        setAziende(
          aziendeConsentite
            ? risultato.aziende.filter((a) => aziendeConsentite.includes(a.id))
            : risultato.aziende
        );
      } else {
        setErrore(risultato.error || 'Impossibile caricare le aziende.');
      }
    } catch (err: any) {
      setErrore(`Errore imprevisto durante il caricamento: ${err.message || err}`);
    } finally {
      setCaricamento(false);
    }
  };

  useEffect(() => {
    void caricaAziende();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nomeSchema]);

  const caricaScenari = async (aziendaId: number) => {
    setCaricamentoScenari(true);
    setErrore(null);
    try {
      const risultato = await conTimeout(
        ottieniScenari(nomeSchema, aziendaId),
        15,
        'Richiesta degli scenari scaduta: verifica la connessione e riprova.'
      );
      if (risultato.success) {
        setScenari(risultato.scenari);
      } else {
        setErrore(risultato.error || 'Impossibile caricare gli scenari.');
      }
    } catch (err: any) {
      setErrore(`Errore imprevisto durante il caricamento: ${err.message || err}`);
    } finally {
      setCaricamentoScenari(false);
    }
  };

  // La verifica più completa disponibile si preseleziona da sola: completa se
  // ci sono amministrativa e contabile, altrimenti amministrativa, altrimenti
  // la sola contabile storica — che resta l'unica scelta quando il dato
  // attuale manca, perché l'amministrativa è la verifica minima.
  const caricaDisponibilita = async (aziendaId: number) => {
    const [esito, baseRis] = await Promise.all([
      verificheDisponibiliAziendaAction(nomeSchema, aziendaId).catch(() => null),
      ottieniSimulazioneBaseAction(nomeSchema, aziendaId).catch(() => null),
    ]);
    const amministrativa = Boolean(esito?.success && esito.amministrativa);
    // La contabile entra nello scenario solo quando l’aggancio è completo:
    // visura, debito dell’ente e bilancio XBRL ci sono tutti.
    const contabile = Boolean(esito?.success && esito.aggancio?.pronto);
    // Senza simulazione salvata come base la verifica azienda non è pronta:
    // l'amministrativa resta l'unica strada, ed è quella che guida.
    const pronta = Boolean(baseRis?.success && baseRis.base);
    setDisponibilita({ amministrativa, contabile });
    setBasePronta(pronta);
    const base: BaseVerifica = pronta && contabile ? 'AZIENDALE' : 'AMMINISTRATIVA';
    setBaseNuova(base);
    setSituazioneNuova(base === 'AZIENDALE' ? 'PROPOSTA' : 'DECRETO_LIQUIDAZIONE');
  };

  const scegliBase = (base: BaseVerifica) => {
    setBaseNuova(base);
    setSituazioneNuova(base === 'AZIENDALE' ? 'PROPOSTA' : 'DECRETO_LIQUIDAZIONE');
  };

  // IL FLAG DI SIMULAZIONE (0.256.20). Con il flag lo scenario parte dal piano
  // del passo 3 della verifica aziendale: l'ente si costruisce lo scenario da
  // sé e non ha bisogno dei documenti dell'azienda, che si confrontano dopo.
  // Senza il flag la verifica azienda richiede anche il bilancio, perché il
  // confronto si fa sui prospetti dell'azienda.
  const aziendalePronta =
    basePronta && (simulazioneAttivaNuova || Boolean(disponibilita?.contabile));

  const handleSelezionaAzienda = (aziendaId: number) => {
    setAziendaSelezionata(aziendaId);
    setScenari([]);
    setMostraForm(false);
    setDisponibilita(null);
    caricaScenari(aziendaId);
    void caricaDisponibilita(aziendaId);
  };

  const scegliSituazione = (situazione: Situazione) => {
    setSituazioneNuova(situazione);
    if (tipoSpazio === 'ENTE') {
      setTipoNuovo('RICEVUTA');
      setOrigineNuova(situazione === 'PROPOSTA' ? 'Azienda' : 'Tribunale');
    } else {
      setTipoNuovo('DA_DEFINIRE');
      setOrigineNuova('Studio');
    }
  };

  const handleCreaScenario = async () => {
    if (demo) {
      setErrore(
        'Nell’ambiente demo gli scenari sono già predisposti: non si creano nuovi scenari senza documenti.'
      );
      return;
    }
    if (!aziendaSelezionata || !nomeNuovo.trim()) return;
    if (baseNuova === 'AZIENDALE' && !aziendalePronta) {
      setErrore(
        simulazioneAttivaNuova
          ? 'La simulazione non ha una base salvata nella verifica azienda: senza, lo scenario non ha un punto di partenza.'
          : 'L’accordo transattivo parte dalla verifica azienda: serve una simulazione salvata come base e un bilancio XBRL.'
      );
      return;
    }
    setErrore(null);
    const risultato = await creaScenarioAction(
      nomeSchema,
      aziendaSelezionata,
      nomeNuovo,
      tipoNuovo,
      origineNuova,
      // Il piano di sviluppo è sempre attivo per il Redigente; il flag
      // conta solo per il Ricevente (RICEVUTA).
      tipoNuovo === 'RICEVUTA' ? simulazioneAttivaNuova : true,
      {
        amministrativa: true,
        contabile: baseNuova === 'AZIENDALE' && Boolean(disponibilita?.contabile),
      },
      situazioneNuova,
      baseNuova
    );
    if (!risultato.success) {
      setErrore(risultato.error || 'Impossibile creare lo scenario.');
      return;
    }
    setNomeNuovo('');
    setTipoNuovo(tipoSpazio === 'ENTE' ? 'RICEVUTA' : 'DA_DEFINIRE');
    setOrigineNuova(tipoSpazio === 'ENTE' ? 'Azienda' : 'Studio');
    setSimulazioneAttivaNuova(false);
    setMostraForm(false);
    await caricaScenari(aziendaSelezionata);
    await caricaDisponibilita(aziendaSelezionata);
    if (risultato.scenarioId) {
      router.push(`/spazio/${codiceSpazio}/scenari/${risultato.scenarioId}`);
    }
  };

  const handleArchivia = async (s: Scenario, archiviare: boolean) => {
    if (!aziendaSelezionata) return;
    setAzioneInCorso(s.id);
    setErrore(null);
    const risultato = await archiviaScenarioAction(nomeSchema, s.id, archiviare);
    setAzioneInCorso(null);
    if (!risultato.success) {
      setErrore(risultato.error || 'Impossibile aggiornare lo scenario.');
      return;
    }
    await caricaScenari(aziendaSelezionata);
  };

  const handleConfermaElimina = async () => {
    if (!aziendaSelezionata || !scenarioDaEliminare) return;
    if (confermaNome.trim() !== scenarioDaEliminare.nome) return;
    setAzioneInCorso(scenarioDaEliminare.id);
    setErrore(null);
    const risultato = await eliminaScenarioAction(nomeSchema, scenarioDaEliminare.id);
    setAzioneInCorso(null);
    if (!risultato.success) {
      setErrore(risultato.error || 'Impossibile eliminare lo scenario.');
      return;
    }
    setScenarioDaEliminare(null);
    setConfermaNome('');
    await caricaScenari(aziendaSelezionata);
  };

  if (caricamento) return <p className="text-xs text-slate-400">Caricamento...</p>;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Scenari</h1>
        <p className="text-slate-500 text-xs mt-1">
          Ogni scenario nasce da una proposta (ricevuta o da definire) e ingabbia Check List,
          Indici, XBRL e Report di quell&apos;analisi specifica.
        </p>
      </div>

      {demo && (
        <p className="text-[11px] text-sky-900 bg-sky-50 border border-sky-200 rounded-lg p-3 leading-relaxed">
          <span className="font-bold">Ambiente demo.</span> Cinque aziende: le prime quattro hanno
          un percorso già costruito — proposta/concordato, liquidazione giudiziale, cram down e una
          valutazione lasciata aperta — e la quinta è ferma al triage, in attesa della decisione.
          Non si creano nuovi scenari, perché non ci sarebbero documenti demo da associare.
        </p>
      )}

      {errore && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
          {errore}
        </div>
      )}

      {aziende.length === 0 ? (
        <p className="text-xs text-amber-600">
          Crea prima almeno un&apos;azienda nella sezione Aziende.
        </p>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
            <Building2 className="w-4 h-4 text-blue-600" />
            <h2 className="font-bold text-slate-900 uppercase text-xs tracking-wider">Azienda</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {aziende
              .filter((a) => a.attiva)
              .map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleSelezionaAzienda(a.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                    aziendaSelezionata === a.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {a.ragioneSociale}
                </button>
              ))}
            {aziende.some((a) => !a.attiva) && (
              <p className="w-full text-[10px] text-slate-400 mt-1">
                {aziende.filter((a) => !a.attiva).length} azienda/e disabilitata/e non mostrata/e
                qui — riattivala in Aziende se serve crearci uno scenario.
              </p>
            )}
          </div>
        </div>
      )}

      {aziendaSelezionata && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-blue-600" />
              <h2 className="font-bold text-slate-900 uppercase text-xs tracking-wider">
                Scenari ({scenari.filter((s) => !s.archiviato).length})
              </h2>
            </div>
            {demo ? (
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Scenari demo già predisposti
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setMostraForm((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] uppercase tracking-wider rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Nuovo Scenario
              </button>
            )}
          </div>

          {mostraForm && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4 space-y-3">
              <div className="space-y-1.5">
                <p className="block text-[9px] font-bold text-slate-400 uppercase">
                  Verifica di base
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => scegliBase('AZIENDALE')}
                    disabled={!aziendalePronta}
                    className={`text-left rounded-lg border p-2 transition-colors disabled:opacity-50 ${
                      baseNuova === 'AZIENDALE'
                        ? 'border-blue-400 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-[11px] font-bold">Verifica azienda</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      {aziendalePronta
                        ? simulazioneAttivaNuova
                          ? 'La simulazione salvata nel passo 3 è il punto di partenza: i documenti dell’azienda non servono.'
                          : 'Amministrativa e contabile insieme, con la simulazione salvata come base.'
                        : basePronta
                          ? 'Con il flag di simulazione non servono i documenti dell’azienda; senza il flag serve anche un bilancio XBRL.'
                          : 'Serve una simulazione salvata come base nella verifica azienda (passo 3) e, senza il flag, un bilancio XBRL.'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scegliBase('AMMINISTRATIVA')}
                    className={`text-left rounded-lg border p-2 transition-colors ${
                      baseNuova === 'AMMINISTRATIVA'
                        ? 'border-blue-400 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-[11px] font-bold">Verifica amministrativa</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      {disponibilita?.amministrativa
                        ? 'Sempre inclusa in ogni scenario, accordo compreso: debito dell’ente e soglie, già accertati dalla verifica amministrativa.'
                        : 'Non disponibile: mancano visura o prospetti dell’ente su questa azienda.'}
                    </span>
                  </button>
                </div>
                {tipoNuovo === 'RICEVUTA' && (
                  <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simulazioneAttivaNuova}
                      onChange={(e) => setSimulazioneAttivaNuova(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 accent-blue-600"
                    />
                    <span>
                      <span className="block text-[11px] font-bold text-slate-800">
                        Simulazione
                      </span>
                      <span className="block text-[10px] text-slate-500 mt-0.5 leading-relaxed">
                        Lo scenario parte dal piano del passo 3 della verifica aziendale: l’ente si
                        costruisce gli scenari e non servono i documenti dell’azienda. Il flag
                        decide anche quale colonna dei parametri si legge per il calcolo di massima.
                        Senza il flag il piano si confronta con i prospetti dell’azienda.
                      </span>
                    </span>
                  </label>
                )}
              </div>
              <div className="space-y-1.5">
                <p className="block text-[9px] font-bold text-slate-400 uppercase">
                  Situazione da valutare
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {SITUAZIONI.filter((s) =>
                    baseNuova === 'AZIENDALE' ? s.codice === 'PROPOSTA' : s.codice !== 'PROPOSTA'
                  ).map((s) => (
                    <button
                      key={s.codice}
                      type="button"
                      onClick={() => scegliSituazione(s.codice)}
                      className={`text-left rounded-lg border p-2 transition-colors ${
                        situazioneNuova === s.codice
                          ? 'border-blue-400 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="block text-[11px] font-bold">{s.etichetta}</span>
                      <span className="block text-[10px] text-slate-500 mt-0.5">{s.aiuto}</span>
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400">
                  {baseNuova === 'AZIENDALE'
                    ? simulazioneAttivaNuova
                      ? 'L’accordo transattivo si valuta sulla simulazione salvata nel passo 3 della verifica aziendale: i documenti dell’azienda non servono.'
                      : 'L’accordo transattivo si valuta sulla verifica azienda e sulla simulazione salvata come base.'
                    : 'Liquidazione e cram down si misurano sul debito e sulle soglie della verifica amministrativa.'}
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={nomeNuovo}
                  onChange={(e) => setNomeNuovo(e.target.value)}
                  placeholder="Nome scenario: es. Bilancio 2025, Ipotesi A..."
                  className="flex-1 p-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500 text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleCreaScenario}
                  disabled={!nomeNuovo.trim() || (baseNuova === 'AZIENDALE' && !aziendalePronta)}
                  className="px-3 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold text-[10px] uppercase rounded-lg transition-colors shrink-0"
                >
                  Crea
                </button>
              </div>
            </div>
          )}

          {caricamentoScenari && <p className="text-xs text-slate-400">Caricamento scenari...</p>}
          {!caricamentoScenari && scenari.length === 0 && (
            <p className="text-xs text-slate-400">Nessuno scenario creato per questa azienda.</p>
          )}

          {(() => {
            const attivi = scenari.filter((s) => !s.archiviato);
            const archiviati = scenari.filter((s) => s.archiviato);
            const visibili = mostraArchiviati ? archiviati : attivi;
            return (
              <>
                {archiviati.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMostraArchiviati((v) => !v)}
                    className="text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase mb-2"
                  >
                    {mostraArchiviati
                      ? `← Torna agli attivi (${attivi.length})`
                      : `Mostra archiviati (${archiviati.length})`}
                  </button>
                )}
                <div className="space-y-2">
                  {visibili.map((s) => (
                    <div
                      key={s.id}
                      className="w-full border border-slate-200 rounded-lg p-3 hover:border-blue-300 hover:bg-blue-50/30 transition-colors flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => router.push(`/spazio/${codiceSpazio}/scenari/${s.id}`)}
                        className="flex-1 text-left"
                      >
                        <div className="font-bold text-slate-900 text-xs">{s.nome}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {etichettaIstruttoria(s.tipoIstruttoria)} — origine: {s.origineProposta} ·
                          {s.baseVerifica
                            ? ` base: ${s.baseVerifica === 'AMMINISTRATIVA' ? 'verifica amministrativa' : 'verifica azienda'} ·`
                            : ''}{' '}
                          Stato: {s.stato}
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title={s.archiviato ? 'Ripristina' : 'Archivia'}
                          disabled={azioneInCorso === s.id}
                          onClick={() => handleArchivia(s, !s.archiviato)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors disabled:opacity-40"
                        >
                          {s.archiviato ? (
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          ) : (
                            <Archive className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Elimina"
                          disabled={azioneInCorso === s.id}
                          onClick={() => {
                            setScenarioDaEliminare(s);
                            setConfermaNome('');
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {mostraArchiviati && archiviati.length === 0 && (
                    <p className="text-xs text-slate-400">Nessuno scenario archiviato.</p>
                  )}
                </div>
              </>
            );
          })()}

          {scenarioDaEliminare && (
            <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
              <div
                ref={pannelloEliminazione}
                role="dialog"
                aria-modal="true"
                aria-labelledby={idTitoloEliminazione}
                tabIndex={-1}
                className="bg-white rounded-xl p-5 max-w-sm w-full space-y-3 outline-none"
              >
                <div id={idTitoloEliminazione} className="font-bold text-slate-900 text-sm">
                  Eliminare questo scenario?
                </div>
                <p className="text-xs text-slate-500">
                  Cancella per intero <strong>{scenarioDaEliminare.nome}</strong> — proposta,
                  posizione ente, check list, indici, simulazioni, tutto. Non è recuperabile; usa
                  &quot;Archivia&quot; invece se vuoi solo toglierlo dalla vista principale. Per
                  confermare, scrivi il nome esatto dello scenario:
                </p>
                <input
                  type="text"
                  ref={campoConfermaNome}
                  value={confermaNome}
                  onChange={(e) => setConfermaNome(e.target.value)}
                  placeholder={scenarioDaEliminare.nome}
                  className="w-full p-2 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-red-400 text-slate-900"
                />
                <div className="flex gap-2 justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setScenarioDaEliminare(null);
                      setConfermaNome('');
                    }}
                    className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 uppercase"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    disabled={
                      confermaNome.trim() !== scenarioDaEliminare.nome ||
                      azioneInCorso === scenarioDaEliminare.id
                    }
                    onClick={handleConfermaElimina}
                    className="px-3 py-2 bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white font-bold text-[10px] uppercase rounded-lg transition-colors"
                  >
                    Elimina definitivamente
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
