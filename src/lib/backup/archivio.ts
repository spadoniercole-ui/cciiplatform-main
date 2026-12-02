// src/lib/backup/archivio.ts
//
// LE COPIE CHE RESTANO SUL SERVER (0.257.9).
//
// PERCHÉ ESISTE. Il backup del pannello nasceva e moriva in un download: il
// file arrivava nella cartella «Download» di chi lo aveva chiesto, e da lì in
// poi non esisteva più da nessun'altra parte. Nel cloud il filesystem del
// server è effimero, quindi l'unica copia recuperabile era quella sul PC — e
// se quel PC si perde (guasto, furto, cartella sbagliata, ripulitura di
// Windows) della piattaforma non resta nulla da cui ripartire.
//
// Qui il file può RESTARE anche nello storage privato, e non come lo si è
// scaricato: prima di essere scritto viene cifrato con la chiave del server
// (`src/lib/chiaveServer.ts`), la stessa che protegge le copie che precedono
// un ripristino. Chi scarica riceve il contenuto in chiaro, la rotta decifra
// mentre consegna.
//
// PERCHÉ UNA CARTELLA DIVERSA DA `backup-sicurezza/`. Quelle copie hanno una
// vita opposta a queste: esistono ventiquattro ore, vengono eliminate appena
// scaricate e servono a tornare indietro da un ripristino appena fatto. Queste
// restano, non si consumano con il download e servono a ricominciare dopo aver
// perso il PC. Tenerle nella stessa cartella significherebbe che la pulizia
// delle une cancella le altre, e che un riferimento dell'una può aprire
// l'altra.
//
// ROTAZIONE. Non è un archivio infinito: il file contiene hash delle password,
// segreti TOTP e sessioni, e ogni backup è una copia completa del database.
// Restano le `MAX_COPIE` più recenti e nulla più vecchio di
// `GIORNI_CONSERVAZIONE`: le due regole insieme coprono sia «molti backup in
// un giorno» sia «un backup solo, dimenticato per mesi». La rotazione avviene
// al deposito, cioè quando una copia nuova rende vecchia la precedente: non
// serve un lavoro pianificato, che su una funzione serverless non esisterebbe.
//
// Funzioni di SERVIZIO, senza 'use server': restituiscono il contenuto dei
// backup, e in un file 'use server' ogni esportazione diventerebbe un endpoint
// richiamabile dal browser.

import crypto from 'node:crypto';
import { del, get, list, put, type VoceArchivio } from '@/lib/blobStore';
import {
  cifraConChiaveServer,
  decifraConChiaveServer,
  sembraCifrataConChiaveServer,
  type Ambiente,
} from '@/lib/chiaveServer';
// La forma dei riferimenti vive in un modulo senza import, condiviso con le
// copie di sicurezza: il ripristino deve riconoscere entrambe le cartelle.
import { nomeFileDelRiferimentoArchivio } from './depositi';

export { nomeFileDelRiferimentoArchivio };
import { apriFlussoDeposito, MESSAGGIO_SENZA_CHIAVE, type FlussoCopia } from './sicurezza';
// I due tetti della rotazione vivono nel modulo senza import che parla anche
// con il browser: la pagina deve poterli nominare senza trascinarsi lo storage.
import { GIORNI_CONSERVAZIONE, MAX_COPIE } from './riferimenti';

export { GIORNI_CONSERVAZIONE, MAX_COPIE };

const CARTELLA = 'backup-archivio/';

/** Il messaggio per la copia conservata che il server non riesce ad aprire. */
export const MESSAGGIO_ARCHIVIO_NON_APERTO =
  'La copia conservata non si apre: è stata cifrata con una chiave del server diversa da quella in uso ' +
  'adesso, oppure il file è danneggiato. Rimetti CHIAVE_SERVER (o la password del Superadmin e la ' +
  'stringa di connessione) com’erano quando la copia è stata depositata, poi riprova. ' +
  'La copia resta nello storage fino alla rotazione, quindi non è perduta: se la chiave non si ' +
  'recupera, il backup scaricato sul PC resta la via di ritorno.';

/** Quando una copia conservata esce dalla rotazione per età. */
export function scadenzaArchivio(istante: Date, giorni: number = GIORNI_CONSERVAZIONE): Date {
  return new Date(istante.getTime() + giorni * 24 * 60 * 60 * 1000);
}

/**
 * Le copie da eliminare per tenere l'archivio entro i suoi due tetti.
 *
 * Funzione PURA: si prova nei test, che è l'unico modo di sapere davvero che
 * una rotazione non cancella la copia appena scritta. Le due regole sono
 * indipendenti di proposito — il tetto di numero ferma una raffica di backup,
 * quello di età ferma un archivio dimenticato — e una copia si elimina se
 * supera ALMENO UNA delle due.
 */
