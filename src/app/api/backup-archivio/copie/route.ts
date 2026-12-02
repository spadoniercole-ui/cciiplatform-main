// src/app/api/backup-archivio/copie/route.ts
//
// ELENCO delle copie conservate sul server, ed eliminazione di una copia.
//
// PERCHÉ ESISTE — senza elenco, una copia depositata sarebbe raggiungibile solo
// dal riferimento che il browser ha ricevuto al momento del deposito: pagina
// chiusa, browser riavviato, riferimento perso, e il file resta nello storage
// senza che nessuno sappia più nominarlo. È lo stesso difetto già corretto per
// le copie di sicurezza (0.256.72), e qui conta di più: queste copie sono
// pensate per essere recuperate giorni dopo, da un altro browser o da un'altra
// persona.
//
// LA GUARDIA è `rifiutaSeNonAutorizzato('SUPERADMIN')` come prima istruzione,
// come nelle altre rotte del pannello: l'elenco dice nomi, date e peso dei
// backup dell'intero database.

import { NextResponse } from 'next/server';
import { rifiutaSeNonAutorizzato } from '@/lib/autorizzazione';
import {
  eliminaCopiaArchivio,
  elencoArchivio,
  spazioOccupatoArchivio,
} from '@/lib/backup/archivio';

export const runtime = 'nodejs';

/** Le copie conservate, dalla più recente, con spazio occupato e scadenza. */
export async function GET(): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  try {
    const copie = await elencoArchivio();
    return NextResponse.json(
      {
        copie: copie.map((c) => ({
          riferimento: c.riferimento,
          nomeFile: c.nomeFile,
          istante: c.istante.toISOString(),
          byte: c.byte,
          scadeIl: c.scadeIl.toISOString(),
        })),
        totaleByte: spazioOccupatoArchivio(copie),
      },
      // Un elenco di backup completi non va in nessuna cache.
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: unknown) {
    console.error('[api/backup-archivio/copie] elenco non riuscito:', error);
    return NextResponse.json(
      { error: `Elenco delle copie conservate non disponibile: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

/** Elimina una copia conservata. Il riferimento viaggia nel corpo. */
export async function DELETE(request: Request): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  const corpo = (await request.json().catch(() => null)) as { rif?: unknown } | null;
  const riferimento = typeof corpo?.rif === 'string' ? corpo.rif : '';
  if (!riferimento) {
    return NextResponse.json({ error: 'Riferimento della copia mancante.' }, { status: 400 });
  }

  try {
    if (!(await eliminaCopiaArchivio(riferimento))) {
      return NextResponse.json(
        { error: 'Il riferimento non è una copia conservata di questa piattaforma.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: unknown) {
    console.error('[api/backup-archivio/copie] eliminazione non riuscita:', error);
    return NextResponse.json(
      { error: `Eliminazione non riuscita: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
