// src/app/api/backup-archivio/route.ts
//
// Download di una copia CONSERVATA sul server (0.257.9).
//
// PERCHÉ UNA ROTTA — come per il backup appena generato, il file può superare
// i 4,5 MB che la piattaforma concede ai corpi di risposta: qui arriva in
// streaming dalla rotta, non dal valore di ritorno di una Server Action.
//
// LA DIFFERENZA CON `/api/backup-sicurezza`: quella copia viene eliminata
// appena consegnata, perché esiste solo come via di ritorno di un ripristino.
// Questa è l'opposto — è la copia che deve sopravvivere alla perdita del PC di
// chi scarica — e NON si consuma: si scarica quante volte serve, finché la
// rotazione o un'eliminazione esplicita non la tolgono.
//
// LA GUARDIA è quella delle altre rotte del pannello (Superadmin), perché qui
// si legge e si consegna il contenuto dell'intero database. A differenza del
// download della copia di sicurezza, questa rotta non deve funzionare «dopo un
// ripristino che ha sostituito le sessioni»: la si usa dal pannello, da
// autenticati.
//
// Il riferimento viaggia nel CORPO, come per le altre copie: un indirizzo
// finisce nei log di accesso, un riferimento a un file con dentro le
// credenziali non deve.

import { NextResponse } from 'next/server';
import { rifiutaSeNonAutorizzato } from '@/lib/autorizzazione';
import { apriFlussoArchivio } from '@/lib/backup/archivio';

export const runtime = 'nodejs';
// Un file grande è un trasferimento, non un calcolo: il tetto predefinito
// taglierebbe il flusso a metà.
export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  const corpo = (await request.json().catch(() => null)) as { rif?: unknown } | null;
  const riferimento = typeof corpo?.rif === 'string' ? corpo.rif : '';
  if (!riferimento) {
    return NextResponse.json({ error: 'Riferimento della copia mancante.' }, { status: 400 });
  }

  try {
    const aperto = await apriFlussoArchivio(riferimento);
    if (!aperto) {
      return NextResponse.json(
        { error: 'Copia conservata non trovata: è stata eliminata o è uscita dalla rotazione.' },
        { status: 404 }
      );
    }
    if ('errore' in aperto) {
      return NextResponse.json({ error: aperto.errore }, { status: 409 });
    }

    // Il contenuto conservato è sempre cifrato con la chiave del server; il
    // file che scende è in chiaro. Se il backup era stato generato con una
    // passphrase, quel che scende è il base64 di allora: il pannello lo salva
    // così com'è, e al ripristino la passphrase serve come sempre.
    const cifratoConPassphrase = aperto.nomeFile.endsWith('.enc');
    return new Response(aperto.flusso, {
      headers: {
        'Content-Type': cifratoConPassphrase
          ? 'text/plain; charset=utf-8'
          : 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${aperto.nomeFile}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: unknown) {
    console.error('[api/backup-archivio] Errore:', error);
    return NextResponse.json(
      { error: `Copia conservata non scaricabile: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
