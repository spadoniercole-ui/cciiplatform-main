'use server';

// BACKUP COMPLETO del database — server action.
//
// La generazione NON sta qui: sta in `src/lib/backup/completo.ts`, perché la
// stessa deve essere eseguibile da due punti diversi — questa action e la
// rotta `/api/backup-database`, che è quella che l'interfaccia usa.
//
// PERCHÉ LA ROTTA (0.256.64) — questa action restituisce il file INTERO
// dentro la risposta, e la piattaforma di hosting rifiuta i corpi di risposta
// oltre 4,5 MB (`FUNCTION_RESPONSE_PAYLOAD_TOO_LARGE`): su un database reale
// la funzione faceva tutto il lavoro e la risposta veniva scartata, senza
// lasciare traccia nei log, e il browser mostrava soltanto «An unexpected
// response was received from the server». Le risposte in streaming non hanno
// quel limite, quindi il download passa dalla rotta.
//
// Questa action resta perché il RIPRISTINO la usa dall'interno del server per
// il backup di sicurezza (vedi `ripristinaDatabase.ts`), dove il contenuto
// non attraversa il confine HTTP.

import { generaBackupCompleto } from '@/lib/backup/completo';
import type { EsitoIntegrita } from '@/lib/backup/formato';
import { richiediSuperadmin } from '@/lib/autorizzazione';

export interface RisultatoBackup {
  success: boolean;
  /** Contenuto del file. Testo se in chiaro, base64 se cifrato. */
  contenuto?: string;
  cifrato?: boolean;
  nomeFile?: string;
  schemi?: number;
  tabelle?: number;
  righe?: number;
  byte?: number;
  /** Esito del controllo d'integrità: un backup non verificato è una promessa. */
  integrita?: EsitoIntegrita;
  /** Percorso su disco, se è stato scritto anche lì (edizione portable). */
  percorsoLocale?: string;
  error?: string;
}

export async function generaBackupCompletoAction(passphrase?: string): Promise<RisultatoBackup> {
  try {
    await richiediSuperadmin();
    const b = await generaBackupCompleto(passphrase);
    return { success: true, ...b };
  } catch (error: unknown) {
    console.error('[generaBackupCompletoAction] Errore:', error);
    return { success: false, error: `Backup non riuscito: ${(error as Error).message}` };
  }
}
