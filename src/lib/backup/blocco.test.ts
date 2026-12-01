import { describe, expect, it } from 'vitest';
import {
  bloccoOccupato,
  messaggioBloccoOccupato,
  ORE_BLOCCO,
  prendiBlocco,
  rilasciaBlocco,
  type EsecutoreBlocco,
} from './blocco';

// Il blocco è l'unica cosa che impedisce a due ripristini di cancellarsi il
// database a vicenda. La parte che decide è pura; qui si prova anche la
// sequenza vera (prendi → secondo rifiutato → rilascia → terzo ammesso) su un
// finto Postgres che riproduce la semantica dell'INSERT con ON CONFLICT.

const ora = Date.UTC(2026, 11, 1, 12, 0, 0);

describe('bloccoOccupato', () => {
  it('un blocco assente non è un blocco', () => {
    expect(bloccoOccupato(null, ora)).toBe(false);
  });

  it('un blocco recente è occupato', () => {
    expect(bloccoOccupato({ avviato_at: new Date(ora - 60_000), avviato_da: 'a' }, ora)).toBe(true);
  });

  it('dopo la scadenza il blocco è abbandonato: non si resta chiusi fuori per sempre', () => {
    const quando = new Date(ora - (ORE_BLOCCO * 60 * 60 * 1000 + 1000));
    expect(bloccoOccupato({ avviato_at: quando, avviato_da: 'a' }, ora)).toBe(false);
  });

  it('accetta la data come stringa (arriva così da alcune configurazioni)', () => {
    expect(bloccoOccupato({ avviato_at: '2026-12-01T11:59:00.000Z', avviato_da: 'a' }, ora)).toBe(
      true
    );
  });
});

describe('messaggioBloccoOccupato', () => {
  it('dice chi, da quando e cosa fare', () => {
    const m = messaggioBloccoOccupato({
      avviato_at: new Date('2026-12-01T11:00:00.000Z'),
      avviato_da: 'superadmin',
    });
    expect(m).toContain('superadmin');
    expect(m).toContain('2026-12-01 11:00');
    expect(m).toContain('attendere');
  });
});

/** Un finto database con la sola semantica che serve al blocco. */
function dbConBlocco(): EsecutoreBlocco & { righe: () => number } {
  let riga: { avviato_at: number; avviato_da: string } | null = null;
  return {
    righe: () => (riga ? 1 : 0),
    query: async (sql: string, params?: unknown[]) => {
      const t = sql.trim();
      if (/^CREATE TABLE/i.test(t)) return { rows: [] };
      if (/^INSERT INTO public\.ripristino_blocco/i.test(t)) {
        const adesso = Date.now();
        const libero = !riga || adesso - riga.avviato_at >= ORE_BLOCCO * 60 * 60 * 1000;
        if (!libero) return { rows: [] };
        riga = { avviato_at: adesso, avviato_da: String(params?.[0] ?? '') };
        return { rows: [{ avviato_at: new Date(adesso), avviato_da: riga.avviato_da }] };
      }
      if (/^SELECT avviato_at/i.test(t)) {
        return {
          rows: riga
            ? [{ avviato_at: new Date(riga.avviato_at), avviato_da: riga.avviato_da }]
            : [],
        };
      }
      if (/^DELETE FROM public\.ripristino_blocco/i.test(t)) {
        if (riga && riga.avviato_da === String(params?.[0] ?? '')) riga = null;
        return { rows: [] };
      }
      return { rows: [] };
    },
  };
}

describe('prendiBlocco e rilasciaBlocco', () => {
  it('il secondo ripristino simultaneo viene rifiutato, non attende', async () => {
    const db = dbConBlocco();
    const primo = await prendiBlocco(db, 'operatore-1');
    const secondo = await prendiBlocco(db, 'operatore-2');

    expect(primo.ok).toBe(true);
    expect(secondo.ok).toBe(false);
    expect(secondo.messaggio).toContain('operatore-1');
    expect(db.righe()).toBe(1);
  });

  it('due richieste SIMULTANEE: una sola passa, l’altra riceve la spiegazione', async () => {
    // È la condizione che da soli non si prova mai: due finestre aperte, due
    // Superadmin, o un secondo clic mentre il primo è in corso. Le due
    // chiamate partono nello stesso istante e si intrecciano sugli await.
    const db = dbConBlocco();
    const esiti = await Promise.all([
      prendiBlocco(db, 'operatore-1'),
      prendiBlocco(db, 'operatore-2'),
    ]);

    expect(esiti.filter((e) => e.ok)).toHaveLength(1);
    expect(esiti.filter((e) => !e.ok)).toHaveLength(1);
    expect(db.righe()).toBe(1);
  });

  it('dopo il rilascio il blocco torna disponibile', async () => {
    const db = dbConBlocco();
    await prendiBlocco(db, 'operatore-1');
    await rilasciaBlocco(db, 'operatore-1');
    expect(db.righe()).toBe(0);

    const successivo = await prendiBlocco(db, 'operatore-2');
    expect(successivo.ok).toBe(true);
  });

  it('non si rilascia il blocco di un altro: sarebbe credere che sia libero', async () => {
    const db = dbConBlocco();
    await prendiBlocco(db, 'operatore-1');
    await rilasciaBlocco(db, 'operatore-2');
    expect(db.righe()).toBe(1);
  });
});
