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
// locale dei blob nel portable e nell'edizione server). Il riferimento è reso
// non indovinabile da un token casuale nel nome, e la copia viene eliminata
// appena il download è completato.
//
// CIFRATA A RIPOSO (0.257.0) — prima restava in chiaro perché «chiedere una
// seconda passphrase in un momento di emergenza è un modo per perdere anche
// quella». Vero, ma la passphrase giusta non è una seconda password da
// ricordare: è una chiave che il server ha già (`src/lib/chiaveServer.ts`).
// Il file nello storage è cifrato, e chi lo scarica riceve il testo in chiaro
// — la rotta decifra mentre consegna. Così il contenuto non esiste in chiaro
// su un supporto che non controlliamo, e la via di ritorno resta automatica.
//
// Funzioni di SERVIZIO: stanno fuori da un file 'use server' perché
// restituiscono il contenuto del backup, e in un file 'use server' ogni
// funzione esportata diventerebbe un endpoint richiamabile dal browser.

import crypto from 'node:crypto';
import { del, get, list, put, type VoceArchivio } from '@/lib/blobStore';
import {
  cifraConChiaveServer,
  decifraConChiaveServer,
  decifratoreAFlusso,
  INTESTAZIONE_CIFRATA,
  sembraCifrataConChiaveServer,
  type Ambiente,
} from '@/lib/chiaveServer';
// La forma dei riferimenti (e delle due cartelle) vive in un modulo senza
// import, condiviso con l'archivio delle copie conservate (0.257.10).
import { nomeFileDelRiferimentoSicurezza as nomeFileDelRiferimento } from './depositi';

export { nomeFileDelRiferimento };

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

/** Le copie più vecchie della scadenza. Funzione pura: si prova nei test. */
export function copieScadute(
  voci: VoceArchivio[],
  ora: number,
  ore: number = ORE_SCADENZA
): VoceArchivio[] {
  const limite = ora - ore * 60 * 60 * 1000;
  return voci.filter((v) => v.uploadedAt.getTime() < limite);
}

