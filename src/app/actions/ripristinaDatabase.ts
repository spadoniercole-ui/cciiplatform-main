'use server';

// RIPRISTINO COMPLETO del database da un file di backup.
//
// È l'operazione più distruttiva della piattaforma: cancella tutto e
// riscrive. Ciò che la rende accettabile è l'ORDINE dei passi — si valida
// prima e si cancella dopo — e il fatto che si possa provare senza rischiare.
//
// ---------------------------------------------------------------------------
// COME SI PROVA UN RIPRISTINO SENZA FARLO
//
// La prima versione avviava un PGlite temporaneo (Postgres compilato in WASM)
// e ci eseguiva lo script. Funzionava nell'edizione portable e NON sul cloud:
// in una funzione serverless gli asset WASM vanno tracciati a parte e
// l'inizializzazione costa secondi e memoria, contro un tetto di durata. Il
// risultato era una Server Action che moriva senza risposta, con il browser a
// mostrare "An unexpected response was received from the server" proprio sul
// pulsante che precede la cancellazione del database.
//
// Non serviva un secondo motore: PostgreSQL sa gia' fare le prove a vuoto,
// perche' anche le istruzioni di struttura (CREATE, DROP, ALTER) sono
// transazionali. Si apre una transazione, si esegue tutto — cancellazione
// compresa — si guarda com'e' andata, e si annulla con ROLLBACK. Il database
// torna esattamente com'era.
//
// E' migliore su ogni fronte: nessun WASM da tracciare, nessuna
// inizializzazione da secondi, stesso codice nelle due edizioni, e una prova
// PIU' FEDELE — gira sullo stesso motore e sulla stessa versione di Postgres
// che ospita i dati, e verifica anche la cancellazione dello schema
// esistente, che su un database vuoto non poteva emergere.
//
// Il costo e' un blocco temporaneo sulle tabelle durante la prova,
// accettabile per un'operazione da Superadmin. Se la connessione cade a
// meta', Postgres annulla tutto da se': e' il comportamento predefinito.
//
// NOTA CRITICA: lo script del backup contiene un proprio BEGIN/COMMIT. Va
// rimosso (`rimuoviTransazione`), altrimenti quel COMMIT chiuderebbe la
// NOSTRA transazione e la prova a vuoto diventerebbe una cancellazione vera.
// ---------------------------------------------------------------------------

import { cookies } from 'next/headers';
import { pool } from '@/lib/db';
import { decifra } from '@/lib/portableCrypto';
import { improntaToken } from '@/lib/improntaToken';
import {
  leggiBackup,
  sembraCifrato,
  rimuoviTransazione,
  type IntestazioneBackup,
} from '@/lib/backup/leggi';
import { generaBackupCompleto } from '@/lib/backup/completo';
import { salvaBackupSicurezza } from '@/lib/backup/sicurezza';
import { assemblaFrammenti, eliminaFrammenti } from '@/lib/backup/frammentiServer';
import { COOKIE_SESSIONE, richiediSuperadmin } from '@/lib/autorizzazione';
import { dimenticaTabelleGarantite } from '@/db/provision';

export interface RisultatoRipristino {
  success: boolean;
  fase:
    | 'lettura'
    | 'validazione'
    | 'prova'
    | 'backup_sicurezza'
    | 'esecuzione'
    | 'verifica'
    | 'completato';
  /** true se il database NON e' stato toccato: l'errore e' recuperabile. */
  databaseIntatto: boolean;
  intestazione?: IntestazioneBackup;
  problemi?: string[];
  tabelleRipristinate?: number;
  righeRipristinate?: number;
  /**
   * Stato salvato prima del ripristino. Il CONTENUTO non viaggia qui: la
   * risposta di una Server Action viene scartata sopra 4,5 MB, e questo file
   * è più grande del backup che sostituisce. Resta nello storage privato e
   * scende da `/api/backup-sicurezza` (vedi `src/lib/backup/sicurezza.ts`).
   */
  backupSicurezza?: { nomeFile: string; riferimento: string; byte: number };
  /**
   * Dopo un ripristino COMPLETATO: la sessione di chi ha operato esiste ancora?
   *
   * Non si può dedurre dal fatto che il ripristino sia riuscito. La tabella
   * `sessioni` viene sostituita da quella contenuta nel backup: se il backup è
   * di pochi minuti prima la sessione c'è ancora e si continua a lavorare, se
   * è di ieri la sessione non esiste più e occorre rientrare. Lo decide una
   * lettura, non una supposizione — il messaggio a schermo è per l'utente, e
   * mandarlo a rifare il login quando non serve è un errore come il contrario.
   */
  sessioneValida?: boolean;
  error?: string;
}

