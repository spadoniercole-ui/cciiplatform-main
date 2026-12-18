// Lo scaricamento dei PDF del fascicolo, in un posto solo (0.258.14).
//
// La lettura del decreto (istruttoriaGiudice.ts) e `Proponi dal decreto`
// (esitoProcedura.ts) avevano due copie degli stessi controlli: 20MB per
// file, PDF valido, otto file al massimo. Qui la copia è una sola.
// Non lancia: i file letti e gli errori tornano in due elenchi, e chi
// chiama decide cosa farne.

import { get } from '@/lib/blobStore';

export const NUMERO_MASSIMO_FILE = 8;

const DIMENSIONE_MASSIMA_FILE = 20 * 1024 * 1024;

export type PdfLetto = { nome: string; base64: string };

export type DocumentoDaScaricare = { nome: string; url: string };

function isPdfValido(base64: string): boolean {
  try {
    return Buffer.from(base64.slice(0, 20), 'base64').toString('latin1').startsWith('%PDF-');
  } catch {
    return false;
  }
}

/**
 * Scarica i PDF del fascicolo, uno alla volta. Un file che non si scarica,
 * che supera i 20MB o che non è un PDF finisce in `errori`; gli altri in
 * `letti`.
 */
export async function scaricaDocumentiPdf(documenti: DocumentoDaScaricare[]): Promise<{
  letti: PdfLetto[];
  errori: string[];
}> {
  const letti: PdfLetto[] = [];
  const errori: string[] = [];
  for (const doc of documenti) {
    const risultato = await get(doc.url, { access: 'private' }).catch(() => null);
    if (!risultato || risultato.statusCode !== 200) {
      errori.push(`Impossibile scaricare «${doc.nome}» dallo storage.`);
      continue;
    }
    const buffer = Buffer.from(await new Response(risultato.stream).arrayBuffer());
    if (buffer.length > DIMENSIONE_MASSIMA_FILE) {
      errori.push(`«${doc.nome}» supera i 20MB consentiti per file.`);
      continue;
    }
    const base64 = buffer.toString('base64');
    if (!isPdfValido(base64)) {
      errori.push(`«${doc.nome}» non è un PDF valido — solo file PDF sono ammessi.`);
      continue;
    }
    letti.push({ nome: doc.nome, base64 });
  }
  return { letti, errori };
}
