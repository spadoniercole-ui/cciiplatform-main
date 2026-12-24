import { describe, expect, it } from 'vitest';
import { componiPromptSintesi, pulisciSintesi, sintesiDeterministica } from './sintesi';

describe('conclusioni del report', () => {
  it('pulisce la risposta: via i marcatori, le righe vuote restano fuori', () => {
    const r = pulisciSintesi('```\n- ESITO — Bene.\n\n* NUMERI — 10 €.\n```');
    expect(r).toBe('ESITO — Bene.\nNUMERI — 10 €.');
  });

  it('il prompt chiede le etichette e vieta i numeri inventati', () => {
    const p = componiPromptSintesi({
      ragioneSociale: 'Alfa S.r.l.',
      testi: [{ id: 'decisione', titolo: 'La decisione che resta', testo: 'Testo lungo.' }],
      numeri: ['Credito vantato: 100 €'],
    });
    expect(p).toContain('ESITO, NUMERI, CHECK LIST, COSA MANCA, SCENARI, PROSSIMI PASSI');
    expect(p).toContain('Non aggiungere numeri');
    expect(p).toContain('Credito vantato: 100 €');
    expect(p).toContain('Testo lungo.');
  });

  it('modello fisso: senza dati dichiara che mancano', () => {
    const s = sintesiDeterministica({
      amministrativa: null,
      complessiva: null,
      scenari: [],
      avvertenze: [],
    });
    expect(s).toContain('Dati insufficienti');
  });

  it('modello fisso: riporta credito, scenari e lacune', () => {
    const s = sintesiDeterministica({
      amministrativa: { etichetta: 'Criticità rilevante', esito: 'ROSSO', debitoTotale: 194712 },
      complessiva: {
        sintesi: 'Le due verifiche concordano.',
        lacune: ['Nota integrativa mancante'],
      },
      scenari: [
        { nome: 'Liquidazione giudiziale', calcolabile: true, recupero: 3337, perdita: 10886 },
        { nome: 'Cram down omologato', calcolabile: true, recupero: 6904, perdita: 7319 },
      ],
      avvertenze: [],
    });
    expect(s).toContain('194.712 €');
    expect(s).toContain('Liquidazione giudiziale: recupero 3.337 €');
    expect(s).toContain('Cram down omologato: recupero 6.904 €, perdita 7.319 €.');
    expect(s).toContain('Nota integrativa mancante');
  });

  it('mette il separatore delle migliaia anche nei recuperi a quattro cifre', () => {
    const s = sintesiDeterministica({
      amministrativa: null,
      complessiva: null,
      scenari: [
        { nome: 'Liquidazione giudiziale', calcolabile: true, recupero: 7120, perdita: 9254 },
      ],
      avvertenze: [],
    });
    expect(s).toContain('recupero 7.120 €, perdita 9.254 €');
  });
  it('modello fisso: riporta anche la check list dei prodotti', () => {
    const s = sintesiDeterministica({
      amministrativa: null,
      complessiva: null,
      scenari: [],
      avvertenze: [],
      checklist: {
        etichetta: 'Quadro misto: da approfondire',
        risposte: 5,
        totale: 6,
        positive: 3,
        negative: 2,
        mancanti: 1,
      },
    });
    expect(s).toContain(
      'CHECK LIST — Check list dei prodotti: Quadro misto: da approfondire. 5/6 risposte, 3 positive e 2 negative; 1 senza risposta.'
    );
  });
});
