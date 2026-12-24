import { describe, expect, it } from 'vitest';
import { pulisciAnalisiInquadramento } from './analisiInquadramento';

describe('allegato analisi di inquadramento', () => {
  it('toglie Markdown, nota interna e segnaposto, e corregge la procedura', () => {
    const grezzo = [
      '[Revisione automatica: 2 rilievi, ridotti a 1 con una riscrittura mirata; dati e struttura invariati.]',
      '',
      '# Relazione di analisi preliminare',
      '',
      '## C.G. CONSULTING S.R.L. UNIPERSONALE — Matricola 7604987634',
      '',
      '---',
      '',
      '### 1. Identikit dell’impresa',
      '',
      'La proposta di composizione negoziata e il piano valgono quanto il documento.',
      '',
      'Non risultano elementi sui presupposti oggettivi di cui all’art. 25-novies CCII risultino integrati.',
      '',
      'La proposta fiscale in composizione negoziata resta da verificare [fonte da inserire nel registro].',
    ].join('\n');

    const pulito = pulisciAnalisiInquadramento(grezzo);

    expect(pulito).not.toBeNull();
    expect(pulito).not.toContain('#');
    expect(pulito).not.toContain('---');
    expect(pulito).not.toContain('Revisione automatica');
    expect(pulito).not.toContain('fonte da inserire nel registro');
    expect(pulito).not.toContain('25-novies');
    expect(pulito).not.toContain('composizione negoziata');
    expect(pulito).toContain('Relazione di analisi preliminare');
    expect(pulito).toContain('1. Identikit dell’impresa');
    expect(pulito).toContain('proposta di concordato preventivo');
    expect(pulito).toContain('proposta fiscale in concordato preventivo');
    expect(pulito).toContain('presupposti oggettivi risultino integrati');
  });

  it('lascia il testo pulito com’è e gestisce il vuoto', () => {
    expect(pulisciAnalisiInquadramento(null)).toBeNull();
    expect(pulisciAnalisiInquadramento('Testo senza marcatori.')).toBe('Testo senza marcatori.');
  });
});
