import { describe, expect, it } from 'vitest';
import {
  depositoDelRiferimento,
  nomeFileDelDeposito,
  nomeFileDelRiferimentoArchivio,
  nomeFileDelRiferimentoSicurezza,
} from './depositi';

// QUALI RIFERIMENTI SONO NOSTRI (0.257.10).
//
// Le due cartelle hanno forme quasi uguali e devono restare distinte: se il
// riconoscimento si allargasse, un percorso costruito a mano potrebbe finire
// nel ripristino o nel download. Qui si prova la forma, e soprattutto i rifiuti.

const TOKEN = '11111111-2222-3333-4444-555555555555';

describe('nomeFileDelRiferimentoSicurezza', () => {
  it('accetta la cartella appiattita dello storage locale', () => {
    expect(
      nomeFileDelRiferimentoSicurezza(`localblob:backup-sicurezza_${TOKEN}-ccii-backup.sql`)
    ).toBe('ccii-backup.sql');
  });

  it('accetta la cartella dello storage di produzione, anche con la query string', () => {
    expect(
      nomeFileDelRiferimentoSicurezza(
        `https://x.blob.vercel-storage.com/backup-sicurezza/${TOKEN}-ccii-backup.sql?download=1`
      )
    ).toBe('ccii-backup.sql');
  });

  it('non accetta l’archivio né i file che non hanno la forma giusta', () => {
    expect(
      nomeFileDelRiferimentoSicurezza(`localblob:backup-archivio/${TOKEN}-ccii-backup.sql`)
    ).toBeNull();
    expect(nomeFileDelRiferimentoSicurezza('localblob:backup-sicurezza/estraneo.txt')).toBeNull();
    expect(nomeFileDelRiferimentoSicurezza(`localblob:backup-sicurezza_${TOKEN}-x.sql.enc`)).toBe(
      null
    );
  });
});

describe('nomeFileDelRiferimentoArchivio', () => {
  it('accetta la copia conservata, anche cifrata con la passphrase', () => {
    expect(
      nomeFileDelRiferimentoArchivio(`localblob:backup-archivio/${TOKEN}-ccii-backup.sql`)
    ).toBe('ccii-backup.sql');
    expect(
      nomeFileDelRiferimentoArchivio(`localblob:backup-archivio/${TOKEN}-ccii-backup.sql.enc`)
    ).toBe('ccii-backup.sql.enc');
  });

  it('decodifica il nome e scarta le percentuali malformate', () => {
    expect(
      nomeFileDelRiferimentoArchivio(`localblob:backup-archivio/${TOKEN}-ccii%20backup.sql`)
    ).toBe('ccii backup.sql');
    expect(nomeFileDelRiferimentoArchivio(`localblob:backup-archivio/${TOKEN}-%E0%A4%A`)).toBe(
      null
    );
  });

  it('non accetta la copia di sicurezza', () => {
    expect(
      nomeFileDelRiferimentoArchivio(`localblob:backup-sicurezza_${TOKEN}-ccii-backup.sql`)
    ).toBeNull();
  });
});

describe('depositoDelRiferimento', () => {
  it('dice da quale cartella viene il riferimento', () => {
    expect(depositoDelRiferimento(`localblob:backup-sicurezza_${TOKEN}-x.sql`)).toBe('sicurezza');
    expect(depositoDelRiferimento(`localblob:backup-archivio/${TOKEN}-x.sql`)).toBe('archivio');
  });

  it('è null per tutto ciò che non è una copia depositata', () => {
    expect(depositoDelRiferimento('localblob:backup-archivio/altro.sql')).toBeNull();
    expect(depositoDelRiferimento('https://esempio.it/backup.sql')).toBeNull();
    expect(depositoDelRiferimento('')).toBeNull();
  });
});

describe('nomeFileDelDeposito', () => {
  it('riconosce entrambe le famiglie con una sola risposta', () => {
    expect(nomeFileDelDeposito(`localblob:backup-sicurezza_${TOKEN}-a.sql`)).toBe('a.sql');
    expect(nomeFileDelDeposito(`localblob:backup-archivio/${TOKEN}-b.sql.enc`)).toBe('b.sql.enc');
    expect(nomeFileDelDeposito(`localblob:backup-archivio/${TOKEN}-c.sql`)).toBe('c.sql');
  });

  it('non allarga le forme ammesse: un percorso costruito a mano resta fuori', () => {
    expect(nomeFileDelDeposito(`localblob:backup-archivio/${TOKEN}-../../etc/passwd`)).toBeNull();
    expect(nomeFileDelDeposito(`localblob:backup-archivio/${TOKEN}-x.dump`)).toBeNull();
  });
});
