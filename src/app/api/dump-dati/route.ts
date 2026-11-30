// src/app/api/dump-dati/route.ts
//
// Download del DUMP DATI (soli INSERT, nessuno schema) in streaming.
//
// PERCHÉ UNA ROTTA E NON LA SERVER ACTION — vale lo stesso motivo della rotta
// sorella `/api/backup-database`: una Server Action consegna il valore dentro
// il corpo della risposta, e la piattaforma di hosting rifiuta i corpi oltre
// 4,5 MB (`FUNCTION_RESPONSE_PAYLOAD_TOO_LARGE`). Il dump cresce con i dati e
// su un database reale quella soglia la supera: la funzione lavorava, la
// risposta veniva scartata senza traccia nei log, e a schermo restava
// soltanto «An unexpected response was received from the server». Le risposte
// in streaming non hanno quel tetto.
//
// Il corpo della risposta è il file; tabelle, righe, byte e nome del file
// viaggiano in un'intestazione, così il contenuto non viene letto due volte.
// Il dump non è cifrato e non riceve parametri: nessun corpo di richiesta.

import { NextResponse } from 'next/server';
import { rifiutaSeNonAutorizzato } from '@/lib/autorizzazione';
import { generaDumpDati } from '@/lib/backup/dumpDati';
import { flussoDaTesto } from '@/lib/flussoTesto';

export const runtime = 'nodejs';
// Il dump legge ogni tabella di ogni schema: senza questo vale il tetto
// predefinito della piattaforma e la funzione viene interrotta a metà.
export const maxDuration = 300;

/** Intestazione con i conteggi del dump (URI-encoded). */
const INTESTAZIONE_ESITO = 'X-Dump-Esito';

export async function POST(): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  try {
    const d = await generaDumpDati();

    return new Response(flussoDaTesto(d.sql), {
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${d.nomeFile}"`,
        'Cache-Control': 'no-store',
        [INTESTAZIONE_ESITO]: encodeURIComponent(
          JSON.stringify({
            tabelle: d.numeroTabelle,
            righe: d.numeroRighe,
            byte: d.byte,
            nomeFile: d.nomeFile,
          })
        ),
      },
    });
  } catch (error: unknown) {
    console.error('[api/dump-dati] Errore:', error);
    return NextResponse.json(
      { error: `Dump non riuscito: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
