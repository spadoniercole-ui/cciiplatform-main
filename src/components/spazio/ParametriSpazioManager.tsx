'use client';

// Parametri di Spazio: prima una pagina unica con tutto in linea (indici,
// tab XBRL, ricevibilità, check list, parametri di sistema — diventata
// chilometrica). Ora solo indice: una card per area, ciascuna con un link
// verso la propria pagina dedicata. Le informazioni si attivano solo
// quando servono, non tutte insieme ad ogni apertura.

import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Stethoscope,
  FileSpreadsheet,
  TrendingUp,
  ListChecks,
  Settings2,
  ArrowRight,
  Building2,
  Scale,
  Sparkles,
  History,
  Printer,
  FileText,
  ClipboardList,
  CalendarRange,
  CalendarClock,
  SlidersHorizontal,
} from 'lucide-react';
import { ConfigurazioneSpazioFile } from '@/components/spazio/ConfigurazioneSpazioFile';

interface Props {
  nomeSchema: string;
  codice: string;
  tipoSpazio: 'ENTE' | 'NON_ENTE';
}

interface VoceParametro {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  titolo: string;
  descrizione: string;
  /**
   * Posizione nella catena dell'ente: direttrici → lavorazioni → titoli. È
   * l'ordine in cui si scrivono, perché ogni anello usa quello prima.
   */
  passo?: number;
}

