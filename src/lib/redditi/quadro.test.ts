import { describe, expect, it } from 'vitest';
import {
  INTESTAZIONE_QUADRO_REDDITI,
  componiQuadroRedditi,
  relazioneConQuadroRedditi,
  testoQuadroRedditi,
  type RedditoNucleo,
} from './quadro';

const membri = [
  { etichetta: 'Debitore (M.R.)', ruolo: 'DEBITORE' },
  { etichetta: 'Coniuge (A.R.)', ruolo: 'CONIUGE' },
];

function reddito(
  membro: string,
  anno: number,
  importo: number | null,
  documentato = true
): RedditoNucleo {
  return { membro, anno, importo, documentato };
}

describe('quadro reddituale del nucleo familiare', () => {
  it('somma per anno e per membro quando i dati ci sono tutti', () => {
    const quadro = componiQuadroRedditi(membri, [
      reddito('Debitore (M.R.)', 2024, 18_000),
      reddito('Coniuge (A.R.)', 2024, 12_000),
      reddito('Debitore (M.R.)', 2025, 20_000),
      reddito('Coniuge (A.R.)', 2025, 13_000),
    ]);

    expect(quadro.anni).toEqual([2024, 2025]);
    expect(quadro.totali.map((t) => t.totale)).toEqual([30_000, 33_000]);
    expect(quadro.righe.map((r) => r.totale)).toEqual([38_000, 25_000]);
    expect(quadro.completo).toBe(true);
  });

  it('un anno con un reddito mancante dà un totale parziale dichiarato incompleto', () => {
    const quadro = componiQuadroRedditi(membri, [
      reddito('Debitore (M.R.)', 2024, 18_000),
      reddito('Coniuge (A.R.)', 2024, 12_000),
      reddito('Debitore (M.R.)', 2025, 20_000),
    ]);

    const anno = quadro.totali.find((t) => t.anno === 2025)!;
    expect(anno.totale).toBe(20_000);
    expect(anno.completo).toBe(false);
    expect(anno.mancanti).toBe(1);
    expect(quadro.completo).toBe(false);

    const testo = testoQuadroRedditi(quadro);
    expect(testo).toContain('[mancante]');
    expect(testo).toContain('€ 20.000 (incompleto)');
    expect(testo).toContain('Il totale del 2025 è incompleto: manca un reddito.');
  });

  it('un anno senza nessun dato ha totale nullo, mai zero', () => {
    const quadro = componiQuadroRedditi(membri, [
      reddito('Debitore (M.R.)', 2024, 18_000),
      reddito('Coniuge (A.R.)', 2024, 12_000),
      reddito('Debitore (M.R.)', 2025, null),
    ]);

    const anno = quadro.totali.find((t) => t.anno === 2025)!;
    expect(anno.totale).toBeNull();
    expect(anno.media).toBeNull();
    expect(anno.mancanti).toBe(2);
    expect(testoQuadroRedditi(quadro)).toContain('| [mancante] |');
  });

  it('un reddito dichiarato zero è un dato noto, ma non è un percettore', () => {
    const quadro = componiQuadroRedditi(membri, [
      reddito('Debitore (M.R.)', 2024, 18_000),
      reddito('Coniuge (A.R.)', 2024, 0),
    ]);

    const anno = quadro.totali[0];
    expect(anno.completo).toBe(true);
    expect(anno.totale).toBe(18_000);
    expect(anno.percettori).toBe(1);
    expect(anno.media).toBe(18_000);
  });

  it('media nulla quando non c’è nessun percettore', () => {
    const quadro = componiQuadroRedditi(membri, [
      reddito('Debitore (M.R.)', 2024, 0),
      reddito('Coniuge (A.R.)', 2024, 0),
    ]);
    expect(quadro.totali[0].media).toBeNull();
  });

  it('conta e segnala i redditi senza documento', () => {
    const quadro = componiQuadroRedditi(membri, [
      reddito('Debitore (M.R.)', 2024, 18_000, false),
      reddito('Coniuge (A.R.)', 2024, 12_000),
    ]);

    expect(quadro.daDocumentare).toBe(1);
    const testo = testoQuadroRedditi(quadro);
    expect(testo).toContain('€ 18.000 (da documentare)');
    expect(testo).toContain('Un reddito non ha un documento a supporto: va documentato.');
  });

  it('un membro senza alcuna riga rende il quadro incompleto', () => {
    const quadro = componiQuadroRedditi(
      [...membri, { etichetta: 'Figlio (L.R.)', ruolo: 'ALTRO' }],
      [reddito('Debitore (M.R.)', 2024, 18_000), reddito('Coniuge (A.R.)', 2024, 12_000)]
    );
    expect(quadro.totali[0].completo).toBe(false);
    expect(quadro.totali[0].mancanti).toBe(1);
  });

  it('senza membri o senza anni il testo lo dice, invece di stampare una tabella vuota', () => {
    expect(testoQuadroRedditi(componiQuadroRedditi([], []))).toBe(
      'Nessun reddito del nucleo familiare è stato ancora inserito.'
    );
  });
});

describe('quadro reddituale nel testo salvato della relazione', () => {
  it('un nucleo con un buco porta nel testo salvato la tabella con [mancante] e il totale incompleto', () => {
    const quadro = componiQuadroRedditi(membri, [
      reddito('Debitore (M.R.)', 2025, 20_000),
      reddito('Coniuge (A.R.)', 2025, 10_000),
      reddito('Debitore (M.R.)', 2026, 20_000),
    ]);

    const testoSalvato = relazioneConQuadroRedditi(
      '## Premessa\n\nTesto del modello.',
      testoQuadroRedditi(quadro)
    );

    // Il buco del coniuge nel 2026 e il totale parziale dello stesso anno.
    expect(testoSalvato).toContain(
      '| Coniuge (A.R.) | € 10.000 | [mancante] | € 10.000 (incompleto) |'
    );
    expect(testoSalvato).toContain('| **Totale** | € 30.000 | € 20.000 (incompleto) | € 50.000 |');
    expect(testoSalvato).toContain('Il totale del 2026 è incompleto: manca un reddito.');

    // La sezione è quella che il punto 1 legge come tabella, e arriva dopo il modello.
    expect(testoSalvato).toContain(INTESTAZIONE_QUADRO_REDDITI);
    expect(testoSalvato.indexOf(INTESTAZIONE_QUADRO_REDDITI)).toBeGreaterThan(
      testoSalvato.indexOf('Testo del modello.')
    );

    // Il buco non diventa zero.
    expect(testoSalvato).not.toContain('€ 0 ');
  });

  it('senza tabella il testo salvato resta quello del modello', () => {
    expect(relazioneConQuadroRedditi('Solo il modello.', '')).toBe('Solo il modello.');
    expect(relazioneConQuadroRedditi('Solo il modello.', '   ')).toBe('Solo il modello.');
  });
});
