import { describe, expect, it } from 'vitest';
import type { ScenariPerClasse } from '@/lib/debitiEnte/classificazioneCredito';
import type { RigaConRango } from './rangoLegale';
import {
  TOLLERANZA_RIPARTO_EURO,
  quadraturaRiparto,
  tabellaQuadraturaRiparto,
} from './quadraturaRiparto';

// Un riparto in quadratura: privilegiato 10.000 al 90% (9.000), chirografario
// 20.000 al 45% (9.000). Gli scenari realizzano per classe 9.000 + 9.000: la
// cassa è 18.000, sotto i 30.000 di debiti ammessi, quindi il soddisfacimento è
// parziale e la base distribuibile coincide con la cassa. Le due righe sono il
// credito dell'ente (`rilevantePerEnte`): è il perimetro con cui la capienza si
// confronta con il realizzo.
const righe: RigaConRango[] = [
  {
    categoriaCreditore: 'INPS',
    importoDovuto: 10_000,
    percentualeOfferta: 90,
    rangoLegale: 'PRIVILEGIATO_GENERALE',
    rilevantePerEnte: true,
  },
  {
    categoriaCreditore: 'Banca',
    importoDovuto: 20_000,
    percentualeOfferta: 45,
    rangoLegale: 'CHIROGRAFARIO',
    rilevantePerEnte: true,
  },
];

const classi: ScenariPerClasse = {
  quote: [
    {
      etichetta: 'Contributi · grado I',
      rango: 'PRIVILEGIATO',
      importo: 10_000,
      tassoLiquidazionePct: 100,
      nettoLiquidazione: 9_000,
      cramDownPct: 50,
      nettoCramDown: 5_000,
    },
    {
      etichetta: 'Sanzioni civili · chirografo',
      rango: 'CHIROGRAFARIO',
      importo: 20_000,
      tassoLiquidazionePct: 50,
      nettoLiquidazione: 9_000,
      cramDownPct: 20,
      nettoCramDown: 4_000,
    },
  ],
  liquidazione: 18_000,
  cramDown: 9_000,
  escluso: 0,
  mancanti: [],
  calcolabile: true,
};

const verifica = (q: ReturnType<typeof quadraturaRiparto>, codice: string) =>
  q.verifiche.find((v) => v.codice === codice)!;

