'use client';

// Parametri di Spazio › Modelli dei documenti di corredo (0.258.10).
//
// La forma del documento la sceglie lo spazio. Qui si scrive in JSON e si vede
// subito cosa il modello chiede: l'elenco dei blocchi e le variabili che il
// generatore non sa riempire da solo. Nessun editor visuale: il JSON con
// l'anteprima basta e regge il confronto con i modelli CNDCEC.

import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Plus, Save, Star, Trash2, Undo2 } from 'lucide-react';
import {
  eliminaModelloDocumentoAction,
  impostaPredefinitoModelloAction,
  ottieniModelliDocumentoAction,
  ripristinaTipoModelloAction,
  salvaModelloDocumentoAction,
} from '@/app/actions/modelliDocumento';
import { metaDocumentoCorredo } from '@/lib/documentiCorredo/costanti';
import {
  leggiModelloDaTesto,
  TIPI_MODELLO,
  variabiliSenzaValore,
  type ModelloDocumentoSpazio,
  type TipoModelloDocumento,
} from '@/lib/documenti/modelliSpazio';
import { variabiliDelModello, type BloccoDocumento } from '@/lib/documenti/modello';

const CAMPO = 'w-full p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg';
const MONO = `${CAMPO} font-mono leading-relaxed`;
const PULSANTE =
  'flex items-center gap-1 px-3 py-2 bg-white border border-slate-300 text-slate-700 font-bold text-[10px] uppercase rounded-lg';

/** Una riga leggibile per ogni blocco: tipo e inizio del testo. */
function descriviBlocco(blocco: BloccoDocumento): string {
  const taglia = (testo: string) => (testo.length > 70 ? `${testo.slice(0, 70)}…` : testo);
  switch (blocco.tipo) {
    case 'titolo':
      return `titolo — ${taglia(blocco.testo)}`;
    case 'sottotitolo':
      return `sottotitolo — ${taglia(blocco.testo)}`;
    case 'paragrafo':
      return `paragrafo — ${taglia(blocco.testo)}`;
    case 'elenco':
      return `elenco — ${blocco.voci.length} voci`;
    case 'tabella':
      return `tabella — ${blocco.intestazioni.length} colonne, ${blocco.righe.length} righe`;
    case 'salto':
      return 'salto di pagina';
  }
}

function modelloVuoto(tipo: TipoModelloDocumento): string {
  const meta = metaDocumentoCorredo(tipo);
  return JSON.stringify(
    {
      titolo: meta.titolo,
      blocchi: [
        { tipo: 'paragrafo', testo: '{{azienda}}', allineamento: 'destra' },
        { tipo: 'paragrafo', testo: '{{data}}', allineamento: 'destra' },
        { tipo: 'titolo', testo: meta.titolo },
        {
          tipo: 'paragrafo',
          testo:
            'Scrivi qui il testo. Le variabili tra doppie graffe, come {{esperto}}, restano visibili nel DOCX finché non hanno un valore.',
        },
      ],
    },
    null,
    2
  );
}

