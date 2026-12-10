// src/lib/esiti/lettura.ts
//
// L'ESITO DELLA PROCEDURA LETTO NEL DECRETO (0.258.13).
//
// Il decreto dice come è andata: omologata, rigettata, ancora in corso. Qui si
// cerca quella frase nel testo del provvedimento e si propone l'esito CON il
// passo che lo dice. Il passo è la condizione della proposta: se nessuna frase
// afferma l'esito, la funzione non propone nulla (contratto D1). Non si deduce
// l'esito dal nome del file, dal tipo di atto o da una somiglianza.
//
// Logica pura: nessun database, nessuna chiamata all'AI. Il salvataggio è
// sempre una conferma umana, in `src/app/actions/esitoProcedura.ts`.

export type EsitoProcedura = 'OMOLOGATA' | 'RIGETTATA' | 'IN_CORSO' | 'ALTRO';

export const ESITI: EsitoProcedura[] = ['OMOLOGATA', 'RIGETTATA', 'IN_CORSO', 'ALTRO'];

export const ETICHETTA_ESITO: Record<EsitoProcedura, string> = {
  OMOLOGATA: 'Omologata',
  RIGETTATA: 'Rigettata',
  IN_CORSO: 'In corso',
  ALTRO: 'Altro esito',
};

export function esitoValido(valore: unknown): valore is EsitoProcedura {
  return typeof valore === 'string' && (ESITI as string[]).includes(valore);
}

export interface TestoDecreto {
  /** Titolo del documento, come sta nel fascicolo. */
  documento: string;
  testo: string;
}

export interface PropostaEsito {
  esito: EsitoProcedura;
  /** Data del provvedimento, AAAA-MM-GG, se il testo la porta. */
  dataProvvedimento: string | null;
  tribunale: string | null;
  documento: string | null;
  /** La frase da cui si legge l'esito. Senza, non c'è proposta. */
  passo: string;
}

// L'ORDINE CONTA. Un decreto di rigetto parla di «omologazione» richiesta,
// quindi il rigetto si guarda prima; ma il rigetto vale solo quando colpisce il
// ricorso o la domanda: «omologa il piano e rigetta le opposizioni» è
// un'omologazione, e non deve diventare un rigetto. «In corso» viene prima di
// «omologata» perché «non ancora omologata» è una procedura aperta.
const FORME: { esito: EsitoProcedura; pattern: RegExp }[] = [
  {
    esito: 'RIGETTATA',
    pattern:
      /rigett\w*[^.;]{0,80}(?:ricorso|proposta|domanda|istanza|reclamo)|inammissibil\w*|improcedibil\w*|non (?:può|puo) essere omologat/,
  },
  {
    esito: 'IN_CORSO',
    pattern:
      /procedura (?:è |e )?(?:in corso|pendente|aperta)|(?:in corso|pendente) (?:dinanzi|avanti)|non (?:è |e )?ancora (?:omologat|definit|decis)/,
  },
  { esito: 'OMOLOGATA', pattern: /omolog\w*/ },
];

const MESI: Record<string, number> = {
  gennaio: 1,
  febbraio: 2,
  marzo: 3,
  aprile: 4,
  maggio: 5,
  giugno: 6,
  luglio: 7,
  agosto: 8,
  settembre: 9,
  ottobre: 10,
  novembre: 11,
  dicembre: 12,
};

const dataIso = (anno: number, mese: number, giorno: number): string | null => {
  const d = new Date(Date.UTC(anno, mese - 1, giorno));
  if (Number.isNaN(d.getTime())) return null;
  if (d.getUTCMonth() !== mese - 1 || d.getUTCDate() !== giorno) return null;
  const iso = d.toISOString().slice(0, 10);
  return iso ===
    `${String(anno).padStart(4, '0')}-${String(mese).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`
    ? iso
    : null;
};

/** La prima data del testo, scritta all'italiana o come AAAA-MM-GG. */
export function dataDaTesto(testo: string): string | null {
  const iso = testo.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return dataIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const italiana = testo.match(
    /(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})/i
  );
  if (italiana) {
    const mese = MESI[italiana[2].toLowerCase()];
    return dataIso(Number(italiana[3]), mese, Number(italiana[1]));
  }
  return null;
}

