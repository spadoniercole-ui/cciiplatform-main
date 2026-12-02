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
//
// ---------------------------------------------------------------------------
// QUELLO CHE È CAMBIATO NELLA 0.257.0
//
// 1. UN RIPRISTINO ALLA VOLTA. Due ripristini contemporanei — due finestre,
//    due Superadmin, o un secondo clic mentre il primo è ancora in corso —
//    si sarebbero cancellati il database a vicenda. Un lock applicativo
//    (`src/lib/backup/blocco.ts`) lo impedisce: il secondo riceve una
//    spiegazione, non un database rotto. Sorprendentemente, questa era la
//    sola condizione mai provata davvero: si prova sempre da soli.
//
// 2. SI CONTANO LE RIGHE, NON SOLO LE TABELLE. Prima la verifica diceva
//    «il file dichiara N tabelle, ne risultano N»: un ripristino che perde
//    metà delle righe di una tabella passava. Adesso, DENTRO la transazione,
//    si confrontano i `count(*)` con gli INSERT scritti nel file, tabella per
//    tabella, e in caso di differenza si annulla tutto.
//
//    Dalla 0.257.5 il conteggio comprende le tabelle VUOTE (una tabella che
//    non è tornata non si legge, e il confronto la segnala): è lo stesso
//    controllo che diceva il numero di tabelle, fatto su ogni tabella invece
//    che sul totale. Il confronto separato «N tabelle dichiarate / N trovate»
//    è stato tolto, e con lui un conteggio che poteva sbagliare da solo.
//
// 3. LA VERSIONE DEL BACKUP SI CONFRONTA CON QUELLA INSTALLATA. Un file di
//    tre consegne fa non ha le tabelle aggiunte dopo: il ripristino ora lo
//    dice PRIMA, invece di lasciare che sia una pagina vuota a scoprirlo.
//
// 4. IL REGISTRO SOPRAVVIVE AL RIPRISTINO. Chi, quando, da quale file, con
//    quale copia di sicurezza: le righe si leggono prima del COMMIT e si
//    riscrivono dopo (vedi `src/lib/backup/registro.ts`).
//
// 5. SI PUÒ RIPRISTINARE DIRETTAMENTE UNA COPIA DI SICUREZZA. Fino a ieri
//    per tornare a quella copia bisognava scaricarla e ricaricarla — con il
//    file che passa dal disco di chi opera e la copia eliminata al download.
//    Adesso la copia è la sorgente, e non viene consumata: resta la via di
//    ritorno finché non scade.
//
// 6. LA COPIA DI SICUREZZA È CIFRATA A RIPOSO (vedi `sicurezza.ts`).
//
// 7. DALLA 0.257.10 ANCHE UNA COPIA CONSERVATA SUL SERVER È UNA SORGENTE.
//    Le due cartelle hanno vite opposte, ma per il ripristino sono lo stesso
//    genere di cosa: `copia:<riferimento>` apre l'una o l'altra a seconda
//    della forma, e la prova a vuoto, il backup dello stato corrente e la
//    verifica delle righe sono gli stessi passi. Nessun percorso nuovo: solo
//    un riconoscimento che non si ferma più alla prima cartella.
// ---------------------------------------------------------------------------

import crypto from 'node:crypto';
import { pool } from '@/lib/db';
import { type IntestazioneBackup } from '@/lib/backup/leggi';
import { nomeFileDelDeposito } from '@/lib/backup/depositi';
import { richiediSuperadmin } from '@/lib/autorizzazione';
import { dimenticaTabelleGarantite } from '@/db/provision';
import { type AvvisoVersione } from '@/lib/backup/versione';
import { confrontaRighe, type RigaIncoerente } from '@/lib/backup/spazio';
import { leggiRegistro, type VoceRegistro } from '@/lib/backup/registro';
import { prendiBlocco, rilasciaBlocco } from '@/lib/backup/blocco';
import {
  PREFISSO_COPIA,
  eliminaTemporaneo,
  preparaFile,
  recuperaContenuto,
  salvaCopiaPrimaDelRipristino,
  type EsitoPreparazione,
  type Preparato,
} from '@/lib/backup/fileRipristino';
import {
  apriConnessione,
  chiStaOperando,
  contaRighe,
  istruzioniAzzeramento,
  registroDopoIlRipristino,
  registroPrimaDelRipristino,
  reinserisciSessione,
  rigaDellaSessioneCorrente,
  sessioniAttiveOltre,
  sessioneSopravvissuta,
  tokenCorrente,
  type Client,
} from '@/lib/backup/orchestrazione';

