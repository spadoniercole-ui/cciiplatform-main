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
// La passphrase viaggia nel CORPO della richiesta e non nella query string:
// un indirizzo finisce nei log e nella cronologia del browser, una passphrase
// di cifratura no.

import { NextResponse } from 'next/server';
import { rifiutaSeNonAutorizzato } from '@/lib/autorizzazione';
import { generaBackupCompleto, type BackupCompleto } from '@/lib/backup/completo';

export const runtime = 'nodejs';
// La generazione su un database reale dura decine di secondi: senza questo
// vale il tetto predefinito della piattaforma e la funzione viene interrotta.
export const maxDuration = 300;

/** Intestazione con i conteggi del backup (URI-encoded: può contenere percorsi). */
const INTESTAZIONE_ESITO = 'X-Backup-Esito';

/** Dimensione dei pezzi mandati sul flusso: si scrive senza tenere tutto in volo. */
const PEZZO = 64 * 1024;

function descriviEsito(r: BackupCompleto): string {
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
    })
  );
}

export async function POST(request: Request): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  // Il backup contiene le credenziali della piattaforma: la passphrase non si
  // scrive mai nei log, nemmeno quando la richiesta è malformata.
  let passphrase: string | undefined;
  try {
    const corpo = (await request.json()) as { passphrase?: unknown } | null;
    if (corpo && typeof corpo.passphrase === 'string' && corpo.passphrase.length > 0) {
      passphrase = corpo.passphrase;
    }
  } catch {
    // Corpo assente o non JSON: si procede con il backup in chiaro.
  }

  try {
    const r = await generaBackupCompleto(passphrase);

    const codifica = new TextEncoder();
    let posizione = 0;
    const flusso = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (posizione >= r.contenuto.length) {
          controller.close();
          return;
        }
        controller.enqueue(codifica.encode(r.contenuto.slice(posizione, posizione + PEZZO)));
        posizione += PEZZO;
      },
    });

    return new Response(flusso, {
      headers: {
        'Content-Type': r.cifrato ? 'text/plain; charset=utf-8' : 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${r.nomeFile}"`,
        'Cache-Control': 'no-store',
        [INTESTAZIONE_ESITO]: descriviEsito(r),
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
