import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cifra, trasformazioneDecifra } from '@/lib/portableCrypto';
import { cifraConChiaveServer } from '@/lib/chiaveServer';
import { apriFlussoCopiaSicurezza, decodificaBase64 } from './sicurezza';

// LA CONSEGNA DELLA COPIA DI SICUREZZA A BLOCCHI (0.257.1).
//
// Il download decifrava il file intero prima di rispondere: su una copia
// grande il processo poteva esaurire la memoria proprio quando quel file è
// l'unica via di ritorno. Adesso si decifra a blocchi, e la chiave si verifica
// in una passata che non consegna nulla — perché GCM controlla il tag alla
// fine, e un flusso che fallisce a metà darebbe un .sql troncato con l'aria di
// essere completo.
//
// Si prova con lo storage simulato: il contenuto arriva a pezzi di 7 byte, la
// dimensione peggiore per un base64, che ha bisogno di multipli di 4.

const archivio = vi.hoisted(() => ({ contenuto: '', pezzo: 7 }));

vi.mock('@/lib/blobStore', () => ({
  get: async () => {
    const byte = new TextEncoder().encode(archivio.contenuto);
    let i = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (i >= byte.length) {
          controller.close();
          return;
        }
        controller.enqueue(byte.slice(i, i + archivio.pezzo));
        i += archivio.pezzo;
      },
    });
    return { statusCode: 200, stream };
  },
  put: async () => ({ url: 'ignoto' }),
  del: async () => undefined,
  list: async () => ({ voci: [] }),
}));

const RIFERIMENTO =
  'backup-sicurezza/11111111-2222-3333-4444-555555555555-database-PRIMA-DEL-RIPRISTINO.sql';

/** Un testo lungo abbastanza da arrivare in molti pezzi. */
function testoFinto(righe: number): string {
  const parti = [
    '-- CCIIPlatform — BACKUP COMPLETO DEL DATABASE',
    '-- Versione applicazione: 0.257.1',
    'BEGIN;',
  ];
  for (let i = 0; i < righe; i++) {
    parti.push(
      `INSERT INTO "tenant_alfa"."aziende" ("id", "nome") VALUES (${i}, 'Azienda numero ${i}');`
    );
  }
  parti.push('COMMIT;');
  return parti.join('\n');
}

/** Consuma un flusso e ne restituisce i byte. */
async function leggi(flusso: ReadableStream<Uint8Array>): Promise<Buffer> {
  const pezzi: Buffer[] = [];
  const lettore = flusso.getReader();
  for (;;) {
    const { done, value } = await lettore.read();
    if (done) break;
    pezzi.push(Buffer.from(value));
  }
  return Buffer.concat(pezzi);
}

describe('decodificaBase64 a blocchi', () => {
  it('ricompone i byte qualunque sia la dimensione dei pezzi', async () => {
    const originale = Buffer.from(Array.from({ length: 500 }, (_, i) => (i * 37) % 256));
    const base64 = originale.toString('base64');

    for (const pezzo of [1, 3, 4, 7, 64]) {
      const sorgente = new ReadableStream<Uint8Array>({
        start(controller) {
          const byte = new TextEncoder().encode(base64);
          for (let i = 0; i < byte.length; i += pezzo) {
            controller.enqueue(byte.slice(i, i + pezzo));
          }
          controller.close();
        },
      });
      const uscita = await leggi(sorgente.pipeThrough(decodificaBase64()));
      expect(uscita.equals(originale), `pezzi da ${pezzo} byte`).toBe(true);
    }
  });
});

