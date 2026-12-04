// @vitest-environment jsdom
//
// IL RIQUADRO DELLE SPIEGAZIONI È UNA FINESTRA, NON UN DIV.
//
// Si apre da un pulsante in mezzo alla pagina: senza fuoco che entra, chi usa
// la tastiera resta a tabulare sotto lo sfondo; senza scorrimento bloccato, la
// pagina si muove dietro il testo; senza il titolo collegato, il lettore di
// schermo annuncia un dialogo senza nome. Con Tab il fuoco non deve uscire
// verso lo sfondo: il dialogo è modale anche per la tastiera. E alla chiusura il
// fuoco deve tornare da dove è partito.

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NotaSpiegazione } from './NotaSpiegazione';

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

const finestra = () => screen.getByRole('dialog');

describe('NotaSpiegazione — il riquadro si apre e si chiude come una finestra', () => {
  it('apre col fuoco dentro, blocca la pagina sotto e lega il titolo al riquadro', () => {
    render(<NotaSpiegazione titolo="Come si legge" testo="Il metodo, in due righe." />);
    const pulsante = screen.getByRole('button', { name: /Come si legge/i });
    pulsante.focus();
    fireEvent.click(pulsante);

    const finestra = screen.getByRole('dialog');
    const titolo = screen.getByRole('heading', { name: 'Come si legge' });
    expect(finestra.getAttribute('aria-labelledby')).toBe(titolo.id);
    // Il fuoco sta nel pannello (il figlio con tabIndex -1), non sul pulsante
    // che resta dietro lo sfondo.
    expect(finestra.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(pulsante);
    expect(document.activeElement?.textContent).toContain('Il metodo, in due righe.');
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('con Esc si chiude, la pagina torna a scorrere e il fuoco torna al pulsante', () => {
    render(<NotaSpiegazione titolo="Come si legge" testo="Il metodo, in due righe." />);
    const pulsante = screen.getByRole('button', { name: /Come si legge/i });
    pulsante.focus();
    fireEvent.click(pulsante);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(pulsante);
  });

  it('con Tab il fuoco resta nel riquadro, senza scivolare sullo sfondo', () => {
    render(<NotaSpiegazione titolo="Come si legge" testo="Il metodo, in due righe." />);
    const pulsante = screen.getByRole('button', { name: /Come si legge/i });
    pulsante.focus();
    fireEvent.click(pulsante);

    const chiudi = screen.getByRole('button', { name: /Chiudi la spiegazione/i });
    chiudi.focus();

    // Sull'ultimo comando il Tab non passa oltre: il giro riparte dal primo.
    const avanti = fireEvent.keyDown(window, { key: 'Tab' });
    expect(avanti).toBe(false); // default annullato: il fuoco è trattenuto
    expect(finestra().contains(document.activeElement)).toBe(true);

    // All'indietro dal primo comando si va all'ultimo, non al pulsante dietro.
    const indietro = fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(indietro).toBe(false);
    expect(finestra().contains(document.activeElement)).toBe(true);

    // Se il fuoco è finito fuori (pulsante dello sfondo), il Tab lo riporta dentro.
    pulsante.focus();
    expect(finestra().contains(document.activeElement)).toBe(false);
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(chiudi);
  });

  it('su carta il testo resta, a schermo sta solo nell’icona', () => {
    render(<NotaSpiegazione titolo="Avvertenze" testo="Il metodo, in due righe." suCarta />);

    const testo = screen.getByText('Il metodo, in due righe.');
    const blocco = testo.parentElement as HTMLElement;
    expect(blocco.className).toContain('hidden');
    expect(blocco.className).toContain('print:block');
    // A schermo resta solo il pulsante: la prosa non è visibile.
    expect(screen.getByRole('button', { name: /Come si legge/i })).toBeTruthy();
    expect(document.querySelector('[role=dialog]')).toBeNull();
  });

  it('chiudendo con la X il fuoco torna comunque al pulsante di partenza', () => {
    render(<NotaSpiegazione titolo="Come si legge" testo="Il metodo, in due righe." />);
    const pulsante = screen.getByRole('button', { name: /Come si legge/i });
    pulsante.focus();
    fireEvent.click(pulsante);

    fireEvent.click(screen.getByRole('button', { name: /Chiudi la spiegazione/i }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(pulsante);
  });
});