export function copieDaRuotare(
  voci: VoceArchivio[],
  ora: number,
  max: number = MAX_COPIE,
  giorni: number = GIORNI_CONSERVAZIONE
): VoceArchivio[] {
  const limite = ora - giorni * 24 * 60 * 60 * 1000;
  const ordinate = [...voci].sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
  return ordinate.filter((v, indice) => indice >= max || v.uploadedAt.getTime() < limite);
}

/** Tutte le voci della cartella, seguendo la paginazione dello storage. */
async function tutteLeVoci(): Promise<VoceArchivio[]> {
  const voci: VoceArchivio[] = [];
  let cursore: string | undefined;
  do {
    const pagina = await list(CARTELLA, { limit: 100, cursor: cursore });
    voci.push(...pagina.voci);
    cursore = pagina.cursore;
  } while (cursore);
  return voci;
}

/**
 * Applica la rotazione: elimina le copie oltre il numero massimo o troppo
 * vecchie. Restituisce quante ne ha tolte.
 *
 * Non deve mai bloccare il deposito: se lo storage non risponde si scrive nei
 * log e si va avanti — la copia che si sta scrivendo adesso conta più della
 * pulizia, e la rotazione successiva arriverà comunque a quelle rimaste.
 */
export async function ruotaArchivio(ora: number = Date.now()): Promise<number> {
  let voci: VoceArchivio[];
  try {
    voci = await tutteLeVoci();
  } catch (e) {
    console.error('[backup-archivio] elenco per la rotazione non riuscito:', e);
    return 0;
  }

  let eliminate = 0;
  for (const v of copieDaRuotare(voci, ora)) {
    try {
      await del(v.url);
      eliminate += 1;
    } catch (e) {
      console.error('[backup-archivio] copia non eliminata:', v.pathname, e);
    }
  }
  if (eliminate > 0) {
    console.info(`[backup-archivio] rotazione: eliminate ${eliminate} copie.`);
  }
  return eliminate;
}

/** Una copia conservata, come la vede il pannello Parametri. */
export interface CopiaArchivio {
  /** Riferimento da passare al download o all'eliminazione. */
  riferimento: string;
  nomeFile: string;
  /** Quando è stata depositata. */
  istante: Date;
  /** Dimensione del file CIFRATO nello storage (quella che si occupa). */
  byte: number;
  /** Quando esce dalla rotazione per età, se non la si elimina prima. */
  scadeIl: Date;
}

/**
 * Deposita un backup nello storage, cifrato con la chiave del server.
 *
 * A DIFFERENZA della copia che precede un ripristino, qui NON si ripiega sul
 * chiaro quando la chiave manca. Quella è una via di ritorno che deve esistere
 * comunque, e un file leggibile è meglio di un file perduto; questa è una copia
 * che resta per settimane su un supporto che non controlliamo, ed è
 * esattamente ciò che l'utente ha chiesto di non avere. Se la chiave non c'è,
 * il deposito fallisce con un messaggio: il download appena fatto resta valido.
 *
 * Il nome del file è quello del backup (data e versione comprese) preceduto da
 * un token casuale: senza il token il file non si nomina, e l'ordine
 * cronologico resta leggibile dall'elenco.
 */
export async function salvaCopiaArchivio(
  nomeFile: string,
  contenuto: string,
  env: Ambiente = process.env
): Promise<CopiaArchivio> {
  const cifrato = cifraConChiaveServer(contenuto, env);
  if (!cifrato) {
    throw new Error(
      'Questo server non ha una chiave con cui cifrare la copia: il backup non è stato conservato. ' +
        `Imposta CHIAVE_SERVER e riprova. ${MESSAGGIO_SENZA_CHIAVE}`
    );
  }

  const istante = new Date();
  const token = crypto.randomUUID();
  // Niente `addRandomSuffix`: l'unicità la dà già il token, e un suffisso
  // aggiuntivo renderebbe illeggibile il nome del file.
  const blob = await put(`${CARTELLA}${token}-${nomeFile}`, cifrato, {
    access: 'private',
    contentType: 'text/plain; charset=utf-8',
  });

  // Dopo la scrittura: la copia appena depositata è la più recente, quindi la
  // rotazione non la tocca. Prima, con il tetto pieno, sarebbe stata lei la
  // prima candidata.
  await ruotaArchivio(istante.getTime());

  return {
    riferimento: String(blob.url),
    nomeFile,
    istante,
    byte: Buffer.byteLength(cifrato, 'utf8'),
    scadeIl: scadenzaArchivio(istante),
  };
}

/**
 * Le copie conservate adesso, dalla più recente.
 *
 * Si leggono TUTTE le pagine: un elenco troncato mostrerebbe meno di quel che
 * c'è, e una copia che non si vede è una copia che non si scarica.
 */
