// src/lib/reportAzienda/sintesi.ts
//
// LE CONCLUSIONI DEL REPORT — poche righe, una per fatto.
//
// Il report vecchio era una montagna di prosa. La pagina «Verifica azienda»
// dice tutto in schede; le Conclusioni devono dire in cinque righe che cosa
// resta a chi legge: esito, numeri, lacune, scenari.
//
// L'AI riscrive in sintesi i testi gia prodotti (relazione, supporto
// decisionale, decisione finale) e riceve i numeri dalla fotografia: non li
// inventa. Senza chiave AI, o se la risposta non arriva, resta il modello
// fisso composto dai dati. Modulo puro: niente database, niente rete.

import { formattaEuro } from '@/lib/formato/numeri';

export interface TestoSezioneSintesi {
  id: string;
  titolo: string;
  testo: string;
}

export interface FonteSintesi {
  ragioneSociale: string;
  testi: TestoSezioneSintesi[];
  numeri: string[];
}

export const LIMITE_TESTO_SINTESI = 14000;

/** Il prompt delle Conclusioni: etichette fisse, numeri certificati, niente prosa. */
export function componiPromptSintesi(fonte: FonteSintesi): string {
  const testi = fonte.testi
    .map((t) => `## ${t.titolo}\n${t.testo}`)
    .join('\n\n')
    .slice(0, LIMITE_TESTO_SINTESI);
  const numeri =
    fonte.numeri.length > 0
      ? fonte.numeri.map((n) => `- ${n}`).join('\n')
      : '- nessun numero disponibile';
  return `Sei un assistente che scrive la sezione «Conclusioni» del report di verifica di un'azienda per un ente creditore.

Regole vincolanti:
- Scrivi SOLO quanto i testi e i numeri qui sotto dicono. Non aggiungere numeri, importi o percentuali che non compaiono qui.
- Rispondi con 4-6 righe, ognuna in questa forma esatta: ETICHETTA — frase.
- Usa queste etichette, in quest'ordine e senza ripeterle: ESITO, NUMERI, CHECK LIST, COSA MANCA, SCENARI, PROSSIMI PASSI. Salta una riga solo se non hai nulla da scrivere per quella etichetta.
- Nella riga CHECK LIST leggi la check list dei prodotti: qualificazione, risposte positive e negative, quota di prodotti e percentuale di risposte negative per direttrice. Indica la direttrice più critica e spiega che cosa dicono dell’operato dell’azienda, senza aggiungere numeri e senza giudizi legali. Se la check list è incompleta o assente, dillo.
- Ogni frase: massimo 30 parole, italiano, verbo attivo, una sola idea.
- Niente introduzioni, niente titolo, niente elenchi puntati, niente grassetto, niente markdown.
- Non scrivere «si deve» e non dare giudizi legali: la decisione resta all'ente.

NUMERI CERTIFICATI
${numeri}

TESTI DEL REPORT
${testi || '(nessun testo disponibile)'}`;
}

/** Toglie marcatori e righe vuote dalla risposta del modello. */
export function pulisciSintesi(raw: string): string {
  return raw
    .replace(/```[a-z]*|```/g, '')
    .split('\n')
    .map((r) => r.replace(/^\s*[-*•]\s*/, '').trim())
    .filter((r) => r.length > 0)
    .slice(0, 8)
    .join('\n');
}

export interface DatiSintesiDeterministica {
  amministrativa: { etichetta: string; esito: string; debitoTotale: number | null } | null;
  complessiva: { sintesi: string; lacune: string[] } | null;
  scenari: {
    nome: string;
    calcolabile: boolean;
    recupero: number | null;
    perdita: number | null;
  }[];
  checklist?: {
    etichetta: string;
    risposte: number;
    totale: number;
    positive: number;
    negative: number;
    mancanti: number;
  } | null;
  avvertenze: string[];
}

const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';

/** Il modello fisso: si usa all'apertura e quando l'AI non risponde. */
export function sintesiDeterministica(dati: DatiSintesiDeterministica): string {
  const righe: string[] = [];
  if (dati.amministrativa) {
    righe.push(
      `ESITO — Verifica amministrativa: ${dati.amministrativa.etichetta}. Credito vantato: ${euro(dati.amministrativa.debitoTotale)}.`
    );
  }
  if (dati.complessiva?.sintesi) righe.push(`NUMERI — ${dati.complessiva.sintesi}`);
  if (dati.checklist && dati.checklist.totale > 0) {
    const c = dati.checklist;
    righe.push(
      `CHECK LIST — Check list dei prodotti: ${c.etichetta}. ${c.risposte}/${c.totale} risposte, ${c.positive} positive e ${c.negative} negative${c.mancanti > 0 ? `; ${c.mancanti} senza risposta` : ''}.`
    );
  }

  for (const s of dati.scenari) {
    const nome = s.nome.toLowerCase();
    if (!nome.includes('liquidazione') && !nome.includes('cram')) continue;
    righe.push(
      s.calcolabile
        ? `SCENARI — ${s.nome}: recupero ${euro(s.recupero)}, perdita ${euro(s.perdita)}.`
        : `SCENARI — ${s.nome}: non calcolabile con i parametri configurati.`
    );
  }
  const lacune = [...new Set(dati.complessiva?.lacune ?? [])].filter((l) => l.trim().length > 0);
  if (lacune.length > 0) righe.push(`COSA MANCA — ${lacune.join('; ')}.`);
  if (dati.avvertenze.length > 0) righe.push(`PROSSIMI PASSI — ${dati.avvertenze[0]}`);
  return righe.length > 0
    ? righe.join('\n')
    : 'ESITO — Dati insufficienti per comporre le conclusioni: completa le verifiche e riprova.';
}
