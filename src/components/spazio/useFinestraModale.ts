'use client';

// IL COMPORTAMENTO DELLE FINESTRE, IN UN POSTO SOLO.
//
// Una finestra che si apre sopra la pagina deve fare quattro cose, sempre le
// stesse: portare il fuoco dentro (così la lettura parte dal titolo e non dal
// fondo del documento), non lasciar scorrere la pagina sotto, tenere il Tab fra
// i suoi comandi — un dialogo `aria-modal` che si lascia attraversare è una
// trappola solo per chi guarda — e, alla chiusura, restituire il fuoco a chi
// l'ha aperta.
//
// Prima ogni riquadro se le riscriveva per conto suo, e chi ne correggeva una
// lasciava le altre indietro. Qui c'è la versione sola: chi apre una finestra
// prende `pannello` (sul contenitore), `idTitolo` (sull'h3 e su
// `aria-labelledby`) e chiama `useFinestraModale(attiva, chiudi)`.

import { useEffect, useId, useRef, type RefObject } from 'react';

/** I comandi che si raggiungono con Tab, nell'ordine del documento. */
const COMANDI =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface FinestraModale {
  /** Va sul contenitore del pannello: riceve il fuoco all'apertura e lo trattiene. */
  pannello: RefObject<HTMLDivElement | null>;
  /** L'id del titolo: sull'intestazione del pannello e su `aria-labelledby` del dialogo. */
  idTitolo: string;
}

/**
 * Il comportamento condiviso di una finestra modale.
 *
 * @param attiva  se la finestra è aperta (per i riquadri montati solo da aperti, `true`).
 * @param onChiudi che cosa fare con Esc: chiudere, o rifiutare mentre si salva.
 * @param ritorno  il comando da rifocalizzare alla chiusura; se manca si torna
 *                 all'elemento che aveva il fuoco quando la finestra si è aperta.
 */
export function useFinestraModale(
  attiva: boolean,
  onChiudi: () => void,
  ritorno?: RefObject<HTMLElement | null>
): FinestraModale {
  const idTitolo = useId();
  const pannello = useRef<HTMLDivElement | null>(null);

  // `onChiudi` cambia a ogni render (è una chiusura scritta inline): teniamola
  // in una ref, così l'effetto sotto non si riavvia a ogni battitura e non
  // riporta il fuoco indietro mentre la finestra è aperta.
  const chiudi = useRef(onChiudi);
  useEffect(() => {
    chiudi.current = onChiudi;
  }, [onChiudi]);

  useEffect(() => {
    if (!attiva) return;

    const scorrimento = document.body.style.overflow;
    const daRifocalizzare = ritorno?.current ?? (document.activeElement as HTMLElement | null);
    document.body.style.overflow = 'hidden';
    pannello.current?.focus();

    const sullaTastiera = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        chiudi.current();
        return;
      }
      if (e.key !== 'Tab') return;

      const comandi = Array.from(pannello.current?.querySelectorAll<HTMLElement>(COMANDI) ?? []);
      const primo = comandi[0];
      const ultimo = comandi[comandi.length - 1];
      if (!primo || !ultimo) {
        // Nessun comando: il fuoco resta sul pannello, che è leggibile.
        e.preventDefault();
        pannello.current?.focus();
        return;
      }

      const attivo = document.activeElement as HTMLElement | null;
      if (!attivo || !pannello.current?.contains(attivo)) {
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
      if (daRifocalizzare?.isConnected) daRifocalizzare.focus();
    };
  }, [attiva, ritorno]);

  return { pannello, idTitolo };
}
