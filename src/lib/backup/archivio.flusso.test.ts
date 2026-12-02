import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cifraConChiaveServer } from '@/lib/chiaveServer';
import {
  apriCopiaArchivio,
  apriFlussoArchivio,
  eliminaCopiaArchivio,
  elencoArchivio,
  MESSAGGIO_ARCHIVIO_NON_APERTO,
  nomeFileDelRiferimentoArchivio,
  salvaCopiaArchivio,
} from './archivio';

// IL GIRO COMPLETO DI UNA COPIA CONSERVATA (0.257.9).
//
// È la copia che deve restare se il PC di chi scarica si perde: vale la pena
// provare che il file scritto sia DAVVERO cifrato, che il download non lo
// consumi e che la rotazione tolga le copie vecchie lasciando la nuova. Lo
// storage è simulato in memoria: qui conta il comportamento, non Vercel Blob.

type Voce = { body: string; uploadedAt: Date };

const memoria = vi.hoisted(() => ({ voci: new Map<string, Voce>() }));

vi.mock('@/lib/blobStore', () => ({
  put: async (name: string, body: string) => {
    const url = `localblob:${name}`;
    memoria.voci.set(url, {
      body: String(body),
      uploadedAt: new Date(),
    });
    return { url, pathname: name };
  },
  get: async (url: string) => {
    const voce = memoria.voci.get(url);
    if (!voce) return { statusCode: 404, stream: null };
    const byte = new TextEncoder().encode(voce.body);
    let i = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (i >= byte.length) {
          controller.close();
          return;
        }
        controller.enqueue(byte.slice(i, i + 7));
        i += 7;
      },
    });
    return { statusCode: 200, stream };
  },
  del: async (url: string) => {
    memoria.voci.delete(url);
  },
  list: async (prefix: string) => ({
    voci: [...memoria.voci.entries()]
      .filter(([url]) => url.includes(prefix.replace(/\//g, '_')) || url.includes(prefix))
      .map(([url, v]) => ({
        url,
        pathname: url.slice(url.indexOf('backup-archivio')),
        uploadedAt: v.uploadedAt,
        size: Buffer.byteLength(v.body, 'utf8'),
      })),
  }),
}));

const env = { CHIAVE_SERVER: 'chiave-di-prova-archivio' };
const TOKEN = '11111111-2222-3333-4444-555555555555';

const TESTO = [
  '-- CCIIPlatform — BACKUP COMPLETO DEL DATABASE',
  '-- Versione applicazione: 0.257.9',
  'BEGIN;',
  `INSERT INTO "tenant_alfa"."aziende" ("id", "nome") VALUES (1, 'Segreto dell’ente');`,
  'COMMIT;',
].join('\n');

/** Un riferimento come quelli che scrive `salvaCopiaArchivio`. */
function riferimento(oreFa: number, nome = 'ccii-backup-0.257.9-2026-12-02T10-00-00.sql'): string {
  return `localblob:backup-archivio/${TOKEN}-${oreFa}-${nome}`;
}

/** Mette in memoria una copia vecchia, come se fosse stata depositata allora. */
function seed(oreFa: number): string {
  const url = riferimento(oreFa);
  memoria.voci.set(url, {
    body: 'contenuto vecchio',
    uploadedAt: new Date(Date.now() - oreFa * 60 * 60 * 1000),
  });
  return url;
}

async function leggi(flusso: ReadableStream<Uint8Array>): Promise<string> {
  const pezzi: Buffer[] = [];
  const lettore = flusso.getReader();
  for (;;) {
    const { done, value } = await lettore.read();
    if (done) break;
    pezzi.push(Buffer.from(value));
  }
  return Buffer.concat(pezzi).toString('utf8');
}

beforeEach(() => {
  memoria.voci.clear();
});

