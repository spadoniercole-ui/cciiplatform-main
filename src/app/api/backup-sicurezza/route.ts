// src/app/api/backup-sicurezza/route.ts
//
// Download del BACKUP DI SICUREZZA del ripristino, in streaming.
//
// PERCHÉ UNA ROTTA (0.256.66) — è lo stato del database com'era un istante
// prima del ripristino: più grande del file che lo ha sostituito, quindi
// sempre oltre i 4,5 MB che la piattaforma di hosting concede ai corpi di
// risposta. Finché tornava dentro il valore di ritorno della Server Action,
// un ripristino riuscito su un database vero si chiudeva con l'unica via di
// ritorno persa e a schermo «An unexpected response was received from the
// server». Le risposte in streaming non hanno quel tetto.
//
// PERCHÉ NESSUNA GUARDIA DI SESSIONE (0.256.67) — qui la guardia sarebbe un
// controsenso. Il ripristino sostituisce la tabella `sessioni` con quella
// contenuta nel backup: se il backup è di ieri, chi ha appena ripristinato
// NON è più autenticato, ed è esattamente in quel momento che gli serve la
// via di ritorno. Una rotta protetta dalla sessione darebbe 401 proprio nel
// caso in cui il file conta di più, lasciando la copia bloccata nello storage
// (provato: con un backup privo di sessioni la richiesta tornava 401).
//
// Al posto della sessione c'è un RIFERIMENTO MONOUSO:
//   - contiene un UUID casuale (128 bit) generato dal ripristino nel nome del
//     file: senza quel valore non si scarica nulla, e non si indovina;
//   - esiste solo nella memoria del browser che ha eseguito il ripristino;
//   - viaggia nel CORPO della richiesta, non nella query string, quindi non
//     finisce nei log di accesso né nella cronologia del browser;
//   - viene accettato solo se ha la forma dei riferimenti che generiamo noi
//     (`src/lib/backup/sicurezza.ts`), e la copia è eliminata appena il
//     flusso è arrivato in fondo: al secondo tentativo non c'è più niente.

import { NextResponse } from 'next/server';
import { apriBackupSicurezza, eliminaBackupSicurezza } from '@/lib/backup/sicurezza';

export const runtime = 'nodejs';
// La consegna di un file grande è un trasferimento, non un calcolo: il tetto
// predefinito della piattaforma taglierebbe il flusso a metà.
export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  let riferimento = '';
  try {
    const corpo = (await request.json()) as { rif?: unknown } | null;
    if (corpo && typeof corpo.rif === 'string') riferimento = corpo.rif;
  } catch {
    // Corpo assente o non JSON: si risponde come per un riferimento mancante.
  }
  if (!riferimento) {
    return NextResponse.json({ error: 'Riferimento del backup mancante.' }, { status: 400 });
  }

  try {
    const aperto = await apriBackupSicurezza(riferimento);
    if (!aperto) {
      return NextResponse.json(
        { error: 'Backup di sicurezza non trovato, oppure già scaricato ed eliminato.' },
        { status: 404 }
      );
    }

    // Il flusso viene riversato nel corpo e la copia eliminata solo alla fine:
    // cancellarla subito spezzerebbe un trasferimento ancora in corso.
    const lettore = aperto.stream.getReader();
    const flusso = new ReadableStream<Uint8Array>({
      async pull(controller) {
        const pezzo = await lettore.read();
        if (pezzo.done) {
          controller.close();
          await eliminaBackupSicurezza(riferimento);
          return;
        }
        controller.enqueue(pezzo.value);
      },
      cancel() {
        void lettore.cancel();
        void eliminaBackupSicurezza(riferimento);
      },
    });

    return new Response(flusso, {
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${aperto.nomeFile}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: unknown) {
    console.error('[api/backup-sicurezza] Errore:', error);
    return NextResponse.json(
      { error: `Backup di sicurezza non scaricabile: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
