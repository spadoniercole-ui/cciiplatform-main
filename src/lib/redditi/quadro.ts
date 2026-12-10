// IL QUADRO REDDITUALE DEL NUCLEO FAMILIARE (0.258.12).
//
// Il nucleo e i redditi per membro e per anno non esistevano nel codice. Qui
// c'è solo la lettura del dato — totali, medie, buchi — che serve alla pagina
// e alla relazione; il minimo vitale (punto 13) e la sostenibilità (punto 15)
// vengono dopo, e non si calcolano qui.
//
// La regola che vale per tutto il progetto: un dato che manca NON è zero.
// Un anno senza redditi ha totale `null`; un anno con un membro senza reddito
// ha un totale parziale e il quadro lo dichiara incompleto.
//
// Logica pura: niente database, niente React.

export interface MembroNucleo {
  /** Ruolo e iniziali, non il nome per esteso: «Debitore (M.R.)». */
  etichetta: string;
  /** DEBITORE | CONIUGE | ALTRO */
  ruolo: string;
}

export interface RedditoNucleo {
  /** Deve coincidere con l'etichetta di un membro. */
  membro: string;
  anno: number;
  /** null = reddito non noto per quell'anno. Mai zero al posto di un dato assente. */
  importo: number | null;
  /** false = il dato c'è ma non ha un documento dietro: va marcato «da documentare». */
  documentato: boolean;
}

export interface CellaQuadro {
  anno: number;
  importo: number | null;
  documentato: boolean;
}

export interface RigaMembro {
  membro: MembroNucleo;
  perAnno: CellaQuadro[];
  /** Somma dei redditi noti; null se il membro non ne ha nessuno. */
  totale: number | null;
  completo: boolean;
}

export interface TotaleAnno {
  anno: number;
  /** Somma dei redditi noti; null se per quell'anno non c'è nessun dato. */
  totale: number | null;
  completo: boolean;
  /** Membri senza reddito noto per quell'anno. */
  mancanti: number;
  /** Membri con reddito maggiore di zero. */
  percettori: number;
  /** Totale diviso i percettori; null senza percettori. */
  media: number | null;
}

export interface QuadroRedditi {
  anni: number[];
  righe: RigaMembro[];
  totali: TotaleAnno[];
  completo: boolean;
  /** Celle con un importo ma senza documento. */
  daDocumentare: number;
}

const arrotonda = (n: number) => Math.round(n * 100) / 100;

export function componiQuadroRedditi(
  membri: MembroNucleo[],
  redditi: RedditoNucleo[]
): QuadroRedditi {
  const anni = [...new Set(redditi.map((r) => r.anno))].sort((a, b) => a - b);
  const mappa = new Map<string, RedditoNucleo>();
  for (const r of redditi) mappa.set(`${r.membro}|${r.anno}`, r);

  const righe: RigaMembro[] = membri.map((membro) => {
    const perAnno: CellaQuadro[] = anni.map((anno) => {
      const r = mappa.get(`${membro.etichetta}|${anno}`);
      return {
        anno,
        importo: r?.importo ?? null,
        documentato: r ? r.documentato : false,
      };
    });
    const noti = perAnno
      .map((c) => c.importo)
      .filter((i): i is number => i !== null && Number.isFinite(i));
    return {
      membro,
      perAnno,
      totale: noti.length === 0 ? null : arrotonda(noti.reduce((a, b) => a + b, 0)),
      completo: perAnno.length > 0 && perAnno.every((c) => c.importo !== null),
    };
  });

  const totali: TotaleAnno[] = anni.map((anno) => {
    const celle = righe.map((r) => r.perAnno.find((c) => c.anno === anno) ?? null);
    const noti = celle
      .map((c) => c?.importo ?? null)
      .filter((i): i is number => i !== null && Number.isFinite(i));
    const mancanti = membri.length - noti.length;
    const percettori = noti.filter((i) => i > 0).length;
    const totale = noti.length === 0 ? null : arrotonda(noti.reduce((a, b) => a + b, 0));
    return {
      anno,
      totale,
      completo: membri.length > 0 && mancanti === 0,
      mancanti,
      percettori,
      media: totale === null || percettori === 0 ? null : arrotonda(totale / percettori),
    };
  });

  return {
    anni,
    righe,
    totali,
    completo:
      membri.length > 0 &&
      anni.length > 0 &&
      righe.every((r) => r.completo) &&
      totali.every((t) => t.completo),
    daDocumentare: redditi.filter((r) => r.importo !== null && !r.documentato).length,
  };
}

