import { describe, expect, it } from 'vitest';
import type { VoceArchivio } from '@/lib/blobStore';
import {
  copieDaRuotare,
  GIORNI_CONSERVAZIONE,
  MAX_COPIE,
  nomeFileDelRiferimentoArchivio,
  scadenzaArchivio,
} from './archivio';

// L'archivio delle copie conservate è l'unica cosa che resta se il PC di chi
// scarica si perde. La rotazione decide che cosa sparisce: sbagliarla significa
// cancellare la copia buona, o non cancellare mai niente. Le due regole — tetto
// di numero e tetto di età — si fissano qui.

const ora = Date.UTC(2026, 11, 2, 12, 0, 0);

function voce(oreFa: number, nome = `copia-${oreFa}`): VoceArchivio {
  return {
    url: `localblob:x__backup-archivio_00000000-0000-0000-0000-000000000000-${nome}.sql`,
    pathname: `x__backup-archivio_00000000-0000-0000-0000-000000000000-${nome}.sql`,
    uploadedAt: new Date(ora - oreFa * 60 * 60 * 1000),
  };
}

describe('copieDaRuotare', () => {
  it('sotto i due tetti non elimina nulla', () => {
    expect(copieDaRuotare([voce(1), voce(2), voce(3)], ora)).toEqual([]);
  });

  it('oltre il numero massimo elimina le più vecchie, non le più recenti', () => {
    const voci = Array.from({ length: MAX_COPIE + 3 }, (_, i) => voce(i + 1));
    const esito = copieDaRuotare(voci, ora).map((v) => v.uploadedAt.getTime());
    // Le prime tre della lista per anzianità: 8, 9 e 10 ore fa.
    expect(esito).toEqual([
      voce(MAX_COPIE + 1).uploadedAt.getTime(),
      voce(MAX_COPIE + 2).uploadedAt.getTime(),
      voce(MAX_COPIE + 3).uploadedAt.getTime(),
    ]);
  });

  it('oltre i giorni di conservazione elimina anche se il numero basta', () => {
    const vecchia = voce(GIORNI_CONSERVAZIONE * 24 + 1);
    expect(copieDaRuotare([voce(1), vecchia], ora)).toEqual([vecchia]);
  });

  it('il confine dei giorni è esatto: alla scadenza precisa la copia resta', () => {
    expect(copieDaRuotare([voce(GIORNI_CONSERVAZIONE * 24)], ora)).toEqual([]);
  });

  it('accetta tetti diversi da quelli predefiniti', () => {
    const esito = copieDaRuotare([voce(1), voce(2), voce(3)], ora, 2, 365);
    expect(esito.map((v) => v.pathname)).toEqual([voce(3).pathname]);
  });

  it('un elenco vuoto non produce nulla', () => {
    expect(copieDaRuotare([], ora)).toEqual([]);
  });
});

describe('scadenzaArchivio', () => {
  it('aggiunge i giorni di conservazione', () => {
    const istante = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
    expect(scadenzaArchivio(istante).toISOString()).toBe(
      new Date(Date.UTC(2026, 0, 31, 0, 0, 0)).toISOString()
    );
  });

  it('rispetta un numero di giorni diverso', () => {
    const istante = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
    expect(scadenzaArchivio(istante, 1).toISOString()).toBe(
      new Date(Date.UTC(2026, 0, 2, 0, 0, 0)).toISOString()
    );
  });
});

describe('nomeFileDelRiferimentoArchivio', () => {
  it('riconosce lo storage di Vercel', () => {
    const rif =
      'https://x.blob.vercel-storage.com/backup-archivio/123e4567-e89b-12d3-a456-426614174000-ccii-backup-0.257.9-2026-12-02T10-00-00.sql';
    expect(nomeFileDelRiferimentoArchivio(rif)).toBe('ccii-backup-0.257.9-2026-12-02T10-00-00.sql');
  });

  it('riconosce lo storage locale, che appiattisce la cartella', () => {
    const rif =
      'localblob:abc__backup-archivio_123e4567-e89b-12d3-a456-426614174000-ccii-backup-0.257.9.sql.enc';
    expect(nomeFileDelRiferimentoArchivio(rif)).toBe('ccii-backup-0.257.9.sql.enc');
  });

  it('rifiuta un file che non è nella cartella dell’archivio', () => {
    const rif =
      'https://x.blob.vercel-storage.com/backup-sicurezza/123e4567-e89b-12d3-a456-426614174000-ccii-backup.sql';
    expect(nomeFileDelRiferimentoArchivio(rif)).toBeNull();
  });

  it('rifiuta un percorso costruito a mano', () => {
    expect(nomeFileDelRiferimentoArchivio('https://x/backup-archivio/../segreto.sql')).toBeNull();
  });
});