export interface RisultatoRipristino {
  success: boolean;
  fase:
    | 'lettura'
    | 'validazione'
    | 'blocco'
    | 'prova'
    | 'backup_sicurezza'
    | 'esecuzione'
    | 'verifica'
    | 'completato';
  /**
   * true se il database NON e' stato toccato, false se lo e' stato, null se non
   * lo sappiamo.
   *
   * Il `null` esiste per il caso in cui la risposta non arrivi affatto: la
   * richiesta può non essere mai arrivata, oppure essere arrivata, aver fatto
   * il lavoro e aver perso solo la risposta. Dire «intatto» o «non integro» in
   * quel momento sarebbe un'affermazione che nessuno ha verificato: il
   * pannello dice «esito ignoto» e indica cosa guardare per saperne di più.
   */
  databaseIntatto: boolean | null;
  intestazione?: IntestazioneBackup;
  problemi?: string[];
  /** Che cosa aspettarsi dalla versione del file rispetto a quella installata. */
  avvisi?: AvvisoVersione[];
  /** Gli spazi presenti nel file: servono al ripristino di un solo spazio. */
  schemiTenant?: string[];
  /** Quanti altri utenti collegati perderanno la sessione. */
  sessioniAttive?: number;
  tabelleRipristinate?: number;
  righeRipristinate?: number;
  /** Tabelle le cui righe non corrispondevano a quelle scritte nel file. */
  righeIncoerenti?: RigaIncoerente[];
  /**
   * Stato salvato prima del ripristino. Il CONTENUTO non viaggia qui: la
   * risposta di una Server Action viene scartata sopra 4,5 MB, e questo file
   * è più grande del backup che sostituisce. Resta nello storage privato e
   * scende da `/api/backup-sicurezza` (vedi `src/lib/backup/sicurezza.ts`).
   */
  backupSicurezza?: { nomeFile: string; riferimento: string; byte: number };
  /**
   * Dopo un ripristino COMPLETATO: la sessione di chi ha operato si può usare?
   *
   * Non si può dedurre dal fatto che il ripristino sia riuscito. La tabella
   * `sessioni` viene sostituita da quella contenuta nel backup, quindi il
   * server rimette la riga della sessione corrente dopo il COMMIT (vedi
   * `reinserisciSessione`). L'inserimento però può non riuscire — un backup
   * molto vecchio, una tabella riscritta dal file — e allora occorre rientrare.
   * Lo decide una lettura del database appena ripristinato, non una
   * supposizione: mandare a rifare il login chi non deve è un errore come il
   * contrario.
   */
  sessioneValida?: boolean;
  error?: string;
}

/** Nome del file per il registro: il browser può dire qualunque cosa. */
function nomeFilePulito(nome?: string): string | null {
  if (!nome) return null;
  // Caratteri di controllo tolti uno per uno, non con un'espressione
  // regolare: un intervallo che li nomina è esattamente ciò che la regola
  // `no-control-regex` vieta, e la variante esplicita si legge meglio.
  const pulito = Array.from(nome)
    .filter((c) => {
      const codice = c.codePointAt(0) ?? 0;
      return codice >= 0x20 && codice !== 0x7f;
    })
    .join('')
    .trim();
  return pulito ? pulito.slice(0, 200) : null;
}

/**
 * Prepara il file e, se non si può, la risposta già pronta per il pannello.
 *
 * `preparaFile` era fuori da qualunque try: un'eccezione (memoria esaurita su
 * un file grande, un'espressione regolare che esplode) usciva dal confine
 * della Server Action, e in produzione Next nasconde il messaggio lasciando
 * solo un digest. Nessuna eccezione deve poter uscire senza una spiegazione
 * leggibile, e la stessa preparazione serve a due chiamanti.
 */