describe('salvaCopiaArchivio', () => {
  it('scrive il file CIFRATO, non il testo in chiaro', async () => {
    const copia = await salvaCopiaArchivio('ccii-backup-0.257.9.sql', TESTO, env);

    const voce = memoria.voci.get(copia.riferimento);
    expect(voce).toBeDefined();
    expect(voce!.body.startsWith('-- CCII-CONTENUTO-CIFRATO-CON-CHIAVE-DEL-SERVER')).toBe(true);
    // Il dato che non deve stare in chiaro su un supporto che non controlliamo.
    expect(voce!.body).not.toContain('Segreto dell’ente');
    expect(copia.nomeFile).toBe('ccii-backup-0.257.9.sql');
    expect(copia.byte).toBe(Buffer.byteLength(voce!.body, 'utf8'));
  });

  it('senza chiave NON conserva in chiaro: fallisce e non scrive nulla', async () => {
    await expect(salvaCopiaArchivio('ccii-backup.sql', TESTO, {})).rejects.toThrow(/CHIAVE_SERVER/);
    expect(memoria.voci.size).toBe(0);
  });

  it('con il tetto pieno elimina la copia più vecchia e tiene quella appena scritta', async () => {
    const vecchie = Array.from({ length: 7 }, (_, i) => seed(i + 1));
    const copia = await salvaCopiaArchivio('ccii-backup-nuovo.sql', TESTO, env);

    expect(memoria.voci.has(copia.riferimento)).toBe(true);
    // Quella di sette ore fa è la più vecchia delle otto: esce.
    expect(memoria.voci.has(vecchie[6])).toBe(false);
    expect(memoria.voci.size).toBe(7);
  });

  it('elimina una copia più vecchia dei giorni di conservazione anche se il numero basta', async () => {
    const troppoVecchia = seed(31 * 24);
    await salvaCopiaArchivio('ccii-backup-nuovo.sql', TESTO, env);
    expect(memoria.voci.has(troppoVecchia)).toBe(false);
  });
});

describe('elencoArchivio', () => {
  it('elenca dalla più recente e ignora ciò che non ha la forma giusta', async () => {
    seed(5);
    seed(1);
    memoria.voci.set('localblob:backup-archivio/estraneo.txt', {
      body: 'x',
      uploadedAt: new Date(),
    });

    const copie = await elencoArchivio();
    expect(copie).toHaveLength(2);
    expect(copie[0].istante.getTime()).toBeGreaterThan(copie[1].istante.getTime());
  });
});

describe('apriFlussoArchivio', () => {
  it('restituisce il testo in chiaro e NON consuma la copia', async () => {
    const copia = await salvaCopiaArchivio('ccii-backup-0.257.9.sql', TESTO, env);

    const primo = await apriFlussoArchivio(copia.riferimento, env);
    if (!primo || 'errore' in primo) throw new Error('atteso un flusso');
    expect(await leggi(primo.flusso)).toBe(TESTO);

    // Il download è ripetibile: è la copia che deve sopravvivere alla perdita
    // del PC, non una via di ritorno monouso.
    expect(memoria.voci.has(copia.riferimento)).toBe(true);
    const secondo = await apriFlussoArchivio(copia.riferimento, env);
    if (!secondo || 'errore' in secondo) throw new Error('atteso un flusso');
    expect(await leggi(secondo.flusso)).toBe(TESTO);
  }, 60000);

  it('con la chiave cambiata spiega come recuperarla, senza consegnare byte', async () => {
    const copia = await salvaCopiaArchivio('ccii-backup.sql', TESTO, env);
    const aperto = await apriFlussoArchivio(copia.riferimento, { CHIAVE_SERVER: 'altra' });
    if (!aperto || !('errore' in aperto)) throw new Error('atteso un errore');
    expect(aperto.errore).toBe(MESSAGGIO_ARCHIVIO_NON_APERTO);
    expect(aperto.errore).toContain('CHIAVE_SERVER');
  });

  it('un file della copia di sicurezza non si apre da qui', async () => {
    expect(
      await apriFlussoArchivio(
        `localblob:backup-sicurezza/${TOKEN}-database-PRIMA-DEL-RIPRISTINO.sql`,
        env
      )
    ).toBeNull();
  });
});

