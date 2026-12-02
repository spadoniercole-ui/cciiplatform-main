// src/lib/backup/fileRipristino.ts
//
// IL FILE DEL RIPRISTINO: DA DOVE ARRIVA E CHE COSA DIVENTA PRIMA DI TOCCARE
// QUALCOSA (0.257.5).
//
// Il ripristino completo e quello di un solo spazio leggono lo stesso file e
// devono ricavarne le stesse cose: il testo (dai frammenti, da una copia di
// sicurezza o direttamente), lo script senza BEGIN/COMMIT, l'intestazione, gli
// avvisi di versione, gli spazi che contiene e le righe attese tabella per
// tabella. Prima ognuno aveva la sua copia di questi passaggi, e le copie
// divergevano: la stessa operazione decifrava il file due volte — una per la
// prova e una per l'esecuzione — e il ripristino di uno spazio contava le
// righe attese per conto suo.
//
// Funzioni di SERVIZIO, senza 'use server': `recuperaContenuto` restituisce un
// backup completo, cioè tutte le credenziali della piattaforma, e in un file
// 'use server' ogni funzione esportata diventerebbe un endpoint richiamabile
// dal browser.

import { decifra } from '@/lib/portableCrypto';
import { APP_VERSION } from '@/lib/appVersion';
import { assemblaFrammenti, eliminaFrammenti } from './frammentiServer';
import { generaBackupCompleto } from './completo';
import { leggiBackup, rimuoviTransazione, sembraCifrato, type IntestazioneBackup } from './leggi';
import { apriBackupSicurezza, salvaBackupSicurezza } from './sicurezza';
import { apriCopiaArchivio } from './archivio';
import { depositoDelRiferimento, nomeFileDelDeposito } from './depositi';
import { avvisiVersione, type AvvisoVersione } from './versione';
import { righeAtteseNelBackup, schemiTenantNelBackup } from './spazio';

// I prefissi stanno in un modulo senza import, perché il pannello (Client
// Component) deve usarli senza trascinarsi dietro questo file. Qui si
// ri-esportano: chi già li importa da qui non cambia una riga.
import { PREFISSO_COPIA, PREFISSO_FRAMMENTI } from './riferimenti';
export { PREFISSO_COPIA, PREFISSO_FRAMMENTI };

/**
 * Recupera il contenuto del backup.
 *
 * Tre strade, perché i file grandi non possono attraversare una Server
 * Action: sopra i ~4,5 MB la piattaforma di hosting respinge la richiesta
 * prima ancora di invocare la funzione. In quel caso il browser spezza il
 * file in frammenti, li invia con più chiamate, e qui passa solo un
 * riferimento `frammenti:<id>` che viene ricomposto.
 *
 * La terza strada è `copia:<riferimento>`: una copia depositata dallo storage,
 * che si apre e si decifra con la chiave del server. Serve al ripristino
 * diretto, dove il file non passa più dal disco di chi opera.
 *
 * I frammenti contengono tutte le credenziali della piattaforma, e la regola
 * qui è che i file caricati non si conservano mai: si eliminano quando la
 * prova fallisce e in ogni uscita del ripristino (vedi `eliminaTemporaneo`).
 * Per quello che non si può intercettare — la funzione spenta dal tetto di
 * durata, la pagina chiusa a metà — c'è la scadenza di
 * `src/lib/backup/frammentiServer.ts`.
 */
export async function recuperaContenuto(riferimento: string): Promise<string> {
  if (riferimento.startsWith(PREFISSO_FRAMMENTI)) {
    return assemblaFrammenti(riferimento.slice(PREFISSO_FRAMMENTI.length));
  }
  if (riferimento.startsWith(PREFISSO_COPIA)) {
    const rif = riferimento.slice(PREFISSO_COPIA.length);
    // Due depositi, un solo protocollo: le copie di sicurezza (ventiquattro
    // ore, consumate dal download) e quelle conservate (rotazione a trenta
    // giorni, mai consumate). Il ripristino non deve sapere da quale dei due
    // arriva il clic, ma deve rifiutare tutto ciò che non è nostro (0.257.10).
    const deposito = depositoDelRiferimento(rif);
    if (!deposito) {
      throw new Error('Il riferimento non è una copia depositata di questa piattaforma.');
    }
    const aperta =
      deposito === 'archivio' ? await apriCopiaArchivio(rif) : await apriBackupSicurezza(rif);
    if (!aperta) {
      throw new Error(
        'La copia non è più nello storage: è stata eliminata o è uscita dalla rotazione.'
      );
    }
    if ('errore' in aperta) throw new Error(aperta.errore);
    return aperta.contenuto;
  }
  return riferimento;
}

