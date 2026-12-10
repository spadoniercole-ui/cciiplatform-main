'use client';

// I REDDITI DEL NUCLEO FAMILIARE (0.258.12).
//
// Una tabella sola: membri in riga, anni in colonna. Ogni cella è un reddito;
// una cella vuota resta un buco dichiarato, non uno zero. La graffetta dice
// se il documento del reddito è nel fascicolo: senza, il reddito è «da
// documentare».

import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Paperclip, Plus, Trash2, Users } from 'lucide-react';
import { confermaApp } from '@/components/FinestreApp';
import {
  eliminaMembroNucleoAction,
  ottieniNucleoFamiliareAction,
  salvaRedditoNucleoAction,
  type NucleoFamiliare,
} from '@/app/actions/nucleoFamiliare';
import { testoQuadroRedditi, type MembroNucleo } from '@/lib/redditi/quadro';

interface Props {
  nomeSchema: string;
  aziendaId: number;
  ragioneSociale: string;
}

const RUOLI = [
  { valore: 'DEBITORE', etichetta: 'Debitore' },
  { valore: 'CONIUGE', etichetta: 'Coniuge' },
  { valore: 'ALTRO', etichetta: 'Altro familiare' },
];

const euro = (n: number) => `€ ${n.toLocaleString('it-IT', { maximumFractionDigits: 2 })}`;
const chiave = (membro: string, anno: number) => `${membro}|${anno}`;

