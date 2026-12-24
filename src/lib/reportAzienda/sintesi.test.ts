import { describe, expect, it } from 'vitest';
import {
  assicuraRigaChecklist,
  componiPromptSintesi,
  conclusioneAmmessa,
  pulisciSintesi,
  sintesiDeterministica,
} from './sintesi';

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
    expect(s).toContain('perdita sul credito intero');
    expect(s).toContain(
      'Cram down omologato: recupero 6.904 €, perdita sul credito intero 7.319 €.'
    );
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
    expect(s).toContain('recupero 7.120 €, perdita sul credito intero 9.254 €');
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
      'CHECK LIST — Quadro misto: da approfondire. 5/6 risposte. 3 lette come positive e 2 lette come negative su 5 domande chiuse. La lettura segue la polarità configurata per ogni prodotto. 1 senza risposta.'
    );
  });

  it('obbliga la riga CHECK LIST: numeri certificati e nessuna etichetta doppia', () => {
    const r = assicuraRigaChecklist(
      'ESITO — Bene.\nCHECK LIST — Check list dei prodotti: quadro misto senza numeri.',
      {
        etichetta: 'Quadro misto: da approfondire',
        risposte: 19,
        totale: 19,
        positive: 15,
        negative: 4,
        mancanti: 0,
        percentualeNegative: 21,
        direttriceCritica: {
          titolo: 'Presidio flussi informativi',
          negative: 3,
          chiuse: 7,
          percentualeNegative: 43,
        },
      }
    );
    expect(r).not.toContain('Check list dei prodotti');
    expect(r).toContain('CHECK LIST — Quadro misto: da approfondire. 19/19 risposte.');
    expect(r).toContain(
      '15 lette come positive e 4 lette come negative su 19 domande chiuse (21% negative).'
    );
    expect(r).toContain(
      'Direttrice con la quota più alta di risposte negative: Presidio flussi informativi, 3 negative su 7 risposte chiuse (43%).'
    );
  });

  it('rifiuta le formule interne che il documento per l’ente non deve portare', () => {
    expect(conclusioneAmmessa('ESITO — Credito vantato 194.712 €.')).toBe(true);
    expect(conclusioneAmmessa('ESITO — Credito accertato 194.712 €.')).toBe(false);
    expect(conclusioneAmmessa('SCENARI — Servono 379.703 € in tutto.')).toBe(false);
    expect(conclusioneAmmessa('NUMERI — Il fabbisogno di cassa è 184.992 €.')).toBe(false);
  });
});
