// @vitest-environment jsdom
//
// LA FINESTRA CONDIVISA — fuoco, scorrimento, titolo, Tab.
//
// Le finestre dell'applicativo non riscrivono più questo comportamento ognuna
// per conto suo: se lo perdono qui, lo perdono tutte. Si prova sul componente
// minimo che usa l'hook, così il test resta vero anche quando cambia il
// contenuto dei singoli riquadri.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useFinestraModale } from './useFinestraModale';

function Prova({ attiva, onChiudi }: { attiva: boolean; onChiudi: () => void }) {
  const { pannello, idTitolo } = useFinestraModale(attiva, onChiudi);
  return (
    <>
      <button type="button">Fuori</button>
      {attiva && (
        <div role="dialog" aria-modal="true" aria-labelledby={idTitolo}>
          <div ref={pannello} tabIndex={-1}>
            <h3 id={idTitolo}>Soglie di segnalazione</h3>
            <button type="button">Primo</button>
            <button type="button">Ultimo</button>
          </div>
        </div>
      )}
    </>
  );
}

function ProvaConComando({ attiva, spento }: { attiva: boolean; spento: boolean }) {
  const { pannello, idTitolo, primoComando } = useFinestraModale(attiva, () => {});
  return (
    <>
      <button type="button">Fuori</button>
      {attiva && (
        <div role="dialog" aria-modal="true" aria-labelledby={idTitolo}>
          <div ref={pannello} tabIndex={-1}>
            <h3 id={idTitolo}>Eliminare questo scenario?</h3>
            <input type="text" aria-label="Nome dello scenario" />
            <button type="button" ref={primoComando} disabled={spento}>
              Conferma
            </button>
          </div>
        </div>
      )}
    </>
  );
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('useFinestraModale — la finestra si comporta come una finestra', () => {
  it('apre col fuoco nel pannello, blocca la pagina e lega il titolo al dialogo', () => {
    const { rerender } = render(<Prova attiva={false} onChiudi={vi.fn()} />);
    screen.getByRole('button', { name: 'Fuori' }).focus();

    rerender(<Prova attiva onChiudi={vi.fn()} />);

    const finestra = screen.getByRole('dialog');
    const titolo = screen.getByRole('heading', { name: 'Soglie di segnalazione' });
    expect(finestra.getAttribute('aria-labelledby')).toBe(titolo.id);
    expect(finestra.contains(document.activeElement)).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('alla chiusura il fuoco torna a chi l’ha aperta e la pagina torna a scorrere', () => {
    const { rerender } = render(<Prova attiva={false} onChiudi={vi.fn()} />);
    const fuori = screen.getByRole('button', { name: 'Fuori' });
    fuori.focus();

    rerender(<Prova attiva onChiudi={vi.fn()} />);
    rerender(<Prova attiva={false} onChiudi={vi.fn()} />);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(fuori);
  });

  it('con Esc chiede la chiusura a chi ha aperto la finestra', () => {
    const onChiudi = vi.fn();
    render(<Prova attiva onChiudi={onChiudi} />);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onChiudi).toHaveBeenCalledTimes(1);
  });

  it('con Tab il fuoco gira fra i comandi e non scivola sullo sfondo', () => {
    render(<Prova attiva onChiudi={vi.fn()} />);

    const primo = screen.getByRole('button', { name: 'Primo' });
    const ultimo = screen.getByRole('button', { name: 'Ultimo' });
    const fuori = screen.getByRole('button', { name: 'Fuori' });

    ultimo.focus();
    expect(fireEvent.keyDown(window, { key: 'Tab' })).toBe(false); // default annullato
    expect(document.activeElement).toBe(primo);

    expect(fireEvent.keyDown(window, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(document.activeElement).toBe(ultimo);

    // Se il fuoco è finito sullo sfondo, il Tab lo riporta dentro.
    fuori.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(primo);
  });

  it('apre col fuoco sul primo comando utile, così Invio fa quello che la finestra chiede', () => {
    const { rerender } = render(<ProvaConComando attiva={false} spento={false} />);
    screen.getByRole('button', { name: 'Fuori' }).focus();

    rerender(<ProvaConComando attiva spento={false} />);

    const conferma = screen.getByRole('button', { name: 'Conferma' });
    expect(document.activeElement).toBe(conferma);

    // Il nome della finestra resta annunciato: il fuoco entra nel dialogo che
    // porta il titolo in `aria-labelledby`.
    const finestra = screen.getByRole('dialog');
    expect(finestra.getAttribute('aria-labelledby')).toBe(
      screen.getByRole('heading', { name: 'Eliminare questo scenario?' }).id
    );
  });

  it('se il comando è spento il fuoco resta sul pannello, e non fuori dalla finestra', () => {
    render(<ProvaConComando attiva spento />);

    const finestra = screen.getByRole('dialog');
    expect(finestra.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Conferma' }));
  });
});
