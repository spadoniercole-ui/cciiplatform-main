'use client';

// IL RIQUADRO DELL'ESITO (0.258.13).
//
// Sta nel fascicolo dello scenario: dice come è finita la procedura, con la data
// del provvedimento, il tribunale e il documento. La lettura del decreto propone
// l'esito con il passo che lo afferma; il salvataggio è sempre una conferma
// umana, e ogni modifica lascia una riga nella storia.

import React, { useEffect, useState } from 'react';
import { Gavel } from 'lucide-react';
import {
  ottieniEsitoProceduraAction,
  proponiEsitoProceduraAction,
  salvaEsitoProceduraAction,
  type StatoEsitoProcedura,
} from '@/app/actions/esitoProcedura';
import { ESITI, ETICHETTA_ESITO, type EsitoProcedura } from '@/lib/esiti/lettura';

interface Props {
  nomeSchema: string;
  scenarioId: number;
  bloccatoIl?: string | null;
}

const dataIt = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '—');

const quando = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : `${d.toLocaleDateString('it-IT')} ${d.toLocaleTimeString('it-IT', {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
};

export function EsitoProceduraScenario({ nomeSchema, scenarioId, bloccatoIl }: Props) {
  const [stato, setStato] = useState<StatoEsitoProcedura | null>(null);
  const [caricamento, setCaricamento] = useState(true);
  const [occupato, setOccupato] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [esito, setEsito] = useState<EsitoProcedura>('IN_CORSO');
  const [data, setData] = useState('');
  const [tribunale, setTribunale] = useState('');
  const [documento, setDocumento] = useState('');
  const [passo, setPasso] = useState('');
  const [note, setNote] = useState('');

  const applica = (nuovo: StatoEsitoProcedura) => {
    setStato(nuovo);
    if (nuovo.esito) {
      setEsito(nuovo.esito.esito);
      setData(nuovo.esito.dataProvvedimento ?? '');
      setTribunale(nuovo.esito.tribunale ?? '');
      setDocumento(nuovo.esito.documento ?? '');
      setPasso(nuovo.esito.passo ?? '');
      setNote(nuovo.esito.note ?? '');
    }
  };

  useEffect(() => {
    (async () => {
      setCaricamento(true);
      const risultato = await ottieniEsitoProceduraAction(nomeSchema, scenarioId);
      if (risultato.success) applica(risultato);
      else setErrore(risultato.error || 'Impossibile caricare l’esito.');
      setCaricamento(false);
    })();
  }, [nomeSchema, scenarioId]);

  const proponi = async () => {
    setOccupato(true);
    setErrore(null);
    setAvviso(null);
    const risultato = await proponiEsitoProceduraAction(nomeSchema, scenarioId);
    if (risultato.success && risultato.proposta) {
      const p = risultato.proposta;
      setEsito(p.esito);
      setData(p.dataProvvedimento ?? '');
      setTribunale(p.tribunale ?? '');
      setDocumento(p.documento ?? '');
      setPasso(p.passo);
      setAvviso('Esito proposto dal decreto: controllalo e registralo tu.');
    } else {
      setErrore(risultato.error || 'Proposta non riuscita.');
    }
    setOccupato(false);
  };

  const salva = async () => {
    setOccupato(true);
    setErrore(null);
    setAvviso(null);
    const risultato = await salvaEsitoProceduraAction(nomeSchema, scenarioId, {
      esito,
      dataProvvedimento: data === '' ? null : data,
      tribunale: tribunale === '' ? null : tribunale,
      documento: documento === '' ? null : documento,
      passo: passo === '' ? null : passo,
      note: note === '' ? null : note,
    });
    if (risultato.success) applica(risultato);
    else setErrore(risultato.error || 'Impossibile salvare l’esito.');
    setOccupato(false);
  };

  if (caricamento) return <p className="text-xs text-slate-400">Caricamento dell’esito...</p>;

  const registrato = stato?.esito ?? null;
  const conteggi = stato?.conteggi ?? null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Gavel className="w-4 h-4 text-blue-600" />
          <div>
            <h2 className="font-bold text-slate-900 uppercase text-xs tracking-wider">
              Esito della procedura
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Come è finita, con il provvedimento che lo dice: un dato per scenario, non una
              deduzione dal testo.
            </p>
          </div>
        </div>
        {registrato && (
          <p className="text-[10px] text-slate-500 text-right">
            Registrato da {registrato.registratoDa}
            <br />
            il {quando(registrato.registratoIl)}
          </p>
        )}
      </div>

      {errore && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
          {errore}
        </div>
      )}
      {avviso && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
          {avviso}
        </div>
      )}
      {bloccatoIl && (
        <p className="text-[11px] text-amber-700">
          Lo scenario è bloccato dal {quando(bloccatoIl)}: l’esito si legge e non si cambia.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-[10px] font-bold uppercase text-slate-500 space-y-1">
          <span>Esito</span>
          <select
            value={esito}
            onChange={(e) => setEsito(e.target.value as EsitoProcedura)}
            disabled={occupato || !!bloccatoIl}
            className="w-full mt-1 px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-normal normal-case text-slate-900 bg-white"
          >
            {ESITI.map((valore) => (
              <option key={valore} value={valore}>
                {ETICHETTA_ESITO[valore]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] font-bold uppercase text-slate-500 space-y-1">
          <span>Data del provvedimento</span>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            disabled={occupato || !!bloccatoIl}
            className="w-full mt-1 px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-normal normal-case text-slate-900"
          />
        </label>
        <label className="text-[10px] font-bold uppercase text-slate-500 space-y-1">
          <span>Tribunale</span>
          <input
            type="text"
            value={tribunale}
            onChange={(e) => setTribunale(e.target.value)}
            placeholder="es. Tribunale di Milano"
            disabled={occupato || !!bloccatoIl}
            className="w-full mt-1 px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-normal normal-case text-slate-900"
          />
        </label>
        <label className="text-[10px] font-bold uppercase text-slate-500 space-y-1">
          <span>Documento</span>
          <input
            type="text"
            value={documento}
            onChange={(e) => setDocumento(e.target.value)}
            placeholder="il decreto nel fascicolo"
            disabled={occupato || !!bloccatoIl}
            className="w-full mt-1 px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-normal normal-case text-slate-900"
          />
        </label>
      </div>

      {passo && (
        <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2">
          <span className="font-bold text-slate-500 uppercase text-[10px]">
            Dal provvedimento:{' '}
          </span>
          «{passo}»
        </div>
      )}

      <label className="block text-[10px] font-bold uppercase text-slate-500">
        <span>Note</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          disabled={occupato || !!bloccatoIl}
          className="w-full mt-1 px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-normal normal-case text-slate-900"
        />
      </label>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={salva}
          disabled={occupato || !!bloccatoIl}
          className="px-3 py-2 text-[10px] font-bold uppercase text-white rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
        >
          {registrato ? 'Salva la modifica' : 'Registra l’esito'}
        </button>
        {stato?.proponibile && !registrato && (
          <button
            type="button"
            onClick={proponi}
            disabled={occupato || !!bloccatoIl}
            className="px-3 py-2 text-[10px] font-bold uppercase text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
          >
            Proponi dal decreto
          </button>
        )}
      </div>

      {conteggi && conteggi.totale > 0 && (
        <p className="text-[11px] text-slate-600">
          Nello spazio: {conteggi.totale} {conteggi.totale === 1 ? 'caso' : 'casi'} con esito
          registrato — {conteggi.perEsito.OMOLOGATA} omologate, {conteggi.perEsito.RIGETTATA}{' '}
          rigettate, {conteggi.perEsito.IN_CORSO} in corso, {conteggi.perEsito.ALTRO} altri
          {conteggi.senzaData > 0 && ` · ${conteggi.senzaData} senza data`}.
        </p>
      )}

      {stato && stato.storico.length > 0 && (
        <div className="border-t border-slate-200 pt-2">
          <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">Storia dell’esito</p>
          <ul className="space-y-1">
            {stato.storico.map((voce) => (
              <li key={voce.id} className="text-[11px] text-slate-600">
                {quando(voce.il)} · {voce.chi}: da{' '}
                {voce.da ? ETICHETTA_ESITO[voce.da] : 'nessun esito'} ({dataIt(voce.daData)}) a{' '}
                {ETICHETTA_ESITO[voce.a]} ({dataIt(voce.aData)})
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
