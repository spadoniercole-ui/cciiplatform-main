'use server';

// RIPRISTINO DI UN SOLO SPAZIO da un file di backup (0.257.0).
//
// PERCHÉ NON BASTAVA IL RIPRISTINO COMPLETO. Quando un ente ha i dati rovinati
// e serve tornare indietro, il ripristino completo rimette a posto quell'ente
// e riporta indietro anche tutti gli altri, cancellando il lavoro fatto nel
// frattempo. Per un errore circoscritto è una cura peggiore del male: si
// perde un giorno di lavoro di dieci spazi per sistemarne uno.
//
// CHE COSA FA. Prende dal file le SOLO istruzioni dello schema dello spazio
// scelto (`src/lib/backup/spazio.ts`), elimina quello schema dal database e lo
// ricrea da quelle. Lo schema `public` non si tocca: gli utenti, le licenze,
// gli altri spazi e le sessioni restano quelli di adesso, e chi sta lavorando
// non viene buttato fuori.
//
// CHE COSA NON FA, DETTO CHIARO. Non riporta indietro la riga di
// `public.spazi` (descrizione, tipo di spazio, flag demo): lo spazio è quello
// attuale, cambiano solo i suoi dati. Le tabelle di `public` che contengono
// dati per spazio (per esempio gli indici globali di ricerca degli utenti)
// non vengono riepilogate. È un ripristino dei dati dell'ente, non della sua
// anagrafica di piattaforma.
//
// VALIDAZIONI, nello stesso ordine del ripristino completo: prima si legge e
// si controlla che lo schema esista DAVVERO come spazio della piattaforma
// (nessun nome di schema arriva dal browser senza riscontro), poi si prova a
// vuoto con ROLLBACK, poi si salva la copia di sicurezza dell'intero database,
// poi si esegue. Anche qui si prende il blocco unico (`src/lib/backup/blocco.ts`),
// per la stessa ragione del ripristino completo: i due si contendono gli schemi,
// e un ripristino completo che parte mentre questo sta ricreando lo spazio — o
// il contrario — lascerebbe un database che nessuno dei due stati descrive.
// Prenderlo prima della prova vale anche come attesa: la prova cancellerebbe
// gli schemi (dentro una transazione) mentre l'altro ripristino li sta
// riscrivendo. Resta la stessa transazione unica: o lo schema torna intero, o
// resta quello di prima.

import crypto from 'node:crypto';
import { pool } from '@/lib/db';
import { richiediSuperadmin } from '@/lib/autorizzazione';
import { type AvvisoVersione } from '@/lib/backup/versione';
import { estraiSchemaDaBackup, type RigaIncoerente } from '@/lib/backup/spazio';
import { eseguiRitaglio } from '@/lib/backup/ritaglio';
import {
  eliminaTemporaneo,
  preparaFile,
  recuperaContenuto,
  salvaCopiaPrimaDelRipristino,
  type EsitoPreparazione,
} from '@/lib/backup/fileRipristino';
import {
  apriConnessione,
  chiStaOperando,
  registraVoceRipristino,
  rigaDellaSessioneCorrente,
} from '@/lib/backup/orchestrazione';
import { prendiBlocco, rilasciaBlocco } from '@/lib/backup/blocco';
import { dimenticaTabelleGarantite } from '@/db/provision';

export interface RisultatoRipristinoSpazio {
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
   * true se il database NON è stato toccato, false se lo è stato, null se non
   * lo sappiamo (la risposta non è arrivata).
   */
  databaseIntatto: boolean | null;
  schema?: string;
  avvisi?: AvvisoVersione[];
  tabelleRipristinate?: number;
  righeRipristinate?: number;
  righeIncoerenti?: RigaIncoerente[];
  backupSicurezza?: { nomeFile: string; riferimento: string; byte: number };
  problemi?: string[];
}

/** Lo schema dello spazio richiesto, se esiste davvero sulla piattaforma. */
async function schemaDelloSpazio(nomeSchema: string): Promise<string | null> {
  if (!/^tenant_[a-z0-9_]+$/.test(nomeSchema)) return null;
  const r = await pool.query('SELECT codice FROM public.spazi WHERE nome_schema = $1 LIMIT 1', [
    nomeSchema,
  ]);
  return r.rows.length > 0 ? nomeSchema : null;
}

