// src/lib/proposta/rangoLegale.ts
//
// Famiglie tipiche della liquidazione giudiziale, usate per classificare
// ogni singola riga della proposta — non la categoria di creditore (che
// resta "chi è" il creditore): uno stesso creditore, es. una banca, può
// avere righe con ranghi diversi a seconda del singolo credito (un
// finanziamento ipotecario e uno chirografario verso la stessa banca).
// Classificazione di legge, non personalizzabile per spazio.

export type RangoLegale =
  | 'PREDEDUCIBILE'
  | 'PRIVILEGIATO_IPOTECA'
  | 'PRIVILEGIATO_GENERALE'
  | 'PRIVILEGIATO'
  | 'CHIROGRAFARIO'
  | 'POSTERGATO';

export const RANGHI_LEGALI: { valore: RangoLegale; etichetta: string }[] = [
  { valore: 'PREDEDUCIBILE', etichetta: 'Prededucibile' },
  { valore: 'PRIVILEGIATO_IPOTECA', etichetta: 'Privilegiato — assistito da ipoteca' },
  { valore: 'PRIVILEGIATO_GENERALE', etichetta: 'Privilegiato — privilegio generale' },
  { valore: 'PRIVILEGIATO', etichetta: 'Privilegiato — non specificato' },
  { valore: 'CHIROGRAFARIO', etichetta: 'Chirografario' },
  { valore: 'POSTERGATO', etichetta: 'Postergato' },
];

export function etichettaRango(rango: RangoLegale | null | undefined): string {
  if (!rango) return 'Non classificato';
  return RANGHI_LEGALI.find((r) => r.valore === rango)?.etichetta || rango;
}

export interface RigaConRango {
  categoriaCreditore: string;
  importoDovuto: number;
  percentualeOfferta: number;
  rangoLegale: RangoLegale | null;
  /**
   * La riga è il credito dell'ente destinatario della proposta (colonna
   * `rilevante_per_ente`): è il perimetro che si confronta con il realizzo
   * degli scenari, che riguarda il solo credito dell'ente. Assente o falso
   * nelle proposte di un redigente, dove l'ente destinatario non c'è.
   */
  rilevantePerEnte?: boolean;
}

export interface RiepilogoRango {
  rango: RangoLegale | null;
  etichetta: string;
  numeroRighe: number;
  totaleDovuto: number;
  totaleOfferto: number;
  creditori: string[];
}

/** Somma le righe della proposta per rango legale — la rappresentazione richiesta in fase di reportistica. */
export function raggruppaPerRango(righe: RigaConRango[]): RiepilogoRango[] {
  const mappa = new Map<string, RiepilogoRango>();
  for (const r of righe) {
    const chiave = r.rangoLegale || '__nessuno__';
    if (!mappa.has(chiave)) {
      mappa.set(chiave, {
        rango: r.rangoLegale,
        etichetta: etichettaRango(r.rangoLegale),
        numeroRighe: 0,
        totaleDovuto: 0,
        totaleOfferto: 0,
        creditori: [],
      });
    }
    const voce = mappa.get(chiave)!;
    voce.numeroRighe += 1;
    voce.totaleDovuto += r.importoDovuto;
    voce.totaleOfferto += (r.importoDovuto * r.percentualeOfferta) / 100;
    if (!voce.creditori.includes(r.categoriaCreditore)) voce.creditori.push(r.categoriaCreditore);
  }
  // Ordine legale: prededucibili prima, chirografari e postergati per ultimi.
  const ordine: (RangoLegale | null)[] = [
    'PREDEDUCIBILE',
    'PRIVILEGIATO_IPOTECA',
    'PRIVILEGIATO_GENERALE',
    'PRIVILEGIATO',
    'CHIROGRAFARIO',
    'POSTERGATO',
    null,
  ];
  // Un rango sconosciuto (es. valore legacy letto dal DB) non è in `ordine`:
  // va in fondo, dopo i non classificati, non in testa (indexOf = -1).
  const posizione = (rango: RangoLegale | null) => {
    const i = ordine.indexOf(rango);
    return i === -1 ? ordine.length : i;
  };
  return Array.from(mappa.values()).sort((a, b) => posizione(a.rango) - posizione(b.rango));
}
