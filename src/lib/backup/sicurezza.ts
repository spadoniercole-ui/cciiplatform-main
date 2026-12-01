// src/lib/backup/sicurezza.ts
//
// Deposito del BACKUP DI SICUREZZA, cioè dello stato del database salvato
// appena prima di un ripristino.
//
// PERCHÉ NON TORNA NELLA RISPOSTA DELLA SERVER ACTION (0.256.66) — quella
// risposta viene scartata dalla piattaforma di hosting sopra 4,5 MB, e questo
// file è più grande del backup che ha sostituito: è lo stato INTERO del
// database, generato un istante prima. Restituirlo come valore dell'azione
// significava fare tutto il lavoro — ripristino compreso — e poi perdere
// l'unica via di ritorno, con a schermo soltanto «An unexpected response was
// received from the server».
//
// Il contenuto resta quindi nello storage privato (Vercel Blob, o la cartella
// locale dei blob nel portable e nell'edizione server) e scende in streaming
// da `/api/backup-sicurezza`. Il riferimento è reso non indovinabile da un
// token casuale nel nome, e la copia viene eliminata appena il download è
// completato: un backup con dentro hash delle password, segreti TOTP e
// sessioni non deve restare in giro.
//
// Funzioni di SERVIZIO: stanno fuori da un file 'use server' perché
// restituiscono il contenuto del backup, e in un file 'use server' ogni
// funzione esportata diventerebbe un endpoint richiamabile dal browser.

import crypto from 'node:crypto';
import { del, get, list, put, type VoceArchivio } from '@/lib/blobStore';

const CARTELLA = 'backup-sicurezza/';

/**
 * Quanto resta in vita una copia che nessuno ha scaricato.
 *
 * Il file contiene hash delle password, segreti TOTP e sessioni: non può
 * restare nello storage per sempre solo perché il download non è andato a
 * buon fine o la pagina è stata chiusa. Un giorno è il compromesso: chi ha
 * appena eseguito un ripristino ha tutto il tempo di riprovare, e passate le
 * ventiquattro ore la copia sparisce da sola.
 */
export const ORE_SCADENZA = 24;

/** Forma di un riferimento creato da `salvaBackupSicurezza`, e nient'altro. */
const TOKEN_UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
// Lo storage locale appiattisce le cartelle in `backup-sicurezza_<…>` (vedi
// `safe` in blobStore), quello di Vercel le mantiene: si accettano entrambe
// le forme, e nient'altro.
const RIFERIMENTO_AMMESSO = new RegExp(`backup-sicurezza[/_]${TOKEN_UUID}-([^/\\\\?#]+\\.sql)`);

/** Le copie più vecchie della scadenza. Funzione pura: si prova nei test. */
export function copieScadute(
  voci: VoceArchivio[],
  ora: number,
  ore: number = ORE_SCADENZA
): VoceArchivio[] {
  const limite = ora - ore * 60 * 60 * 1000;
  return voci.filter((v) => v.uploadedAt.getTime() < limite);
}

/**
 * Elimina le copie rimaste da ripristini i cui download non sono mai arrivati
 * in fondo. Restituisce quante ne ha tolte.
 *
 * Non deve mai bloccare il ripristino: se lo storage non risponde, si scrive
 * nei log e si va avanti — il backup che si sta generando adesso è più
 * importante della pulizia.
 */
export async function eliminaCopieScadute(ora: number = Date.now()): Promise<number> {
  // Una pagina sola: qui le copie sono una per ripristino, non un archivio.
  // Se restassero più numerose di quante ne stanno in una pagina, la pulizia
  // successiva riparte dopo aver tolto le prime e arriva anche alle altre.
  let daEliminare: VoceArchivio[];
  try {
    daEliminare = copieScadute((await list(CARTELLA, { limit: 100 })).voci, ora);
  } catch (e) {
    console.error('[backup-sicurezza] elenco delle copie non riuscito:', e);
    return 0;
  }

  let eliminate = 0;
  for (const v of daEliminare) {
    try {
      await del(v.url);
      eliminate += 1;
    } catch (e) {
      console.error('[backup-sicurezza] copia non eliminata:', v.pathname, e);
    }
  }
  if (eliminate > 0) {
    console.info(`[backup-sicurezza] eliminate ${eliminate} copie non scaricate.`);
  }
  return eliminate;
}

/**
 * Mette il contenuto nello storage privato e restituisce il riferimento da cui
 * scaricarlo una volta sola.
 */