async function preparaOErrore(
  contenuto: string,
  passphrase?: string
): Promise<{ ok: true; prep: Preparato } | { ok: false; esito: RisultatoRipristino }> {
  let prep: EsitoPreparazione;
  try {
    prep = await preparaFile(contenuto, passphrase);
  } catch (error: unknown) {
    return {
      ok: false,
      esito: {
        success: false,
        fase: 'validazione',
        databaseIntatto: true,
        problemi: [`Lettura del file non riuscita: ${(error as Error).message}`],
      },
    };
  }
  if (!prep.ok) {
    return {
      ok: false,
      esito: {
        success: false,
        fase: 'validazione',
        databaseIntatto: true,
        problemi: prep.problemi,
      },
    };
  }
  return { ok: true, prep };
}

/**
 * Prova il ripristino a vuoto: esegue TUTTA l'operazione — cancellazione
 * compresa — dentro una transazione che viene poi annullata. Il database
 * resta esattamente com'era.
 *
 * Riceve il file GIÀ preparato: la prova e l'esecuzione vera condividono la
 * stessa lettura, invece di decifrare e rileggere il file una volta per una.
 *
 * Le righe non si verificano qui: la prova serve a sapere se lo script gira,
 * e la verifica è dell'esecuzione. Il numero di tabelle è quello che il file
 * descrive — tabelle vuote comprese — non un conteggio del catalogo: se ne
 * manca una, è il confronto delle righe a nominarla.
 *
 * Funzione interna: non verifica il chiamante e non tocca i frammenti,
 * perché `ripristinaDatabaseAction` la richiama e poi rilegge lo STESSO
 * riferimento. L'eliminazione dei frammenti sta ai punti d'ingresso qui
 * sotto, che conoscono l'esito dell'operazione intera.
 */
async function provaContenuto(prep: Preparato): Promise<RisultatoRipristino> {
  const client: Client | null = await apriConnessione();
  if (!client) {
    return {
      success: false,
      fase: 'prova',
      databaseIntatto: true,
      problemi: ['Connessione al database non riuscita.'],
    };
  }

  try {
    await client.query('BEGIN');
    try {
      for (const istruzione of await istruzioniAzzeramento(client)) {
        await client.query(istruzione);
      }
      await client.query(prep.sql);

      return {
        success: true,
        fase: 'prova',
        databaseIntatto: true,
        intestazione: prep.intestazione,
        avvisi: prep.avvisi,
        // Gli spazi del file: il pannello li offre per il ripristino di uno
        // solo. Si leggono nella preparazione, una volta per tutto.
        schemiTenant: prep.schemiTenant,
        sessioniAttive: await sessioniAttiveOltre(await tokenCorrente()),
        tabelleRipristinate: prep.atteseRighe.size,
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
      avvisi: prep.avvisi,
      problemi: [
        `Lo script non è eseguibile: ${(error as Error).message}`,
        'La prova è stata annullata: il database non è stato toccato.',
      ],
    };
  } finally {
    client.release();
  }
}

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

  const preparato = await preparaOErrore(contenuto, passphrase);
  const esito = preparato.ok ? await provaContenuto(preparato.prep) : preparato.esito;
  // Una prova fallita non riuscirà nemmeno al secondo colpo con gli stessi
  // frammenti: il file va ricaricato, e il browser lo rimanda a ogni
  // tentativo. Nel frattempo una copia INTERA del database non deve restare
  // nella tabella di appoggio ad aspettare la scadenza.
  if (!esito.success) await eliminaTemporaneo(contenutoFile);
  return esito;
}

