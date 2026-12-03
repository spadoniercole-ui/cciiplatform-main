// src/lib/reportAzienda/allegati.ts
//
// LE SPIEGAZIONI DEL REPORT, IN ALLEGATI.
//
// Le note di sezione dicono come si legge il dato: servono a chi controlla il
// documento, non a chi lo scorre una volta. Per questo non stanno più sotto le
// tabelle: diventano allegati con una lettera, che si aprono dalla scheda e si
// possono accludere alla stampa al momento dell'emissione.
//
// Il documento emesso porta solo il rimando («Come si legge: allegato A»):
// chi vuole il perché lo apre, chi vuole i numeri non scorre la prosa.
//
// Modulo puro: riceve le sezioni già composte e restituisce gli allegati con
// il loro codice. Nessun accesso al database.

import type { SezioneReport } from './report';

export interface AllegatoSpiegazione {
  /** «A», «B»…: il codice con cui il documento rimanda all'allegato. */
  codice: string;
  /** Il titolo della sezione, senza il numero di capitolo. */
  titolo: string;
  testo: string;
}

export interface AllegatiReport {
  elenco: AllegatoSpiegazione[];
  /** id della sezione → codice dell'allegato che la spiega. */
  perSezione: Record<string, string>;
}

const LETTERE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Le note delle sezioni diventano allegati, nell'ordine in cui le sezioni
 * stanno. Una sezione senza nota non ha allegato: non si inventa un rimando a
 * un testo che non c'è.
 */
export function componiAllegati(sezioni: SezioneReport[]): AllegatiReport {
  const elenco: AllegatoSpiegazione[] = [];
  const perSezione: Record<string, string> = {};
  for (const sezione of sezioni) {
    const testo = sezione.nota?.trim();
    if (!testo) continue;
    // Il questionario è già un allegato di lavoro: la sua nota non diventa un
    // secondo allegato con un'altra lettera.
    if (sezione.titolo.startsWith('Allegato')) continue;
    const codice = LETTERE[elenco.length] ?? String(elenco.length + 1);
    elenco.push({ codice, titolo: titoloSpiegazione(sezione.titolo), testo });
    perSezione[sezione.id] = codice;
  }
  return { elenco, perSezione };
}

/** «3. Verifica contabile» → «Verifica contabile»: il numero è del capitolo. */
export function titoloSpiegazione(titolo: string): string {
  return titolo.replace(/^\d+\.\s*/, '');
}

/** L'intervallo degli allegati: «A», «A–C». */
export function intervalloAllegati(allegati: AllegatiReport): string | null {
  const codici = allegati.elenco.map((a) => a.codice);
  if (codici.length === 0) return null;
  if (codici.length === 1) return codici[0];
  return `${codici[0]}–${codici[codici.length - 1]}`;
}

/**
 * Il rimando da mettere in fondo al documento quando gli allegati restano
 * fuori: dice dove sono e come si accludono, senza stamparne il testo.
 */
export function htmlRiferimentoAllegati(allegati: AllegatiReport): string {
  const intervallo = intervalloAllegati(allegati);
  if (!intervallo) return '';
  return `<p class="note">Le spiegazioni dei valori sono negli allegati ${esc(
    intervallo
  )}, non acclusi a questa stampa: si includono scegliendo «Allegati» al momento dell’emissione. Nella scheda del report restano consultabili.</p>`;
}

/** Gli allegati in coda alla stampa, quando l'operatore ha scelto di accluderli. */
export function htmlAllegati(allegati: AllegatiReport): string {
  if (allegati.elenco.length === 0) return '';
  const voci = allegati.elenco
    .map(
      (a) =>
        `<h3 style="font-size:12px;margin-top:16px">Allegato ${esc(a.codice)} — ${esc(
          a.titolo
        )}</h3><p class="note">${esc(a.testo)}</p>`
    )
    .join('');
  return `<div class="salto"></div><h2 style="font-size:14px;margin-top:24px">Allegati — come si leggono i dati</h2>${voci}`;
}
