// src/lib/backup/blocco.ts
//
// UN RIPRISTINO ALLA VOLTA (0.257.0).
//
// Il ripristino è l'unica operazione che non sopporta due esecuzioni
// contemporanee: la seconda cancellerebbe il database mentre la prima lo sta
// riscrivendo, e in mezzo alle due transazioni resterebbe uno stato che nessuno
// dei due file descrive. Finora nulla lo impediva — non perché fosse ritenuto
// impossibile, ma perché nessuno aveva mai provato con due finestre aperte.
//
// Il blocco è una RIGA, non un lock in memoria: `public.ripristino_blocco`,
// con `id = 1`. Prenderlo significa inserirla (o riprenderla se è scaduta),
// rilasciarlo significa cancellarla. Vale fra richieste diverse, processi
// diversi e istanze diverse — cosa che una variabile di modulo non fa, e che
// su Vercel non farebbe nemmeno fra due invocazioni consecutive.
//
// SCADENZA. Una funzione uccisa dal tetto di durata non cancella la riga, e
// senza scadenza il pannello resterebbe bloccato per sempre. Un'ora è più
// lunga di qualunque ripristino osservato e abbastanza corta da non
// richiedere un intervento manuale.
//
// La parte che DECIDE è pura (`bloccoOccupato`), così si può provare senza un
// database; la parte che PARLA con Postgres sta qui sotto, nelle due funzioni
// che il ripristino chiama.

/** Esecutore SQL minimo: il Pool di `pg`, PGlite, o un finto nei test. */
export interface EsecutoreBlocco {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

/** Dopo quanto un blocco si considera abbandonato. */
export const ORE_BLOCCO = 1;

export interface RigaBlocco {
  avviato_at: Date | string | null;
  avviato_da: string | null;
}

/** true se c'è un blocco ancora valido (né assente, né scaduto). */
export function bloccoOccupato(
  riga: RigaBlocco | null,
  ora: number = Date.now(),
  ore: number = ORE_BLOCCO
): boolean {
  if (!riga || !riga.avviato_at) return false;
  const quando = riga.avviato_at instanceof Date ? riga.avviato_at : new Date(riga.avviato_at);
  const ms = quando.getTime();
  if (!Number.isFinite(ms)) return false;
  return ora - ms < ore * 60 * 60 * 1000;
}

/** Che cosa leggere quando il blocco è di un altro. */
export function messaggioBloccoOccupato(riga: RigaBlocco | null): string {
  const quando =
    riga?.avviato_at instanceof Date
      ? riga.avviato_at
      : riga?.avviato_at
        ? new Date(riga.avviato_at)
        : null;
  const dal =
    quando && Number.isFinite(quando.getTime())
      ? ` dalle ${quando.toISOString().slice(0, 16).replace('T', ' ')} UTC`
      : '';
  const chi = riga?.avviato_da ? ` da ${riga.avviato_da}` : '';
  return `Un altro ripristino è in corso${chi}${dal}. Due ripristini insieme cancellerebbero il database mentre l'altro lo riscrive: attendere che finisca (o un'ora, se l'operazione è stata interrotta).`;
}

/** Crea la tabella del blocco. Idempotente, e necessaria dopo ogni ripristino. */
export async function assicuraTabellaBlocco(db: EsecutoreBlocco): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.ripristino_blocco (
      id INTEGER PRIMARY KEY,
      avviato_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      avviato_da TEXT
    )
  `);
}

export interface EsitoBlocco {
  ok: boolean;
  messaggio?: string;
}

/**
 * Prende il blocco, se è libero o scaduto.
 *
 * L'operazione è ATOMICA: l'INSERT con ON CONFLICT aggiorna solo se la riga è
 * più vecchia della scadenza, e `RETURNING` dice se è stata davvero presa.
 * Due richieste simultanee non possono riuscirci entrambe — è Postgres a
 * garantirlo, non un controllo fatto prima.
 */
export async function prendiBlocco(db: EsecutoreBlocco, chi: string): Promise<EsitoBlocco> {
  await assicuraTabellaBlocco(db);
  const preso = await db.query(
    `INSERT INTO public.ripristino_blocco (id, avviato_at, avviato_da)
     VALUES (1, now(), $1)
     ON CONFLICT (id) DO UPDATE
       SET avviato_at = now(), avviato_da = $1
       WHERE public.ripristino_blocco.avviato_at < now() - interval '${ORE_BLOCCO} hour'
     RETURNING avviato_at, avviato_da`,
    [chi]
  );
  if (preso.rows.length > 0) return { ok: true };

  // Non è stato preso: si legge chi lo tiene, per dirlo con un nome e un'ora.
  const attuale = await db.query(
    'SELECT avviato_at, avviato_da FROM public.ripristino_blocco WHERE id = 1'
  );
  const riga = (attuale.rows[0] as unknown as RigaBlocco | undefined) ?? null;
  return { ok: false, messaggio: messaggioBloccoOccupato(riga) };
}

/**
 * Rilascia il blocco, se è ancora nostro: cancellare quello di un altro
 * ripristino lascerebbe credere che sia libero mentre sta lavorando.
 */
export async function rilasciaBlocco(db: EsecutoreBlocco, chi: string): Promise<void> {
  try {
    await db.query('DELETE FROM public.ripristino_blocco WHERE id = 1 AND avviato_da = $1', [chi]);
  } catch (errore) {
    // Tabella assente (il ripristino l'ha appena cancellata insieme a
    // `public`) o database già chiuso: non c'è niente da rilasciare.
    if ((errore as { code?: string }).code !== '42P01') {
      console.error('[blocco] rilascio non riuscito:', errore);
    }
  }
}
