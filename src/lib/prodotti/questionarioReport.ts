// src/lib/prodotti/questionarioReport.ts
//
// IL QUESTIONARIO PER DIRETTRICI DEL REPORT.
//
// Dal 0.168.0 la parte ricevente ha una sola check list: quella dei prodotti.
// Il report leggeva ancora il questionario generato dallo screening, che non
// si compila più: le risposte vere restano nella check list dei prodotti,
// raggruppate per direttrice. Questo modulo puro le prepara per l'allegato
// del report, senza toccare il testo salvato nel database.

import type { ProdottoEnte, RispostaChecklistProdotto, VoceChecklistProdotto } from './prodotti';

export interface SezioneQuestionarioReport {
  titolo: string;
  domande: {
    id: string;
    domanda: string;
    risposta: string;
    /** Polarità della domanda: quale risposta è negativa per il prodotto. */
    rispostaNegativa: 'SI' | 'NO' | null;
    /** Come si legge la risposta data, secondo la polarità del prodotto. */
    lettura: 'POSITIVA' | 'NEGATIVA' | null;
  }[];
}

/** Le domande in check list, per direttrice, con la risposta dell'azienda. */
export function questionarioPerDirettrici(
  voci: VoceChecklistProdotto[],
  risposte: RispostaChecklistProdotto[]
): SezioneQuestionarioReport[] {
  const gruppi = new Map<string, VoceChecklistProdotto[]>();
  for (const voce of voci) {
    const titolo = voce.direttrice.trim() || 'Senza direttrice';
    gruppi.set(titolo, [...(gruppi.get(titolo) ?? []), voce]);
  }

  return Array.from(gruppi.entries()).map(([titolo, vociSezione], i) => ({
    titolo,
    domande: vociSezione.map((voce, k) => {
      const risposta = risposte.find(
        (r) => r.prodottoId === voce.prodottoId && r.domandaId === voce.domandaId
      );
      const testo = (risposta?.testo ?? '').trim();
      const siNo =
        voce.tipo === 'SI_NO' && (risposta?.siNo === true || risposta?.siNo === false)
          ? risposta.siNo
          : null;
      const negativa =
        siNo === null ? false : voce.rispostaNegativa === 'SI' ? siNo === true : siNo === false;
      return {
        id: `${i + 1}.${k + 1}`,
        domanda: `${voce.prodotto} — ${voce.domanda}`,
        risposta:
          voce.tipo === 'SI_NO'
            ? risposta?.siNo === true
              ? 'Sì'
              : risposta?.siNo === false
                ? 'No'
                : 'senza risposta'
            : testo || 'senza risposta',
        rispostaNegativa: voce.tipo === 'SI_NO' ? voce.rispostaNegativa : null,
        lettura: siNo === null ? null : negativa ? 'NEGATIVA' : 'POSITIVA',
      };
    }),
  }));
}

export interface RiepilogoDirettriceProdotto {
  titolo: string;
  prodotti: number;
  percentualeProdotti: number;
  voci: number;
  risposte: number;
  positive: number;
  negative: number;
  percentualeNegative: number | null;
}

/** Quota di prodotti in check list e risposte per direttrice. */
export function riepilogoDirettriciProdotto(
  prodotti: ProdottoEnte[],
  voci: VoceChecklistProdotto[],
  risposte: RispostaChecklistProdotto[]
): RiepilogoDirettriceProdotto[] {
  const inChecklist = prodotti.filter((p) => p.inChecklist && p.domande.length > 0);
  const totaleProdotti = inChecklist.length;
  if (totaleProdotti === 0) return [];

  const gruppi = new Map<string, { prodotti: number; voci: VoceChecklistProdotto[] }>();
  for (const p of inChecklist) {
    const titolo = p.direttrice.trim() || 'Senza direttrice';
    const gruppo = gruppi.get(titolo) ?? { prodotti: 0, voci: [] };
    gruppo.prodotti += 1;
    gruppi.set(titolo, gruppo);
  }
  for (const v of voci) {
    const titolo = v.direttrice.trim() || 'Senza direttrice';
    const gruppo = gruppi.get(titolo) ?? { prodotti: 0, voci: [] };
    gruppo.voci.push(v);
    gruppi.set(titolo, gruppo);
  }

  return Array.from(gruppi.entries()).map(([titolo, gruppo]) => {
    let positive = 0;
    let negative = 0;
    let risposteDate = 0;
    for (const v of gruppo.voci) {
      const r = risposte.find((x) => x.prodottoId === v.prodottoId && x.domandaId === v.domandaId);
      if (!r) continue;
      if (v.tipo === 'SI_NO') {
        if (r.siNo !== true && r.siNo !== false) continue;
        risposteDate += 1;
        const negativa = v.rispostaNegativa === 'SI' ? r.siNo === true : r.siNo === false;
        if (negativa) negative += 1;
        else positive += 1;
      } else if ((r.testo ?? '').trim() !== '') {
        risposteDate += 1;
      }
    }
    const chiuse = positive + negative;
    return {
      titolo,
      prodotti: gruppo.prodotti,
      percentualeProdotti: Math.round((gruppo.prodotti / totaleProdotti) * 1000) / 10,
      voci: gruppo.voci.length,
      risposte: risposteDate,
      positive,
      negative,
      percentualeNegative: chiuse > 0 ? Math.round((negative / chiuse) * 100) : null,
    };
  });
}