/** Quando scade una copia depositata in un certo istante. */
export function scadenzaCopia(istante: Date, ore: number = ORE_SCADENZA): Date {
  return new Date(istante.getTime() + ore * 60 * 60 * 1000);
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
 *
 * Il contenuto viene cifrato con la chiave del server quando c'è: se non c'è
 * (nessuna variabile utile a derivarla) si conserva in chiaro e lo si scrive
 * nei log, perché un file leggibile è meglio di un file perduto — ma chi
 * gestisce il server deve poterlo sapere.
 */
export async function salvaBackupSicurezza(nomeFile: string, contenuto: string): Promise<string> {
  // Prima di scrivere, si fa pulizia: è il momento in cui una copia vecchia
  // non serve più a nessuno, e così non occorre un lavoro pianificato a
  // parte. Costa un elenco, non blocca il ripristino.
  await eliminaCopieScadute();

  const token = crypto.randomUUID();
  const daScrivere = cifraConChiaveServer(contenuto);
  if (!daScrivere) {
    console.warn(
      '[backup-sicurezza] nessuna chiave del server disponibile: la copia viene conservata IN CHIARO.'
    );
  }
  // Niente `addRandomSuffix`: l'unicità la dà già il token, e un suffisso
  // aggiuntivo renderebbe illeggibile il nome del file (che è quello che
  // finisce sul disco di chi scarica).
  const blob = await put(`${CARTELLA}${token}-${nomeFile}`, daScrivere ?? contenuto, {
    access: 'private',
    contentType: 'application/sql; charset=utf-8',
  });
  return String(blob.url);
}

/**
 * Il messaggio per la copia che non si apre, con CHE COSA FARE (0.257.1).
 *
 * Chi arriva qui ha appena ripristinato e sta cercando la via di ritorno: dire
 * solo «la chiave è diversa» lascia la copia nello storage e nessuna idea di
 * come riprenderla. Le tre strade sono quelle che esistono davvero.
 */
export const MESSAGGIO_COPIA_NON_APERTA =
  'La copia non si apre: o è stata cifrata con una chiave del server diversa da quella in uso adesso, ' +
  'oppure il file è danneggiato. Per recuperarla rimetti la password del Superadmin o la stringa di ' +
  'connessione com’erano quando la copia è stata depositata, oppure imposta CHIAVE_SERVER con la chiave ' +
  'di allora, poi scarica di nuovo: la copia resta nello storage fino alla scadenza delle 24 ore. ' +
  'Se nessuna di queste è possibile, usa il backup completo generato dal pannello, che è in chiaro.';

/** Il messaggio per quando il server non ha proprio una chiave. */
export const MESSAGGIO_SENZA_CHIAVE =
  'La copia è cifrata, ma questo server non ha nessuna chiave con cui decifrarla: ' +
  'imposta CHIAVE_SERVER (la stessa usata quando la copia è stata depositata) e riprova. ' +
  'La copia resta nello storage fino alla scadenza delle 24 ore, quindi non è perduta.';

/** Una copia aperta: contenuto in chiaro, nome, byte e se era cifrata. */
export interface CopiaAperta {
  contenuto: string;
  nomeFile: string;
  byte: number;
  /** true se nello storage era cifrata con la chiave del server. */
  cifrata: boolean;
}

/**
 * Apre una copia e ne restituisce il contenuto IN CHIARO.
 *
 * La decifratura avviene qui e non nel chiamante perché i due chiamanti sono
 * la rotta di download (che deve consegnare un .sql leggibile) e il ripristino
 * diretto (che deve eseguirlo). Se la chiave del server è cambiata dopo il
 * deposito, la decifratura fallisce e si dice: un file che non si apre non
 * deve sembrare un file vuoto.
 */
export async function apriBackupSicurezza(
  riferimento: string
): Promise<CopiaAperta | { errore: string } | null> {
  const nomeFile = nomeFileDelRiferimento(riferimento);
  if (!nomeFile) return null;

  const risultato = await get(riferimento, { access: 'private' });
  if (!risultato || risultato.statusCode !== 200 || !risultato.stream) return null;

  const testo: string = await new Response(risultato.stream as ReadableStream<Uint8Array>).text();
  const cifrata = sembraCifrataConChiaveServer(testo);
  const contenuto = cifrata ? decifraConChiaveServer(testo) : testo;
  if (contenuto === null) return { errore: MESSAGGIO_COPIA_NON_APERTA };
  return { contenuto, nomeFile, byte: Buffer.byteLength(contenuto), cifrata };
}

/**
 * Da base64 a byte, a blocchi, senza mai tenere il file intero.
 *
 * Il base64 arriva a pezzi di dimensione arbitraria: la coda incompleta si
 * accumula e si completa con il pezzo successivo, perché decodificarne tre
 * caratteri alla volta produrrebbe byte sbagliati invece di un errore.
 */
export function decodificaBase64(): TransformStream<Uint8Array, Uint8Array> {
  const testo = new TextDecoder();
  let resto = '';

  return new TransformStream<Uint8Array, Uint8Array>({
    transform(pezzo, controller) {
      resto = (resto + testo.decode(pezzo, { stream: true })).replace(/\s+/g, '');
      const intero = resto.length - (resto.length % 4);
      if (intero === 0) return;
      const blocco = resto.slice(0, intero);
      resto = resto.slice(intero);
      controller.enqueue(new Uint8Array(Buffer.from(blocco, 'base64')));
    },
    flush(controller) {
      resto = (resto + testo.decode()).replace(/\s+/g, '');
      if (resto.length > 0) controller.enqueue(new Uint8Array(Buffer.from(resto, 'base64')));
    },
  });
}

/**
 * Legge i primi byte di un flusso e restituisce il resto come flusso a sé.
 *
 * `coda` NON contiene i byte già letti: chi li vuole tutti deve rimetterli
 * davanti con `unisci`. Serve così perché la consegna di una copia cifrata
 * dell'intestazione non sa che farsene, mentre quella in chiaro deve
 * conservarla.
 */
async function leggiPrefisso(
  sorgente: ReadableStream<Uint8Array>,
  quanti: number
): Promise<{ primi: Buffer; coda: ReadableStream<Uint8Array> }> {
  const lettore = sorgente.getReader();
  const pezzi: Uint8Array[] = [];
  let letti = 0;
  while (letti < quanti) {
    const { done, value } = await lettore.read();
    if (done || !value) break;
    pezzi.push(value);
    letti += value.byteLength;
  }
  const primi = Buffer.concat(pezzi.map((p) => Buffer.from(p)));
  const coda = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await lettore.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(ragione) {
      return lettore.cancel(ragione);
    },
  });
  return { primi, coda };
}

