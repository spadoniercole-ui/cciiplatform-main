// src/lib/prodotti/questionarioReport.ts
//
// IL QUESTIONARIO PER DIRETTRICI DEL REPORT.
//
// Dal 0.168.0 la parte ricevente ha una sola check list: quella dei prodotti.
// Il report leggeva ancora il questionario generato dallo screening, che non
// si compila più: le risposte vere restano nella check list dei prodotti,
// raggruppate per direttrice. Questo modulo puro le prepara per l'allegato
// del report, senza toccare il testo salvato nel database.

import type { RispostaChecklistProdotto, VoceChecklistProdotto } from './prodotti';

export interface SezioneQuestionarioReport {
  titolo: string;
  domande: { id: string; domanda: string; risposta: string }[];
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
      };
    }),
  }));
}
