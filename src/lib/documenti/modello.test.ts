import { describe, expect, it } from 'vitest';
import {
  ErroreModello,
  risolviModello,
  variabiliDelModello,
  type ModelloDocumento,
} from './modello';

// Il modello è il contratto fra chi compila il documento e chi lo stampa: se
// un buco sparisce o una tabella perde una cella, il documento sembra finito
// e non lo è.

const modello = (blocchi: ModelloDocumento['blocchi']): ModelloDocumento => ({
  titolo: 'Asseverazione',
  blocchi,
});

describe('risoluzione del modello', () => {
  it('sostituisce le variabili e scrive i numeri all’italiana', () => {
    const esito = risolviModello(
      modello([{ tipo: 'paragrafo', testo: 'Debito: {{debito}} euro, {{rate}} rate.' }]),
      { debito: 1234.5, rate: 12 }
    );
    expect(esito.mancanti).toEqual([]);
    expect(esito.modello.blocchi[0]).toEqual({
      tipo: 'paragrafo',
      testo: 'Debito: 1.234,5 euro, 12 rate.',
    });
  });

  it('separa le migliaia e non dipende dai dati ICU del runtime', () => {
    const esito = risolviModello(
      modello([{ tipo: 'paragrafo', testo: '{{a}}|{{b}}|{{c}}|{{d}}' }]),
      { a: 1_234_567.891, b: 12, c: -2500, d: 0.5 }
    );
    expect((esito.modello.blocchi[0] as { testo: string }).testo).toBe(
      '1.234.567,89|12|-2.500|0,5'
    );
  });

  it('un valore assente resta visibile come segnaposto e viene dichiarato', () => {
    const esito = risolviModello(
      modello([
        { tipo: 'paragrafo', testo: 'Tribunale di {{tribunale}}, il {{data}}.' },
        { tipo: 'paragrafo', testo: 'Esperto: {{esperto}}.' },
      ]),
      { tribunale: 'Milano', esperto: '   ' }
    );
    expect(esito.mancanti).toEqual(['data', 'esperto']);
    expect((esito.modello.blocchi[0] as { testo: string }).testo).toBe(
      'Tribunale di Milano, il [data].'
    );
    expect((esito.modello.blocchi[1] as { testo: string }).testo).toBe('Esperto: [esperto].');
  });

  it('null e numero non finito sono buchi, non zeri', () => {
    const esito = risolviModello(modello([{ tipo: 'paragrafo', testo: '{{a}} {{b}}' }]), {
      a: null,
      b: Number.NaN,
    });
    expect(esito.mancanti).toEqual(['a', 'b']);
  });

  it('elenca le variabili nell’ordine di comparsa, senza duplicati', () => {
    const chiavi = variabiliDelModello(
      modello([
        { tipo: 'titolo', testo: '{{azienda}}' },
        { tipo: 'paragrafo', testo: '{{azienda}} e {{debito}}' },
        { tipo: 'elenco', voci: ['{{creditore}}', 'niente'] },
        { tipo: 'tabella', intestazioni: ['{{voce}}'], righe: [['{{importo}}']] },
        { tipo: 'salto' },
      ])
    );
    expect(chiavi).toEqual(['azienda', 'debito', 'creditore', 'voce', 'importo']);
  });

  it('conserva l’allineamento del paragrafo', () => {
    const esito = risolviModello(
      modello([{ tipo: 'paragrafo', testo: 'Firma', allineamento: 'destra' }])
    );
    expect(esito.modello.blocchi[0]).toMatchObject({ allineamento: 'destra' });
  });

  it('una tabella con una cella in meno è un errore, con il numero di riga', () => {
    expect(() =>
      risolviModello(
        modello([{ tipo: 'tabella', intestazioni: ['A', 'B'], righe: [['1', '2'], ['3']] }])
      )
    ).toThrow(ErroreModello);
    expect(() =>
      risolviModello(modello([{ tipo: 'tabella', intestazioni: ['A', 'B'], righe: [['3']] }]))
    ).toThrow(/riga 1: 1 celle per 2 intestazioni/);
  });

  it('una tabella senza intestazioni è un errore', () => {
    expect(() =>
      risolviModello(modello([{ tipo: 'tabella', intestazioni: [], righe: [] }]))
    ).toThrow(/non ha intestazioni/);
  });

  it('risolve anche dentro le celle e la nota della tabella', () => {
    const esito = risolviModello(
      modello([
        {
          tipo: 'tabella',
          intestazioni: ['Creditore', 'Offerta'],
          righe: [['{{creditore}}', '{{offerta}}']],
          nota: 'Fonte: {{fonte}}',
        },
      ]),
      { creditore: 'Banca', offerta: '40%', fonte: 'proposta depositata' }
    );
    const tabella = esito.modello.blocchi[0] as Extract<
      ModelloDocumento['blocchi'][number],
      { tipo: 'tabella' }
    >;
    expect(tabella.righe[0]).toEqual(['Banca', '40%']);
    expect(tabella.nota).toBe('Fonte: proposta depositata');
  });
});