describe('quadratura del riparto', () => {
  it('un riparto coerente supera tutte le verifiche', () => {
    const q = quadraturaRiparto({ righe, classi });
    expect(q.verifiche).toHaveLength(4);
    expect(q.verifiche.map((v) => v.esito)).toEqual([
      'SUPERATA',
      'SUPERATA',
      'SUPERATA',
      'SUPERATA',
    ]);
    expect(q.esito).toBe('SUPERATA');
    expect(q.cassaDisponibile).toBe(18_000);
    expect(q.baseDistribuibile).toBe(18_000);
    expect(q.dettaglio).toContain('tutte e 4 le verifiche');
  });

  it('quattro righe, e nessuna rifà il conto di un’altra', () => {
    const q = quadraturaRiparto({ righe, classi });
    expect(q.verifiche.map((v) => v.codice)).toEqual([
      'CAPENZA_CLASSE',
      'RISPETTO_RANGO',
      'BASE_DISTRIBUIBILE',
      'TOLLERANZA',
    ]);
    // Il totale delle offerte contro la cassa stava in due righe: era la stessa
    // verifica della base, che con un soddisfacimento parziale vale la cassa.
    expect(q.baseDistribuibile).toBe(q.cassaDisponibile);
    // E le spese non hanno più una riga: sono lordo − netto delle quote degli
    // scenari, cioè un conto già fatto, non un dato da controllare.
    expect(q.verifiche.some((v) => /spes/i.test(v.etichetta))).toBe(false);
  });

  it('con un soddisfacimento parziale la base è la cassa, non il totale ammesso', () => {
    const q = quadraturaRiparto({ righe, classi });
    const v = verifica(q, 'BASE_DISTRIBUIBILE');
    expect(v.esito).toBe('SUPERATA');
    expect(q.baseDistribuibile).toBe(18_000);
    expect(q.totaleDovuto).toBe(30_000);
    expect(v.dettaglio).toContain('non copre i debiti ammessi');
    expect(v.dettaglio).toContain('30.000 €');
  });

  it('offerte e base che non pareggiano dicono di quanto', () => {
    const q = quadraturaRiparto({ righe, classi, cassaDisponibile: 17_500 });
    const v = verifica(q, 'BASE_DISTRIBUIBILE');
    expect(v.esito).toBe('NON_SUPERATA');
    expect(v.scostamento).toBe(500);
    expect(v.dettaglio).toContain('500 €');
    expect(q.esito).toBe('NON_SUPERATA');
  });

  it('un euro di differenza resta dentro la tolleranza dichiarata', () => {
    const q = quadraturaRiparto({
      righe,
      classi,
      cassaDisponibile: 18_000 + TOLLERANZA_RIPARTO_EURO,
    });
    expect(verifica(q, 'BASE_DISTRIBUIBILE').esito).toBe('SUPERATA');
    const q2 = quadraturaRiparto({
      righe,
      classi,
      cassaDisponibile: 18_000 + TOLLERANZA_RIPARTO_EURO + 1,
    });
    expect(verifica(q2, 'BASE_DISTRIBUIBILE').esito).toBe('NON_SUPERATA');
  });

  it('quando la cassa copre il dovuto la base è il dovuto', () => {
    const q = quadraturaRiparto({ righe, classi, cassaDisponibile: 30_000 });
    const v = verifica(q, 'BASE_DISTRIBUIBILE');
    expect(q.baseDistribuibile).toBe(30_000);
    expect(v.esito).toBe('NON_SUPERATA');
    expect(v.scostamento).toBe(-12_000);
    expect(v.dettaglio).toContain('copre i debiti ammessi');
    expect(v.dettaglio).toContain('resta non distribuito');
  });

  it('la classe che sfora è nominata, con l’importo che la supera', () => {
    const q = quadraturaRiparto({
      righe: [
        righe[0],
        {
          categoriaCreditore: 'Banca',
          importoDovuto: 20_000,
          percentualeOfferta: 50,
          rangoLegale: 'CHIROGRAFARIO',
          rilevantePerEnte: true,
        },
      ],
      classi,
    });
    const v = verifica(q, 'CAPENZA_CLASSE');
    expect(v.esito).toBe('NON_SUPERATA');
    expect(v.dettaglio).toContain('Chirografario');
    expect(v.dettaglio).toContain('1.000 €');
    expect(v.scostamento).toBe(1_000);
  });

  it('una classe inferiore pagata più della superiore viola il rango', () => {
    const q = quadraturaRiparto({
      righe: [
        { ...righe[0], percentualeOfferta: 40 },
        { ...righe[1], percentualeOfferta: 50 },
      ],
      classi,
    });
    const v = verifica(q, 'RISPETTO_RANGO');
    expect(v.esito).toBe('NON_SUPERATA');
    expect(v.dettaglio).toContain('Chirografario');
    expect(v.dettaglio).toContain('Privilegiato');
    expect(v.dettaglio).toContain('% in più');
  });

  it('senza dati nessuna verifica è superata: sono tutte non verificabili', () => {
    const q = quadraturaRiparto({ righe: [], classi: null });
    expect(q.verifiche).toHaveLength(4);
    expect(q.verifiche.every((v) => v.esito === 'NON_VERIFICABILE')).toBe(true);
    expect(q.esito).toBe('NON_VERIFICABILE');
    expect(q.dettaglio).toContain('Un dato che manca non è una verifica superata');
  });

  it('un creditore terzo nella stessa classe non falsa la capienza dell’ente', () => {
    // Il fornitore offre 45.000 nella classe privilegiata, dove l'ente ne offre
    // 9.000 a fronte di 9.000 di realizzo. Sommando tutte le righe la classe
    // sforava di 45.000 — un allarme su un credito che l'ente non ha — mentre
    // il realizzo degli scenari riguarda il solo credito dell'ente.
    const q = quadraturaRiparto({
      righe: [
        ...righe,
        {
          categoriaCreditore: 'Fornitore privilegiato',
          importoDovuto: 50_000,
          percentualeOfferta: 90,
          rangoLegale: 'PRIVILEGIATO_GENERALE',
        },
      ],
      classi,
    });
    const v = verifica(q, 'CAPENZA_CLASSE');
    expect(v.esito).toBe('SUPERATA');
    expect(v.dettaglio).toContain('offerta dell’ente');
    const privilegiata = q.classi.find((c) => c.rango === 'PRIVILEGIATO')!;
    expect(privilegiata.offertoEnte).toBe(9_000);
    expect(privilegiata.offerto).toBe(54_000);
    expect(q.totaleOfferto).toBe(63_000);
  });

  it('una classe rimasta senza offerte dell’ente non passa per somma zero', () => {
    // Il chirografo non è più segnato come credito dell'ente: dopo il filtro la
    // classe resta con il solo realizzo degli scenari. Il confronto 0 ≤ 9.000
    // sarebbe una capienza che nessuno ha verificato.
    const q = quadraturaRiparto({
      righe: [righe[0], { ...righe[1], rilevantePerEnte: false }],
      classi,
    });
    const v = verifica(q, 'CAPENZA_CLASSE');
    expect(v.esito).toBe('NON_VERIFICABILE');
    expect(v.esito).not.toBe('SUPERATA');
    expect(v.dettaglio).toContain('Chirografario');
    expect(v.dettaglio).toContain('nessuna offerta dell’ente');
    expect(q.esito).toBe('NON_VERIFICABILE');
  });

  it('senza una riga segnata come credito dell’ente la capienza non si inventa', () => {
    const q = quadraturaRiparto({
      righe: righe.map((r) => ({ ...r, rilevantePerEnte: false })),
      classi,
    });
    const v = verifica(q, 'CAPENZA_CLASSE');
    expect(v.esito).toBe('NON_VERIFICABILE');
    expect(v.dettaglio).toContain('credito dell’ente');
  });

  it('la tabella per il DOCX porta le quattro righe e l’esito complessivo', () => {
    const testo = tabellaQuadraturaRiparto(quadraturaRiparto({ righe, classi }));
    expect(testo).toContain('## Quadratura del riparto');
    expect(testo.match(/^\| (?!Verifica|---)/gm)).toHaveLength(4);
    expect(testo).toContain('| Verifica | Esito | Atteso | Trovato |');
  });
});
