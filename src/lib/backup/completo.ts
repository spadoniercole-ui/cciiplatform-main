// src/lib/backup/completo.ts
//
// Generazione del BACKUP COMPLETO: schema, dati, vincoli, indici e valori
// correnti delle sequenze.
//
// Vive qui, fuori da 'use server', perché ha DUE chiamanti: la rotta
// `/api/backup-database` (che consegna il file in streaming) e la Server
// Action `generaBackupCompletoAction`, che resta per il backup di sicurezza
// del ripristino. Un solo generatore: due copie divergerebbero.
//
// PERCHÉ NON pg_dump — su Vercel non è installabile alcun binario a runtime.
// Lo schema viene quindi ricostruito dal catalogo di Postgres, ma NON "a
// occhio": si usano `pg_get_constraintdef` e `pg_indexes.indexdef`, cioè le
// funzioni con cui Postgres stesso stampa le proprie definizioni. È la
// differenza fra ricostruire e chiedere a chi sa. Il generatore vero e
// proprio sta in `genera.ts`, separato dal pool per poter girare nei test.
//
// CIFRATURA — il file contiene hash delle password, segreti TOTP, hash dei
// PIN e sessioni: è una copia della sicurezza a tre fattori. Con una
// passphrase viene cifrato AES-256-GCM riusando `portableCrypto.ts`, lo
// stesso meccanismo che protegge il database dell'edizione portable.

import fs from 'node:fs';
import path from 'node:path';
import { pool } from '@/lib/db';
import { cifra } from '@/lib/portableCrypto';
import { APP_VERSION } from '@/lib/appVersion';
import { intestazione, nomeFileBackup, type EsitoIntegrita } from '@/lib/backup/formato';
import { generaScriptBackup } from '@/lib/backup/genera';
import { cartellaBackupServer } from '@/lib/edizioneServer';

export interface BackupCompleto {
  /** Contenuto del file. Testo se in chiaro, base64 se cifrato. */
  contenuto: string;
  cifrato: boolean;
  nomeFile: string;
  schemi: number;
  tabelle: number;
  righe: number;
  byte: number;
  /** Esito del controllo d'integrità: un backup non verificato è una promessa. */
  integrita: EsitoIntegrita;
  /** Percorso su disco, se è stato scritto anche lì (portable / server). */
  percorsoLocale?: string;
}

export async function generaBackupCompleto(passphrase?: string): Promise<BackupCompleto> {
  const quando = new Date();

  // La generazione sta in src/lib/backup/genera.ts: è la stessa identica
  // funzione che i test eseguono contro un PGlite temporaneo, generando un
  // backup e RIPRISTINANDOLO su un database vuoto. Qui le si passa il pool
  // di produzione. Un solo generatore, e quel generatore è provato.
  const g = await generaScriptBackup(async (sql, params) => {
    const r = params && params.length ? await pool.query(sql, params) : await pool.query(sql);
    return r.rows as Record<string, unknown>[];
  });

  const cifrato = !!passphrase && passphrase.length > 0;
  const testo =
    intestazione({
      versioneApp: APP_VERSION,
      generatoIl: quando.toISOString(),
      schemi: g.schemi.length,
      tabelle: g.inventario.length,
      righe: g.righeTotali,
      cifrato,
    }) +
    'BEGIN;\n\n' +
    g.sql +
    '\n\nCOMMIT;\n';

  const nomeFile = nomeFileBackup(APP_VERSION, quando, cifrato);
  const contenuto = cifrato
    ? cifra(Buffer.from(testo, 'utf8'), passphrase!).toString('base64')
    : testo;

  // Scrittura su disco solo dove un disco esiste davvero (portable, o
  // edizione server con BACKUP_DIR). Su Vercel il filesystem è effimero:
  // scrivere lì non produrrebbe un backup, solo un file che sparisce. Nel
  // cloud l'unico "locale" possibile è il PC di chi opera, raggiunto dallo
  // scaricamento lato interfaccia.
  let percorsoLocale: string | undefined;
  const base = cartellaBackupServer();
  if (base) {
    try {
      fs.mkdirSync(base, { recursive: true });
      const percorso = path.join(base, nomeFile);
      // Scrittura atomica: un'interruzione a metà lascerebbe altrimenti un
      // file troncato con l'aria di un backup buono.
      fs.writeFileSync(`${percorso}.tmp`, contenuto);
      fs.renameSync(`${percorso}.tmp`, percorso);
      percorsoLocale = percorso;
    } catch (e) {
      console.error('[backup] scrittura su disco non riuscita:', e);
    }
  }

  return {
    contenuto,
    cifrato,
    nomeFile,
    schemi: g.schemi.length,
    tabelle: g.inventario.length,
    righe: g.righeTotali,
    byte: Buffer.byteLength(contenuto),
    integrita: g.integrita,
    percorsoLocale,
  };
}
