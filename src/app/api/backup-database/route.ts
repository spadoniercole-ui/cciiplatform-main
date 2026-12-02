// src/app/api/backup-database/route.ts
//
// Download del BACKUP COMPLETO in streaming.
//
// PERCHÉ UNA ROTTA E NON LA SERVER ACTION — le Server Action restituiscono il
// valore dentro il corpo della risposta, e la piattaforma di hosting rifiuta i
// corpi di risposta oltre 4,5 MB (`FUNCTION_RESPONSE_PAYLOAD_TOO_LARGE`). Un
// backup reale li supera: la funzione fa tutto il lavoro, la risposta viene
// scartata e nei log non compare nulla; il browser mostra soltanto «An
// unexpected response was received from the server», la stessa firma dei
// guasti descritti nel CHANGELOG per il ripristino. Le risposte in STREAMING
// non hanno quel tetto, ed è il motivo per cui il file esce da qui.
//
// Il corpo della risposta è il file; i numeri che l'interfaccia mostra
// (schemi, tabelle, righe, byte, esito del controllo d'integrità) viaggiano in
// un'intestazione, così il contenuto non viene letto due volte.
//
// LA PASSPHRASE viaggia nel CORPO della richiesta e non nella query string:
// un indirizzo finisce nei log e nella cronologia del browser, una passphrase
// di cifratura no.
//
// LA COPIA CHE RESTA SUL SERVER (0.257.9) — con `conserva: true` lo stesso
// backup viene anche depositato nello storage privato, cifrato con la chiave
// del server e sottoposto a rotazione (`src/lib/backup/archivio.ts`). Il
// download non cambia: prima il file scendeva sul PC ed era l'unica copia, e
// perdendo quel PC non restava niente. Se il deposito non riesce — per esempio
// un server senza chiave — il download resta valido e l'intestazione porta il
// motivo: è un secondo esito, non un fallimento del primo.

import { NextResponse } from 'next/server';
import { rifiutaSeNonAutorizzato } from '@/lib/autorizzazione';
import { generaBackupCompleto, type BackupCompleto } from '@/lib/backup/completo';
import { salvaCopiaArchivio, type CopiaArchivio } from '@/lib/backup/archivio';
import { flussoDaTesto } from '@/lib/flussoTesto';

export const runtime = 'nodejs';
// La generazione su un database reale dura decine di secondi: senza questo
// vale il tetto predefinito della piattaforma e la funzione viene interrotta.
export const maxDuration = 300;

/** Intestazione con i conteggi del backup (URI-encoded: può contenere percorsi). */
const INTESTAZIONE_ESITO = 'X-Backup-Esito';

function descriviEsito(
  r: BackupCompleto,
  archivio: CopiaArchivio | null,
  archivioErrore?: string
): string {
  return encodeURIComponent(
    JSON.stringify({
      schemi: r.schemi,
      tabelle: r.tabelle,
      righe: r.righe,
      byte: r.byte,
      cifrato: r.cifrato,
      nomeFile: r.nomeFile,
      integrita: r.integrita,
      percorsoLocale: r.percorsoLocale ?? null,
      archivio: archivio
        ? {
            riferimento: archivio.riferimento,
            nomeFile: archivio.nomeFile,
            istante: archivio.istante.toISOString(),
            byte: archivio.byte,
            scadeIl: archivio.scadeIl.toISOString(),
          }
        : null,
      archivioErrore: archivioErrore ?? null,
    })
  );
}

export async function POST(request: Request): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  // Il backup contiene le credenziali della piattaforma: la passphrase non si
  // scrive mai nei log, nemmeno quando la richiesta è malformata.
  let passphrase: string | undefined;
  let conserva = false;
  try {
    const corpo = (await request.json()) as { passphrase?: unknown; conserva?: unknown } | null;
    if (corpo && typeof corpo.passphrase === 'string' && corpo.passphrase.length > 0) {
      passphrase = corpo.passphrase;
    }
    // Solo `true` esplicito: un valore qualsiasi non deve accendere un deposito
    // che resta nello storage per settimane.
    conserva = corpo?.conserva === true;
  } catch {
    // Corpo assente o non JSON: si procede con il backup in chiaro, senza copia.
  }

  try {
    const r = await generaBackupCompleto(passphrase);

    let archivio: CopiaArchivio | null = null;
    let archivioErrore: string | undefined;
    if (conserva) {
      try {
        archivio = await salvaCopiaArchivio(r.nomeFile, r.contenuto);
      } catch (e) {
        // Il file è già generato e sta per scendere: un archivio mancato non
        // deve portare via anche il download. Si dice però, e con la ragione.
        archivioErrore = (e as Error).message;
        console.error('[api/backup-database] copia non conservata:', e);
      }
    }

    return new Response(flussoDaTesto(r.contenuto), {
      headers: {
        'Content-Type': r.cifrato ? 'text/plain; charset=utf-8' : 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${r.nomeFile}"`,
        'Cache-Control': 'no-store',
        [INTESTAZIONE_ESITO]: descriviEsito(r, archivio, archivioErrore),
      },
    });
  } catch (error: unknown) {
    console.error('[api/backup-database] Errore:', error);
    return NextResponse.json(
      { error: `Backup non riuscito: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
