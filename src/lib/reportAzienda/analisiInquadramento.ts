// src/lib/reportAzienda/analisiInquadramento.ts
//
// L'ALLEGATO «ANALISI DI INQUADRAMENTO», PULITO PER LA STAMPA.
//
// La relazione dello screening arriva con marcatori Markdown, con la nota
// interna del revisore e con un segnaposto. La pratica in esame e un
// concordato preventivo: la composizione negoziata e l'art. 25-novies non
// c'entrano. Qui si toglie tutto questo solo dal testo stampato: il dato
// salvato resta com'e. Modulo puro: niente database, niente rete.

const RIGA_SEPARATORE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const RIGA_TITOLO = /^\s{0,3}#{1,6}\s+/;
const NOTA_REVISIONE = /\[Revisione automatica:[^\]]*\]/gi;
const SEGNAPOSTO_FONTE = /\s*\[fonte da inserire nel registro\]/gi;
const ART_25_NOVIES =
  /\s*,?\s*(?:di cui\s+)?all['’]art\.?\s*25-novies(?:\s+CCII)?|\s*\(\s*art\.?\s*25-novies(?:\s+CCII)?\s*\)|,?\s*\bart\.?\s*25-novies(?:\s+CCII)?/gi;
const COMPOSIZIONE_NEGOZIATA = /composizione negoziata/gi;

function concordatoPreventivo(trovato: string): string {
  return trovato[0] === trovato[0].toUpperCase()
    ? 'Concordato preventivo'
    : 'concordato preventivo';
}

/** Toglie marcatori, note interne e segnaposto; corregge la procedura. */
export function pulisciAnalisiInquadramento(analisi: string | null): string | null {
  if (!analisi) return analisi;
  return analisi
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((riga) => !RIGA_SEPARATORE.test(riga))
    .map((riga) => riga.replace(RIGA_TITOLO, ''))
    .join('\n')
    .replace(NOTA_REVISIONE, '')
    .replace(SEGNAPOSTO_FONTE, '')
    .replace(ART_25_NOVIES, '')
    .replace(COMPOSIZIONE_NEGOZIATA, concordatoPreventivo)
    .split('\n')
    .map((riga) => riga.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/[ \t]+([.,;:])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