/** Rimette davanti a un flusso i byte già letti da `leggiPrefisso`. */
function unisci(primi: Buffer, coda: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const lettore = coda.getReader();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (primi.length > 0) controller.enqueue(new Uint8Array(primi));
    },
    async pull(controller) {
      const { done, value } = await lettore.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(ragione) {
      return lettore.cancel(ragione);
    },
  });
}

/** Un file pronto per essere consegnato: byte in chiaro, nome e se era cifrato. */
export interface FlussoCopia {
  nomeFile: string;
  cifrata: boolean;
  flusso: ReadableStream<Uint8Array>;
}

/**
 * Prepara una copia per la consegna SENZA caricarla in memoria (0.257.1).
 *
 * PERCHÉ NON BASTAVA `apriBackupSicurezza`. Quella restituisce il testo intero:
 * su una copia di centinaia di megabyte il processo teneva insieme il base64
 * (un terzo in più), i byte cifrati e il testo decifrato, e la rotta poteva
 * esaurire la memoria proprio nel momento in cui quel file è l'unica via di
 * ritorno. Qui il file non entra mai intero: si legge l'intestazione, si
 * decodifica da base64 a blocchi e si decifra a blocchi.
 *
 * IL TAG GCM SI VERIFICA ALLA FINE, quindi una prima passata percorre il file
 * senza consegnarlo e ne butta l'uscita: se la chiave è quella sbagliata si
 * risponde 409 con `MESSAGGIO_COPIA_NON_APERTA` PRIMA che parta un byte, invece
 * di consegnare un .sql che si interrompe a metà. Costa una seconda lettura
 * dallo storage, che è il prezzo giusto per non consegnare un file rotto con
 * l'aria di essere intero.
 *
 * `null` se il riferimento non è nostro o il file non c'è.
 */
export async function apriFlussoCopiaSicurezza(
  riferimento: string,
  env: Ambiente = process.env
): Promise<FlussoCopia | { errore: string } | null> {
  const nomeFile = nomeFileDelRiferimento(riferimento);
  if (!nomeFile) return null;
  return apriFlussoDeposito(riferimento, nomeFile, env);
}

/**
 * Il corpo condiviso della consegna: decifra a blocchi un deposito cifrato.
 *
 * Estratto in 0.257.9 perché ora i depositi sono due — le copie di sicurezza
 * (ventiquattro ore, consumate dal download) e l'archivio delle copie
 * conservate (trenta giorni, mai consumate). La decifratura è la stessa e non
 * deve esistere in due copie: la prima che invecchia è quella che consegna un
 * file troncato proprio quando serve.
 *
 * Il chiamante ha già validato il riferimento e ricavato `nomeFile`.
 * `descrizioneScadenza` entra nel messaggio del caso «la copia c'era un
 * istante fa e adesso non c'è più»: le due cartelle hanno vite diverse e il
 * testo deve dire quella giusta.
 */
