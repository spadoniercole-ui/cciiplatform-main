import { describe, expect, it } from 'vitest';
import { daTesto } from './daTesto';

describe('daTesto', () => {
  it('prende il primo # come titolo e non lo ripete nel corpo', () => {
    const modello = daTesto('# Relazione finale\n\nIl testo.');
    expect(modello.titolo).toBe('Relazione finale');
    expect(modello.blocchi).toEqual([{ tipo: 'paragrafo', testo: 'Il testo.' }]);
  });

  it('usa il titolo delle opzioni quando il testo non ne ha', () => {
    const modello = daTesto('Solo un paragrafo.', { titolo: 'Documento' });
    expect(modello.titolo).toBe('Documento');
    expect(modello.blocchi).toEqual([{ tipo: 'paragrafo', testo: 'Solo un paragrafo.' }]);
  });

  it('distingue titoli di sezione e sottotitoli', () => {
    const modello = daTesto('# T\n\n## Sezione\n\n### Dettaglio');
    expect(modello.blocchi).toEqual([
      { tipo: 'sottotitolo', testo: 'Sezione' },
      { tipo: 'sottotitolo', testo: 'Dettaglio' },
    ]);
  });

  it('unisce le righe consecutive in un paragrafo e chiude sulle righe vuote', () => {
    const modello = daTesto('# T\n\nPrima riga\nseconda riga\n\n\n\nAltro paragrafo');
    expect(modello.blocchi).toEqual([
      { tipo: 'paragrafo', testo: 'Prima riga\nseconda riga' },
      { tipo: 'paragrafo', testo: 'Altro paragrafo' },
    ]);
  });

  it('raggruppa le voci di un elenco in un blocco solo', () => {
    const modello = daTesto('# T\n\n- uno\n- due\n* tre\n\nTesto');
    expect(modello.blocchi).toEqual([
      { tipo: 'elenco', voci: ['uno', 'due', 'tre'] },
      { tipo: 'paragrafo', testo: 'Testo' },
    ]);
  });

  it('legge la tabella, salta il separatore e toglie gli spazi delle celle', () => {
    const modello = daTesto('# T\n\n| Creditore | Dovuto |\n| --- | --- |\n| Banca | 1.000 |');
    expect(modello.blocchi).toEqual([
      {
        tipo: 'tabella',
        intestazioni: ['Creditore', 'Dovuto'],
        righe: [['Banca', '1.000']],
      },
    ]);
  });

  it('una riga con un numero di celle diverso resta un paragrafo', () => {
    const modello = daTesto('# T\n\n| A | B |\n| --- | --- |\n| solo una |\n\nDopo');
    // Nessuna riga sparisce: le due righe non tabellari restano un paragrafo,
    // perché sono consecutive.
    expect(modello.blocchi).toEqual([
      { tipo: 'paragrafo', testo: '| A | B |' },
      { tipo: 'paragrafo', testo: '| --- | --- |\n| solo una |' },
      { tipo: 'paragrafo', testo: 'Dopo' },
    ]);
  });

  it('una riga con i pipe ma senza tabella resta paragrafo', () => {
    const modello = daTesto('# T\n\nValore | note\n\n| una sola cella |');
    expect(modello.blocchi).toEqual([
      { tipo: 'paragrafo', testo: 'Valore | note' },
      { tipo: 'paragrafo', testo: '| una sola cella |' },
    ]);
  });

  it('un testo vuoto dà un documento senza blocchi, non un errore', () => {
    expect(daTesto('')).toEqual({ titolo: '', blocchi: [] });
    expect(daTesto('\n\n\n')).toEqual({ titolo: '', blocchi: [] });
  });

  it('non perde righe quando il testo è tutto attaccato', () => {
    const modello = daTesto('# T\n\n# Sezione\nTesto\n- voce\n| A | B |\n| --- | --- |\n| 1 | 2 |');
    expect(modello.blocchi).toEqual([
      { tipo: 'titolo', testo: 'Sezione' },
      { tipo: 'paragrafo', testo: 'Testo' },
      { tipo: 'elenco', voci: ['voce'] },
      { tipo: 'tabella', intestazioni: ['A', 'B'], righe: [['1', '2']] },
    ]);
  });
});