export function NucleoFamiliareRedigente({ nomeSchema, aziendaId, ragioneSociale }: Props) {
  const [nucleo, setNucleo] = useState<NucleoFamiliare | null>(null);
  const [bozze, setBozze] = useState<Record<string, string>>({});
  const [caricamento, setCaricamento] = useState(true);
  const [salvataggio, setSalvataggio] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [nuovoMembro, setNuovoMembro] = useState('');
  const [nuovoRuolo, setNuovoRuolo] = useState('ALTRO');
  const [nuovoAnno, setNuovoAnno] = useState(String(new Date().getFullYear()));
  const [copiato, setCopiato] = useState(false);

  const applica = (nuovo: NucleoFamiliare) => {
    setNucleo(nuovo);
    setBozze({});
  };

  useEffect(() => {
    (async () => {
      setCaricamento(true);
      const risultato = await ottieniNucleoFamiliareAction(nomeSchema, aziendaId);
      if (risultato.success && risultato.nucleo) applica(risultato.nucleo);
      else setErrore(risultato.error || 'Impossibile caricare i redditi del nucleo.');
      setCaricamento(false);
    })();
  }, [nomeSchema, aziendaId]);

  const riga = (membro: string, anno: number) =>
    nucleo?.redditi.find((r) => r.membro === membro && r.anno === anno) ?? null;

  const valoreCella = (membro: string, anno: number): string => {
    const k = chiave(membro, anno);
    if (k in bozze) return bozze[k];
    const importo = riga(membro, anno)?.importo ?? null;
    return importo === null ? '' : String(importo);
  };

  const salva = async (
    membro: string,
    ruolo: string,
    anno: number,
    valore: string,
    documentato: boolean
  ) => {
    const testo = valore.trim().replace(/\./g, '').replace(',', '.');
    const importo = testo === '' ? null : Number(testo);
    if (importo !== null && (!Number.isFinite(importo) || importo < 0)) {
      setErrore(
        'Importo non valido: usa un numero non negativo, oppure lascia vuoto per «mancante».'
      );
      return;
    }
    setSalvataggio(chiave(membro, anno));
    setErrore(null);
    // Un reddito che non c'è non ha un documento dietro.
    const risultato = await salvaRedditoNucleoAction(
      nomeSchema,
      aziendaId,
      membro,
      ruolo,
      anno,
      importo,
      importo === null ? false : documentato
    );
    if (risultato.success && risultato.nucleo) applica(risultato.nucleo);
    else setErrore(risultato.error || 'Impossibile salvare il reddito.');
    setSalvataggio(null);
  };

  const aggiungiMembro = async () => {
    const etichetta = nuovoMembro.trim();
    if (!etichetta) {
      setErrore('Scrivi il membro del nucleo: ruolo e iniziali, non il nome per esteso.');
      return;
    }
    if (nucleo?.membri.some((m) => m.etichetta.toLowerCase() === etichetta.toLowerCase())) {
      setErrore('Questo membro è già in tabella.');
      return;
    }
    const anno = Number(nuovoAnno);
    await salva(
      etichetta,
      nuovoRuolo,
      Number.isInteger(anno) ? anno : new Date().getFullYear(),
      '',
      false
    );
    setNuovoMembro('');
  };

  const aggiungiAnno = async () => {
    if (!nucleo || nucleo.membri.length === 0) {
      setErrore('Aggiungi prima un membro del nucleo.');
      return;
    }
    const anno = Number(nuovoAnno);
    if (!Number.isInteger(anno) || anno < 1900 || anno > 2100) {
      setErrore('Anno non valido: indica un anno fra 1900 e 2100.');
      return;
    }
    if (nucleo.quadro.anni.includes(anno)) {
      setErrore(`Il ${anno} è già in tabella.`);
      return;
    }
    // Un anno esiste quando c'è almeno una riga che lo nomina: la prima apre la
    // colonna, gli altri membri restano «mancanti» senza bisogno di una riga.
    const primo = nucleo.membri[0];
    await salva(primo.etichetta, primo.ruolo, anno, '', false);
  };

  const cambiaDocumentato = async (membro: MembroNucleo, anno: number) => {
    const attuale = riga(membro.etichetta, anno);
    const importo = attuale?.importo ?? null;
    await salva(
      membro.etichetta,
      membro.ruolo,
      anno,
      importo === null ? '' : String(importo),
      !(attuale?.documentato ?? false)
    );
  };

  const eliminaMembro = async (membro: string) => {
    // Il cestino porta via gli anni del membro tutti insieme: chiedere prima.
    const conferma = await confermaApp(
      `Eliminare «${membro}»? Con il membro spariscono tutti i suoi redditi, in ogni anno. Non si torna indietro.`,
      { titolo: 'Eliminare il membro?', etichettaConferma: 'Elimina', distruttiva: true }
    );
    if (!conferma) return;
    setSalvataggio(`membro-${membro}`);
    const risultato = await eliminaMembroNucleoAction(nomeSchema, aziendaId, membro);
    if (risultato.success && risultato.nucleo) applica(risultato.nucleo);
    else setErrore(risultato.error || 'Impossibile eliminare il membro.');
    setSalvataggio(null);
  };

  const testo = useMemo(() => (nucleo ? testoQuadroRedditi(nucleo.quadro) : ''), [nucleo]);

  if (caricamento) return <p className="text-xs text-slate-400">Caricamento dei redditi...</p>;
  if (!nucleo) return <p className="text-xs text-red-700">{errore}</p>;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-600" />
          <div>
            <h2 className="font-bold text-slate-900 uppercase text-xs tracking-wider">
              Redditi del nucleo familiare
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {ragioneSociale}: una cella vuota è un dato mancante, non uno zero.
            </p>
          </div>
        </div>
        <div className="text-right">
          {nucleo.quadro.completo ? (
            <p className="text-[11px] font-bold text-emerald-700">Quadro completo</p>
          ) : (
            <p className="text-[11px] font-bold text-amber-700">Quadro incompleto</p>
          )}
          <p className="text-[10px] text-slate-500">
            {nucleo.quadro.anni.length} anni · {nucleo.membri.length} membri
            {nucleo.quadro.daDocumentare > 0 && ` · ${nucleo.quadro.daDocumentare} da documentare`}
          </p>
        </div>
      </div>

      {errore && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
          {errore}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        {nucleo.membri.length === 0 ? (
          <p className="text-[11px] text-slate-500">
            Nessun membro del nucleo. Aggiungi il debitore, poi il coniuge e gli altri familiari a
            carico.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[11px]">
              <thead>
                <tr className="text-slate-500">
                  <th className="text-left font-bold py-1.5 pr-3">Membro</th>
                  {nucleo.quadro.anni.map((anno) => (
                    <th key={anno} className="text-left font-bold py-1.5 px-1.5 w-28">
                      {anno}
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {nucleo.membri.map((membro) => (
                  <tr key={membro.etichetta} className="border-t border-slate-100">
                    <td className="py-1.5 pr-3">
                      <p className="font-bold text-slate-900">{membro.etichetta}</p>
                      <p className="text-[10px] text-slate-500">
                        {RUOLI.find((r) => r.valore === membro.ruolo)?.etichetta ?? membro.ruolo}
                      </p>
                    </td>
                    {nucleo.quadro.anni.map((anno) => {
                      const k = chiave(membro.etichetta, anno);
                      const documentato = riga(membro.etichetta, anno)?.documentato ?? false;
                      return (
                        <td key={anno} className="py-1.5 px-1.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={valoreCella(membro.etichetta, anno)}
                              placeholder="mancante"
                              disabled={salvataggio !== null && salvataggio !== k}
                              onChange={(e) =>
                                setBozze((precedenti) => ({ ...precedenti, [k]: e.target.value }))
                              }
                              onBlur={(e) =>
                                salva(
                                  membro.etichetta,
                                  membro.ruolo,
                                  anno,
                                  e.target.value,
                                  documentato
                                )
                              }
                              className="w-24 text-[11px] text-slate-700 px-2 py-1 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
                            />
                            <button
                              type="button"
                              onClick={() => cambiaDocumentato(membro, anno)}
                              aria-pressed={documentato}
                              aria-label={`Documento del reddito ${membro.etichetta} ${anno}`}
                              title={
                                documentato
                                  ? 'Documento nel fascicolo (clic per toglierlo)'
                                  : 'Reddito da documentare (clic se il documento è nel fascicolo)'
                              }
                              disabled={salvataggio !== null && salvataggio !== k}
                              className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-40"
                            >
                              <Paperclip
                                className={`w-3.5 h-3.5 ${
                                  documentato ? 'text-emerald-600' : 'text-slate-300'
                                }`}
                              />
                            </button>
                          </div>
                        </td>
                      );
                    })}
                    <td className="py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => eliminaMembro(membro.etichetta)}
                        aria-label={`Elimina ${membro.etichetta}`}
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-slate-200">
                  <td className="py-2 pr-3 font-bold text-slate-900">Totale</td>
                  {nucleo.quadro.totali.map((t) => (
                    <td key={t.anno} className="py-2 px-1.5">
                      {t.totale === null ? (
                        <span className="text-slate-500">[mancante]</span>
                      ) : (
                        <span
                          className={t.completo ? 'font-bold text-slate-900' : 'text-amber-700'}
                        >
                          {euro(t.totale)}
                          {!t.completo && ' (incompleto)'}
                        </span>
                      )}
                      {t.media !== null && (
                        <p className="text-[10px] text-slate-500">
                          media {euro(t.media)} · {t.percettori}{' '}
                          {t.percettori === 1 ? 'percettore' : 'percettori'}
                        </p>
                      )}
                    </td>
                  ))}
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <p className="text-xs font-bold text-slate-900">Aggiungi</p>
        <div className="flex items-end gap-2 flex-wrap">
          <label className="text-[10px] font-bold uppercase text-slate-500">
            Membro
            <input
              type="text"
              value={nuovoMembro}
              onChange={(e) => setNuovoMembro(e.target.value)}
              placeholder="Debitore (M.R.)"
              className="mt-1 block w-48 text-[11px] font-normal normal-case text-slate-700 px-2 py-1.5 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </label>
          <label className="text-[10px] font-bold uppercase text-slate-500">
            Ruolo
            <select
              value={nuovoRuolo}
              onChange={(e) => setNuovoRuolo(e.target.value)}
              className="mt-1 block text-[11px] font-normal normal-case text-slate-700 px-2 py-1.5 border border-slate-200 rounded focus:outline-none"
            >
              {RUOLI.map((r) => (
                <option key={r.valore} value={r.valore}>
                  {r.etichetta}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[10px] font-bold uppercase text-slate-500">
            Anno
            <input
              type="text"
              inputMode="numeric"
              value={nuovoAnno}
              onChange={(e) => setNuovoAnno(e.target.value)}
              className="mt-1 block w-20 text-[11px] font-normal normal-case text-slate-700 px-2 py-1.5 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
          </label>
          <button
            type="button"
            onClick={aggiungiMembro}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Aggiungi membro
          </button>
          <button
            type="button"
            onClick={aggiungiAnno}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[10px] uppercase rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Aggiungi anno
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          «Aggiungi anno» apre l&apos;anno per tutti i membri. La graffetta accanto a una cella dice
          che il documento del reddito è nel fascicolo: senza, il reddito resta «da documentare».
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap bg-white border border-slate-200 rounded-xl p-4">
        <p className="text-[11px] text-slate-600">
          La stessa tabella entra nella Relazione, con <code>[mancante]</code> al posto dei buchi e
          il totale incompleto dove c&apos;è un dato in meno.
        </p>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(testo);
              setCopiato(true);
            } catch {
              setCopiato(false);
              setErrore('Copia non riuscita: seleziona il testo e copialo a mano.');
            }
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[10px] uppercase rounded-lg transition-colors"
        >
          <Copy className="w-3.5 h-3.5" /> {copiato ? 'Copiato' : 'Copia il quadro'}
        </button>
      </div>
    </div>
  );
}
