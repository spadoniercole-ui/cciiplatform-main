import { describe, expect, it } from 'vitest';
import type { ScenariPerClasse } from '@/lib/debitiEnte/classificazioneCredito';
import type { RigaConRango } from './rangoLegale';
import {
  TOLLERANZA_RIPARTO_EURO,
  quadraturaRiparto,
  tabellaQuadraturaRiparto,
} from './quadraturaRiparto';

// Un riparto in quadratura: privilegiato 10.000 al 90% (9.000), chirografario
// 20.000 al 45% (9.000). Gli scenari realizzano per classe 9.000 + 9.000, con
// 2.000 di spese su 20.000 di lordo: la cassa è 18.000 e le offerte pure.
const righe: RigaConRango[] = [
  {
    categoriaCreditore: 'INPS',
    importoDovuto: 10_000,
    percentualeOfferta: 90,
    rangoLegale: 'PRIVILEGIATO_GENERALE',
  },
  {
    categoriaCreditore: 'Banca',
    importoDovuto: 20_000,
    percentualeOfferta: 45,
    rangoLegale: 'CHIROGRAFARIO',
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
  it('un riparto coerente supera tutte e sei le verifiche', () => {
    const q = quadraturaRiparto({ righe, classi });
    expect(q.verifiche).toHaveLength(6);
    expect(q.verifiche.map((v) => v.esito)).toEqual([
      'SUPERATA',
      'SUPERATA',
      'SUPERATA',
      'SUPERATA',
      'SUPERATA',
      'SUPERATA',
    ]);
    expect(q.esito).toBe('SUPERATA');
    expect(q.cassaDisponibile).toBe(18_000);
    expect(q.baseDistribuibile).toBe(18_000);
    expect(q.dettaglio).toContain('sei verifiche su sei');
  });

  it('offerte e cassa che non pareggiano dicono di quanto', () => {
    const q = quadraturaRiparto({
      righe,
      classi,
      cassaDisponibile: 17_500,
    });
    const v = verifica(q, 'OFFERTE_CASSA');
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
    expect(verifica(q, 'OFFERTE_CASSA').esito).toBe('SUPERATA');
    const q2 = quadraturaRiparto({
      righe,
      classi,
      cassaDisponibile: 18_000 + TOLLERANZA_RIPARTO_EURO + 1,
    });
    expect(verifica(q2, 'OFFERTE_CASSA').esito).toBe('NON_SUPERATA');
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

  it('le spese non coperte dalla cassa sono una verifica a sé', () => {
    const q = quadraturaRiparto({ righe, classi, cassaDisponibile: 30_000 });
    const v = verifica(q, 'SPESE_COPERTE');
    expect(v.esito).toBe('NON_SUPERATA');
    expect(v.dettaglio).toContain('realizzo netto delle classi');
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

  it('con un soddisfacimento parziale la base è la cassa, non il totale ammesso', () => {
    const q = quadraturaRiparto({ righe, classi });
    const v = verifica(q, 'BASE_DISTRIBUIBILE');
    expect(v.esito).toBe('SUPERATA');
    expect(q.baseDistribuibile).toBe(18_000);
    expect(q.totaleDovuto).toBe(30_000);
    expect(v.dettaglio).toContain('minore fra la cassa disponibile');
    expect(v.dettaglio).toContain('30.000 €');
  });

  it('senza dati nessuna verifica è superata: sono tutte non verificabili', () => {
    const q = quadraturaRiparto({ righe: [], classi: null });
    expect(q.verifiche).toHaveLength(6);
    expect(q.verifiche.every((v) => v.esito === 'NON_VERIFICABILE')).toBe(true);
    expect(q.esito).toBe('NON_VERIFICABILE');
    expect(q.dettaglio).toContain('Un dato che manca non è una verifica superata');
  });

  it('la tabella per il DOCX porta le sei righe e l’esito complessivo', () => {
    const testo = tabellaQuadraturaRiparto(quadraturaRiparto({ righe, classi }));
    expect(testo).toContain('## Quadratura del riparto');
    expect(testo.match(/^\| (?!Verifica|---)/gm)).toHaveLength(6);
    expect(testo).toContain('| Verifica | Esito | Atteso | Trovato |');
  });
});
