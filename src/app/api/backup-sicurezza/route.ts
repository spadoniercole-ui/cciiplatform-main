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
//
// COSA CAMBIA CON LA CIFRATURA A RIPOSO (0.257.0). La copia nello storage è
// cifrata con la chiave del server; chi scarica deve ricevere un .sql
// leggibile, quindi la decifratura avviene qui, una volta, e il file consegnato
// è quello di sempre. Se la chiave del server è cambiata dopo il deposito la
// copia non si apre: 409 con la spiegazione, invece di un file di rumore.
//
// COME AVVIENE ADESSO LA DECIFRATURA (0.257.1). A blocchi, non tutta insieme:
// la copia di un database vero può essere grande, e caricarla in memoria
// poteva far morire il processo proprio quando quel file è la via di ritorno.
// `apriFlussoCopiaSicurezza` verifica la chiave in una passata che non
// consegna nulla (GCM controlla il tag alla fine) e poi restituisce il flusso
// decifrato. Per questo il 409 resta possibile PRIMA che parta un byte: se la
// chiave è quella sbagliata non si scarica un file troncato, si legge un
// messaggio che dice cosa fare.

import { NextResponse } from 'next/server';
import { apriFlussoCopiaSicurezza, eliminaBackupSicurezza } from '@/lib/backup/sicurezza';

export const runtime = 'nodejs';
// La consegna di un file grande è un trasferimento, non un calcolo: il tetto
// predefinito della piattaforma taglierebbe il flusso a metà.
export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  // Corpo assente o non JSON: si risponde come per un riferimento mancante.
  const corpo = (await request.json().catch(() => null)) as { rif?: unknown } | null;
  const riferimento = typeof corpo?.rif === 'string' ? corpo.rif : '';
  if (!riferimento) {
    return NextResponse.json({ error: 'Riferimento del backup mancante.' }, { status: 400 });
  }

  try {
    const aperto = await apriFlussoCopiaSicurezza(riferimento);
    if (!aperto) {
      return NextResponse.json(
        { error: 'Backup di sicurezza non trovato, oppure già scaricato ed eliminato.' },
        { status: 404 }
      );
    }
    if ('errore' in aperto) {
      return NextResponse.json({ error: aperto.errore }, { status: 409 });
    }

    // La copia si elimina quando il flusso è arrivato in fondo, non prima: il
    // file viene letto mentre viene consegnato, e cancellarlo all'inizio
    // significherebbe chiudere il rubinetto mentre l'acqua scorre. Se il
    // download si interrompe (rete, scheda chiusa) la copia RESTA, così si può
    // riprovare entro le ventiquattro ore.
    const consegna = aperto.flusso.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        flush() {
          return eliminaBackupSicurezza(riferimento);
        },
      })
    );

    return new Response(consegna, {
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${aperto.nomeFile}"`,
        'Cache-Control': 'no-store',
        // Se era cifrata a riposo, chi scarica lo sa: il file che riceve è in
        // chiaro, e vale la pena dirlo senza doverlo dedurre.
        'X-Copia-Cifrata-A-Riposo': aperto.cifrata ? 'si' : 'no',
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