const tribunaleDaTesto = (testo: string): string | null => {
  const m = testo.match(/Tribunale di [A-ZÀ-Ù][A-Za-zÀ-ù' .-]{1,40}/);
  return m ? m[0].trim().replace(/[.;,]+$/, '') : null;
};

/** Il testo si spezza in frasi: il passo è la frase, non il documento intero. */
const frasiDi = (testo: string): string[] =>
  testo
    .split(/\n+|\s{3,}|(?<=[.;:])\s+/)
    .map((f) => f.replace(/\s+/g, ' ').trim())
    .filter((f) => f.length >= 20);

/**
 * Propone l'esito dal testo dei documenti. Il primo passaggio che afferma un
 * esito è la proposta; se nessun passaggio lo afferma, la risposta è null.
 */
export function proponiEsito(testi: TestoDecreto[]): PropostaEsito | null {
  for (const documento of testi) {
    for (const frase of frasiDi(documento.testo)) {
      const forma = FORME.find((f) => f.pattern.test(frase));
      if (!forma) continue;
      return {
        esito: forma.esito,
        dataProvvedimento: dataDaTesto(frase) ?? dataDaTesto(documento.documento),
        tribunale: tribunaleDaTesto(frase) ?? tribunaleDaTesto(documento.testo),
        documento: documento.documento.trim() === '' ? null : documento.documento.trim(),
        passo: frase.slice(0, 400),
      };
    }
  }
  return null;
}

/**
 * Normalizza la proposta che arriva dalla lettura del decreto. Senza `passo`
 * non c'è proposta: un esito che nessuna frase afferma non si salva da qui.
 */
export function normalizzaPropostaEsito(grezzo: unknown): PropostaEsito | null {
  if (!grezzo || typeof grezzo !== 'object' || Array.isArray(grezzo)) return null;
  const g = grezzo as Record<string, unknown>;
  if (!esitoValido(g.esito)) return null;
  const passo =
    typeof g.passo === 'string' ? g.passo.replace(/\s+/g, ' ').trim().slice(0, 400) : '';
  if (passo.length < 10) return null;
  const testo = (v: unknown, max: number): string | null =>
    typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, max) : null;
  return {
    esito: g.esito,
    dataProvvedimento:
      typeof g.dataProvvedimento === 'string' ? dataDaTesto(g.dataProvvedimento) : null,
    tribunale: testo(g.tribunale, 120),
    documento: testo(g.documento, 200),
    passo,
  };
}

/**
 * Il prompt della lettura dell'esito. È separato dalla lettura dei crediti:
 * quella non si tocca, questa risponde a una domanda sola.
 */
export function promptEsitoProvvedimento(): string {
  return `Sei davanti al provvedimento con cui il tribunale decide su una procedura di composizione della crisi (omologazione di un accordo, rigetto, procedura ancora aperta). Leggi TUTTI i documenti allegati.

Rispondi con un oggetto JSON valido, senza testo prima o dopo:
{
  "esito": "OMOLOGATA" | "RIGETTATA" | "IN_CORSO" | "ALTRO" | null,
  "dataProvvedimento": "AAAA-MM-GG" | null,
  "tribunale": "il tribunale che ha emesso il provvedimento" | null,
  "documento": "il titolo del documento in cui la frase compare" | null,
  "passo": "la frase breve e testuale da cui hai letto l'esito" | null
}

REGOLE:
- "OMOLOGATA": il provvedimento omologa l'accordo o il piano. Se omologa il piano e rigetta le opposizioni, l'esito è OMOLOGATA.
- "RIGETTATA": il provvedimento rigetta il ricorso, la domanda o la proposta, oppure la dichiara non accoglibile o improcedibile.
- "IN_CORSO": il provvedimento non decide ancora, o il testo dice che la procedura è pendente.
- "passo" è obbligatorio: se nel testo non c'è una frase che afferma l'esito, valore null per esito e passo. Non dedurre l'esito dal nome del file, dal tipo di atto o da una somiglianza.
- Non aggiungere valutazioni, articoli o rimedi.`;
}
