// src/lib/flussoTesto.ts
//
// Consegna un testo di dimensioni qualsiasi come flusso di byte.
//
// PERCHÉ ESISTE — le risposte che contengono il file (backup, dump) non
// possono essere il valore di ritorno di una Server Action: l'hosting rifiuta
// i corpi di risposta oltre 4,5 MB e il lavoro viene buttato via senza
// traccia. Le risposte in streaming non hanno quel tetto. Il flusso si
// costruisce qui una volta sola, così le due rotte non tengono due copie
// della stessa meccanica.

/** Dimensione dei pezzi: abbastanza piccola da non tenere tutto in volo. */
export const PEZZO_PREDEFINITO = 64 * 1024;

/**
 * Taglia il testo al confine di un carattere INTERO.
 *
 * `slice` lavora sulle unità UTF-16: un'emoji (o un carattere fuori dal piano
 * base) occupa due unità, e tagliare in mezzo lascerebbe un surrogato isolato.
 * `TextEncoder` lo converte nel carattere di sostituzione U+FFFD: il file
 * scaricato conterrebbe un carattere diverso da quello nel database, cioè un
 * danno silenzioso proprio nel momento in cui si spera di non doverlo usare.
 */
function fineSenzaSpezzare(testo: string, posizione: number, pezzo: number): number {
  let fine = Math.min(posizione + pezzo, testo.length);
  if (fine >= testo.length) return testo.length;

  const ultimo = testo.charCodeAt(fine - 1);
  // 0xD800–0xDBFF = surrogato alto: il suo seguito è il carattere dopo.
  if (ultimo >= 0xd800 && ultimo <= 0xdbff) {
    fine = Math.max(posizione + 2, fine - 1);
  }
  return fine;
}

export function flussoDaTesto(
  testo: string,
  pezzo: number = PEZZO_PREDEFINITO
): ReadableStream<Uint8Array> {
  const codifica = new TextEncoder();
  let posizione = 0;

  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (posizione >= testo.length) {
        controller.close();
        return;
      }
      const fine = fineSenzaSpezzare(testo, posizione, pezzo);
      controller.enqueue(codifica.encode(testo.slice(posizione, fine)));
      posizione = fine;
    },
  });
}
