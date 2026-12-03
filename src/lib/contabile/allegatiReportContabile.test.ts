import { describe, expect, it } from 'vitest';
import { allegatiReportContabile, SCHEDE } from '@/lib/contabile/reportContabile';

const tabella = {
  colonne: [],
  righe: [],
  nota: 'La posizione finanziaria netta è debiti meno liquidità.',
  vuota: null,
};

describe('allegatiReportContabile', () => {
  it('dà una lettera a ogni tabella e mette insieme introduzione, nota e domande', () => {
    const allegati = allegatiReportContabile([
      { scheda: SCHEDE.PROSPETTO, tabella },
      { scheda: SCHEDE.DIFFERENZIALI, tabella },
    ]);

    expect(allegati.map((a) => a.codice)).toEqual(['A', 'B']);
    expect(allegati[0].titolo).toBe('Prospetto a scalare');
    expect(allegati[0].testo).toContain('Le voci dei bilanci depositati');
    expect(allegati[0].testo).toContain('La posizione finanziaria netta');
    expect(allegati[0].testo).toContain('Domande a cui risponde la spiegazione');
  });

  it('non lascia sezioni vuote quando la tabella non ha nota', () => {
    const allegati = allegatiReportContabile([
      { scheda: SCHEDE.SIMULAZIONE, tabella: { ...tabella, nota: null } },
    ]);

    expect(allegati[0].testo).not.toContain('null');
    expect(allegati[0].testo).toContain('I valori anno per anno');
  });
});
