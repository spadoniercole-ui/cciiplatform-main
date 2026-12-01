// src/lib/backup/orchestrazione.ts
//
// I PEZZI COMUNI FRA RIPRISTINO COMPLETO E RIPRISTINO DI UNO SPAZIO (0.257.0).
//
// Sono le cose che servono a entrambi e che non devono esistere in due copie:
// aprire una connessione con il proprio client, elencare le istruzioni di
// azzeramento, contare tabelle e righe, rimettere la riga di sessione di chi
// opera, tenere il registro che sopravvive al COMMIT, sapere quanti altri
// utenti sono collegati.
//
// NON ha 'use server': sono funzioni di servizio, e una di esse restituisce la
// riga di sessione del chiamante. In un file 'use server' ogni esportazione
// diventerebbe un endpoint invocabile dal browser.

import { cookies } from 'next/headers';
import { pool } from '@/lib/db';
import { improntaToken } from '@/lib/improntaToken';
import { COOKIE_SESSIONE } from '@/lib/autorizzazione';
import { aggiungiVoceRegistro, leggiRegistro, scriviRegistro, type VoceRegistro } from './registro';

export type Client = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  release: () => void;
};

/** Una connessione dedicata (il ripristino la usa per la sua transazione). */
export async function apriConnessione(): Promise<Client | null> {
  try {
    return (await pool.connect()) as Client;
  } catch (errore) {
    console.error('[ripristino] connessione non riuscita:', errore);
    return null;
  }
}

/**
 * Istruzioni di cancellazione dello schema esistente.
 *
 * Gli schemi `tenant_…` e tutte le tabelle di `public`: quello che il file di
 * backup riscrive per intero. Le tabelle del catalogo di sistema non si
 * toccano.
 */
