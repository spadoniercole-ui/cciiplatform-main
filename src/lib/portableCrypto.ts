// src/lib/portableCrypto.ts
//
// Cifratura a riposo del database dell'edizione portable. Il dump del DB
// (PGlite) non tocca mai il disco in chiaro: viene cifrato con AES-256-GCM,
// chiave derivata dalla passphrase inserita all'avvio (scrypt). In chiaro
// esiste solo in RAM durante la sessione. Formato del file:
//   [ salt(16) | iv(12) | authTag(16) | ciphertext(N) ]
// Il tag GCM garantisce integrità: una passphrase errata fa fallire la
// decifratura, non produce dati corrotti silenziosi.

import crypto from 'node:crypto';

const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;

function derivaChiave(passphrase: string, salt: Buffer): Buffer {
  return crypto.scryptSync(passphrase, salt, 32);
}

export function cifra(dati: Buffer, passphrase: string): Buffer {
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const chiave = derivaChiave(passphrase, salt);
  const cipher = crypto.createCipheriv('aes-256-gcm', chiave, iv);
  const ct = Buffer.concat([cipher.update(dati), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([salt, iv, tag, ct]);
}

/**
 * DECIFRATURA A BLOCCHI (0.257.1) — per i file che non stanno in memoria.
 *
 * `decifra` vuole il blob intero: su una copia di sicurezza da centinaia di
 * megabyte significa tenere in RAM il base64, i byte cifrati e il testo in
 * chiaro insieme, e proprio nel momento in cui quel file è l'unica via di
 * ritorno. Qui il flusso entra a pezzi ed esce a pezzi: l'unica cosa che si
 * accumula è l'intestazione di 44 byte (salt, iv, tag).
 *
 * IL TAG SI VERIFICA SOLO ALLA FINE, per costruzione di GCM. Chi consegna il
 * flusso al browser deve quindi deciderlo prima (vedi `apriFlussoCopiaSicurezza`
 * in `src/lib/backup/sicurezza.ts`, che fa una passata di sola verifica): un
 * flusso decifrato che fallisce a metà consegnerebbe un .sql troncato con
 * l'aria di essere completo.
 */
export function trasformazioneDecifra(passphrase: string): TransformStream<Uint8Array, Uint8Array> {
  // `Buffer<ArrayBufferLike>` e non `Buffer`: `Buffer.concat` e `subarray`
  // restituiscono viste che possono appoggiarsi a qualunque ArrayBuffer, e il
  // tipo stretto predefinito non le accetta.
  let testa: Buffer<ArrayBufferLike> = Buffer.alloc(0);
  let decifratore: crypto.DecipherGCM | null = null;

  return new TransformStream<Uint8Array, Uint8Array>({
    transform(pezzo, controller) {
      let dati: Buffer<ArrayBufferLike> = Buffer.from(pezzo);

      if (!decifratore) {
        testa = Buffer.concat([testa, dati]);
        const lunghezza = SALT_LEN + IV_LEN + TAG_LEN;
        if (testa.length < lunghezza) return;
        const salt = testa.subarray(0, SALT_LEN);
        const iv = testa.subarray(SALT_LEN, SALT_LEN + IV_LEN);
        const tag = testa.subarray(SALT_LEN + IV_LEN, lunghezza);
        decifratore = crypto.createDecipheriv('aes-256-gcm', derivaChiave(passphrase, salt), iv);
        decifratore.setAuthTag(tag);
        dati = testa.subarray(lunghezza);
        testa = Buffer.alloc(0);
        if (dati.length === 0) return;
      }

      controller.enqueue(new Uint8Array(decifratore.update(dati)));
    },
    flush(controller) {
      if (!decifratore) throw new Error('contenuto cifrato troncato: manca l’intestazione');
      controller.enqueue(new Uint8Array(decifratore.final()));
    },
  });
}

export function decifra(blob: Buffer, passphrase: string): Buffer {
  const salt = blob.subarray(0, SALT_LEN);
  const iv = blob.subarray(SALT_LEN, SALT_LEN + IV_LEN);
  const tag = blob.subarray(SALT_LEN + IV_LEN, SALT_LEN + IV_LEN + TAG_LEN);
  const ct = blob.subarray(SALT_LEN + IV_LEN + TAG_LEN);
  const chiave = derivaChiave(passphrase, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', chiave, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
}