describe('apriCopiaArchivio', () => {
  it('restituisce il contenuto IN CHIARO e NON consuma la copia', async () => {
    const copia = await salvaCopiaArchivio('ccii-backup-0.257.10.sql', TESTO, env);

    const aperta = await apriCopiaArchivio(copia.riferimento, env);
    if (!aperta || 'errore' in aperta) throw new Error('attesa una copia aperta');
    expect(aperta.contenuto).toBe(TESTO);
    expect(aperta.nomeFile).toBe('ccii-backup-0.257.10.sql');
    expect(aperta.byte).toBe(Buffer.byteLength(TESTO, 'utf8'));
    expect(aperta.cifrata).toBe(true);
    // Il ripristino legge la copia, non la porta via: deve poter essere ripetuto.
    expect(memoria.voci.has(copia.riferimento)).toBe(true);
  }, 60000);

  it('con la chiave cambiata risponde con il messaggio, non con un contenuto vuoto', async () => {
    const copia = await salvaCopiaArchivio('ccii-backup.sql', TESTO, env);
    const aperta = await apriCopiaArchivio(copia.riferimento, { CHIAVE_SERVER: 'altra' });
    if (!aperta || !('errore' in aperta)) throw new Error('atteso un errore');
    expect(aperta.errore).toBe(MESSAGGIO_ARCHIVIO_NON_APERTO);
  });

  it('legge anche un file in chiaro depositato a mano', async () => {
    const url = riferimento(1);
    memoria.voci.set(url, { body: TESTO, uploadedAt: new Date() });
    const aperta = await apriCopiaArchivio(url, env);
    if (!aperta || 'errore' in aperta) throw new Error('attesa una copia aperta');
    expect(aperta.contenuto).toBe(TESTO);
    expect(aperta.cifrata).toBe(false);
  });

  it('rifiuta ciò che non è una copia conservata, e ciò che non c’è più', async () => {
    // Una copia di sicurezza: si apre dall’altro deposito, non da qui.
    expect(
      await apriCopiaArchivio(
        `localblob:backup-sicurezza/${TOKEN}-database-PRIMA-DEL-RIPRISTINO.sql`,
        env
      )
    ).toBeNull();
    expect(await apriCopiaArchivio('localblob:backup-archivio/altro.sql', env)).toBeNull();
    // Forma giusta, ma la rotazione l’ha già tolta.
    expect(await apriCopiaArchivio(riferimento(0), env)).toBeNull();
  });
});

describe('eliminaCopiaArchivio', () => {
  it('elimina solo i riferimenti nostri', async () => {
    const url = seed(1);
    expect(await eliminaCopiaArchivio('localblob:backup-archivio/altro.sql')).toBe(false);
    expect(await eliminaCopiaArchivio(url)).toBe(true);
    expect(memoria.voci.has(url)).toBe(false);
  });
});

describe('nomeFileDelRiferimentoArchivio con lo storage di produzione', () => {
  it('accetta un nome cifrato con la passphrase (.sql.enc)', () => {
    expect(
      nomeFileDelRiferimentoArchivio(
        `https://x.blob.vercel-storage.com/backup-archivio/${TOKEN}-ccii-backup-0.257.9.sql.enc`
      )
    ).toBe('ccii-backup-0.257.9.sql.enc');
  });

  it('la cifratura del server non prende il posto del nome file', async () => {
    const copia = await salvaCopiaArchivio('ccii-backup-0.257.9.sql.enc', TESTO, env);
    expect(nomeFileDelRiferimentoArchivio(copia.riferimento)).toBe('ccii-backup-0.257.9.sql.enc');
    // Il testo conservato è quello dato (già cifrato con la passphrase): la
    // chiave del server lo protegge un’altra volta, non lo interpreta.
    const aperto = await apriFlussoArchivio(copia.riferimento, env);
    if (!aperto || 'errore' in aperto) throw new Error('atteso un flusso');
    expect(await leggi(aperto.flusso)).toBe(TESTO);
  }, 60000);
});