/** La voce di registro di questa operazione. */
function voceDelRipristino(dati: {
  operatore: string;
  operazione: string;
  nomeFile: string | null;
  intestazione?: IntestazioneBackup;
  tabelle?: number;
  esito: string;
  copia?: string | null;
  dettaglio?: string | null;
}): VoceRegistro {
  return {
    istante: new Date().toISOString(),
    operatore: dati.operatore,
    operazione: dati.operazione,
    file: dati.nomeFile,
    versione: dati.intestazione?.versioneApp ?? null,
    schemi: dati.intestazione?.schemi ?? null,
    tabelle: dati.tabelle ?? dati.intestazione?.tabelle ?? null,
    righe: dati.intestazione?.righe ?? null,
    esito: dati.esito,
    copia: dati.copia ?? null,
    dettaglio: dati.dettaglio ?? null,
  };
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
async function ripristina(
  contenutoFile: string,
  passphrase: string | undefined,
  nomeFile: string | null,
  operazione: 'completo' | 'da-copia'
): Promise<RisultatoRipristino> {
  // Prima di qualsiasi cosa: la riga della sessione con cui si sta operando.
  // Dopo il COMMIT il database è quello del backup e la riga non c'è più.
  const rigaSessione = await rigaDellaSessioneCorrente();
  const operatore = chiStaOperando(rigaSessione);

  // IL BLOCCO, PRIMA DI TUTTO (0.257.0). Prenderlo qui e non dopo la prova
  // significa che due richieste simultanee non arrivano nemmeno a generare
  // due copie di sicurezza: la seconda si ferma subito, con la spiegazione di
  // chi sta lavorando. Il suffisso casuale rende il blocco nostro e di
  // nessun altro, così il rilascio non cancella quello di un altro processo.
  const chiBlocco = `${operatore} · ${crypto.randomUUID().slice(0, 8)}`;
  const blocco = await prendiBlocco(pool, chiBlocco);
  if (!blocco.ok) {
    return {
      success: false,
      fase: 'blocco',
      databaseIntatto: true,
      problemi: [blocco.messaggio ?? 'Un altro ripristino è in corso.'],
    };
  }

  try {
    return await eseguiRipristino(contenutoFile, passphrase, nomeFile, operazione, rigaSessione);
  } finally {
    await rilasciaBlocco(pool, chiBlocco);
  }
}

async function eseguiRipristino(
  contenutoFile: string,
  passphrase: string | undefined,
  nomeFile: string | null,
  operazione: 'completo' | 'da-copia',
  rigaSessione: Awaited<ReturnType<typeof rigaDellaSessioneCorrente>>
): Promise<RisultatoRipristino> {
  const operatore = chiStaOperando(rigaSessione);
  // Il registro va letto PRIMA: dopo il COMMIT la tabella è quella del file.
  const registroPrecedente = await registroPrimaDelRipristino();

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

  // UNA SOLA PREPARAZIONE DEL FILE (0.257.5). Prima il file veniva decifrato
  // e riletto due volte — una per la prova, una per eseguire — e fra le due
  // letture poteva persino cambiare. Qui si legge una volta, e prova ed
  // esecuzione ricevono lo stesso oggetto.
  const preparato = await preparaOErrore(contenuto, passphrase);
  if (!preparato.ok) {
    // Un tentativo fallito è un'informazione che serve: si scrive nel
    // registro, dove il database è intatto e sopravvive alla lettura.
    await registroDopoIlRipristino(
      registroPrecedente,
      voceDelRipristino({
        operatore,
        operazione,
        nomeFile,
        esito: `annullato (${preparato.esito.fase})`,
        dettaglio: preparato.esito.problemi?.join(' ') ?? null,
      })
    );
    return preparato.esito;
  }
  const prep = preparato.prep;

  const prova = await provaContenuto(prep);
  if (!prova.success) {
    // La prova ha già la forma della risposta: si registra e si restituisce.
    await registroDopoIlRipristino(
      registroPrecedente,
      voceDelRipristino({
        operatore,
        operazione,
        nomeFile,
        intestazione: prep.intestazione,
        esito: `annullato (${prova.fase})`,
        dettaglio: prova.problemi?.join(' ') ?? null,
      })
    );
    return prova;
  }

  // Backup di sicurezza dello stato corrente, generato e depositato da un solo
  // posto condiviso con il ripristino di spazio (`fileRipristino.ts`).
  let backupSicurezza: RisultatoRipristino['backupSicurezza'];
  try {
    backupSicurezza = await salvaCopiaPrimaDelRipristino('-PRIMA-DEL-RIPRISTINO.sql');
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

  const client = await apriConnessione();
  if (!client) {
    return {
      success: false,
      fase: 'esecuzione',
      databaseIntatto: true,
      backupSicurezza,
      problemi: ['Connessione al database non riuscita.'],
    };
  }

  try {
    await client.query('BEGIN');
    try {
      for (const istruzione of await istruzioniAzzeramento(client)) {
        await client.query(istruzione);
      }
      await client.query(prep.sql);

      // LE RIGHE, E CON LORO LE TABELLE (0.257.5). Il file dichiara le righe
      // di ogni tabella, comprese quelle VUOTE: una tabella che non è tornata
      // non si legge, e `confrontaRighe` la segnala con `-1`. Il numero di
      // tabelle non si confronta più a parte: era lo stesso controllo fatto
      // peggio — due tabelle in meno e una in più davano il totale giusto.
      const tabelle = prep.atteseRighe.size;
      const lette = await contaRighe(client, prep.atteseRighe.keys());
      const righeIncoerenti = confrontaRighe(prep.atteseRighe, lette);
      if (righeIncoerenti.length > 0) {
        await client.query('ROLLBACK');
        await registroDopoIlRipristino(
          registroPrecedente,
          voceDelRipristino({
            operatore,
            operazione,
            nomeFile,
            intestazione: prep.intestazione,
            tabelle,
            esito: 'annullato (righe non corrispondenti)',
            copia: backupSicurezza.nomeFile,
            dettaglio: righeIncoerenti
              .slice(0, 5)
              .map((r) => `${r.tabella} ${r.lette}/${r.attese}`)
              .join(', '),
          })
        );
        return {
          success: false,
          fase: 'verifica',
          databaseIntatto: true,
          backupSicurezza,
          righeIncoerenti,
          problemi: [
            `${righeIncoerenti.length} ${righeIncoerenti.length === 1 ? 'tabella non corrisponde' : 'tabelle non corrispondono'} al contenuto del file (prime: ${righeIncoerenti
              .slice(0, 3)
              .map((r) => `${r.tabella} ${r.lette}/${r.attese}`)
              .join(', ')}).`,
            'L’operazione è stata annullata: il database è rimasto quello di prima.',
          ],
        };
      }

      await client.query('COMMIT');
      // Gli schemi sono stati cancellati e riscritti dal backup: il DDL già
      // eseguito in questo processo non vale più per loro.
      dimenticaTabelleGarantite();
      // Chi ha appena ripristinato non deve restare fuori: la sua riga di
      // sessione viene rimessa qui, con lo stesso token e la stessa scadenza.
      // Se non riesce non si annulla niente — il ripristino è già compiuto — e
      // la verifica qui sotto dirà all'utente che deve rientrare.
      if (rigaSessione) {
        try {
          await reinserisciSessione(rigaSessione);
        } catch (error: unknown) {
          console.error('[ripristino] sessione non reinserita:', error);
        }
      }

      // Il registro: la tabella è stata cancellata dal file, quindi si
      // riscrive da zero con le voci di prima e questa.
      await registroDopoIlRipristino(
        registroPrecedente,
        voceDelRipristino({
          operatore,
          operazione,
          nomeFile,
          intestazione: prep.intestazione,
          tabelle,
          esito: 'completato',
          copia: backupSicurezza.nomeFile,
          dettaglio:
            righeIncoerenti.length === 0 && tabelle > 0
              ? `righe verificate su ${tabelle} tabelle`
              : null,
        })
      );

      return {
        success: true,
        fase: 'completato',
        databaseIntatto: false,
        intestazione: prep.intestazione,
        avvisi: prep.avvisi,
        schemiTenant: prep.schemiTenant,
        tabelleRipristinate: tabelle,
        righeRipristinate: prep.intestazione?.righe ?? undefined,
        backupSicurezza,
        sessioneValida: await sessioneSopravvissuta(),
      };
    } catch (error: unknown) {
      await client.query('ROLLBACK');
      await registroDopoIlRipristino(
        registroPrecedente,
        voceDelRipristino({
          operatore,
          operazione,
          nomeFile,
          intestazione: prep.intestazione,
          esito: 'annullato (esecuzione)',
          copia: backupSicurezza.nomeFile,
          dettaglio: (error as Error).message.slice(0, 500),
        })
      );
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

/**
 * L'unico ingresso del ripristino vero, e il solo punto in cui i frammenti si
 * eliminano per certo.
 *
 * Prima si eliminavano soltanto dopo il COMMIT, cioè solo se il ripristino
 * riusciva. Ogni altra strada — prova fallita, transazione annullata, errore
 * di connessione, verifica delle tabelle non superata — lasciava nella
 * tabella di appoggio una copia completa del database con dentro hash delle
 * password, segreti TOTP e sessioni. Il `finally` copre tutte le uscite: la
 * compiuta, le annullate e quella interrotta da un'eccezione imprevista.
 *
 * Non copre la funzione spenta dal tetto di durata, che non esegue nessun
 * `finally`: per quella c'è la scadenza dei frammenti.
 */
export async function ripristinaDatabaseAction(
  contenutoFile: string,
  passphrase?: string,
  nomeFile?: string
): Promise<RisultatoRipristino> {
  await richiediSuperadmin();
  try {
    return await ripristina(contenutoFile, passphrase, nomeFilePulito(nomeFile), 'completo');
  } finally {
    await eliminaTemporaneo(contenutoFile);
  }
}

/**
 * Ripristino DIRETTO da una copia depositata (0.257.0, archivio dalla 0.257.10).
 *
 * Prima, tornare alla copia di un ripristino sbagliato voleva dire scaricarla
 * sul PC e ricaricarla — e il download la elimina dallo storage, quindi il
 * percorso aveva un solo tentativo e passava da un file che nel frattempo
 * poteva finire in una cartella sbagliata. Qui la copia è la sorgente: onorata
 * con gli stessi passi del ripristino da file (blocco, prova, copia dello
 * stato corrente, transazione, verifica delle righe).
 *
 * Dalla 0.257.10 la sorgente può essere anche una copia CONSERVATA sul server:
 * è la copia che esiste per il giorno in cui il PC di chi scarica non c'è più,
 * e obbligarla a passare da un download sarebbe stato il modo più semplice di
 * non poterla usare proprio allora. Il riconoscimento delle due cartelle sta
 * in `depositi.ts`; qui non cambia un passo.
 *
 * La copia NON viene consumata: resta la via di ritorno finché non scade (o
 * non esce dalla rotazione) o qualcuno la elimina dal pannello. Proprio per
 * questo la scelta non può essere un clic: serve la frase di conferma, come
 * per il file.
 */
export async function ripristinaDaCopiaAction(
  riferimento: string,
  nomeFile?: string
): Promise<RisultatoRipristino> {
  await richiediSuperadmin();
  // La copia può venire dalle due cartelle: quella che precede un ripristino
  // (ventiquattro ore) o l'archivio conservato (rotazione a trenta giorni).
  // Cambia solo da dove si legge; il percorso che segue è identico.
  const nomeDelDeposito = nomeFileDelDeposito(riferimento);
  if (!nomeDelDeposito) {
    return {
      success: false,
      fase: 'lettura',
      databaseIntatto: true,
      problemi: ['Il riferimento non è una copia depositata di questa piattaforma.'],
    };
  }
  return ripristina(
    `${PREFISSO_COPIA}${riferimento}`,
    undefined,
    nomeFilePulito(nomeFile) ?? nomeDelDeposito,
    'da-copia'
  );
}

/**
 * Il registro dei ripristini (0.257.0). Letto dal pannello Parametri: senza,
 * le risposte alle domande «chi ha ripristinato e quando» restano nella
 * memoria di chi c'era.
 */
export async function elencoRipristiniAction(): Promise<{
  success: boolean;
  voci?: VoceRegistro[];
  error?: string;
}> {
  await richiediSuperadmin();
  try {
    return { success: true, voci: await leggiRegistro(pool) };
  } catch (error: unknown) {
    return { success: false, error: (error as Error).message };
  }
}