export async function ripristinaSpazioAction(
  contenutoFile: string,
  nomeSchema: string,
  passphrase?: string,
  nomeFile?: string
): Promise<RisultatoRipristinoSpazio> {
  await richiediSuperadmin();
  try {
    return await ripristinaSpazio(contenutoFile, nomeSchema, passphrase, nomeFile);
  } finally {
    await eliminaTemporaneo(contenutoFile);
  }
}

async function ripristinaSpazio(
  contenutoFile: string,
  nomeSchema: string,
  passphrase?: string,
  nomeFile?: string
): Promise<RisultatoRipristinoSpazio> {
  // Il blocco, prima di qualunque altra cosa: un ripristino completo in corso
  // sta riscrivendo gli stessi schemi, e questo li cancellerebbe sotto i suoi
  // piedi. Il suffisso casuale rende il blocco nostro e di nessun altro, così
  // il rilascio non cancella quello di un altro processo.
  const rigaSessione = await rigaDellaSessioneCorrente();
  const chiBlocco = `${chiStaOperando(rigaSessione)} · ${crypto.randomUUID().slice(0, 8)}`;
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
    return await eseguiRipristinoSpazio(
      contenutoFile,
      nomeSchema,
      passphrase,
      nomeFile,
      rigaSessione
    );
  } finally {
    await rilasciaBlocco(pool, chiBlocco);
  }
}

