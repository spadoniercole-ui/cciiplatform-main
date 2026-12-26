'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { caricaAmbienteProvaRedigenteAction } from '@/app/actions/ambienteProvaRedigente';

/** Pulsante della pagina di ingresso redigente (punto 22). */
export function BottoneAmbienteProvaRedigente({ codice }: { codice: string }) {
  const router = useRouter();
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);

  async function carica() {
    setInCorso(true);
    setErrore(null);
    try {
      const esito = await caricaAmbienteProvaRedigenteAction(codice);
      if (!esito.success || !esito.scenarioId) {
        setErrore(esito.error || 'Caricamento dell’ambiente di prova non riuscito.');
        setInCorso(false);
        return;
      }
      router.push(`/spazio/${codice}/scenari/${esito.scenarioId}/proposta`);
    } catch (e) {
      setErrore(e instanceof Error ? e.message : 'Caricamento non riuscito.');
      setInCorso(false);
    }
  }

  return (
    <section className="rounded-lg border border-amber-300 bg-amber-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Ambiente di prova redigente</h2>
          <p className="text-xs text-slate-600">
            Carica uno spazio dimostrativo con dati fittizi: azienda, bilancio, checklist, piano e
            documenti già compilati.
          </p>
        </div>
        <button
          type="button"
          onClick={carica}
          disabled={inCorso}
          className="rounded-md bg-amber-700 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
        >
          {inCorso ? 'Caricamento…' : "Carica l'ambiente di prova"}
        </button>
      </div>
      {errore && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {errore}
        </p>
      )}
    </section>
  );
}
