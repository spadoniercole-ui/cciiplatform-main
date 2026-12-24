import { describe, expect, it } from 'vitest';
import { questionarioPerDirettrici, riepilogoDirettriciProdotto } from './questionarioReport';
import type { ProdottoEnte, RispostaChecklistProdotto, VoceChecklistProdotto } from './prodotti';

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
          {
            id: '1.1',
            domanda: 'DURC — Il DURC è valido?',
            risposta: 'Sì',
            rispostaNegativa: 'NO',
            lettura: 'POSITIVA',
          },
          {
            id: '1.2',
            domanda: 'DURC — Note sul DURC',
            risposta: 'DURC in corso',
            rispostaNegativa: null,
            lettura: null,
          },
        ],
      },
      {
        titolo: 'Credito',
        domande: [
          {
            id: '2.1',
            domanda: 'Diffide — Le diffide sono state gestite?',
            risposta: 'No',
            rispostaNegativa: 'NO',
            lettura: 'NEGATIVA',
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
        domande: [
          {
            id: '1.1',
            domanda: 'DURC — Il DURC è valido?',
            risposta: 'senza risposta',
            rispostaNegativa: 'NO',
            lettura: null,
          },
        ],
      },
    ]);
  });
  it('calcola quota prodotti e risposte per direttrice', () => {
    const prodotti: ProdottoEnte[] = [
      {
        id: 1,
        direttrice: 'Vigilanza',
        nome: 'DURC',
        inChecklist: true,
        domande: [
          {
            id: 'q1',
            testo: 'Il DURC è valido?',
            tipo: 'SI_NO',
            maxCaratteri: null,
            rispostaNegativa: 'NO',
          },
        ],
        ordine: 0,
      },
      {
        id: 2,
        direttrice: 'Vigilanza',
        nome: 'Diffide',
        inChecklist: true,
        domande: [
          {
            id: 'q1',
            testo: 'Le diffide sono gestite?',
            tipo: 'SI_NO',
            maxCaratteri: null,
            rispostaNegativa: 'NO',
          },
        ],
        ordine: 1,
      },
      {
        id: 3,
        direttrice: 'Credito',
        nome: 'Note',
        inChecklist: true,
        domande: [
          {
            id: 'q1',
            testo: 'Note',
            tipo: 'TESTO_LIBERO',
            maxCaratteri: 1000,
            rispostaNegativa: 'NO',
          },
        ],
        ordine: 2,
      },
      { id: 4, direttrice: 'Credito', nome: 'Fuori', inChecklist: false, domande: [], ordine: 3 },
    ];
    const voci = [
      voce('Vigilanza', 1, 'DURC', 'q1', 'Il DURC è valido?'),
      voce('Vigilanza', 2, 'Diffide', 'q1', 'Le diffide sono gestite?'),
      voce('Credito', 3, 'Note', 'q1', 'Note', 'TESTO_LIBERO'),
    ];
    const risposte: RispostaChecklistProdotto[] = [
      { prodottoId: 1, domandaId: 'q1', siNo: true, testo: null },
      { prodottoId: 2, domandaId: 'q1', siNo: false, testo: null },
      { prodottoId: 3, domandaId: 'q1', siNo: null, testo: 'Nessuna nota' },
    ];

    expect(riepilogoDirettriciProdotto(prodotti, voci, risposte)).toEqual([
      {
        titolo: 'Vigilanza',
        prodotti: 2,
        percentualeProdotti: 66.7,
        voci: 2,
        risposte: 2,
        positive: 1,
        negative: 1,
        percentualeNegative: 50,
      },
      {
        titolo: 'Credito',
        prodotti: 1,
        percentualeProdotti: 33.3,
        voci: 1,
        risposte: 1,
        positive: 0,
        negative: 0,
        percentualeNegative: null,
      },
    ]);
  });
});