export async function istruzioniAzzeramento(client: Client): Promise<string[]> {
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

/**
 * Quante righe ha ADESSO ogni tabella indicata (chiavi `schema.tabella`).
 *
 * Una tabella che non si legge non compare nella mappa: chi confronta la
 * interpreta come guasto, che è la lettura giusta — la struttura promessa dal
 * file non c'è.
 */
export async function contaRighe(
  client: Client,
  chiavi: Iterable<string>
): Promise<Map<string, number>> {
  const lette = new Map<string, number>();
  for (const chiave of chiavi) {
    const [schema, tabella] = chiave.split('.');
    if (!schema || !tabella) continue;
    try {
      const r = await client.query(
        `SELECT count(*)::int AS n FROM "${schema.replace(/"/g, '""')}"."${tabella.replace(/"/g, '""')}"`
      );
      lette.set(chiave, Number((r.rows[0] as { n: number })?.n ?? 0));
    } catch {
      // Tabella assente: non si inserisce nulla, così il confronto la segnala.
    }
  }
  return lette;
}

/** Il token della sessione corrente, in chiaro (per l'impronta e per i conteggi). */
export async function tokenCorrente(): Promise<string | null> {
  try {
    return (await cookies()).get(COOKIE_SESSIONE)?.value ?? null;
  } catch {
    return null;
  }
}

/** Quanti ALTRI utenti hanno una sessione valida in questo momento. */
export async function sessioniAttiveOltre(token: string | null): Promise<number> {
  try {
    const r = await pool.query(
      `SELECT count(*)::int AS n FROM sessioni
        WHERE expires_at > now() AND ($1::text IS NULL OR token <> $1)`,
      [token ? improntaToken(token) : null]
    );
    return Number((r.rows[0] as { n: number })?.n ?? 0);
  } catch {
    // Tabella assente o illeggibile: non è un dato che debba fermare nulla.
    return 0;
  }
}

/** Dopo il ripristino: la sessione che sta chiamando è ancora nel database? */
export async function sessioneSopravvissuta(): Promise<boolean> {
  try {
    const token = await tokenCorrente();
    if (!token) return false;
    const r = await pool.query('SELECT 1 FROM sessioni WHERE token = $1 AND expires_at > now()', [
      improntaToken(token),
    ]);
    return r.rows.length > 0;
  } catch (errore: unknown) {
    console.error('[ripristino] verifica della sessione non riuscita:', errore);
    return false;
  }
}

/** Una riga di `sessioni`, così com'è: il token qui è già l'impronta. */
export type RigaSessione = {
  token: string;
  ruolo: string;
  workspace_id: number | null;
  email: string | null;
  username: string | null;
  expires_at: Date;
};

/**
 * Legge ADESSO la sessione del chiamante. Va fatto prima di toccare il
 * database: dopo il COMMIT la tabella `sessioni` è quella del backup, e questa
 * riga non c'è più.
 */
export async function rigaDellaSessioneCorrente(): Promise<RigaSessione | null> {
  try {
    const token = await tokenCorrente();
    if (!token) return null;
    const r = await pool.query(
      `SELECT token, ruolo, workspace_id, email, username, expires_at
         FROM sessioni WHERE token = $1`,
      [improntaToken(token)]
    );
    return (r.rows[0] as RigaSessione | undefined) ?? null;
  } catch (errore: unknown) {
    console.error('[ripristino] sessione corrente non leggibile:', errore);
    return null;
  }
}

/**
 * Rimette nel database ripristinato la riga della sessione con cui si è appena
 * ripristinato: stesso token (già in forma di impronta) e stessa scadenza.
 *
 * Senza questo, chi ripristina un backup di ieri resta fuori dalla porta: la
 * tabella `sessioni` che arriva dal file non contiene la sua riga, e il cookie
 * nel browser non corrisponde a niente. Il Superadmin, l'unico che può
 * ripristinare, non esiste nemmeno nella tabella degli utenti — le sue
 * credenziali stanno nelle variabili d'ambiente — quindi nessuna riga del
 * backup può contraddirlo.
 *
 * La tabella può mancare o essere più vecchia del codice (un backup senza
 * `email` e `username`): `assicuraTabellaSessioni` la crea e la completa prima
 * dell'inserimento.
 */
export async function reinserisciSessione(riga: RigaSessione): Promise<void> {
  const { assicuraTabellaSessioni } = await import('@/db/ensureTables');
  await assicuraTabellaSessioni();
  // Si toglie l'eventuale riga identica arrivata dal backup, invece di
  // contare su `ON CONFLICT`: un `sessioni` molto vecchio può non avere il
  // vincolo di unicità sul token, e l'inserimento fallirebbe senza motivo.
  await pool.query('DELETE FROM sessioni WHERE token = $1', [riga.token]);
  await pool.query(
    `INSERT INTO sessioni (token, ruolo, workspace_id, email, username, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [riga.token, riga.ruolo, riga.workspace_id, riga.email, riga.username, riga.expires_at]
  );
}

/** Chi sta operando, in una forma leggibile nel registro e nel blocco. */
export function chiStaOperando(riga: RigaSessione | null): string {
  const identita = riga?.email || riga?.username || 'Superadmin';
  return `${identita} (${riga?.ruolo ?? 'SENZA SESSIONE'})`;
}

/** Le voci del registro PRIMA del COMMIT: dopo la tabella non esisterà più. */
export async function registroPrimaDelRipristino(): Promise<VoceRegistro[]> {
  return leggiRegistro(pool);
}

/**
 * Aggiunge al registro la voce dell'operazione appena fatta, SENZA riscrivere
 * quelle che ci sono.
 *
 * È il caso del ripristino di un solo spazio, dove la tabella del registro non
 * viene cancellata: leggerla prima e riscriverla dopo la duplicherebbe.
 */
export async function registraVoceRipristino(nuova: VoceRegistro): Promise<void> {
  try {
    await aggiungiVoceRegistro(pool, nuova);
  } catch (errore) {
    // Il ripristino è già compiuto: un registro che non si aggiorna è un
    // fastidio, non un guasto da annunciare come tale.
    console.error('[ripristino] registro non aggiornato:', errore);
  }
}

/** Riscrive il registro dopo il COMMIT, con la voce dell'operazione appena fatta. */
export async function registroDopoIlRipristino(
  precedenti: VoceRegistro[],
  nuova: VoceRegistro
): Promise<void> {
  try {
    await scriviRegistro(pool, precedenti, nuova);
  } catch (errore) {
    // Il ripristino è già compiuto: un registro che non si riscrive è un
    // fastidio, non un guasto da annunciare come tale.
    console.error('[ripristino] registro non riscritto:', errore);
  }
}