type Client = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  release: () => void;
};

/**
 * Recupera il contenuto del backup.
 *
 * Due strade, perché i file grandi non possono attraversare una Server
 * Action: sopra i ~4,5 MB la piattaforma di hosting respinge la richiesta
 * prima ancora di invocare la funzione. In quel caso il browser spezza il
 * file in frammenti, li invia con più chiamate, e qui passa solo un
 * riferimento `frammenti:<id>` che viene ricomposto.
 *
 * I frammenti vengono sempre eliminati dopo l'uso: contengono tutte le
 * credenziali della piattaforma, e la regola qui è che i file caricati non si
 * conservano mai.
 */
const PREFISSO_FRAMMENTI = 'frammenti:';

async function recuperaContenuto(riferimento: string): Promise<string> {
  if (!riferimento.startsWith(PREFISSO_FRAMMENTI)) return riferimento;
  return assemblaFrammenti(riferimento.slice(PREFISSO_FRAMMENTI.length));
}

/**
 * Elimina i frammenti temporanei. Non deve mai bloccare il flusso, ma non va
 * saltata: contengono le credenziali della piattaforma e non devono
 * sopravvivere all'operazione.
 */
async function eliminaTemporaneo(riferimento: string): Promise<void> {
  if (!riferimento.startsWith(PREFISSO_FRAMMENTI)) return;
  await eliminaFrammenti(riferimento.slice(PREFISSO_FRAMMENTI.length));
}

async function preparaScript(
  contenutoFile: string,
  passphrase?: string
): Promise<
  { ok: true; sql: string; intestazione?: IntestazioneBackup } | { ok: false; problemi: string[] }
