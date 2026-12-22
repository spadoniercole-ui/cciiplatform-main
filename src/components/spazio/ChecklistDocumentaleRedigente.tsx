'use client';

// Lo schermo della checklist documentale del redigente (0.258.11): le 7
// sezioni, le 29 voci, lo stato di ciascuna e la richiesta da mandare al
// debitore. Il testo si genera e si copia: la piattaforma non invia nulla.

import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Copy, ListChecks, RefreshCw } from 'lucide-react';
import {
  ottieniChecklistDocumentaleAction,
  salvaVoceChecklistDocumentaleAction,
} from '@/app/actions/checklistDocumentale';
import {
  testoRichiestaDocumenti,
  type EsitoChecklist,
  type StatoVoce,
  type VoceConStato,
} from '@/lib/checklistDocumentale/stato';

interface Props {
  nomeSchema: string;
  aziendaId: number;
  ragioneSociale: string;
}

const ETICHETTE: Record<StatoVoce, string> = {
  MANCANTE: 'Mancante',
  RICEVUTO: 'Ricevuto',
  NON_PERTINENTE: 'Non pertinente',
};

const COLORI: Record<StatoVoce, string> = {
  MANCANTE: 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50',
  RICEVUTO: 'bg-emerald-600 border-emerald-600 text-white',
  NON_PERTINENTE: 'bg-slate-600 border-slate-600 text-white',
};

export function ChecklistDocumentaleRedigente({ nomeSchema, aziendaId, ragioneSociale }: Props) {
  const [esito, setEsito] = useState<EsitoChecklist | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const [caricamento, setCaricamento] = useState(true);
  const [salvataggio, setSalvataggio] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [richiesta, setRichiesta] = useState<string | null>(null);
  const [copiato, setCopiato] = useState(false);

  // Lo stato arriva dal server; le note già scritte a schermo restano, così
  // salvare una voce non cancella quello che si sta scrivendo su un'altra.
  const applica = (nuovo: EsitoChecklist) => {
    setEsito(nuovo);
    setNote((precedenti) => {
      const iniziali = { ...precedenti };
      for (const sezione of nuovo.sezioni) {
        for (const voce of sezione.voci) {
          if (!(voce.codice in iniziali)) iniziali[voce.codice] = voce.note ?? '';
        }
      }
      return iniziali;
    });
  };

  useEffect(() => {
    (async () => {
      setCaricamento(true);
      const risultato = await ottieniChecklistDocumentaleAction(nomeSchema, aziendaId);
      if (risultato.success && risultato.esito) applica(risultato.esito);
      else setErrore(risultato.error || 'Impossibile caricare la checklist.');
      setCaricamento(false);
    })();
  }, [nomeSchema, aziendaId]);

  const cambia = async (voce: VoceConStato, stato: StatoVoce) => {
    setSalvataggio(voce.codice);
    setErrore(null);
    setCopiato(false);
    const risultato = await salvaVoceChecklistDocumentaleAction(
      nomeSchema,
      aziendaId,
      voce.codice,
      stato,
      note[voce.codice] ?? null
    );
    if (risultato.success && risultato.esito) applica(risultato.esito);
    else setErrore(risultato.error || 'Impossibile salvare la voce.');
    setSalvataggio(null);
  };

  const testo = useMemo(
    () =>
      esito
        ? testoRichiestaDocumenti({
            ragioneSociale,
            esito,
            data: new Date().toLocaleDateString('it-IT'),
          })
        : '',
    [esito, ragioneSociale]
  );

  if (caricamento) return <p className="text-xs text-slate-400">Caricamento della checklist...</p>;
  if (!esito) return <p className="text-xs text-red-700">{errore}</p>;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-blue-600" />
          <div>
            <h2 className="font-bold text-slate-900 uppercase text-xs tracking-wider">
              Checklist documentale
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              I 29 documenti da farsi dare dal debitore, in 7 sezioni. Lo stato è dell’azienda: vale
              per tutti i suoi scenari.
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-slate-900">{esito.percentuale}%</p>
          <p className="text-[10px] text-slate-500">
            {esito.ricevute} ricevuti su {esito.attese} attesi
            {esito.nonPertinenti > 0 && ` · ${esito.nonPertinenti} non pertinenti`}
          </p>
        </div>
      </div>

      {errore && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
          {errore}
        </div>
      )}

      {esito.sezioni.map(({ sezione, voci }) => (
        <div key={sezione.codice} className="bg-white border border-slate-200 rounded-xl p-4">
          <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
            {sezione.titolo}
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">{sezione.descrizione}</p>
          <div className="mt-3 divide-y divide-slate-100">
            {voci.map((voce) => (
              <div key={voce.codice} className="py-2.5 space-y-2">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      {voce.titolo}
                      {!voce.obbligatoria && (
                        <span className="text-[9px] font-bold text-slate-400 normal-case">
                          (eventuale)
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">{voce.cosaServe}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(['MANCANTE', 'RICEVUTO', 'NON_PERTINENTE'] as StatoVoce[]).map((stato) => (
                      <button
                        key={stato}
                        type="button"
                        onClick={() => cambia(voce, stato)}
                        disabled={salvataggio === voce.codice}
                        className={`px-2 py-1 border rounded text-[9px] font-bold uppercase transition-colors ${
                          voce.stato === stato
                            ? COLORI[stato]
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {ETICHETTE[stato]}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={note[voce.codice] ?? ''}
                  onChange={(e) => setNote((n) => ({ ...n, [voce.codice]: e.target.value }))}
                  placeholder="Nota (obbligatoria per «non pertinente»)"
                  className="w-full text-[11px] text-slate-700 px-2 py-1.5 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <ListChecks className="w-3.5 h-3.5 text-blue-600" /> Richiesta al debitore
          </p>
          <button
            type="button"
            onClick={() => setRichiesta(testo)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] uppercase rounded-lg transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Genera la richiesta
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          Elenca solo i {esito.mancantiObbligatorie.length} documenti obbligatori ancora mancanti,
          divisi per sezione. Il testo si copia: la piattaforma non invia nulla.
        </p>
        {richiesta && (
          <>
            <textarea
              readOnly
              value={richiesta}
              rows={12}
              className="w-full text-[11px] text-slate-700 leading-relaxed p-3 border border-slate-200 rounded-lg font-mono"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(richiesta);
                  setCopiato(true);
                } catch {
                  setCopiato(false);
                  setErrore('Copia non riuscita: seleziona il testo e copialo a mano.');
                }
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[10px] uppercase rounded-lg transition-colors"
            >
              <Copy className="w-3.5 h-3.5" /> {copiato ? 'Copiato' : 'Copia il testo'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
