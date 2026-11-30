import { describe, expect, it } from 'vitest';
import type { VoceArchivio } from '@/lib/blobStore';
import { copieScadute, ORE_SCADENZA } from './sicurezza';

// Le copie del backup di sicurezza restano in uno storage privato finché
// qualcuno non le scarica. Il criterio di scadenza è l'unica cosa che decide
// se un file con dentro credenziali sparisce: vale la pena fissarlo in un test.

const ora = Date.UTC(2026, 11, 1, 12, 0, 0);

function voce(oreFa: number): VoceArchivio {
  return {
    url: `localblob:copia-${oreFa}.sql`,
    pathname: `copia-${oreFa}.sql`,
    uploadedAt: new Date(ora - oreFa * 60 * 60 * 1000),
  };
}

describe('copieScadute', () => {
  it('tiene le copie recenti', () => {
    expect(copieScadute([voce(1), voce(23)], ora)).toHaveLength(0);
  });

  it('elimina le copie più vecchie della scadenza', () => {
    const esito = copieScadute([voce(1), voce(ORE_SCADENZA + 1), voce(72)], ora);
    expect(esito.map((v) => v.pathname)).toEqual([`copia-${ORE_SCADENZA + 1}.sql`, 'copia-72.sql']);
  });

  it('il confine è la scadenza esatta: a 24 ore precise la copia resta', () => {
    expect(copieScadute([voce(ORE_SCADENZA)], ora)).toHaveLength(0);
  });

  it('accetta una scadenza diversa da quella predefinita', () => {
    expect(copieScadute([voce(2), voce(5)], ora, 3).map((v) => v.pathname)).toEqual([
      'copia-5.sql',
    ]);
  });

  it('un elenco vuoto non produce nulla', () => {
    expect(copieScadute([], ora)).toEqual([]);
  });
});