export function ParametriSpazioManager({ nomeSchema, codice, tipoSpazio }: Props) {
  const voci: VoceParametro[] = [
    // LA CATENA DELL'ENTE, NELL'ORDINE IN CUI SI CONFIGURA (0.161.0).
    //
    //  1. le direttrici danno il nome agli uffici;
    //  2. i prodotti stanno dentro una direttrice, con il flag per la check
    //     list e le domande;
    //  3. le TS associano un codice al prodotto e alla sua direttrice;
    //  4. il processo operativo descrive le attività per quel prodotto.
    //
    // Gli altri parametri vengono dopo: la catena è il passo che sblocca il
    // resto, e mescolarla agli altri cursori faceva perdere l'ordine.
    ...(tipoSpazio === 'ENTE'
      ? [
          {
            href: `/spazio/${codice}/parametri/direttrici-ente`,
            icon: Sparkles,
            passo: 1,
            titolo: 'Direttrici dell’ente',
            descrizione:
              'I nomi delle aree e degli uffici. Nient’altro: i prodotti si configurano nel blocco successivo, perché il nome di un’area e il fatto concreto su cui si lavora sono due cose diverse.',
          },
          {
            href: `/spazio/${codice}/parametri/prodotti`,
            icon: ClipboardList,
            passo: 2,
            titolo: 'Prodotti dell’ente',
            descrizione:
              'Il prodotto dentro una direttrice, con il flag per la check list e le domande: risposta chiusa Sì/No, con la scelta di quale risposta è negativa, oppure testo libero entro mille caratteri.',
          },
          {
            href: `/spazio/${codice}/parametri/tl`,
            icon: ClipboardList,
            passo: 3,
            titolo: 'Catalogo delle TS',
            descrizione:
              'Il codice identificativo della lavorazione, associato al prodotto e alla sua direttrice. Qui restano il codice e la descrizione: il flag della check list sta sul prodotto.',
          },
          {
            href: `/spazio/${codice}/parametri/processo-operativo`,
            icon: ClipboardList,
            passo: 4,
            titolo: 'Processo operativo',
            descrizione:
              'Dato il prodotto, l’operatività: quali TS la eseguono, le attività e l’esito. Le TS non si escludono — la stessa può servire più operatività, e una operatività può metterne insieme più d’una.',
          },
        ]
      : []),
    ...(tipoSpazio === 'ENTE'
      ? [
          {
            href: `/spazio/${codice}/parametri/titoli-ente`,
            icon: Scale,
            titolo: 'Titoli di credito dell’ente',
            descrizione:
              'Per ogni codice di partita: TS, direttrice e prodotto che compongono la vestizione legale — atto, presupposto giuridico e circolare, riscontrati sulle fonti ufficiali.',
          },
        ]
      : []),
    {
      href: `/spazio/${codice}/parametri/ricevibilita`,
      icon: ShieldCheck,
      titolo:
        tipoSpazio === 'ENTE'
          ? 'Parametri di riscontro della proposta'
          : 'Percentuale media di proposta',
      descrizione:
        tipoSpazio === 'ENTE'
          ? 'Valore di liquidazione e % minima per categoria di creditore.'
          : 'Il punto di partenza per ogni nuova riga di Proposta, modificabile riga per riga.',
    },
    {
      href: `/spazio/${codice}/parametri/piano-simulazione`,
      icon: SlidersHorizontal,
      titolo: 'Piano e simulazione AI',
      descrizione:
        'Aliquota d’imposta da cui parte il calcolo, variazione massima di una manopola, tetto alla crescita di settore e orizzonte proposto: le leve che l’AI usa quando scrive le ipotesi del piano di sviluppo.',
    },
    {
      href: `/spazio/${codice}/parametri/confronto-piano`,
      icon: Scale,
      titolo: 'Confronto con il piano di settore',
      descrizione:
        tipoSpazio === 'ENTE'
          ? 'Soglie dei semafori sullo scostamento del piano dell’azienda, in senso favorevole, dal piano automatico di settore.'
          : 'Soglie dei semafori dell’autoverifica: scostamento del piano, in senso favorevole, dal piano automatico di settore.',
    },
    ...(tipoSpazio === 'ENTE'
      ? [
          {
            href: `/spazio/${codice}/parametri/stampa`,
            icon: Printer,
            titolo: 'Stampa',
            descrizione:
              'Margini, intestazione, piè di pagina e logo dell’ente su ogni documento stampato.',
          },
        ]
      : [
          // I documenti di corredo sono un istituto del percorso Redigente:
          // lo spazio ENTE non ha questa card.
          {
            href: `/spazio/${codice}/parametri/modelli-documento`,
            icon: FileText,
            titolo: 'Modelli dei documenti di corredo',
            descrizione:
              'La forma che lo studio dà ad asseverazione, convocazione, verbale e memoria: un modello predefinito per tipo; senza, resta quella che scrive l’AI.',
          },
        ]),
    {
      href: `/spazio/${codice}/parametri/flusso-ente`,
      icon: CalendarClock,
      titolo: 'Flusso che l’ente riceve',
      descrizione:
        'Che cosa l’azienda trasmette all’ente, ogni quanto, entro quale giorno e in quante rate: da qui la verifica conta i periodi attesi e misura i ritardi.',
    },
    {
      href: `/spazio/${codice}/parametri/soglie`,
      icon: Scale,
      titolo: 'Soglie di segnalazione (art. 25-novies)',
      descrizione:
        'Gli importi di legge oltre cui scatta la segnalazione. Modificabili perché una riforma non imponga un aggiornamento del programma; il valore di legge resta sempre a vista.',
    },
    {
      href: `/spazio/${codice}/parametri/scenari`,
      icon: Scale,
      titolo: 'Scenari del triage',
      descrizione:
        'Realizzo in liquidazione e soddisfacimento nel cram down, per rango del credito, con le spese di procedura. Nessun default: una percentuale vuota rende l’ipotesi non calcolabile.',
    },
    {
      href: `/spazio/${codice}/parametri/triage`,
      icon: Stethoscope,
      titolo: 'Triage: file della certificazione dei debiti',
      descrizione:
        'Se la certificazione dei debiti è il presupposto del triage: obbligatoria per l’INPS, facoltativa per gli enti che non la emettono.',
    },
    {
      href: `/spazio/${codice}/parametri/tab-xbrl`,
      icon: FileSpreadsheet,
      titolo: 'Tab XBRL',
      descrizione: "Quali viste del motore XBRL attivare nell'Import XBRL delle aziende.",
    },
    {
      href: `/spazio/${codice}/parametri/indici`,
      icon: TrendingUp,
      titolo: 'Indici',
      descrizione: 'Quali dei 9 indici calcolati usare in questo spazio.',
    },
    // Per l'ente la check list non ha parametri: nasce dai prodotti, e il suo
    // posto è la pagina Prodotti. La voce resta solo per il RED, che pesa la
    // Check List Ministeriale.
    ...(tipoSpazio === 'NON_ENTE'
      ? [
          {
            href: `/spazio/${codice}/parametri/checklist`,
            icon: ListChecks,
            titolo: 'Check List',
            descrizione: 'Pesi della Check List Ministeriale (56 domande, Sezione II del decreto).',
          },
        ]
      : []),
    ...(tipoSpazio === 'ENTE'
      ? [
          {
            href: `/spazio/${codice}/parametri/anagrafica-ente`,
            icon: Building2,
            titolo: 'Anagrafica Ente',
            descrizione: "Etichette dei campi identificativi usati dall'ente di questo spazio.",
          },
        ]
      : []),
    {
      href: `/spazio/${codice}/parametri/visualizzazione`,
      icon: History,
      titolo: 'Storico XBRL a video',
      descrizione:
        'Quanti anni di bilancio mostrare al massimo in Indici e Posizione Aggiornata (l’archivio li conserva comunque tutti).',
    },
    {
      href: `/spazio/${codice}/parametri/sistema`,
      icon: Settings2,
      titolo: 'Parametri di sistema',
      descrizione: 'Ereditati dal superadmin, sola lettura.',
    },
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Parametri di Spazio</h1>
        <p className="text-slate-500 text-xs mt-1">
          Configurazione specifica di questo spazio, per area. Apri ciascuna sezione solo quando ti
          serve modificarla.
        </p>
      </div>

      <ConfigurazioneSpazioFile nomeSchema={nomeSchema} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {voci.map((v) => (
          <Link
            key={v.href}
            href={v.href}
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 hover:shadow-sm transition-all flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2">
              {v.passo ? (
                <span className="w-5 h-5 shrink-0 mt-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                  {v.passo}
                </span>
              ) : (
                <v.icon className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              )}
              <div>
                <span className="font-bold text-slate-900 text-sm">{v.titolo}</span>
                <p className="text-xs text-slate-500 mt-0.5">{v.descrizione}</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
          </Link>
        ))}
      </div>
    </div>
  );
}