> {
  let testo = contenutoFile;

  if (sembraCifrato(contenutoFile)) {
    if (!passphrase) {
      return {
        ok: false,
        problemi: ['Il file risulta cifrato: serve la passphrase con cui è stato generato.'],
      };
    }
    try {
      testo = decifra(Buffer.from(contenutoFile, 'base64'), passphrase).toString('utf8');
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

  const esito = leggiBackup(testo);
  if (!esito.valido) return { ok: false, problemi: esito.problemi };
  return { ok: true, sql: rimuoviTransazione(testo), intestazione: esito.intestazione };
}

/** Istruzioni di cancellazione dello schema esistente. */
async function istruzioniAzzeramento(client: Client): Promise<string[]> {
  const schemi = await client.query(
    `SELECT nspname FROM pg_catalog.pg_namespace WHERE nspname LIKE 'tenant\\_%'`
  );
  const tabelle = await client.query(
    `SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public'`
  );
  return [
    ...schemi.rows.map((s) => `DROP SCHEMA IF EXISTS "${String(s.nspname)}" CASCADE`),
    ...tabelle.rows.map((t) => `DROP TABLE IF EXISTS "public"."${String(t.tablename)}" CASCADE`),
  ];
}

/** Dopo il ripristino: la sessione che sta chiamando è ancora nel database? */
async function sessioneSopravvissuta(): Promise<boolean> {
  try {
    const token = (await cookies()).get(COOKIE_SESSIONE)?.value;
    if (!token) return false;
    const r = await pool.query('SELECT 1 FROM sessioni WHERE token = $1 AND expires_at > now()', [
      improntaToken(token),
    ]);
    return r.rows.length > 0;
  } catch (error: unknown) {
    // Tabella assente (backup vecchio, senza `sessioni`) o lettura fallita: si
    // assume il caso prudente, cioè che occorra rientrare.
    console.error('[ripristino] verifica della sessione non riuscita:', error);
    return false;
  }
}

async function contaTabelle(client: Client): Promise<number> {
  const t = await client.query(
    `SELECT count(*)::int AS n FROM pg_catalog.pg_tables
      WHERE schemaname = 'public' OR schemaname LIKE 'tenant\\_%'`
  );
  return Number((t.rows[0] as { n: number })?.n ?? 0);
}

/**
 * Prova il ripristino a vuoto: esegue TUTTA l'operazione — cancellazione
 * compresa — dentro una transazione che viene poi annullata. Il database
 * resta esattamente com'era.
 */
export async function provaRipristinoAction(
  contenutoFile: string,
  passphrase?: string
): Promise<RisultatoRipristino> {
  await richiediSuperadmin();
  let contenuto: string;
  try {
    contenuto = await recuperaContenuto(contenutoFile);
  } catch (error: unknown) {
    return {
      success: false,
      fase: 'lettura',
      databaseIntatto: true,
      problemi: [(error as Error).message],
    };
  }

  // preparaScript era fuori da qualunque try: un'eccezione qui (memoria
  // esaurita su un file grande, un'espressione regolare che esplode)
  // usciva dal confine della Server Action, e in produzione Next nasconde il
  // messaggio lasciando solo un digest. Nessuna eccezione deve poter uscire
  // di qui senza una spiegazione leggibile.
  let prep: Awaited<ReturnType<typeof preparaScript>>;
  try {
    prep = await preparaScript(contenuto, passphrase);
  } catch (error: unknown) {
    return {
      success: false,
      fase: 'validazione',
      databaseIntatto: true,
      problemi: [`Lettura del file non riuscita: ${(error as Error).message}`],
    };
  }
  if (!prep.ok) {
    return { success: false, fase: 'validazione', databaseIntatto: true, problemi: prep.problemi };
  }

  let client: Client;
  try {
    client = (await pool.connect()) as Client;
  } catch (error: unknown) {
    return {
      success: false,
      fase: 'prova',
      databaseIntatto: true,
      problemi: [`Connessione al database non riuscita: ${(error as Error).message}`],
    };
  }

  try {
    await client.query('BEGIN');
    try {
      for (const istruzione of await istruzioniAzzeramento(client)) {
        await client.query(istruzione);
      }
      await client.query(prep.sql);
      const tabelle = await contaTabelle(client);

      return {
        success: true,
        fase: 'prova',
        databaseIntatto: true,
        intestazione: prep.intestazione,
        tabelleRipristinate: tabelle,
      };
    } finally {
      // SEMPRE, anche in caso di successo: questa è una prova, non il
      // ripristino. Il `finally` garantisce l'annullamento anche quando si
      // esce dal blocco `try` con un return.
      await client.query('ROLLBACK');
    }
  } catch (error: unknown) {
    return {
      success: false,
      fase: 'prova',
      databaseIntatto: true,
      intestazione: prep.intestazione,
      problemi: [
        `Lo script non è eseguibile: ${(error as Error).message}`,
        'La prova è stata annullata: il database non è stato toccato.',
      ],
    };
  } finally {
    client.release();
  }
}

/**
 * Ripristino vero. Rifà da capo validazione e prova — non si fida di una
 * chiamata precedente, perché fra la prova e la conferma il file caricato
 * potrebbe essere cambiato.
 *
 * Cancellazione ed esecuzione avvengono in UN'UNICA transazione: o riesce
 * tutto, o il database resta com'era. Non esiste più lo stato intermedio
 * "azzerato ma non ripristinato" della versione precedente.
 */
export async function ripristinaDatabaseAction(
  contenutoFile: string,
  passphrase?: string
): Promise<RisultatoRipristino> {
  await richiediSuperadmin();
  const prova = await provaRipristinoAction(contenutoFile, passphrase);
  if (!prova.success) return prova;

  let contenuto: string;
  try {
    contenuto = await recuperaContenuto(contenutoFile);
  } catch (error: unknown) {
    return {
      success: false,
      fase: 'lettura',
      databaseIntatto: true,
      problemi: [(error as Error).message],
    };
  }

  let prep: Awaited<ReturnType<typeof preparaScript>>;
  try {
    prep = await preparaScript(contenuto, passphrase);
  } catch (error: unknown) {
    return {
      success: false,
      fase: 'validazione',
      databaseIntatto: true,
      problemi: [`Lettura del file non riuscita: ${(error as Error).message}`],
    };
  }
  if (!prep.ok) {
    return { success: false, fase: 'validazione', databaseIntatto: true, problemi: prep.problemi };
  }

  // Backup di sicurezza dello stato corrente. In chiaro di proposito:
  // chiedere una seconda passphrase in un momento di emergenza è un modo per
  // perdere anche quella.
  //
  // Il generatore è lo stesso di `/api/backup-database`, chiamato QUI dentro
  // il server: questo file deve esistere prima che si cancelli qualcosa, e non
  // può dipendere dal fatto che il browser abbia scaricato qualcos'altro. Il
  // contenuto però non torna nella risposta (0.256.66): viene depositato
  // nello storage privato e il browser lo scarica dalla rotta in streaming.
  let backupSicurezza: RisultatoRipristino['backupSicurezza'];
  try {
    const b = await generaBackupCompleto();
    const nomeFile = b.nomeFile.replace('.sql', '-PRIMA-DEL-RIPRISTINO.sql');
    const riferimento = await salvaBackupSicurezza(nomeFile, b.contenuto);
    backupSicurezza = { nomeFile, riferimento, byte: b.byte };
  } catch (e) {
    console.error('[ripristino] backup di sicurezza non riuscito:', e);
  }

  if (!backupSicurezza) {
    return {
      success: false,
      fase: 'backup_sicurezza',
      databaseIntatto: true,
      problemi: [
        'Non è stato possibile salvare lo stato corrente prima di procedere.',
        'Il ripristino è stato interrotto: senza una via di ritorno non si cancella nulla.',
      ],
    };
  }

  let client: Client;
  try {
    client = (await pool.connect()) as Client;
  } catch (error: unknown) {
    return {
      success: false,
      fase: 'esecuzione',
      databaseIntatto: true,
      backupSicurezza,
      problemi: [`Connessione al database non riuscita: ${(error as Error).message}`],
    };
  }

  try {
    await client.query('BEGIN');
    try {
      for (const istruzione of await istruzioniAzzeramento(client)) {
        await client.query(istruzione);
      }
      await client.query(prep.sql);

      const tabelle = await contaTabelle(client);
      const attese = prova.intestazione?.tabelle ?? null;

      if (attese !== null && tabelle !== attese) {
        // Discrepanza: si annulla, invece di lasciare un database dubbio.
        await client.query('ROLLBACK');
        return {
          success: false,
          fase: 'verifica',
          databaseIntatto: true,
          backupSicurezza,
          problemi: [
            `Il backup dichiarava ${attese} tabelle, dopo il ripristino ne risultano ${tabelle}.`,
            'L’operazione è stata annullata: il database è rimasto quello di prima.',
          ],
        };
      }

      await client.query('COMMIT');
      // Gli schemi sono stati cancellati e riscritti dal backup: il DDL già
      // eseguito in questo processo non vale più per loro.
      dimenticaTabelleGarantite();
      await eliminaTemporaneo(contenutoFile);
      return {
        success: true,
        fase: 'completato',
        databaseIntatto: false,
        intestazione: prova.intestazione,
        tabelleRipristinate: tabelle,
        righeRipristinate: prova.intestazione?.righe ?? undefined,
        backupSicurezza,
        sessioneValida: await sessioneSopravvissuta(),
      };
    } catch (error: unknown) {
      await client.query('ROLLBACK');
      return {
        success: false,
        fase: 'esecuzione',
        // Annullata per intero: il database è quello di prima.
        databaseIntatto: true,
        backupSicurezza,
        problemi: [
          `Ripristino non riuscito: ${(error as Error).message}`,
          'L’operazione è stata annullata per intero: il database è rimasto quello di prima.',
        ],
      };
    }
  } finally {
    client.release();
  }
}
