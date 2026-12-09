// IL DOCX DEL CORREDO CON IL MODELLO DELLO SPAZIO (0.258.10).
//
// La regola del punto 2 si prova sul percorso vero del download: con un
// modello predefinito il file ha quella forma e il testo dell'AI non entra;
// senza modello il file è quello di prima. Il DOCX si apre come un archivio e
// si legge `word/document.xml`, come fa Word.

import { inflateRawSync } from 'node:zlib';
import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pglite = await PGlite.create();

vi.mock('@/lib/db', () => ({
  pool: { query: (testo: string, parametri?: unknown[]) => pglite.query(testo, parametri) },
}));
vi.mock('@/lib/autorizzazione', () => ({
  richiediAccessoScenario: async () => ({}),
}));
vi.mock('@/app/actions/scenari', () => ({
  ottieniScenarioPerId: async () => ({
    success: true,
    scenario: { id: 1, aziendaId: 1, tipoProposta: 'REDIGENTE' },
  }),
}));
vi.mock('@/app/actions/aziende', () => ({
  ottieniAziendaPerId: async () => ({ success: true, azienda: { ragioneSociale: 'Rossi Srl' } }),
}));
vi.mock('@/app/actions/quadraturaRiparto', () => ({
  ottieniQuadraturaRipartoAction: async () => ({ success: false }),
}));

const SCHEMA = 'tenant_docx_modello_prova';

const { scaricaCorredoDocx } = await import('./documentiDocx');
const {
  assicuraTabellaDocumentiCorredo,
  assicuraTabellaModelliDocumento,
  dimenticaTabelleGarantite,
} = await import('@/db/provision');

/** Il testo di `word/document.xml`, letto dall'archivio come fa Word. */
function testoDelDocx(base64: string): string {
  const archivio = Buffer.from(base64, 'base64');
  const fine = archivio.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const voci = archivio.readUInt16LE(fine + 10);
  let posizione = archivio.readUInt32LE(fine + 16);

  for (let i = 0; i < voci; i++) {
    const metodo = archivio.readUInt16LE(posizione + 10);
    const compresso = archivio.readUInt32LE(posizione + 20);
    const lunghezzaNome = archivio.readUInt16LE(posizione + 28);
    const lunghezzaExtra = archivio.readUInt16LE(posizione + 30);
    const lunghezzaCommento = archivio.readUInt16LE(posizione + 32);
    const locale = archivio.readUInt32LE(posizione + 42);
    const nome = archivio.toString('utf8', posizione + 46, posizione + 46 + lunghezzaNome);

    if (nome === 'word/document.xml') {
      const nomeLocale = archivio.readUInt16LE(locale + 26);
      const extraLocale = archivio.readUInt16LE(locale + 28);
      const inizioDati = locale + 30 + nomeLocale + extraLocale;
      const dati = archivio.subarray(inizioDati, inizioDati + compresso);
      return (metodo === 8 ? inflateRawSync(dati) : Buffer.from(dati)).toString('utf8');
    }
    posizione += 46 + lunghezzaNome + lunghezzaExtra + lunghezzaCommento;
  }
  throw new Error('word/document.xml non trovato');
}

const TESTO_AI =
  '# Asseverazione\n\nTesto scritto dall AI, che il modello dello spazio sostituisce.';

beforeEach(async () => {
  dimenticaTabelleGarantite();
  await pglite.exec(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA};`);
  // `documenti_corredo` ha una FK su `scenari`: qui basta la tabella, perché lo
  // scenario arriva dal modulo sostituito.
  await pglite.exec(
    `CREATE TABLE "${SCHEMA}".scenari (id SERIAL PRIMARY KEY); INSERT INTO "${SCHEMA}".scenari (id) VALUES (1);`
  );
  await assicuraTabellaDocumentiCorredo(SCHEMA);
  await assicuraTabellaModelliDocumento(SCHEMA);
  await pglite.query(
    `INSERT INTO "${SCHEMA}".documenti_corredo (scenario_id, tipo, testo, generato_il, aggiornato_il)
     VALUES (1, 'ASSEVERAZIONE', $1, now(), now())`,
    [TESTO_AI]
  );
});

describe('scaricaCorredoDocx e il modello dello spazio', () => {
  it('senza modello predefinito resta il testo dell’AI', async () => {
    const esito = await scaricaCorredoDocx(SCHEMA, 1, 'ASSEVERAZIONE');
    expect(esito.success).toBe(true);
    const xml = testoDelDocx(esito.base64 as string);
    expect(xml).toContain('Testo scritto dall AI');
  });

  it('con un modello predefinito il DOCX ha quella forma e il testo dell’AI non entra', async () => {
    await pglite.query(
      `INSERT INTO "${SCHEMA}".modelli_documento (tipo, nome, contenuto, predefinito)
       VALUES ('ASSEVERAZIONE', 'Studio Rossi', $1, true)`,
      [
        JSON.stringify({
          titolo: 'Asseverazione dello studio',
          blocchi: [
            { tipo: 'paragrafo', testo: 'MODELLOSPAZIO per {{azienda}}' },
            { tipo: 'paragrafo', testo: 'Esperto: {{esperto}}' },
          ],
        }),
      ]
    );

    const esito = await scaricaCorredoDocx(SCHEMA, 1, 'ASSEVERAZIONE');
    expect(esito.success).toBe(true);
    const xml = testoDelDocx(esito.base64 as string);
    expect(xml).toContain('MODELLOSPAZIO per Rossi Srl');
    expect(xml).toContain('[esperto]'); // variabile senza valore: resta visibile
    expect(xml).not.toContain('Testo scritto dall AI');
  });

  it('con il solo modello il download riesce anche senza documento generato', async () => {
    await pglite.exec(`DELETE FROM "${SCHEMA}".documenti_corredo`);
    await pglite.query(
      `INSERT INTO "${SCHEMA}".modelli_documento (tipo, nome, contenuto, predefinito)
       VALUES ('ASSEVERAZIONE', 'Studio Rossi', $1, true)`,
      [
        JSON.stringify({
          titolo: 'Asseverazione dello studio',
          blocchi: [{ tipo: 'paragrafo', testo: 'SOLOMODELLO per {{azienda}}' }],
        }),
      ]
    );

    const esito = await scaricaCorredoDocx(SCHEMA, 1, 'ASSEVERAZIONE');
    expect(esito.success).toBe(true);
    expect(testoDelDocx(esito.base64 as string)).toContain('SOLOMODELLO per Rossi Srl');
  });

  it('senza modello e senza documento generato il download resta fermato', async () => {
    await pglite.exec(`DELETE FROM "${SCHEMA}".documenti_corredo`);

    const esito = await scaricaCorredoDocx(SCHEMA, 1, 'ASSEVERAZIONE');
    expect(esito.success).toBe(false);
    expect(esito.error).toContain('non è ancora stato generato');
  });

  it('un modello illeggibile non ferma il download: si torna al testo dell’AI', async () => {
    await pglite.query(
      `INSERT INTO "${SCHEMA}".modelli_documento (tipo, nome, contenuto, predefinito)
       VALUES ('ASSEVERAZIONE', 'Storto', $1, true)`,
      [JSON.stringify({ titolo: 'Senza blocchi', blocchi: [] })]
    );

    const esito = await scaricaCorredoDocx(SCHEMA, 1, 'ASSEVERAZIONE');
    expect(esito.success).toBe(true);
    expect(testoDelDocx(esito.base64 as string)).toContain('Testo scritto dall AI');
  });
});
