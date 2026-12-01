// src/app/api/backup-sicurezza/copie/route.ts
//
// ELENCO delle copie di sicurezza presenti nello storage, ed eliminazione di
// una copia senza scaricarla.
//
// PERCHÉ ESISTE (0.256.72) — il riferimento a una copia nasce dentro la
// risposta del ripristino e vive nella pagina che l'ha eseguito. Se quella
// risposta si perde — pagina chiusa, funzione spenta dal tetto di durata,
// browser riavviato — il file resta nello storage con dentro hash delle
// password, segreti TOTP e sessioni, e nessuno sa più come nominarlo: è lì e
// non c'è modo di scaricarlo. L'elenco lo rende di nuovo raggiungibile.
//
// LA GUARDIA è quella delle altre rotte del pannello: Superadmin soltanto,
// con `rifiutaSeNonAutorizzato('SUPERADMIN')` come prima istruzione. Resta
// diversa, di proposito, dal download (`/api/backup-sicurezza`), che non ha
// sessione perché deve funzionare proprio quando un ripristino ha sostituito
// le sessioni: qui invece si mostra e si cancella, e chi non è Superadmin non
// deve poterlo fare.
//
// Il download non è qui: si usa la rotta esistente, che elimina la copia
// appena consegnata — la stessa regola di sempre per un file che contiene le
// credenziali dell'intera piattaforma.

import { NextResponse } from 'next/server';
import { rifiutaSeNonAutorizzato } from '@/lib/autorizzazione';
import {
  elencoCopieSicurezza,
  eliminaCopiaSicurezza,
  spazioOccupato,
} from '@/lib/backup/sicurezza';

export const runtime = 'nodejs';

/** Le copie presenti, dalla più recente, con spazio occupato e scadenza. */
export async function GET(): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  try {
    const copie = await elencoCopieSicurezza();
    return NextResponse.json(
      {
        copie: copie.map((c) => ({
          riferimento: c.riferimento,
          nomeFile: c.nomeFile,
          istante: c.istante.toISOString(),
          byte: c.byte,
          // La scadenza viaggia con la copia: il pannello non deve ricalcolarla
          // da una regola che vive in un altro file (0.257.0).
          scadeIl: c.scadeIl.toISOString(),
        })),
        totaleByte: spazioOccupato(copie),
      },
      // Un elenco di file con le credenziali della piattaforma non va in
      // nessuna cache, nemmeno quella del browser.
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: unknown) {
    console.error('[api/backup-sicurezza/copie] elenco non riuscito:', error);
    return NextResponse.json(
      { error: `Elenco delle copie non disponibile: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

/** Elimina una copia. Il riferimento viaggia nel corpo, non nella query string. */
export async function DELETE(request: Request): Promise<Response> {
  const rifiuto = await rifiutaSeNonAutorizzato('SUPERADMIN');
  if (rifiuto) return rifiuto;

  const corpo = (await request.json().catch(() => null)) as { rif?: unknown } | null;
  const riferimento = typeof corpo?.rif === 'string' ? corpo.rif : '';
  if (!riferimento) {
    return NextResponse.json({ error: 'Riferimento della copia mancante.' }, { status: 400 });
  }

  try {
    if (!(await eliminaCopiaSicurezza(riferimento))) {
      return NextResponse.json(
        { error: 'Il riferimento non è una copia di sicurezza.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error: unknown) {
    console.error('[api/backup-sicurezza/copie] eliminazione non riuscita:', error);
    return NextResponse.json(
      { error: `Eliminazione non riuscita: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