async function eseguiRipristinoSpazio(
  contenutoFile: string,
  nomeSchema: string,
  passphrase: string | undefined,
  nomeFile: string | undefined,
  rigaSessione: Awaited<ReturnType<typeof rigaDellaSessioneCorrente>>
): Promise<RisultatoRipristinoSpazio> {
  const schema = await schemaDelloSpazio(nomeSchema);
  if (!schema) {
    return {
      success: false,
      fase: 'validazione',
      databaseIntatto: true,
      problemi: ['Lo spazio indicato non esiste (o il nome dello schema non è valido).'],
    };
  }

  let contenuto: string;
  try {
    contenuto = await recuperaContenuto(contenutoFile);
  } catch (errore: unknown) {
    return {
      success: false,
      fase: 'lettura',
      databaseIntatto: true,
      problemi: [(errore as Error).message],
    };
  }

  // STESSA LETTURA DEL RIPRISTINO COMPLETO (0.257.5). Decifratura,
  // validazione, avvisi e spazi del file vengono da `preparaFile`: il file si
  // legge una volta, con le stesse regole delle due operazioni.
  let preparato: EsitoPreparazione;
  try {
    preparato = await preparaFile(contenuto, passphrase);
  } catch (errore: unknown) {
    return {
      success: false,
      fase: 'validazione',
      databaseIntatto: true,
      problemi: [`Lettura del file non riuscita: ${(errore as Error).message}`],
    };
  }
  if (!preparato.ok) {
    return {
      success: false,
      fase: 'validazione',
      databaseIntatto: true,
      problemi: preparato.problemi,
    };
  }

  const ritaglio = preparato.schemiTenant.includes(schema)
    ? estraiSchemaDaBackup(preparato.sql, schema)
    : null;
  if (!ritaglio) {
    return {
      success: false,
      fase: 'validazione',
      databaseIntatto: true,
      problemi: [
        `Il file non contiene lo schema ${schema}: il ripristino di un solo spazio richiede un backup completo dell'installazione a cui quello spazio appartiene.`,
      ],
    };
  }

  const avvisi = preparato.avvisi;
  const sql = ritaglio.sql;

  // 1. Prova a vuoto: tutto, cancellazione compresa, e poi ROLLBACK.
  const client = await apriConnessione();
  if (!client) {
    return {
      success: false,
      fase: 'prova',
      databaseIntatto: true,
      problemi: ['Connessione al database non riuscita.'],
    };
  }

  try {
    const esitoProva = await eseguiRitaglio(client, schema, sql);
    await client.query('ROLLBACK');
    if (esitoProva.incoerenti.length > 0) {
      return {
        success: false,
        fase: 'prova',
        databaseIntatto: true,
        avvisi,
        righeIncoerenti: esitoProva.incoerenti,
        problemi: [
          'La prova ha prodotto un numero di righe diverso da quello scritto nel file: il file è incoerente.',
          'Lo spazio non è stato toccato.',
        ],
      };
    }
  } catch (errore: unknown) {
    return {
      success: false,
      fase: 'prova',
      databaseIntatto: true,
      avvisi,
      problemi: [
        `Lo script dello spazio non è eseguibile: ${(errore as Error).message}`,
        'La prova è stata annullata: il database non è stato toccato.',
      ],
    };
  } finally {
    client.release();
  }

  // 2. Copia di sicurezza dell'INTERO database: si conserva di più, non di
  //    meno. Un errore qui ferma l'operazione.
  let backupSicurezza: RisultatoRipristinoSpazio['backupSicurezza'];
  try {
    backupSicurezza = await salvaCopiaPrimaDelRipristino(`-PRIMA-DEL-RIPRISTINO-${schema}.sql`);
  } catch (errore) {
    console.error('[ripristino-spazio] backup di sicurezza non riuscito:', errore);
    return {
      success: false,
      fase: 'backup_sicurezza',
      databaseIntatto: true,
      problemi: [
        'Non è stato possibile salvare lo stato corrente prima di procedere.',
        'Il ripristino dello spazio è stato interrotto: senza una via di ritorno non si cancella nulla.',
      ],
    };
  }

  // 3. Esecuzione vera.
  const client2 = await apriConnessione();
  if (!client2) {
    return {
      success: false,
      fase: 'esecuzione',
      databaseIntatto: true,
      avvisi,
      backupSicurezza,
      problemi: ['Connessione al database non riuscita.'],
    };
  }

  try {
    const esito = await eseguiRitaglio(client2, schema, sql);
    if (esito.incoerenti.length > 0) {
      await client2.query('ROLLBACK');
      return {
        success: false,
        fase: 'verifica',
        databaseIntatto: true,
        avvisi,
        schema,
        backupSicurezza,
        righeIncoerenti: esito.incoerenti,
        problemi: [
          'Il numero di righe ripristinate non corrisponde a quello scritto nel file: annullato.',
          `Lo spazio ${schema} è rimasto quello di prima.`,
        ],
      };
    }
    await client2.query('COMMIT');
    // Lo schema è stato cancellato e riscritto: il DDL garantito in questo
    // processo non vale più per lui.
    dimenticaTabelleGarantite();

    // UNA voce, non la storia riscritta: questa tabella non è stata
    // cancellata (è cambiato solo lo schema dell'ente), quindi le voci che
    // c'erano sono già al loro posto.
    await registraVoceRipristino({
      istante: new Date().toISOString(),
      operatore: chiStaOperando(rigaSessione),
      operazione: `spazio:${schema}`,
      file: nomeFile ? nomeFile.slice(0, 200) : null,
      versione: preparato.intestazione?.versioneApp ?? null,
      schemi: 1,
      tabelle: esito.tabelle,
      righe: esito.righe,
      esito: 'completato',
      copia: backupSicurezza.nomeFile,
      dettaglio: null,
    });

    return {
      success: true,
      fase: 'completato',
      databaseIntatto: false,
      schema,
      avvisi,
      tabelleRipristinate: esito.tabelle,
      righeRipristinate: esito.righe,
      backupSicurezza,
    };
  } catch (errore: unknown) {
    await client2.query('ROLLBACK');
    return {
      success: false,
      fase: 'esecuzione',
      databaseIntatto: true,
      avvisi,
      schema,
      backupSicurezza,
      problemi: [
        `Ripristino dello spazio non riuscito: ${(errore as Error).message}`,
        `Lo spazio ${schema} è rimasto quello di prima.`,
      ],
    };
  } finally {
    client2.release();
  }
}
