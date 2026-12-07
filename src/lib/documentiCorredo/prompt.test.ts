import { describe, expect, it } from 'vitest';
import { DOCUMENTI_CORREDO } from './costanti';
import { ISTRUZIONI_COMUNI, PROMPT_PER_TIPO } from './prompt';

// Il testo del prompt è comportamento: dice quali punti entrano nel documento e
// cosa il modello non deve inventare. Per il verbale dell'incontro i punti sono
// quelli che il piano elenca, e il divieto di riempire i vuoti è la ragione per
// cui il documento si può firmare.

describe('prompt dei documenti di corredo', () => {
  it('ogni tipo di documento ha un prompt suo, non copiato da un altro', () => {
    const testi = DOCUMENTI_CORREDO.map((meta) => PROMPT_PER_TIPO[meta.tipo]);
    expect(testi).toHaveLength(DOCUMENTI_CORREDO.length);
    for (const testo of testi) expect(testo.trim().length).toBeGreaterThan(200);
    // Nessuna coppia condivide il testo: un tipo nuovo senza voce propria
    // resterebbe altrimenti silenziosamente coperto dal prompt di un altro.
    expect(new Set(testi).size).toBe(testi.length);
  });

  it('tutti finiscono con le istruzioni comuni: segnaposto, niente norme a memoria', () => {
    for (const meta of DOCUMENTI_CORREDO) {
      expect(PROMPT_PER_TIPO[meta.tipo].endsWith(ISTRUZIONI_COMUNI)).toBe(true);
    }
    expect(ISTRUZIONI_COMUNI).toContain('segnaposto tra parentesi quadre');
    expect(ISTRUZIONI_COMUNI).toContain('NON inventarlo');
  });

  it('il verbale chiede gli otto punti dell’incontro', () => {
    const verbale = PROMPT_PER_TIPO.VERBALE;
    for (const punto of [
      'data e luogo',
      'Presenti',
      'Creditori rappresentati',
      'Punti trattati',
      'Posizioni espresse',
      'Accordi raggiunti',
      'Punti aperti',
      'Rinvio',
    ]) {
      expect(verbale).toContain(punto);
    }
  });

  it('il verbale dice che ciò che non è stato detto non si inventa', () => {
    const verbale = PROMPT_PER_TIPO.VERBALE;
    expect(verbale).toContain('non risulta');
    expect(verbale).toContain('CIÒ CHE NON È STATO DETTO NON SI INVENTA');
    // Un verbale registra, non argomenta: la convenienza della proposta non è
    // materia dell'incontro.
    expect(verbale).toContain('il verbale registra, non argomenta');
  });
});
