import { describe, expect, it } from 'vitest';
import { DOCUMENTI_CORREDO, metaDocumentoCorredo, type TipoDocumentoCorredo } from './costanti';

// Il verbale dell'incontro (0.258.9) è un documento eventuale come la
// convocazione e la memoria: compare in elenco, non è «sempre pertinente», e
// l'ordine è quello della procedura.

describe('documenti di corredo', () => {
  it('comprende il verbale dell’incontro, come documento eventuale', () => {
    const verbale = DOCUMENTI_CORREDO.find((d) => d.tipo === 'VERBALE');
    expect(verbale).toBeDefined();
    expect(verbale!.sempre).toBe(false);
    expect(verbale!.titolo).toContain('Verbale');
    // Il sottotitolo dice cos'è il documento, non solo che esiste.
    expect(verbale!.sottotitolo).toContain('presenti');
    expect(verbale!.sottotitolo).toContain('accordi');
  });

  it('la sola asseverazione è sempre pertinente', () => {
    const sempre = DOCUMENTI_CORREDO.filter((d) => d.sempre).map((d) => d.tipo);
    expect(sempre).toEqual(['ASSEVERAZIONE']);
  });

  it('l’ordine segue la procedura: asseverazione, convocazione, verbale, memoria', () => {
    expect(DOCUMENTI_CORREDO.map((d) => d.tipo)).toEqual([
      'ASSEVERAZIONE',
      'CONVOCAZIONE',
      'VERBALE',
      'MEMORIA',
    ]);
  });

  it('ogni tipo compare una volta sola e si ritrova dai metadati', () => {
    const tipi = DOCUMENTI_CORREDO.map((d) => d.tipo);
    expect(new Set(tipi).size).toBe(tipi.length);
    for (const tipo of tipi) expect(metaDocumentoCorredo(tipo).tipo).toBe(tipo);
    // Un tipo sconosciuto non inventa un documento: ricade sul primo.
    expect(metaDocumentoCorredo('SCONOSCIUTO' as TipoDocumentoCorredo).tipo).toBe('ASSEVERAZIONE');
  });
});
