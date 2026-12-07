// LO SCRITTORE ZIP (0.257.20).
//
// Il DOCX è un archivio ZIP di parti XML. Il progetto non ha una libreria ZIP
// e non ne aggiunge una per poche centinaia di byte di intestazioni: qui
// bastano il deflate grezzo di `node:zlib` e il CRC32.
//
// L'archivio è DETERMINISTICO: i nomi sono scritti in UTF-8 e la data di
// ciascuna voce è fissa (1980-01-01, la più antica rappresentabile), salvo che
// chi chiama dia una data. Due generazioni dello stesso contenuto danno gli
// stessi byte, così l'impronta del file si può verificare — ed è la ragione
// per cui non si usa l'ora corrente come data predefinita.

import { deflateRawSync } from 'node:zlib';

export interface VoceZip {
  /** Percorso dentro l'archivio, con `/` come separatore. */
  nome: string;
  contenuto: string | Uint8Array;
}

const FIRMA_LOCALE = 0x04034b50;
const FIRMA_CENTRALE = 0x02014b50;
const FIRMA_FINE = 0x06054b50;
const METODO_SALVATO = 0;
const METODO_DEFLATE = 8;
const FLAG_UTF8 = 0x0800;

let tabellaCrc: Uint32Array | null = null;

function tabella(): Uint32Array {
  if (tabellaCrc) return tabellaCrc;
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  tabellaCrc = t;
  return t;
}

/** CRC32 come lo vuole lo ZIP (polinomio 0xEDB88320, valore finale invertito). */
export function crc32(dati: Uint8Array): number {
  const t = tabella();
  let c = 0xffffffff;
  for (let i = 0; i < dati.length; i++) c = t[(c ^ dati[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

interface OraDos {
  ora: number;
  data: number;
}

function oraDos(data: Date | undefined): OraDos {
  if (!data) return { ora: 0, data: (1 << 5) | 1 }; // 1980-01-01 00:00:00
  const anno = Math.max(1980, data.getFullYear());
  return {
    ora: (data.getHours() << 11) | (data.getMinutes() << 5) | Math.floor(data.getSeconds() / 2),
    data: ((anno - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate(),
  };
}

/**
 * Scrive le voci in un archivio ZIP. Ogni voce è compressa in deflate quando
 * conviene, altrimenti salvata: un XML piccolo spesso non guadagna nulla, e
 * uno salvato è più leggibile aprendo l'archivio per verificarlo.
 */
export function creaZip(voci: VoceZip[], data?: Date): Buffer {
  const quando = oraDos(data);
  const locali: Buffer[] = [];
  const centrali: Buffer[] = [];
  let offset = 0;

  for (const voce of voci) {
    const nome = Buffer.from(voce.nome, 'utf8');
    const grezzo =
      typeof voce.contenuto === 'string'
        ? Buffer.from(voce.contenuto, 'utf8')
        : Buffer.from(voce.contenuto);
    const compresso = deflateRawSync(grezzo, { level: 9 });
    const usaDeflate = compresso.length < grezzo.length;
    const dati = usaDeflate ? compresso : grezzo;
    const metodo = usaDeflate ? METODO_DEFLATE : METODO_SALVATO;
    const crc = crc32(grezzo);

    const locale = Buffer.alloc(30);
    locale.writeUInt32LE(FIRMA_LOCALE, 0);
    locale.writeUInt16LE(20, 4); // versione necessaria
    locale.writeUInt16LE(FLAG_UTF8, 6);
    locale.writeUInt16LE(metodo, 8);
    locale.writeUInt16LE(quando.ora, 10);
    locale.writeUInt16LE(quando.data, 12);
    locale.writeUInt32LE(crc, 14);
    locale.writeUInt32LE(dati.length, 18);
    locale.writeUInt32LE(grezzo.length, 22);
    locale.writeUInt16LE(nome.length, 26);
    locale.writeUInt16LE(0, 28); // nessun campo aggiuntivo
    locali.push(locale, nome, dati);

    const centrale = Buffer.alloc(46);
    centrale.writeUInt32LE(FIRMA_CENTRALE, 0);
    centrale.writeUInt16LE(20, 4); // versione che ha creato la voce
    centrale.writeUInt16LE(20, 6);
    centrale.writeUInt16LE(FLAG_UTF8, 8);
    centrale.writeUInt16LE(metodo, 10);
    centrale.writeUInt16LE(quando.ora, 12);
    centrale.writeUInt16LE(quando.data, 14);
    centrale.writeUInt32LE(crc, 16);
    centrale.writeUInt32LE(dati.length, 20);
    centrale.writeUInt32LE(grezzo.length, 24);
    centrale.writeUInt16LE(nome.length, 28);
    centrale.writeUInt16LE(0, 30); // extra
    centrale.writeUInt16LE(0, 32); // commento
    centrale.writeUInt16LE(0, 34); // disco
    centrale.writeUInt16LE(0, 36); // attributi interni
    centrale.writeUInt32LE(0, 38); // attributi esterni
    centrale.writeUInt32LE(offset, 42);
    centrali.push(centrale, nome);

    offset += locale.length + nome.length + dati.length;
  }

  const corpo = Buffer.concat(locali);
  const elenco = Buffer.concat(centrali);
  const fine = Buffer.alloc(22);
  fine.writeUInt32LE(FIRMA_FINE, 0);
  fine.writeUInt16LE(0, 4);
  fine.writeUInt16LE(0, 6);
  fine.writeUInt16LE(voci.length, 8);
  fine.writeUInt16LE(voci.length, 10);
  fine.writeUInt32LE(elenco.length, 12);
  fine.writeUInt32LE(corpo.length, 16);
  fine.writeUInt16LE(0, 20);

  return Buffer.concat([corpo, elenco, fine]);
}