const euro = (n: number) => `€ ${n.toLocaleString('it-IT', { maximumFractionDigits: 2 })}`;

/**
 * Il quadro in Markdown, la forma che entra nella relazione e nel DOCX (il
 * punto 1 legge le tabelle `| … |`). Un buco si scrive `[mancante]`, mai zero,
 * e un totale parziale lo dice accanto alla cifra.
 */
export function testoQuadroRedditi(quadro: QuadroRedditi): string {
  if (quadro.anni.length === 0 || quadro.righe.length === 0) {
    return 'Nessun reddito del nucleo familiare è stato ancora inserito.';
  }

  const intestazione = `| Membro | ${quadro.anni.join(' | ')} | Totale |`;
  const separatore = `| --- | ${quadro.anni.map(() => '---').join(' | ')} | --- |`;
  const corpo = quadro.righe.map((riga) => {
    const celle = riga.perAnno.map((c) => {
      if (c.importo === null) return '[mancante]';
      return c.documentato ? euro(c.importo) : `${euro(c.importo)} (da documentare)`;
    });
    return `| ${riga.membro.etichetta} | ${celle.join(' | ')} | ${
      riga.totale === null
        ? '[mancante]'
        : euro(riga.totale) + (riga.completo ? '' : ' (incompleto)')
    } |`;
  });
  const totali = quadro.totali.map((t) => {
    if (t.totale === null) return '[mancante]';
    return `${euro(t.totale)}${t.completo ? '' : ' (incompleto)'}`;
  });
  const notiGenerale = quadro.totali.map((t) => t.totale).filter((i): i is number => i !== null);
  const totaleGenerale =
    notiGenerale.length === 0 ? null : arrotonda(notiGenerale.reduce((a, b) => a + b, 0));
  const rigaTotali = `| **Totale** | ${totali.join(' | ')} | ${
    totaleGenerale === null ? '[mancante]' : euro(totaleGenerale)
  } |`;

  const note: string[] = [];
  for (const t of quadro.totali) {
    if (t.mancanti > 0) {
      note.push(
        `Il totale del ${t.anno} è incompleto: ${t.mancanti === 1 ? 'manca un reddito' : `mancano ${t.mancanti} redditi`}.`
      );
    }
    if (t.media !== null) {
      note.push(
        `Media dei percettori nel ${t.anno}: ${euro(t.media)} (${t.percettori} ${
          t.percettori === 1 ? 'percettore' : 'percettori'
        }).`
      );
    }
  }
  if (quadro.daDocumentare > 0) {
    note.push(
      quadro.daDocumentare === 1
        ? 'Un reddito non ha un documento a supporto: va documentato.'
        : `${quadro.daDocumentare} redditi non hanno un documento a supporto: vanno documentati.`
    );
  }

  return [
    intestazione,
    separatore,
    ...corpo,
    rigaTotali,
    ...(note.length ? ['', ...note] : []),
  ].join('\n');
}

export const INTESTAZIONE_QUADRO_REDDITI = '## Quadro reddituale del nucleo familiare';

/**
 * La relazione come viene salvata, e quindi come finisce nel DOCX: il testo
 * del modello e, sotto, la tabella calcolata dalla piattaforma. I buchi non
 * passano dal modello: `[mancante]` e «(incompleto)» restano quelli del dato.
 * Senza tabella il testo salvato è quello del modello, senza modifiche.
 */
export function relazioneConQuadroRedditi(testoModello: string, tabella: string): string {
  if (!tabella.trim()) return testoModello;
  return `${testoModello}\n\n${INTESTAZIONE_QUADRO_REDDITI}\n\n${tabella}\n\nSezione aggiunta dalla piattaforma sul dato inserito nel fascicolo: non è un giudizio del modello.\n`;
}
