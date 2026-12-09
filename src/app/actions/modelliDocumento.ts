'use server';

// I MODELLI DEI DOCUMENTI DI CORREDO DELLO SPAZIO (0.258.10).
//
// Asseverazione, convocazione, verbale e memoria hanno la forma che lo studio
// o il tribunale ha scelto. Il modello vive nel contenuto JSON della tabella
// `modelli_documento` del tenant; il controllo sta in
// `src/lib/documenti/modelliSpazio.ts`, perché è logica pura e ha i suoi test.
//
// Qui c'è solo il passaggio dal database alla pagina, con la regola dei
// permessi: la pagina è dei parametri, quindi si legge e si scrive solo come
// Admin di spazio (il Superadmin passa sempre).

import { richiediAccessoSchema } from '@/lib/autorizzazione';
import { pool } from '@/lib/db';
import { assicuraTabellaModelliDocumento } from '@/db/provision';
import {
  leggiModelloDaTesto,
  tipoModelloValido,
  validaModelloDocumento,
  type ModelloDocumentoSpazio,
  type TipoModelloDocumento,
} from '@/lib/documenti/modelliSpazio';

const LIMITE_NOME = 120;

function validaSchema(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

/** La riga del database diventa il modello leggibile; una riga storta si ignora. */
function daRiga(riga: Record<string, unknown>): ModelloDocumentoSpazio | null {
  try {
    const tipo = String(riga.tipo);
    if (!tipoModelloValido(tipo)) return null;
    return {
      id: Number(riga.id),
      tipo,
      nome: String(riga.nome),
      contenuto: validaModelloDocumento(riga.contenuto),
      predefinito: Boolean(riga.predefinito),
      aggiornatoIl: riga.aggiornato_il
        ? new Date(riga.aggiornato_il as string).toISOString()
        : null,
    };
  } catch (errore) {
    console.warn('[modelliDocumento] riga non leggibile, ignorata:', (errore as Error).message);
    return null;
  }
}

export interface EsitoModelliDocumento {
  success: boolean;
  modelli: ModelloDocumentoSpazio[];
  error?: string;
}

export interface EsitoTipiModello {
  success: boolean;
  tipi: TipoModelloDocumento[];
  error?: string;
}

export interface EsitoSalvataggioModello {
  success: boolean;
  id?: number;
  /** Quante righe il ripristino ha tolto: `id` resta un id. */
  eliminati?: number;
  error?: string;
}

export async function ottieniModelliDocumentoAction(
  nomeSchema: string
): Promise<EsitoModelliDocumento> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) {
      return { success: false, modelli: [], error: 'Nome schema non valido.' };
    }
    await assicuraTabellaModelliDocumento(nomeSchema);
    const esito = await pool.query(
      `SELECT id, tipo, nome, contenuto, predefinito, aggiornato_il
         FROM "${nomeSchema}".modelli_documento
        ORDER BY tipo, predefinito DESC, nome`
    );
    const modelli = esito.rows
      .map((riga) => daRiga(riga as Record<string, unknown>))
      .filter((m): m is ModelloDocumentoSpazio => m !== null);
    return { success: true, modelli };
  } catch (error: unknown) {
    return {
      success: false,
      modelli: [],
      error: `Lettura non riuscita: ${(error as Error).message || error}`,
    };
  }
}

