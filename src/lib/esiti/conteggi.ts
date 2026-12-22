// src/lib/esiti/conteggi.ts
//
// I CONTEGGI DEGLI ESITI DI UNO SPAZIO (0.258.13): quanti casi per esito e per
// anno. Nessun confronto fra spazi, nessuna percentuale e nessun nome: i casi
// si contano e i casi senza data si dichiarano, non si nascondono. Il tasso di
// omologa è del punto 17, non di qui.

import type { EsitoProcedura } from './lettura';

export interface RigaEsito {
  esito: EsitoProcedura;
  /** Data del provvedimento, AAAA-MM-GG, se c'è. */
  dataProvvedimento: string | null;
}

export interface ConteggioAnno {
  anno: number;
  totale: number;
  perEsito: Record<EsitoProcedura, number>;
}

export interface ConteggiEsiti {
  totale: number;
  perEsito: Record<EsitoProcedura, number>;
  /** Dal più recente al più vecchio. */
  perAnno: ConteggioAnno[];
  /** Casi con esito registrato ma senza data: contati, non attribuiti a un anno. */
  senzaData: number;
}

const nessuno = (): Record<EsitoProcedura, number> => ({
  OMOLOGATA: 0,
  RIGETTATA: 0,
  IN_CORSO: 0,
  ALTRO: 0,
});

const annoDi = (data: string | null): number | null => {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const anno = Number(data.slice(0, 4));
  return Number.isInteger(anno) && anno >= 1900 && anno <= 2100 ? anno : null;
};

export function contaEsiti(righe: RigaEsito[]): ConteggiEsiti {
  const perEsito = nessuno();
  const anni = new Map<number, ConteggioAnno>();
  let senzaData = 0;
  for (const riga of righe) {
    perEsito[riga.esito] += 1;
    const anno = annoDi(riga.dataProvvedimento);
    if (anno === null) {
      senzaData += 1;
      continue;
    }
    const conteggio = anni.get(anno) ?? { anno, totale: 0, perEsito: nessuno() };
    conteggio.totale += 1;
    conteggio.perEsito[riga.esito] += 1;
    anni.set(anno, conteggio);
  }
  return {
    totale: righe.length,
    perEsito,
    perAnno: [...anni.values()].sort((a, b) => b.anno - a.anno),
    senzaData,
  };
}
