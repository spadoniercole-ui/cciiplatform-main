import { describe, expect, it } from 'vitest';
import { questionarioPerDirettrici } from './questionarioReport';
import type { RispostaChecklistProdotto, VoceChecklistProdotto } from './prodotti';

const voce = (
  direttrice: string,
  prodottoId: number,
  prodotto: string,
  domandaId: string,
  domanda: string,
  tipo: 'SI_NO' | 'TESTO_LIBERO' = 'SI_NO'
): VoceChecklistProdotto => ({
  prodottoId,
  prodotto,
  direttrice,
  domandaId,
  domanda,
  tipo,
  maxCaratteri: tipo === 'TESTO_LIBERO' ? 1000 : null,
  rispostaNegativa: 'NO',
});

describe('questionarioPerDirettrici', () => {
  it('raggruppa per direttrice e legge le risposte della check list dei prodotti', () => {
    const voci = [
      voce('Vigilanza', 1, 'DURC', 'q1', 'Il DURC è valido?'),
      voce('Vigilanza', 1, 'DURC', 'q2', 'Note sul DURC', 'TESTO_LIBERO'),
      voce('Credito', 2, 'Diffide', 'q1', 'Le diffide sono state gestite?'),
    ];
    const risposte: RispostaChecklistProdotto[] = [
      { prodottoId: 1, domandaId: 'q1', siNo: true, testo: null },
      { prodottoId: 1, domandaId: 'q2', siNo: null, testo: 'DURC in corso' },
      { prodottoId: 2, domandaId: 'q1', siNo: false, testo: null },
    ];

    expect(questionarioPerDirettrici(voci, risposte)).toEqual([
      {
        titolo: 'Vigilanza',
        domande: [
          { id: '1.1', domanda: 'DURC — Il DURC è valido?', risposta: 'Sì' },
          { id: '1.2', domanda: 'DURC — Note sul DURC', risposta: 'DURC in corso' },
        ],
      },
      {
        titolo: 'Credito',
        domande: [
          {
            id: '2.1',
            domanda: 'Diffide — Le diffide sono state gestite?',
            risposta: 'No',
          },
        ],
      },
    ]);
  });

  it('lascia «senza risposta» una domanda non compilata', () => {
    const voci = [voce('Vigilanza', 1, 'DURC', 'q1', 'Il DURC è valido?')];
    expect(questionarioPerDirettrici(voci, [])).toEqual([
      {
        titolo: 'Vigilanza',
        domande: [{ id: '1.1', domanda: 'DURC — Il DURC è valido?', risposta: 'senza risposta' }],
      },
    ]);
  });
});