/**
 * Elimina i frammenti temporanei. Non deve mai bloccare il flusso, ma non va
 * saltata: contengono le credenziali della piattaforma e non devono
 * sopravvivere all'operazione.
 *
 * Una copia NON si elimina: è la via di ritorno, e vive fino alla scadenza.
 */
export async function eliminaTemporaneo(riferimento: string): Promise<void> {
  if (!riferimento.startsWith(PREFISSO_FRAMMENTI)) return;
  await eliminaFrammenti(riferimento.slice(PREFISSO_FRAMMENTI.length));
}

/** Il file preparato: quel che serve sia alla prova a vuoto sia all'esecuzione. */
export interface Preparato {
  /** Lo script senza BEGIN/COMMIT: la transazione la apre chi lo esegue. */
  sql: string;
  intestazione?: IntestazioneBackup;
  avvisi: AvvisoVersione[];
  /** Gli spazi presenti nel file, per il ripristino di uno solo. */
  schemiTenant: string[];
  /** Righe dichiarate per tabella (`schema.tabella`), tabelle vuote comprese. */
  atteseRighe: Map<string, number>;
}

export type EsitoPreparazione = ({ ok: true } & Preparato) | { ok: false; problemi: string[] };

/**
 * Decifra (se serve), valida e legge il file UNA VOLTA SOLA.
 *
 * Perché una volta: la prova a vuoto e l'esecuzione vera ricevono lo stesso
 * oggetto. Prima `preparaScript` veniva chiamata due volte con lo stesso
 * contenuto, e ogni volta rileggeva il file intero — con una decifratura
 * AES-GCM completa quando era cifrato. Due letture sono anche due occasioni
 * di non accorgersi che il file è cambiato fra l'una e l'altra.
 *
 * Un'eccezione (memoria esaurita su un file grande, un'espressione regolare
 * che esplode) non deve uscire dal confine della Server Action: chi chiama
 * deve catturarla e trasformarla in un messaggio, non lasciarla diventare un
 * digest di Next.
 */
export async function preparaFile(
  contenuto: string,
  passphrase?: string
): Promise<EsitoPreparazione> {
  let testo = contenuto;

  if (sembraCifrato(contenuto)) {
    if (!passphrase) {
      return {
        ok: false,
        problemi: ['Il file risulta cifrato: serve la passphrase con cui è stato generato.'],
      };
    }
    try {
      testo = decifra(Buffer.from(contenuto, 'base64'), passphrase).toString('utf8');
    } catch {
      // AES-GCM ha un tag di autenticazione: una passphrase errata fallisce
      // qui, non produce testo plausibile.
      return {
        ok: false,
        problemi: [
          'Decifratura non riuscita: la passphrase è errata, oppure il file è danneggiato.',
        ],
      };
    }
  }

  const letto = leggiBackup(testo);
  if (!letto.valido) return { ok: false, problemi: letto.problemi };

  const sql = rimuoviTransazione(testo);
  return {
    ok: true,
    sql,
    intestazione: letto.intestazione,
    avvisi: avvisiVersione(
      letto.intestazione?.versioneApp ?? null,
      APP_VERSION,
      letto.intestazione?.tabelle ?? null
    ),
    schemiTenant: schemiTenantNelBackup(sql),
    atteseRighe: righeAtteseNelBackup(sql),
  };
}

/** Una copia dello stato corrente, pronta da scaricare. */
export interface CopiaPrimaDelRipristino {
  nomeFile: string;
  riferimento: string;
  byte: number;
}

/**
 * Genera lo stato ATTUALE del database e lo deposita nello storage, cifrato
 * con la chiave del server.
 *
 * Automatico, senza chiedere una seconda passphrase: chiederla in un momento
 * di emergenza è un modo per perdere anche quella. Il generatore è lo stesso
 * di `/api/backup-database`, chiamato qui dentro il server: il file deve
 * esistere PRIMA che si cancelli qualcosa, e non può dipendere dal fatto che
 * il browser abbia scaricato qualcos'altro.
 *
 * `suffisso` sostituisce l'estensione `.sql` nel nome (per esempio
 * `-PRIMA-DEL-RIPRISTINO.sql`, oppure con lo schema in mezzo).
 *
 * Lancia: chi chiama decide che cosa dire e se fermare il ripristino — senza
 * una via di ritorno non si cancella nulla.
 */
export async function salvaCopiaPrimaDelRipristino(
  suffisso: string
): Promise<CopiaPrimaDelRipristino> {
  const b = await generaBackupCompleto();
  const nomeFile = b.nomeFile.replace('.sql', suffisso);
  const riferimento = await salvaBackupSicurezza(nomeFile, b.contenuto);
  return { nomeFile, riferimento, byte: b.byte };
}
