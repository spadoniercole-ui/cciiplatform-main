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
  return `Sei un assistente che scrive la sezione «Conclusioni» del report di verifica di un’azienda per un ente creditore.

Regole vincolanti:
- Scrivi SOLO quanto i testi e i numeri qui sotto dicono. Non aggiungere numeri, importi o percentuali che non compaiono qui.
- Rispondi con 4-6 righe, ognuna in questa forma esatta: ETICHETTA — frase.
- Usa queste etichette, in quest’ordine e senza ripeterle: ESITO, NUMERI, CHECK LIST, COSA MANCA, SCENARI, PROSSIMI PASSI. Salta una riga solo se non hai nulla da scrivere per quella etichetta.
- Chiama il credito «credito vantato» o «credito certificato»: non scrivere «credito accertato» o «debito accertato».
- Chiama il 2025 e il 2026 «annualità calcolate»; non presentarle come bilanci depositati o previsioni.
- Il credito e il deficit di cassa sono importi distinti: non sommarli. Non usare «fabbisogno», «scoperto di cassa» né «servono … in tutto».
- Non scrivere «criticità accertate», «gravi», «non gravi» o giudizi di gravità.
- Per la liquidazione e il cram down di’ che sono stime sulle percentuali dell’ente e che la perdita è sul credito intero. Non dire che l’accordo recupera il credito.
- Nella riga CHECK LIST riporta i numeri certi: qualificazione, risposte/totale, risposte lette come positive e negative secondo la polarità del prodotto, percentuale di risposte negative, direttrice con la quota più alta di risposte negative. Non presentare la lettura come un giudizio.
- Se la check list è incompleta o assente, dillo.
- Ogni frase: massimo 30 parole, italiano, verbo attivo, una sola idea.
- Niente introduzioni, niente titolo, niente elenchi puntati, niente grassetto, niente markdown.
- Non scrivere «si deve» e non dare giudizi legali: la decisione resta all’ente.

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

export interface DirettriceCriticaSintesi {
  titolo: string;
  negative: number;
  chiuse: number;
  percentualeNegative: number | null;
}

export interface DatiChecklistSintesi {
  etichetta: string;
  risposte: number;
  totale: number;
  positive: number;
  negative: number;
  mancanti: number;
  percentualeNegative?: number | null;
  direttriceCritica?: DirettriceCriticaSintesi | null;
}

export interface DatiSintesiDeterministica {
  amministrativa: { etichetta: string; esito: string; debitoTotale: number | null } | null;
  complessiva: { sintesi: string; lacune: string[] } | null;
  scenari: {
    nome: string;
    calcolabile: boolean;
    recupero: number | null;
    perdita: number | null;
    fuoriConti?: number | null;
  }[];
  checklist?: DatiChecklistSintesi | null;
  avvertenze: string[];
}

const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';

const PREFISSI_ETICHETTA_CHECKLIST = [
  'CHECK LIST — ',
  'CHECK LIST – ',
  'CHECK LIST - ',
  'CHECK LIST: ',
];

function corpoRigaChecklist(riga: string): string | null {
  const tagliata = riga.trim();
  const maiuscola = tagliata.toUpperCase();
  const prefisso = PREFISSI_ETICHETTA_CHECKLIST.find((p) => maiuscola.startsWith(p));
  if (!prefisso) return null;
  let corpo = tagliata.slice(prefisso.length).trim();
  for (const testa of [
    'check list dei prodotti',
    'check list',
    'checklist dei prodotti',
    'checklist',
  ]) {
    if (corpo.toLowerCase().startsWith(testa)) {
      corpo = corpo
        .slice(testa.length)
        .replace(/^[ :—–-]+/, '')
        .trim();
      break;
    }
  }
  return corpo;
}

/**
 * La frase della check list per le Conclusioni: solo numeri certificati e
 * nessuna ripetizione di «CHECK LIST» o «Check list dei prodotti» in testa.
 */
export function rigaChecklistGarantita(c: DatiChecklistSintesi): string {
  const chiuse = c.positive + c.negative;
  const parti = [
    `${c.etichetta}.`,
    `${c.risposte}/${c.totale} risposte.`,
    `${c.positive} lette come positive e ${c.negative} lette come negative su ${chiuse} domande chiuse${
      c.percentualeNegative != null ? ` (${c.percentualeNegative}% negative)` : ''
    }. La lettura segue la polarità configurata per ogni prodotto.`,
  ];
  if (c.mancanti > 0) parti.push(`${c.mancanti} senza risposta.`);
  if (c.direttriceCritica) {
    const d = c.direttriceCritica;
    parti.push(
      `Direttrice con la quota più alta di risposte negative: ${d.titolo}, ${d.negative} negative su ${d.chiuse} risposte chiuse${
        d.percentualeNegative != null ? ` (${d.percentualeNegative}%)` : ''
      }.`
    );
  } else if (c.negative === 0) {
    parti.push('Nessuna risposta negativa.');
  }
  return parti.join(' ');
}

/**
 * Obbliga le Conclusioni a portare la riga CHECK LIST con i numeri e una sola
 * etichetta: toglie la ripetizione «Check list dei prodotti», scarta le righe
 * CHECK LIST doppie e, se i numeri mancano o la riga non c'è, la sostituisce o
 * la aggiunge con la frase certificata.
 */
export function assicuraRigaChecklist(conclusione: string, c: DatiChecklistSintesi | null): string {
  if (!c || c.totale <= 0) return conclusione;
  const certificata = rigaChecklistGarantita(c);
  const attesi = [`${c.risposte}/${c.totale}`, String(c.positive), String(c.negative)];
  if (c.percentualeNegative != null) attesi.push(`${c.percentualeNegative}%`);
  if (c.direttriceCritica) {
    attesi.push(c.direttriceCritica.titolo);
    if (c.direttriceCritica.percentualeNegative != null)
      attesi.push(`${c.direttriceCritica.percentualeNegative}%`);
  }

  const righe = conclusione
    .split('\n')
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
  const out: string[] = [];
  let trovata = false;
  for (const riga of righe) {
    const corpo = corpoRigaChecklist(riga);
    if (corpo === null) {
      out.push(riga);
      continue;
    }
    if (trovata) continue;
    trovata = true;
    const completo = attesi.every((a) => corpo.includes(a));
    out.push(`CHECK LIST — ${completo ? corpo : certificata}`);
  }
  if (!trovata) {
    const nuova = `CHECK LIST — ${certificata}`;
    const indiceNumeri = out.findIndex((r) => r.toUpperCase().startsWith('NUMERI'));
    const indiceEsito = out.findIndex((r) => r.toUpperCase().startsWith('ESITO'));
    if (indiceNumeri >= 0) out.splice(indiceNumeri + 1, 0, nuova);
    else if (indiceEsito >= 0) out.splice(indiceEsito + 1, 0, nuova);
    else out.push(nuova);
  }
  return out.join('\n');
}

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
    righe.push(`CHECK LIST — ${rigaChecklistGarantita(dati.checklist)}`);
  }

  for (const s of dati.scenari) {
    const nome = s.nome.toLowerCase();
    if (!nome.includes('liquidazione') && !nome.includes('cram')) continue;
    righe.push(
      s.calcolabile
        ? `SCENARI — ${s.nome}: recupero ${euro(s.recupero)}, perdita sul credito intero ${euro(
            s.perdita
          )}${
            s.fuoriConti != null && s.fuoriConti > 0
              ? `; fuori dal calcolo ${euro(s.fuoriConti)} di quote non classificate`
              : ''
          }.`
        : `SCENARI — ${s.nome}: non calcolabile con i parametri attuali.`
    );
  }
  const lacune = [...new Set(dati.complessiva?.lacune ?? [])].filter((l) => l.trim().length > 0);
  if (lacune.length > 0) righe.push(`COSA MANCA — ${lacune.join('; ')}.`);
  return righe.length > 0
    ? righe.join('\n')
    : 'ESITO — Dati insufficienti per comporre le conclusioni: completa le verifiche e riprova.';
}

const FORMULE_VIETATE: RegExp[] = [
  /credito accertato/i,
  /debito accertato/i,
  /criticità accertate/i,
  /\bnon gravi\b/i,
  /\bfabbisogno\b/i,
  /379[.,]70[34]/,
  /servono[^.\n]{0,40}in tutto/i,
  /si somma (?:al|il) credito/i,
  /scoperto di cassa/i,
  /manca il piano/i,
];

/** Il testo per l’ente non deve riportare formule della lettura interna. */
export function conclusioneAmmessa(testo: string): boolean {
  return !FORMULE_VIETATE.some((r) => r.test(testo));
}
