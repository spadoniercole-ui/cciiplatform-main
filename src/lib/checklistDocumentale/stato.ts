// LO STATO DELLA CHECKLIST (0.258.11).
//
// Una voce è MANCANTE, RICEVUTO o NON_PERTINENTE. La distinzione che conta è
// l'ultima: un documento che non serve non è un documento mancante, ma non si
// cancella nemmeno — resta visibile con il motivo, perché chi rilegge la
// posizione deve sapere che la domanda è stata posta e perché è stata chiusa.
//
// La percentuale si misura sulle voci ancora attese: le non pertinenti escono
// dal conto, così dichiarare «non serve» non abbassa la completezza e non la
// gonfia con un documento che non arriverà mai.
//
// Logica pura, con i suoi test. La tabella e le azioni stanno altrove.

import {
  CATALOGO,
  SEZIONI,
  voceDaCodice,
  type SezioneCatalogo,
  type VoceCatalogo,
} from './catalogo';

export type StatoVoce = 'MANCANTE' | 'RICEVUTO' | 'NON_PERTINENTE';

export const STATI_VOCE: StatoVoce[] = ['MANCANTE', 'RICEVUTO', 'NON_PERTINENTE'];

export function statoValido(valore: string): valore is StatoVoce {
  return (STATI_VOCE as string[]).includes(valore);
}

/** Una riga come sta nel database. */
export interface RigaChecklist {
  codice: string;
  stato: StatoVoce;
  note: string | null;
  documentoId: number | null;
}

export interface VoceConStato extends VoceCatalogo {
  stato: StatoVoce;
  note: string | null;
  documentoId: number | null;
}

export interface SezioneConStato {
  sezione: SezioneCatalogo;
  voci: VoceConStato[];
}

export interface EsitoChecklist {
  sezioni: SezioneConStato[];
  /** Le voci che si aspettano ancora: tutte tranne le non pertinenti. */
  attese: number;
  ricevute: number;
  nonPertinenti: number;
  mancantiObbligatorie: VoceConStato[];
  /** 0–100, arrotondata: ricevute sulle attese. */
  percentuale: number;
  completa: boolean;
}

/**
 * Il catalogo con lo stato salvato. Le righe che non corrispondono a nessuna
 * voce (catalogo cambiato dopo il salvataggio) si ignorano: meglio una voce
 * mancante che una riga orfana a schermo.
 */
export function componiStato(righe: RigaChecklist[]): EsitoChecklist {
  const perCodice = new Map<string, RigaChecklist>();
  for (const riga of righe) {
    if (!voceDaCodice(riga.codice) || !statoValido(riga.stato)) continue;
    perCodice.set(riga.codice, riga);
  }

  const sezioni: SezioneConStato[] = SEZIONI.map((sezione) => ({
    sezione,
    voci: CATALOGO.filter((voce) => voce.sezione === sezione.codice).map((voce) => {
      const riga = perCodice.get(voce.codice);
      return {
        ...voce,
        stato: riga?.stato ?? 'MANCANTE',
        note: riga?.note ?? null,
        documentoId: riga?.documentoId ?? null,
      };
    }),
  }));

  const voci = sezioni.flatMap((s) => s.voci);
  const attese = voci.filter((v) => v.stato !== 'NON_PERTINENTE');
  const ricevute = attese.filter((v) => v.stato === 'RICEVUTO');
  const mancantiObbligatorie = voci.filter((v) => v.obbligatoria && v.stato === 'MANCANTE');
  const percentuale =
    attese.length === 0 ? 100 : Math.round((ricevute.length / attese.length) * 100);

  return {
    sezioni,
    attese: attese.length,
    ricevute: ricevute.length,
    nonPertinenti: voci.length - attese.length,
    mancantiObbligatorie,
    percentuale,
    completa: mancantiObbligatorie.length === 0,
  };
}

// L'ordine delle voci è quello del catalogo (una costante), non quello di
// arrivo dal database: le righe si leggono con `ORDER BY` ma la pagina non
// deve cambiare forma se un indice cambia.

export interface ValidazioneVoce {
  valida: boolean;
  errore: string | null;
}

/**
 * «Non pertinente» chiede un motivo: senza, la voce sparirebbe dal conto senza
 * che nessuno sappia perché.
 */
export function validaVoce(ingresso: {
  codice: string;
  stato: string;
  note?: string | null;
}): ValidazioneVoce {
  if (!voceDaCodice(ingresso.codice)) {
    return { valida: false, errore: 'Documento non riconosciuto: ricarica la pagina.' };
  }
  if (!statoValido(ingresso.stato)) {
    return { valida: false, errore: 'Stato non riconosciuto.' };
  }
  if (ingresso.stato === 'NON_PERTINENTE' && (ingresso.note ?? '').trim().length < 5) {
    return {
      valida: false,
      errore:
        'Scrivi perché il documento non serve: senza motivo la voce resterebbe senza spiegazione.',
    };
  }
  return { valida: true, errore: null };
}

/**
 * Il testo da mandare al debitore: solo i documenti obbligatori ancora
 * mancanti, divisi per sezione. Non invia nulla e non formula giudizi.
 */
export function testoRichiestaDocumenti(ingresso: {
  ragioneSociale: string;
  esito: EsitoChecklist;
  data?: string | null;
}): string {
  const righe: string[] = [];
  righe.push(`Oggetto: documenti da consegnare — ${ingresso.ragioneSociale}`);
  if (ingresso.data) righe.push(`Data: ${ingresso.data}`);
  righe.push('');

  const mancanti = ingresso.esito.sezioni
    .map((s) => ({
      sezione: s.sezione,
      voci: s.voci.filter((v) => v.obbligatoria && v.stato === 'MANCANTE'),
    }))
    .filter((s) => s.voci.length > 0);

  if (mancanti.length === 0) {
    righe.push('Non risultano documenti obbligatori mancanti.');
    return righe.join('\n');
  }

  righe.push('Per completare il fascicolo della proposta risultano mancanti i documenti seguenti:');
  let numero = 0;
  for (const gruppo of mancanti) {
    righe.push('');
    righe.push(gruppo.sezione.titolo.toUpperCase());
    for (const voce of gruppo.voci) {
      numero += 1;
      righe.push(`${numero}. ${voce.titolo}`);
      righe.push(`   Serve a: ${voce.cosaServe}`);
    }
  }
  righe.push('');
  righe.push(
    'La richiesta non contiene valutazioni giuridiche: serve a completare il quadro documentale.'
  );
  return righe.join('\n');
}