export async function apriFlussoDeposito(
  riferimento: string,
  nomeFile: string,
  env: Ambiente = process.env,
  descrizioneScadenza = '24 ore'
): Promise<FlussoCopia | { errore: string } | null> {
  const quanti = Buffer.byteLength(INTESTAZIONE_CIFRATA, 'utf8');
  const apertura = await get(riferimento, { access: 'private' });
  if (!apertura || apertura.statusCode !== 200 || !apertura.stream) return null;

  const { primi, coda } = await leggiPrefisso(
    apertura.stream as ReadableStream<Uint8Array>,
    quanti
  );
  const cifrata =
    primi.length >= quanti && primi.subarray(0, quanti).toString('utf8') === INTESTAZIONE_CIFRATA;

  // Copia in chiaro (chiave del server assente al momento del deposito): si
  // consegna così com'è, senza toccarla.
  if (!cifrata) return { nomeFile, cifrata: false, flusso: unisci(primi, coda) };

  if (!decifratoreAFlusso(env)) return { errore: MESSAGGIO_SENZA_CHIAVE };

  // Il base64 che sta DOPO l'intestazione: il primo pezzo letto può contenere
  // tutto il file (i flussi dello storage non hanno una dimensione di blocco
  // garantita), quindi non basta la coda.
  const corpo = unisci(primi.subarray(quanti), coda);

  try {
    await corpo
      .pipeThrough(decodificaBase64())
      .pipeThrough(decifratoreAFlusso(env)!)
      .pipeTo(
        new WritableStream<Uint8Array>({
          write() {
            // L'uscita si butta: questa passata serve solo a far parlare il tag.
          },
        })
      );
  } catch {
    return { errore: MESSAGGIO_COPIA_NON_APERTA };
  }

  const seconda = await get(riferimento, { access: 'private' });
  if (!seconda || seconda.statusCode !== 200 || !seconda.stream) {
    return {
      errore: `La copia risultava leggibile un istante fa e adesso non c’è più: rilancia il download dal pannello Parametri. Se manca anche lì, è stata eliminata dopo la scadenza (${descrizioneScadenza}).`,
    };
  }
  const ripreso = await leggiPrefisso(seconda.stream as ReadableStream<Uint8Array>, quanti);
  const dati = unisci(ripreso.primi.subarray(quanti), ripreso.coda);
  return {
    nomeFile,
    cifrata: true,
    flusso: dati.pipeThrough(decodificaBase64()).pipeThrough(decifratoreAFlusso(env)!),
  };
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
  /** Dimensione in byte del file che si scaricherebbe. */
  byte: number;
  /** Quando sparisce da sola, se nessuno la scarica. */
  scadeIl: Date;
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
export async function elencoCopieSicurezza(ora: number = Date.now()): Promise<CopiaSicurezza[]> {
  const voci: VoceArchivio[] = [];
  let cursore: string | undefined;
  do {
    const pagina = await list(CARTELLA, { limit: 100, cursor: cursore });
    voci.push(...pagina.voci);
    cursore = pagina.cursore;
  } while (cursore);

  // Le scadute si tolgono dall'elenco anche prima che la pulizia le cancelli:
  // una riga che dice «scade fra -3 ore» non è una riga.
  const vive = voci.filter((v) => v.uploadedAt.getTime() >= ora - ORE_SCADENZA * 60 * 60 * 1000);

  const copie: CopiaSicurezza[] = [];
  for (const v of vive) {
    // Lo storage locale appiattisce la cartella nel `pathname`, quello di
    // Vercel la tiene nell'indirizzo: si accettano entrambe le forme, e solo
    // quelle (`nomeFileDelRiferimento` rifiuta tutto il resto).
    const nomeFile = nomeFileDelRiferimento(v.url) ?? nomeFileDelRiferimento(v.pathname);
    if (nomeFile) {
      copie.push({
        riferimento: v.url,
        nomeFile,
        istante: v.uploadedAt,
        byte: Number(v.size ?? 0),
        scadeIl: scadenzaCopia(v.uploadedAt),
      });
    }
  }
  return copie.sort((a, b) => b.istante.getTime() - a.istante.getTime());
}

/** Spazio occupato dalle copie, in byte. */
export function spazioOccupato(copie: CopiaSicurezza[]): number {
  return copie.reduce((tot, c) => tot + (Number.isFinite(c.byte) ? c.byte : 0), 0);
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