export async function salvaModelloDocumentoAction(
  nomeSchema: string,
  ingresso: {
    id: number | null;
    tipo: string;
    nome: string;
    contenuto: string;
    predefinito: boolean;
  }
): Promise<EsitoSalvataggioModello> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    if (!tipoModelloValido(ingresso.tipo)) {
      return { success: false, error: 'Tipo di documento non valido.' };
    }
    const nome = ingresso.nome.trim();
    if (!nome || nome.length > LIMITE_NOME) {
      return { success: false, error: `Il nome serve, e sta entro ${LIMITE_NOME} caratteri.` };
    }

    let contenuto;
    try {
      contenuto = leggiModelloDaTesto(ingresso.contenuto);
    } catch (errore) {
      return { success: false, error: (errore as Error).message };
    }

    await assicuraTabellaModelliDocumento(nomeSchema);

    // Un solo predefinito per tipo: prima si spengono gli altri, poi si
    // accende questo. L'indice parziale è la rete se due richieste si
    // incrociano: la seconda riceve l'errore del database, non un doppione.
    if (ingresso.predefinito) {
      await pool.query(
        `UPDATE "${nomeSchema}".modelli_documento
            SET predefinito = false, aggiornato_il = now()
          WHERE tipo = $1 AND predefinito AND ($2::int IS NULL OR id <> $2)`,
        [ingresso.tipo, ingresso.id]
      );
    }

    if (ingresso.id) {
      const aggiornato = await pool.query(
        `UPDATE "${nomeSchema}".modelli_documento
            SET nome = $2, contenuto = $3, predefinito = $4, aggiornato_il = now()
          WHERE id = $1
          RETURNING id`,
        [ingresso.id, nome, JSON.stringify(contenuto), ingresso.predefinito]
      );
      if (aggiornato.rowCount === 0) {
        return { success: false, error: 'Il modello non esiste più: ricarica la pagina.' };
      }
      return { success: true, id: Number(aggiornato.rows[0].id) };
    }

    const inserito = await pool.query(
      `INSERT INTO "${nomeSchema}".modelli_documento (tipo, nome, contenuto, predefinito)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [ingresso.tipo, nome, JSON.stringify(contenuto), ingresso.predefinito]
    );
    return { success: true, id: Number(inserito.rows[0].id) };
  } catch (error: unknown) {
    const messaggio = (error as Error).message || String(error);
    const doppione = /modelli_documento_predefinito_tipo/.test(messaggio);
    return {
      success: false,
      error: doppione
        ? 'C’è già un modello predefinito per questo tipo: ricarica la pagina e riprova.'
        : `Salvataggio non riuscito: ${messaggio}`,
    };
  }
}

export async function impostaPredefinitoModelloAction(
  nomeSchema: string,
  id: number
): Promise<EsitoSalvataggioModello> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    await assicuraTabellaModelliDocumento(nomeSchema);

    const riga = await pool.query(
      `SELECT tipo FROM "${nomeSchema}".modelli_documento WHERE id = $1`,
      [id]
    );
    if (riga.rowCount === 0) return { success: false, error: 'Il modello non esiste più.' };
    const tipo = String(riga.rows[0].tipo) as TipoModelloDocumento;

    await pool.query(
      `UPDATE "${nomeSchema}".modelli_documento
          SET predefinito = false, aggiornato_il = now()
        WHERE tipo = $1 AND predefinito AND id <> $2`,
      [tipo, id]
    );
    await pool.query(
      `UPDATE "${nomeSchema}".modelli_documento
          SET predefinito = true, aggiornato_il = now()
        WHERE id = $1`,
      [id]
    );
    return { success: true, id };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Operazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

export async function eliminaModelloDocumentoAction(
  nomeSchema: string,
  id: number
): Promise<EsitoSalvataggioModello> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    await assicuraTabellaModelliDocumento(nomeSchema);
    const esito = await pool.query(`DELETE FROM "${nomeSchema}".modelli_documento WHERE id = $1`, [
      id,
    ]);
    if (esito.rowCount === 0) return { success: false, error: 'Il modello non esiste più.' };
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Eliminazione non riuscita: ${(error as Error).message || error}`,
    };
  }
}

/**
 * I tipi che hanno un modello predefinito in questo spazio. La pagina dei
 * corredo li usa per mostrare il DOCX anche senza bozza: il file nasce dal
 * modello e il testo dell'AI non serve (0.258.10).
 */
export async function tipiConModelloAction(nomeSchema: string): Promise<EsitoTipiModello> {
  try {
    await richiediAccessoSchema(nomeSchema);
    if (!validaSchema(nomeSchema)) {
      return { success: false, tipi: [], error: 'Nome schema non valido.' };
    }
    await assicuraTabellaModelliDocumento(nomeSchema);
    const esito = await pool.query(
      `SELECT DISTINCT tipo FROM "${nomeSchema}".modelli_documento WHERE predefinito`
    );
    const tipi = esito.rows
      .map((riga) => String((riga as { tipo: unknown }).tipo))
      .filter((tipo): tipo is TipoModelloDocumento => tipoModelloValido(tipo));
    return { success: true, tipi };
  } catch (error: unknown) {
    return {
      success: false,
      tipi: [],
      error: `Lettura non riuscita: ${(error as Error).message || error}`,
    };
  }
}

/**
 * «Ripristina il percorso di codice»: via tutti i modelli di quel tipo, così
 * il DOCX torna a nascere dal testo dell'AI come prima.
 */
export async function ripristinaTipoModelloAction(
  nomeSchema: string,
  tipo: string
): Promise<EsitoSalvataggioModello> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    if (!tipoModelloValido(tipo)) {
      return { success: false, error: 'Tipo di documento non valido.' };
    }
    await assicuraTabellaModelliDocumento(nomeSchema);
    const esito = await pool.query(
      `DELETE FROM "${nomeSchema}".modelli_documento WHERE tipo = $1`,
      [tipo]
    );
    return { success: true, eliminati: esito.rowCount ?? 0 };
  } catch (error: unknown) {
    return {
      success: false,
      error: `Ripristino non riuscito: ${(error as Error).message || error}`,
    };
  }
}
