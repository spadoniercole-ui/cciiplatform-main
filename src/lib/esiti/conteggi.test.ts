import { describe, expect, it } from 'vitest';
import { contaEsiti } from './conteggi';

describe('conteggi degli esiti', () => {
  it('senza casi i conteggi sono zero, non un tasso', () => {
    const conteggi = contaEsiti([]);
    expect(conteggi.totale).toBe(0);
    expect(conteggi.perAnno).toEqual([]);
    expect(conteggi.senzaData).toBe(0);
    expect(conteggi.perEsito).toEqual({ OMOLOGATA: 0, RIGETTATA: 0, IN_CORSO: 0, ALTRO: 0 });
  });

  it('conta per esito e per anno, dal più recente', () => {
    const conteggi = contaEsiti([
      { esito: 'OMOLOGATA', dataProvvedimento: '2025-03-12' },
      { esito: 'OMOLOGATA', dataProvvedimento: '2026-01-20' },
      { esito: 'RIGETTATA', dataProvvedimento: '2026-02-01' },
    ]);
    expect(conteggi.totale).toBe(3);
    expect(conteggi.perEsito.OMOLOGATA).toBe(2);
    expect(conteggi.perEsito.RIGETTATA).toBe(1);
    expect(conteggi.perAnno.map((a) => a.anno)).toEqual([2026, 2025]);
    expect(conteggi.perAnno[0]).toMatchObject({
      totale: 2,
      perEsito: { OMOLOGATA: 1, RIGETTATA: 1 },
    });
    expect(conteggi.perAnno[1].totale).toBe(1);
  });

  it('un caso senza data si conta e si dichiara, non finisce in un anno', () => {
    const conteggi = contaEsiti([
      { esito: 'IN_CORSO', dataProvvedimento: null },
      { esito: 'OMOLOGATA', dataProvvedimento: 'non una data' },
      { esito: 'OMOLOGATA', dataProvvedimento: '2026-05-05' },
    ]);
    expect(conteggi.totale).toBe(3);
    expect(conteggi.senzaData).toBe(2);
    expect(conteggi.perAnno).toHaveLength(1);
    expect(conteggi.perAnno[0].anno).toBe(2026);
  });
});