export function ModelliDocumentoManager({ nomeSchema }: { nomeSchema: string; codice: string }) {
  const [tipo, setTipo] = useState<TipoModelloDocumento>('ASSEVERAZIONE');
  const [modelli, setModelli] = useState<ModelloDocumentoSpazio[]>([]);
  const [idScelto, setIdScelto] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [json, setJson] = useState('');
  const [predefinito, setPredefinito] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [caricamento, setCaricamento] = useState(true);

  const ricarica = async () => {
    const esito = await ottieniModelliDocumentoAction(nomeSchema);
    setCaricamento(false);
    if (!esito.success) return setErrore(esito.error ?? 'Lettura non riuscita.');
    setModelli(esito.modelli);
    return esito.modelli;
  };

  useEffect(() => {
    ricarica();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nomeSchema]);

  const delTipo = modelli.filter((m) => m.tipo === tipo);

  const apri = (modello: ModelloDocumentoSpazio) => {
    setIdScelto(modello.id);
    setNome(modello.nome);
    setJson(JSON.stringify(modello.contenuto, null, 2));
    setPredefinito(modello.predefinito);
    setErrore(null);
    setAvviso(null);
  };

  const nuovo = () => {
    setIdScelto(null);
    setNome('');
    setJson(modelloVuoto(tipo));
    setPredefinito(true);
    setErrore(null);
    setAvviso(null);
  };

  // L'anteprima si ricalcola a ogni tasto: dice subito se il JSON è storto e
  // quali variabili restano da compilare, senza salvare.
  const anteprima = useMemo(() => {
    if (!json.trim()) {
      return {
        errore: 'Il modello è vuoto.',
        blocchi: [] as string[],
        chieste: [] as string[],
        senzaValore: [] as string[],
      };
    }
    try {
      const letto = leggiModelloDaTesto(json);
      return {
        errore: null,
        blocchi: letto.blocchi.map((blocco, i) => `${i + 1}. ${descriviBlocco(blocco)}`),
        chieste: variabiliDelModello(letto),
        senzaValore: variabiliSenzaValore(letto),
      };
    } catch (e) {
      return {
        errore: (e as Error).message,
        blocchi: [] as string[],
        chieste: [] as string[],
        senzaValore: [] as string[],
      };
    }
  }, [json]);

  const salva = async () => {
    const esito = await salvaModelloDocumentoAction(nomeSchema, {
      id: idScelto,
      tipo,
      nome,
      contenuto: json,
      predefinito,
    });
    if (!esito.success) return setErrore(esito.error ?? 'Salvataggio non riuscito.');
    setErrore(null);
    setIdScelto(esito.id ?? null);
    setAvviso('Salvato: vale dal prossimo DOCX scaricato.');
    await ricarica();
  };

  const rendiPredefinito = async () => {
    if (!idScelto) return setErrore('Salva il modello prima di renderlo predefinito.');
    const esito = await impostaPredefinitoModelloAction(nomeSchema, idScelto);
    if (!esito.success) return setErrore(esito.error ?? 'Operazione non riuscita.');
    setErrore(null);
    setAvviso('Questo è il modello predefinito del tipo.');
    setPredefinito(true);
    await ricarica();
  };

  const elimina = async () => {
    if (!idScelto) return;
    if (
      !window.confirm(
        'Eliminare il modello? Il DOCX torna al percorso di codice se era il predefinito.'
      )
    )
      return;
    const esito = await eliminaModelloDocumentoAction(nomeSchema, idScelto);
    if (!esito.success) return setErrore(esito.error ?? 'Eliminazione non riuscita.');
    setIdScelto(null);
    setNome('');
    setJson('');
    setPredefinito(false);
    setErrore(null);
    setAvviso('Modello eliminato.');
    await ricarica();
  };

  const ripristina = async () => {
    if (
      !window.confirm(
        `Ripristinare il percorso di codice per ${metaDocumentoCorredo(tipo).titolo.toLowerCase()}? Tutti i modelli di questo tipo vengono cancellati.`
      )
    )
      return;
    const esito = await ripristinaTipoModelloAction(nomeSchema, tipo);
    if (!esito.success) return setErrore(esito.error ?? 'Ripristino non riuscito.');
    setIdScelto(null);
    setNome('');
    setJson('');
    setPredefinito(false);
    setErrore(null);
    setAvviso('Ripristinato il percorso di codice: il DOCX torna dal testo dell’AI.');
    await ricarica();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 border-b border-slate-100 pb-3">
        <FileText className="w-4 h-4 text-blue-600 mt-0.5" />
        <div>
          <h2 className="font-bold text-slate-900 uppercase text-xs tracking-wider">
            Modelli dei documenti di corredo
          </h2>
          <p className="text-[11px] text-slate-600 mt-1">
            Asseverazione, convocazione, verbale e memoria possono avere la forma dello studio o del
            tribunale. Senza un modello predefinito, il DOCX nasce come prima dal testo dell’AI.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TIPI_MODELLO.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTipo(t);
              setIdScelto(null);
              setNome('');
              setJson('');
              setPredefinito(false);
              setErrore(null);
              setAvviso(null);
            }}
            className={`px-3 py-2 text-[10px] font-bold uppercase rounded-lg border ${
              tipo === t
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white border-slate-300 text-slate-700'
            }`}
          >
            {metaDocumentoCorredo(t).titolo}
          </button>
        ))}
      </div>

      {errore && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
          {errore}
        </p>
      )}
      {avviso && (
        <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2">
          {avviso}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-[240px,1fr]">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold text-slate-400 uppercase">Modelli del tipo</span>
            <button
              type="button"
              onClick={nuovo}
              className="text-blue-600 hover:text-blue-700"
              title="Nuovo modello"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {caricamento && <p className="text-[11px] text-slate-500">Caricamento…</p>}
          {!caricamento && delTipo.length === 0 && (
            <p className="text-[11px] text-slate-500">
              Nessun modello: il DOCX usa il percorso di codice.
            </p>
          )}
          <ul className="space-y-1">
            {delTipo.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => apri(m)}
                  className={`w-full text-left px-2 py-1.5 rounded-lg border text-[11px] ${
                    idScelto === m.id
                      ? 'border-blue-300 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    {m.predefinito && <Star className="w-3 h-3 text-amber-500" />}
                    {m.nome}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">
              Nome del modello
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={CAMPO}
              placeholder="Studio Rossi — asseverazione"
            />
          </div>
          <div>
            <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">
              Contenuto (JSON: titolo e blocchi)
            </label>
            <textarea
              rows={14}
              value={json}
              onChange={(e) => setJson(e.target.value)}
              className={MONO}
              spellCheck={false}
              placeholder={modelloVuoto(tipo)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border border-slate-200 rounded-lg p-2">
              <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Blocchi</p>
              {anteprima.errore ? (
                <p className="text-[11px] text-red-700">{anteprima.errore}</p>
              ) : (
                <ul className="text-[11px] text-slate-700 space-y-0.5">
                  {anteprima.blocchi.map((riga) => (
                    <li key={riga}>{riga}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border border-slate-200 rounded-lg p-2">
              <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Variabili</p>
              {anteprima.errore ? (
                <p className="text-[11px] text-slate-400">—</p>
              ) : (
                <>
                  <p className="text-[11px] text-slate-700">
                    Chieste:{' '}
                    {anteprima.chieste.length > 0 ? anteprima.chieste.join(', ') : 'nessuna'}
                  </p>
                  <p className="text-[11px] mt-1 text-amber-700">
                    Senza valore automatico:{' '}
                    {anteprima.senzaValore.length > 0
                      ? anteprima.senzaValore.join(', ')
                      : 'nessuna'}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    «azienda» e «data» le riempie il generatore; le altre restano visibili nel DOCX.
                  </p>
                </>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-slate-700">
            <input
              type="checkbox"
              checked={predefinito}
              onChange={(e) => setPredefinito(e.target.checked)}
            />
            Usa questo modello come predefinito per il tipo
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={salva}
              className="flex items-center gap-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] uppercase rounded-lg"
            >
              <Save className="w-3.5 h-3.5" /> Salva
            </button>
            <button
              type="button"
              onClick={rendiPredefinito}
              className={PULSANTE}
              disabled={!idScelto}
            >
              <Star className="w-3.5 h-3.5" /> Rendi predefinito
            </button>
            <button type="button" onClick={elimina} className={PULSANTE} disabled={!idScelto}>
              <Trash2 className="w-3.5 h-3.5" /> Elimina
            </button>
            <button type="button" onClick={ripristina} className={PULSANTE}>
              <Undo2 className="w-3.5 h-3.5" /> Ripristina il percorso di codice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