export async function salvaBackupSicurezza(nomeFile: string, contenuto: string): Promise<string> {
  // Prima di scrivere, si fa pulizia: è il momento in cui una copia vecchia
  // non serve più a nessuno, e così non occorre un lavoro pianificato a
  // parte. Costa un elenco, non blocca il ripristino.
  await eliminaCopieScadute();

  const token = crypto.randomUUID();
  // Niente `addRandomSuffix`: l'unicità la dà già il token, e un suffisso
  // aggiuntivo renderebbe illeggibile il nome del file (che è quello che
  // finisce sul disco di chi scarica).
  const blob = await put(`${CARTELLA}${token}-${nomeFile}`, contenuto, {
    access: 'private',
    contentType: 'application/sql; charset=utf-8',
  });
  return String(blob.url);
}

/** Nome del file ricavato da un riferimento, oppure null se non è nostro. */
export function nomeFileDelRiferimento(riferimento: string): string | null {
  let decodificato: string;
  try {
    decodificato = decodeURIComponent(riferimento);
  } catch {
    return null;
  }
  // Tutto ciò che segue il token casuale è il nome originale del file. La
  // forma ammessa non contiene separatori, quindi non serve cercare «..».
  return RIFERIMENTO_AMMESSO.exec(decodificato)?.[1] ?? null;
}

/** Apre il flusso del backup, se il riferimento è uno dei nostri. */
export async function apriBackupSicurezza(
  riferimento: string
): Promise<{ stream: ReadableStream<Uint8Array>; nomeFile: string } | null> {
  const nomeFile = nomeFileDelRiferimento(riferimento);
  if (!nomeFile) return null;

  const risultato = await get(riferimento, { access: 'private' });
  if (!risultato || risultato.statusCode !== 200 || !risultato.stream) return null;
  return { stream: risultato.stream as ReadableStream<Uint8Array>, nomeFile };
}

/** Elimina la copia dopo la consegna. Non deve mai bloccare il flusso. */
export async function eliminaBackupSicurezza(riferimento: string): Promise<void> {
  // Arriva sempre un riferimento già aperto da `apriBackupSicurezza`: non si
  // ripete la validazione, si evita soltanto che un errore risalga.
  try {
    await del(riferimento);
  } catch (e) {
    console.error('[backup-sicurezza] eliminazione non riuscita:', e);
  }
}

/** Una copia presente nello storage, come la vede il pannello Parametri. */
export interface CopiaSicurezza {
  /** Riferimento da passare al download o all'eliminazione. */
  riferimento: string;
  nomeFile: string;
  /** Quando è stata depositata: l'istante del ripristino che l'ha generata. */
  istante: Date;
}

/**
 * Le copie adesso presenti nello storage, dalla più recente.
 *
 * Serve al pannello Parametri (0.256.72). Il riferimento a una copia nasce
 * dentro la risposta del ripristino e vive nella pagina che l'ha eseguito: se
 * quella risposta si perde — pagina chiusa, funzione spenta dal tetto di
 * durata, browser riavviato — il file resta nello storage e nessuno può più
 * nominarlo. Con un elenco torna raggiungibile.
 *
 * Si leggono TUTTE le pagine, al contrario della pulizia che ne guarda una
 * sola: là le copie sono una per ripristino e l'ordine non conta, qui un
 * elenco troncato mostrerebbe meno di quel che c'è, e una copia invisibile è
 * una copia perduta.
 */
export async function elencoCopieSicurezza(): Promise<CopiaSicurezza[]> {
  const voci: VoceArchivio[] = [];
  let cursore: string | undefined;
  do {
    const pagina = await list(CARTELLA, { limit: 100, cursor: cursore });
    voci.push(...pagina.voci);
    cursore = pagina.cursore;
  } while (cursore);

  const copie: CopiaSicurezza[] = [];
  for (const v of voci) {
    // Lo storage locale appiattisce la cartella nel `pathname`, quello di
    // Vercel la tiene nell'indirizzo: si accettano entrambe le forme, e solo
    // quelle (`nomeFileDelRiferimento` rifiuta tutto il resto).
    const nomeFile = nomeFileDelRiferimento(v.url) ?? nomeFileDelRiferimento(v.pathname);
    if (nomeFile) copie.push({ riferimento: v.url, nomeFile, istante: v.uploadedAt });
  }
  return copie.sort((a, b) => b.istante.getTime() - a.istante.getTime());
}

/**
 * Elimina una copia dell'elenco, senza scaricarla.
 *
 * Restituisce false se il riferimento non ha la forma di quelli che generiamo
 * noi: il pannello non deve poter cancellare qualunque cosa stia nello
 * storage, nemmeno se qualcuno gli passa un indirizzo costruito a mano.
 */
export async function eliminaCopiaSicurezza(riferimento: string): Promise<boolean> {
  if (!nomeFileDelRiferimento(riferimento)) return false;
  await del(riferimento);
  return true;
}
