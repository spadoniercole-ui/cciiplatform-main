// IL MODELLO DEL DOCUMENTO (0.257.20).
//
// Un documento non è un testo con i buchi: è una sequenza di blocchi con un
// tipo — titolo, paragrafo, elenco, tabella — e le variabili sono segnaposto
// dichiarati nel testo. Così lo stesso modello produce il DOCX e, se serve,
// una versione leggibile, senza due copie del documento che divergono.
//
// LA REGOLA SUI BUCHI. Un valore assente NON si riempie e NON sparisce: resta
// visibile come `[chiave]` e viene restituito in `mancanti`, perché chi firma
// deve vedere che quel dato non c'è. Vuoto e assente sono la stessa cosa: una
// stringa di soli spazi è un buco travestito.
//
// I valori sono inseriti come sono: qui non si fa escape (il testo è testo,
// non XML) e non si compone valuta o data. Chi chiama decide il formato delle
// cifre che contano — euro, date, percentuali; un numero passato qui è un
// conteggio e viene scritto all'italiana.
//
// Logica pura, con i suoi test.

export type Allineamento = 'sinistra' | 'centro' | 'destra';

export type BloccoDocumento =
  | { tipo: 'titolo'; testo: string }
  | { tipo: 'sottotitolo'; testo: string }
  | { tipo: 'paragrafo'; testo: string; allineamento?: Allineamento }
  | { tipo: 'elenco'; voci: string[] }
  | { tipo: 'tabella'; intestazioni: string[]; righe: string[][]; nota?: string }
  | { tipo: 'salto' };

export interface ModelloDocumento {
  titolo: string;
  blocchi: BloccoDocumento[];
}

/** I valori delle variabili: stringhe già formattate, oppure numeri (conteggi). */
export type ValoriModello = Record<string, string | number | null | undefined>;

export interface EsitoModello {
  modello: ModelloDocumento;
  /** Le variabili senza valore, nell'ordine in cui compaiono, senza duplicati. */
  mancanti: string[];
}

/** Un modello incoerente è un errore di chi lo scrive, non un caso da gestire. */
export class ErroreModello extends Error {}

const SEGNAPOSTO = /\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g;

// I numeri si scrivono qui e non con `toLocaleString`: la formattazione
// italiana dipende dai dati ICU del runtime (in un ambiente ridotto
// `1234,5` esce senza il separatore delle migliaia), e un documento non può
// cambiare a seconda di dove gira. Due decimali al massimo, zeri finali via.
function formattaNumero(n: number): string {
  const arrotondato = Math.round(n * 100) / 100;
  const [intero, decimali] = Math.abs(arrotondato).toFixed(2).split('.');
  const gruppo = intero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const coda = decimali.replace(/0+$/, '');
  return `${arrotondato < 0 ? '-' : ''}${gruppo}${coda ? `,${coda}` : ''}`;
}

function risolviTesto(testo: string, valori: ValoriModello, mancanti: string[]): string {
  // Un'espressione nuova per chiamata: `lastIndex` non si porta dietro stato.
  const segnaposto = new RegExp(SEGNAPOSTO.source, 'g');
  return testo.replace(segnaposto, (_intero, chiave: string) => {
    const valore = valori[chiave];
    if (typeof valore === 'number') {
      if (!Number.isFinite(valore)) {
        mancanti.push(chiave);
        return `[${chiave}]`;
      }
      return formattaNumero(valore);
    }
    if (typeof valore !== 'string' || valore.trim() === '') {
      mancanti.push(chiave);
      return `[${chiave}]`;
    }
    return valore;
  });
}

function testiDelBlocco(blocco: BloccoDocumento): string[] {
  switch (blocco.tipo) {
    case 'titolo':
    case 'sottotitolo':
      return [blocco.testo];
    case 'paragrafo':
      return [blocco.testo];
    case 'elenco':
      return blocco.voci;
    case 'tabella':
      return [...blocco.intestazioni, ...blocco.righe.flat(), blocco.nota ?? ''];
    case 'salto':
      return [];
  }
}

/**
 * Le variabili che il modello richiede, nell'ordine in cui compaiono.
 * Serve a chi compila il documento per sapere che cosa deve fornire, e ai test
 * per accorgersi se un segnaposto sparisce dal modello.
 */
export function variabiliDelModello(modello: ModelloDocumento): string[] {
  const viste = new Set<string>();
  const ordine: string[] = [];
  for (const blocco of modello.blocchi) {
    for (const testo of testiDelBlocco(blocco)) {
      const segnaposto = new RegExp(SEGNAPOSTO.source, 'g');
      for (const trovato of testo.matchAll(segnaposto)) {
        const chiave = trovato[1];
        if (!viste.has(chiave)) {
          viste.add(chiave);
          ordine.push(chiave);
        }
      }
    }
  }
  return ordine;
}

function validaTabella(
  blocco: Extract<BloccoDocumento, { tipo: 'tabella' }>,
  indice: number
): void {
  if (blocco.intestazioni.length === 0) {
    throw new ErroreModello(`Blocco ${indice}: la tabella non ha intestazioni.`);
  }
  blocco.righe.forEach((riga, r) => {
    if (riga.length !== blocco.intestazioni.length) {
      throw new ErroreModello(
        `Blocco ${indice}, riga ${r + 1}: ${riga.length} celle per ${blocco.intestazioni.length} intestazioni.`
      );
    }
  });
}

/**
 * Sostituisce i valori e restituisce il modello pronto, con le variabili
 * rimaste scoperte. Una tabella con un numero di celle diverso dalle
 * intestazioni è un errore di composizione: si ferma qui, con l'indice.
 */
export function risolviModello(
  modello: ModelloDocumento,
  valori: ValoriModello = {}
): EsitoModello {
  const mancanti: string[] = [];

  const blocchi = modello.blocchi.map((blocco, indice): BloccoDocumento => {
    switch (blocco.tipo) {
      case 'titolo':
        return { tipo: 'titolo', testo: risolviTesto(blocco.testo, valori, mancanti) };
      case 'sottotitolo':
        return { tipo: 'sottotitolo', testo: risolviTesto(blocco.testo, valori, mancanti) };
      case 'paragrafo':
        return {
          tipo: 'paragrafo',
          testo: risolviTesto(blocco.testo, valori, mancanti),
          ...(blocco.allineamento ? { allineamento: blocco.allineamento } : {}),
        };
      case 'elenco':
        return {
          tipo: 'elenco',
          voci: blocco.voci.map((voce) => risolviTesto(voce, valori, mancanti)),
        };
      case 'tabella':
        validaTabella(blocco, indice);
        return {
          tipo: 'tabella',
          intestazioni: blocco.intestazioni.map((cella) => risolviTesto(cella, valori, mancanti)),
          righe: blocco.righe.map((riga) =>
            riga.map((cella) => risolviTesto(cella, valori, mancanti))
          ),
          ...(blocco.nota !== undefined
            ? { nota: risolviTesto(blocco.nota, valori, mancanti) }
            : {}),
        };
      case 'salto':
        return { tipo: 'salto' };
    }
  });

  return {
    modello: {
      titolo: risolviTesto(modello.titolo, valori, mancanti),
      blocchi,
    },
    mancanti: [...new Set(mancanti)],
  };
}
