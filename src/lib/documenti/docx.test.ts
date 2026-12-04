import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { generaDocx } from './docx';
import { risolviModello, type ModelloDocumento } from './modello';
import { crc32 } from './zip';

// Un DOCX non si prova guardandolo: si prova aprendo l'archivio e leggendo le
// parti, come fa Word. Qui il lettore è minimo — legge la directory centrale e
// scompatta le voci — ma è sufficiente a dire se il file è un archivio coerente
// e se il testo è finito dove deve.

function apriZip(archivio: Buffer): Map<string, Buffer> {
  const fine = archivio.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  expect(fine).toBeGreaterThan(0);
  const voci = archivio.readUInt16LE(fine + 10);
  let posizione = archivio.readUInt32LE(fine + 16);
  const parti = new Map<string, Buffer>();

  for (let i = 0; i < voci; i++) {
    expect(archivio.readUInt32LE(posizione)).toBe(0x02014b50);
    const metodo = archivio.readUInt16LE(posizione + 10);
    const compresso = archivio.readUInt32LE(posizione + 20);
    const lunghezzaNome = archivio.readUInt16LE(posizione + 28);
    const lunghezzaExtra = archivio.readUInt16LE(posizione + 30);
    const lunghezzaCommento = archivio.readUInt16LE(posizione + 32);
    const locale = archivio.readUInt32LE(posizione + 42);
    const nome = archivio.toString('utf8', posizione + 46, posizione + 46 + lunghezzaNome);

    const nomeLocale = archivio.readUInt16LE(locale + 26);
    const extraLocale = archivio.readUInt16LE(locale + 28);
    const inizioDati = locale + 30 + nomeLocale + extraLocale;
    const dati = archivio.subarray(inizioDati, inizioDati + compresso);
    parti.set(nome, metodo === 8 ? inflateRawSync(dati) : Buffer.from(dati));

    posizione += 46 + lunghezzaNome + lunghezzaExtra + lunghezzaCommento;
  }
  return parti;
}

const modello: ModelloDocumento = {
  titolo: 'Asseverazione del professionista',
  blocchi: [
    { tipo: 'titolo', testo: 'Asseverazione del professionista' },
    { tipo: 'sottotitolo', testo: 'Proposta di composizione negoziata' },
    { tipo: 'paragrafo', testo: 'Il sottoscritto attesta i dati di {{azienda}}.' },
    { tipo: 'elenco', voci: ['veridicità dei dati', 'sostenibilità del piano'] },
    {
      tipo: 'tabella',
      intestazioni: ['Creditore', 'Offerta'],
      righe: [['Banca', '40%']],
      nota: 'Valori dalla proposta depositata.',
    },
    { tipo: 'paragrafo', testo: 'Firma', allineamento: 'destra' },
    { tipo: 'salto' },
    { tipo: 'paragrafo', testo: 'Allegato: ricavi < 100 & costi > 0.' },
  ],
};

const risolto = risolviModello(modello, { azienda: 'Rossi Srl' }).modello;

describe('generazione del DOCX', () => {
  it('il CRC32 è quello standard, non una variante', () => {
    // Vettore di prova noto: se cambia il polinomio, Word rifiuta il file.
    expect(crc32(Buffer.from('123456789', 'ascii'))).toBe(0xcbf43926);
  });

  it('produce un archivio con le parti che Word cerca', () => {
    const parti = apriZip(generaDocx(risolto));
    expect([...parti.keys()].sort()).toEqual(
      [
        '[Content_Types].xml',
        '_rels/.rels',
        'docProps/app.xml',
        'docProps/core.xml',
        'word/_rels/document.xml.rels',
        'word/document.xml',
        'word/styles.xml',
      ].sort()
    );
    const documento = parti.get('word/document.xml')?.toString('utf8') ?? '';
    expect(documento.startsWith('<?xml')).toBe(true);
    expect(documento).toContain('<w:document');
    expect(documento).toContain('</w:body></w:document>');
  });

  it('porta il testo nel documento, con l’escape dell’XML', () => {
    const documento = apriZip(generaDocx(risolto)).get('word/document.xml')?.toString('utf8') ?? '';
    expect(documento).toContain('Rossi Srl');
    expect(documento).toContain('ricavi &lt; 100 &amp; costi &gt; 0.');
    expect(documento).not.toContain('ricavi < 100');
  });

  it('due generazioni identiche danno gli stessi byte', () => {
    const a = generaDocx(risolto);
    const b = generaDocx(risolto);
    expect(a.equals(b)).toBe(true);
  });

  it('la tabella ha una cella per intestazione e per ogni riga', () => {
    const documento = apriZip(generaDocx(risolto)).get('word/document.xml')?.toString('utf8') ?? '';
    const celle = documento.match(/<w:tc>/g) ?? [];
    expect(celle).toHaveLength(4); // 2 intestazioni + 2 celle
    expect(documento).toContain('<w:tblHeader/>');
    expect(documento).toContain('Valori dalla proposta depositata.');
  });

  it('il salto è un’interruzione di pagina, non un paragrafo vuoto', () => {
    const documento = apriZip(generaDocx(risolto)).get('word/document.xml')?.toString('utf8') ?? '';
    expect(documento).toContain('<w:br w:type="page"/>');
  });

  it('i metadati portano titolo e autore, e la data solo se fornita', () => {
    const senzaData = apriZip(generaDocx(risolto, { autore: 'Studio Rossi' }));
    const core = senzaData.get('docProps/core.xml')?.toString('utf8') ?? '';
    expect(core).toContain('<dc:title>Asseverazione del professionista</dc:title>');
    expect(core).toContain('<dc:creator>Studio Rossi</dc:creator>');
    expect(core).not.toContain('dcterms:created');

    const conData = apriZip(generaDocx(risolto, { creatoIl: new Date('2026-12-04T09:30:00Z') }));
    expect(conData.get('docProps/core.xml')?.toString('utf8')).toContain(
      '<dcterms:created xsi:type="dcterms:W3CDTF">2026-12-04T09:30:00Z</dcterms:created>'
    );
  });

  it('un modello vuoto resta un documento valido', () => {
    const parti = apriZip(generaDocx({ titolo: 'Vuoto', blocchi: [] }));
    const documento = parti.get('word/document.xml')?.toString('utf8') ?? '';
    expect(documento).toContain('<w:body>');
    expect(documento).toContain('<w:sectPr>');
  });
});