describe('decifratura a blocchi', () => {
  it('rifà il giro di `cifra` con pezzi non allineati', async () => {
    const testo = Buffer.from(testoFinto(200), 'utf8');
    const cifrato = cifra(testo, 'passphrase-di-prova');

    const sorgente = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < cifrato.length; i += 5) {
          controller.enqueue(cifrato.slice(i, i + 5));
        }
        controller.close();
      },
    });

    const uscita = await leggi(sorgente.pipeThrough(trasformazioneDecifra('passphrase-di-prova')));
    expect(uscita.equals(testo)).toBe(true);
  });

  it('una passphrase sbagliata fa fallire il flusso invece di produrre rumore', async () => {
    const cifrato = cifra(Buffer.from('contenuto', 'utf8'), 'giusta');
    const flusso = new Blob([new Uint8Array(cifrato)]).stream();
    await expect(
      leggi(flusso.pipeThrough(trasformazioneDecifra('sbagliata')))
    ).rejects.toBeTruthy();
  });
});

describe('apriFlussoCopiaSicurezza', () => {
  const envUno = { CHIAVE_SERVER: 'chiave-uno' };

  beforeEach(() => {
    archivio.pezzo = 7;
  });

  it('consegna il testo in chiaro di una copia cifrata', async () => {
    const testo = testoFinto(120);
    archivio.contenuto = cifraConChiaveServer(testo, envUno)!;

    const aperto = await apriFlussoCopiaSicurezza(RIFERIMENTO, envUno);
    expect(aperto).not.toBeNull();
    expect(aperto && 'errore' in aperto).toBe(false);
    if (!aperto || 'errore' in aperto) return;

    expect(aperto.cifrata).toBe(true);
    expect(aperto.nomeFile).toBe('database-PRIMA-DEL-RIPRISTINO.sql');
    expect((await leggi(aperto.flusso)).toString('utf8')).toBe(testo);
  }, 60000);

  it('una chiave diversa dà un errore che dice che cosa fare, prima di consegnare byte', async () => {
    archivio.contenuto = cifraConChiaveServer('contenuto', envUno)!;

    const aperto = await apriFlussoCopiaSicurezza(RIFERIMENTO, { CHIAVE_SERVER: 'chiave-due' });
    expect(aperto).not.toBeNull();
    if (!aperto || !('errore' in aperto)) throw new Error('atteso un errore');

    // Le tre strade: rimettere le credenziali di allora, impostare
    // CHIAVE_SERVER, oppure usare il backup completo. E il tempo che resta.
    expect(aperto.errore).toContain('CHIAVE_SERVER');
    expect(aperto.errore).toMatch(/password del Superadmin|stringa di connessione/);
    expect(aperto.errore).toContain('backup completo');
    expect(aperto.errore).toContain('24 ore');
  });

  it('senza nessuna chiave dice di impostare CHIAVE_SERVER', async () => {
    archivio.contenuto = cifraConChiaveServer('contenuto', envUno)!;

    const aperto = await apriFlussoCopiaSicurezza(RIFERIMENTO, {});
    if (!aperto || !('errore' in aperto)) throw new Error('atteso un errore');
    expect(aperto.errore).toContain('CHIAVE_SERVER');
    expect(aperto.errore).toContain('24 ore');
  });

  it('una copia in chiaro passa così com’è', async () => {
    const testo = testoFinto(20);
    archivio.contenuto = testo;

    const aperto = await apriFlussoCopiaSicurezza(RIFERIMENTO, {});
    if (!aperto || 'errore' in aperto) throw new Error('attesa una copia in chiaro');

    expect(aperto.cifrata).toBe(false);
    expect((await leggi(aperto.flusso)).toString('utf8')).toBe(testo);
  }, 60000);

  it('una copia danneggiata viene fermata dalla verifica, non consegnata a metà', async () => {
    const buona = cifraConChiaveServer(testoFinto(50), envUno)!;
    // Un taglio a metà del base64: la struttura c'è, il contenuto no.
    archivio.contenuto = buona.slice(0, Math.floor(buona.length * 0.6));

    const aperto = await apriFlussoCopiaSicurezza(RIFERIMENTO, envUno);
    if (!aperto || !('errore' in aperto)) throw new Error('atteso un errore');
    expect(aperto.errore).toContain('CHIAVE_SERVER');
  });

  it('un riferimento che non è dei nostri non si apre', async () => {
    expect(await apriFlussoCopiaSicurezza('backup-sicurezza/altro.sql', envUno)).toBeNull();
  });
});
