'use client';

// LA SPIEGAZIONE DIETRO UN'ICONA.
//
// La prosa che dà il perimetro al dato — metodo, cautele, come si legge una
// tabella — si legge una volta sola e poi diventa rumore fra un numero e
// l'altro. Qui sta in un riquadro che si apre quando serve, e in stampa non
// esiste: sulla carta resta il rimando all'allegato, che l'operatore sceglie se
// accludere.
//
// Un solo posto per il comportamento: le schermate che spiegano un output
// usano questo componente invece di disseminare paragrafi.

import React, { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { AllegatiReport } from '@/lib/reportAzienda/allegati';

interface Props {
  titolo: string;
  testo: string;
  /** L'etichetta del pulsante: «Come si legge», «Apri», «Che cos'è». */
  etichetta?: string;
  /** Il codice dell'allegato, quando il testo è uno di quelli del report. */
  allegato?: string | null;
  /**
   * Il testo resta anche sulla carta: a schermo sta solo nell'icona, in stampa
   * compare per esteso dove l'icona sta. Serve alle schede che si stampano
   * come documento (la verifica aziendale, la fotografia complessiva): le
   * cautele sono parte del foglio, non della videata.
   */
  suCarta?: boolean;
}

export function NotaSpiegazione({
  titolo,
  testo,
  etichetta = 'Come si legge',
  allegato = null,
  suCarta = false,
}: Props) {
  const [aperta, setAperta] = useState(false);
  const idTitolo = useId();
  const pulsante = useRef<HTMLButtonElement | null>(null);
  const pannello = useRef<HTMLDivElement | null>(null);

  // IL RIQUADRO SI COMPORTA COME UNA FINESTRA.
  //
  // Il fuoco entra nel pannello all'apertura (così la lettura parte dal titolo
  // e dal testo, non dal fondo della pagina), la pagina sotto non scorre, e
  // alla chiusura — con Esc, con la X o col clic sullo sfondo — il fuoco torna
  // al pulsante da cui si è partiti. Senza quest'ultimo passaggio chi naviga da
  // tastiera si ritrovava in cima al documento dopo ogni spiegazione.
  //
  // Tab però continuava a uscire dal riquadro verso i comandi dello sfondo:
  // un dialogo che si dice `aria-modal` ma che si lascia attraversare è una
  // trappola solo per chi guarda. Qui il Tab si chiude in cerchio fra i comandi
  // del pannello, e da fuori ci riporta dentro.
  useEffect(() => {
    if (!aperta) return;
    const scorrimento = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pannello.current?.focus();

    /** I comandi che si possono raggiungere con Tab, nell'ordine del documento. */
    const comandi = () =>
      Array.from(
        pannello.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );

    const sullaTastiera = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAperta(false);
        return;
      }
      if (e.key !== 'Tab') return;

      const dentro = comandi();
      const primo = dentro[0];
      const ultimo = dentro[dentro.length - 1];
      if (!primo || !ultimo) {
        // Nessun comando: il fuoco resta sul pannello, che è leggibile.
        e.preventDefault();
        pannello.current?.focus();
        return;
      }

      const attivo = document.activeElement as HTMLElement | null;
      const fuori = !attivo || !pannello.current?.contains(attivo);
      if (fuori) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primo).focus();
        return;
      }
      if (e.shiftKey && (attivo === primo || attivo === pannello.current)) {
        e.preventDefault();
        ultimo.focus();
        return;
      }
      if (!e.shiftKey && attivo === ultimo) {
        e.preventDefault();
        primo.focus();
      }
    };
    window.addEventListener('keydown', sullaTastiera);

    return () => {
      window.removeEventListener('keydown', sullaTastiera);
      document.body.style.overflow = scorrimento;
      const ritorno = pulsante.current;
      if (ritorno?.isConnected) ritorno.focus();
    };
  }, [aperta]);

  if (!testo.trim()) return null;

  return (
    <>
      <button
        ref={pulsante}
        type="button"
        onClick={() => setAperta(true)}
        aria-haspopup="dialog"
        title={titolo}
        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-blue-700 print:hidden"
      >
        <HelpCircle className="w-3.5 h-3.5" />
        {etichetta}
        {allegato ? <span className="font-mono normal-case">· {allegato}</span> : null}
      </button>

      {/* L'icona è a schermo; sulla carta resta il testo, nello stesso punto. */}
      {suCarta && (
        <div className="hidden print:block">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            {allegato ? `Allegato ${allegato} — ${titolo}` : titolo}
          </p>
          <p className="mt-0.5 whitespace-pre-line text-[10px] leading-relaxed text-slate-600">
            {testo}
          </p>
        </div>
      )}

      {aperta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitolo}
          onClick={() => setAperta(false)}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 print:hidden"
        >
          <div
            ref={pannello}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="my-8 w-full max-w-2xl rounded-xl bg-white p-5 shadow-xl outline-none"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2">
              <h3
                id={idTitolo}
                className="text-[11px] font-bold uppercase tracking-wider text-slate-700"
              >
                {allegato ? `Allegato ${allegato} — ${titolo}` : titolo}
              </h3>
              <button
                type="button"
                onClick={() => setAperta(false)}
                aria-label="Chiudi la spiegazione"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 whitespace-pre-line text-[12px] leading-relaxed text-slate-700">
              {testo}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Gli allegati del report, consultabili dalla scheda: i testi sono già
 * composti, qui si elencano con la lettera che il documento cita.
 */
export function ElencoAllegati({ allegati }: { allegati: AllegatiReport }) {
  if (allegati.elenco.length === 0) return null;
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 print:hidden">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        Allegati — come si leggono i dati
      </p>
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Le spiegazioni non stanno sotto i numeri: si aprono qui, quando servono. Il documento cita
        la lettera; gli allegati entrano nella stampa solo se li scegli.
      </p>
      <ul className="divide-y divide-slate-100">
        {allegati.elenco.map((a) => (
          <li key={a.codice} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
            <span className="text-[11px] text-slate-700">
              <span className="mr-1.5 font-mono text-[10px] text-slate-400">{a.codice}</span>
              {a.titolo}
            </span>
            <NotaSpiegazione
              titolo={a.titolo}
              testo={a.testo}
              etichetta="Apri"
              allegato={a.codice}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