export async function elencoArchivio(ora: number = Date.now()): Promise<CopiaArchivio[]> {
  const voci = await tutteLeVoci();
  const limite = ora - GIORNI_CONSERVAZIONE * 24 * 60 * 60 * 1000;

  const copie: CopiaArchivio[] = [];
  for (const v of voci) {
    if (v.uploadedAt.getTime() < limite) continue;
    // Lo storage locale appiattisce la cartella nel `pathname`, quello di
    // Vercel la tiene nell'indirizzo: si accettano entrambe le forme, e solo
    // quelle (`nomeFileDelRiferimentoArchivio` rifiuta tutto il resto).
    const nomeFile =
      nomeFileDelRiferimentoArchivio(v.url) ?? nomeFileDelRiferimentoArchivio(v.pathname);
    if (nomeFile) {
      copie.push({
        riferimento: v.url,
        nomeFile,
        istante: v.uploadedAt,
        byte: Number(v.size ?? 0),
        scadeIl: scadenzaArchivio(v.uploadedAt),
      });
    }
  }
  return copie.sort((a, b) => b.istante.getTime() - a.istante.getTime());
}

/** Spazio occupato dalle copie conservate, in byte. */
export function spazioOccupatoArchivio(copie: CopiaArchivio[]): number {
  return copie.reduce((tot, c) => tot + (Number.isFinite(c.byte) ? c.byte : 0), 0);
}

/**
 * Elimina una copia conservata.
 *
 * Restituisce false se il riferimento non ha la forma di quelli che generiamo
 * noi: il pannello non deve poter cancellare qualunque cosa stia nello
 * storage, nemmeno se qualcuno gli passa un indirizzo costruito a mano.
 */
export async function eliminaCopiaArchivio(riferimento: string): Promise<boolean> {
  if (!nomeFileDelRiferimentoArchivio(riferimento)) return false;
  await del(riferimento);
  return true;
}

/** Una copia conservata aperta: contenuto in chiaro, nome, byte e se era cifrata. */
export interface CopiaArchivioAperta {
  contenuto: string;
  nomeFile: string;
  byte: number;
  cifrata: boolean;
}

/**
 * Apre una copia conservata e ne restituisce il contenuto IN CHIARO (0.257.10).
 *
 * Serve al ripristino diretto: la copia è la sorgente e non passa più dal
 * disco di chi opera. Il download a blocchi (`apriFlussoArchivio`) resta per
 * la consegna, dove il file può essere grande; qui il contenuto torna intero
 * perché chi chiama deve eseguirlo come script.
 *
 * Se la chiave del server è cambiata dopo il deposito, la decifratura fallisce
 * e si risponde con il messaggio che dice come recuperarla: un file che non si
 * apre non deve sembrare un file vuoto.
 *
 * `null` se il riferimento non è nostro o il file non c'è.
 */
export async function apriCopiaArchivio(
  riferimento: string,
  env: Ambiente = process.env
): Promise<CopiaArchivioAperta | { errore: string } | null> {
  const nomeFile = nomeFileDelRiferimentoArchivio(riferimento);
  if (!nomeFile) return null;

  const risultato = await get(riferimento, { access: 'private' });
  if (!risultato || risultato.statusCode !== 200 || !risultato.stream) return null;

  const testo: string = await new Response(risultato.stream as ReadableStream<Uint8Array>).text();
  // L'archivio nasce sempre cifrato dal server; un file in chiaro può esistere
  // solo se qualcuno l'ha depositato a mano: si legge, invece di rifiutarlo.
  const cifrata = sembraCifrataConChiaveServer(testo);
  const contenuto = cifrata ? decifraConChiaveServer(testo, env) : testo;
  if (contenuto === null) return { errore: MESSAGGIO_ARCHIVIO_NON_APERTO };
  return { contenuto, nomeFile, byte: Buffer.byteLength(contenuto), cifrata };
}

/**
 * Prepara una copia conservata per la consegna, SENZA consumarla.
 *
 * È la differenza che conta rispetto a `/api/backup-sicurezza`: quella copia
 * si elimina appena consegnata, questa è la copia che deve sopravvivere alla
 * perdita del PC. Il flusso si decifra a blocchi con la funzione condivisa
 * (`apriFlussoDeposito`), così il file non entra mai intero in memoria.
 *
 * `null` se il riferimento non è nostro o il file non c'è.
 */
export async function apriFlussoArchivio(
  riferimento: string,
  env: Ambiente = process.env
): Promise<FlussoCopia | { errore: string } | null> {
  const nomeFile = nomeFileDelRiferimentoArchivio(riferimento);
  if (!nomeFile) return null;

  const aperto = await apriFlussoDeposito(
    riferimento,
    nomeFile,
    env,
    `${GIORNI_CONSERVAZIONE} giorni della rotazione`
  );
  if (!aperto) return null;
  if ('errore' in aperto) {
    // Due cause diverse — nessuna chiave, oppure una chiave che non è più
    // quella del deposito — e un solo messaggio che dice come uscirne.
    return { errore: MESSAGGIO_ARCHIVIO_NON_APERTO };
  }
  return aperto;
}
