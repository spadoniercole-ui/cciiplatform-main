// DAL TESTO AL MODELLO (0.258.0).
//
// La relazione e i documenti di corredo nascono come testo semplice: titoli con
// `#`, paragrafi, elenchi con `-`, tabelle con `|`. Il DOCX invece vuole blocchi
// tipizzati (`modello.ts`). Qui avviene la conversione, e la regola è una sola:
// **nessuna riga del testo sparisce**. Una riga che non è tabella resta un
// paragrafo, anche quando comincia con `|`; una tabella con una riga di celle
// diverse si chiude lì e la riga resta testo.
//
// Il primo `#` è il titolo del documento, non un blocco: altrimenti il titolo
// comparirebbe due volte, una nei metadati e una nel corpo. Gli altri `#`
// diventano titoli di sezione e i `##` sottotitoli.
//
// Logica pura, con i suoi test.

import type { BloccoDocumento, ModelloDocumento } from './modello';

export interface OpzioniDaTesto {
  /** Titolo del documento quando il testo non ne dichiara uno con `#`. */
  titolo?: string;
}

const TITOLO = /^#\s+(.+)$/;
const SOTTOTITOLO = /^#{2,}\s+(.+)$/;
const VOCE_ELENCO = /^\s*[-*]\s+(.+)$/;
const SEPARATORE_TABELLA = /^:?-{3,}:?$/;

/** Le celle di una riga di tabella, oppure `null` se la riga non lo è. */
function celle(riga: string): string[] | null {
  const testo = riga.trim();
  if (!testo.startsWith('|') || !testo.endsWith('|')) return null;
  const interno = testo.slice(1, -1);
  if (!interno.includes('|')) return null;
  return interno.split('|').map((cella) => cella.trim());
}

/** La riga `|---|---|` che in Markdown separa le intestazioni dalle righe. */
function eSeparatore(celleRiga: string[]): boolean {
  return celleRiga.length > 0 && celleRiga.every((cella) => SEPARATORE_TABELLA.test(cella));
}

/**
 * Converte un testo in un modello. Non solleva mai eccezioni: un testo storto
 * produce un documento con meno struttura, non un errore che ferma il download.
 */
export function daTesto(testo: string, opzioni: OpzioniDaTesto = {}): ModelloDocumento {
  const righe = testo.replace(/\r\n?/g, '\n').split('\n');

  let indice = 0;
  while (indice < righe.length && righe[indice].trim() === '') indice += 1;

  let titolo = opzioni.titolo?.trim() ?? '';
  const primoTitolo = righe[indice]?.match(TITOLO);
  if (primoTitolo) {
    titolo = primoTitolo[1].trim();
    indice += 1;
  }

  const blocchi: BloccoDocumento[] = [];
  let paragrafo: string[] = [];

  const chiudiParagrafo = () => {
    if (paragrafo.length === 0) return;
    blocchi.push({ tipo: 'paragrafo', testo: paragrafo.join('\n') });
    paragrafo = [];
  };

  while (indice < righe.length) {
    const riga = righe[indice];

    // Le righe vuote chiudono il blocco: più righe vuote di fila restano un
    // blocco solo, perché non producono nulla.
    if (riga.trim() === '') {
      chiudiParagrafo();
      indice += 1;
      continue;
    }

    const sottotitolo = riga.match(SOTTOTITOLO);
    if (sottotitolo) {
      chiudiParagrafo();
      blocchi.push({ tipo: 'sottotitolo', testo: sottotitolo[1].trim() });
      indice += 1;
      continue;
    }

    const titoloInterno = riga.match(TITOLO);
    if (titoloInterno) {
      chiudiParagrafo();
      blocchi.push({ tipo: 'titolo', testo: titoloInterno[1].trim() });
      indice += 1;
      continue;
    }

    const voce = riga.match(VOCE_ELENCO);
    if (voce) {
      chiudiParagrafo();
      const voci: string[] = [];
      while (indice < righe.length) {
        const trovata = righe[indice].match(VOCE_ELENCO);
        if (!trovata) break;
        voci.push(trovata[1].trim());
        indice += 1;
      }
      blocchi.push({ tipo: 'elenco', voci });
      continue;
    }

    const intestazioni = celle(riga);
    if (intestazioni && intestazioni.length >= 2) {
      chiudiParagrafo();
      const righeTabella: string[][] = [];
      let posizione = indice + 1;
      while (posizione < righe.length) {
        const altre = celle(righe[posizione]);
        if (!altre) break;
        if (eSeparatore(altre)) {
          posizione += 1;
          continue;
        }
        // Una riga con un numero di celle diverso non entra nella tabella (il
        // modello la rifiuterebbe): si chiude qui e resta un paragrafo.
        if (altre.length !== intestazioni.length) break;
        righeTabella.push(altre);
        posizione += 1;
      }
      if (righeTabella.length > 0) {
        blocchi.push({ tipo: 'tabella', intestazioni, righe: righeTabella });
        indice = posizione;
        continue;
      }
      // Solo l'intestazione: non è una tabella, è una riga di testo.
      paragrafo.push(riga.trim());
      indice += 1;
      continue;
    }

    paragrafo.push(riga.trim());
    indice += 1;
  }

  chiudiParagrafo();

  return { titolo, blocchi };
}
