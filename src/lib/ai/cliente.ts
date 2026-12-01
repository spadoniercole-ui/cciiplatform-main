// src/lib/ai/cliente.ts
//
// LA CHIAVE DELLE FUNZIONI AI, DAL PANNELLO E CIFRATA NEL DATABASE (0.257.0).
//
// Prima la chiave esisteva soltanto come variabile d'ambiente del server:
// per cambiarla serviva un deploy (cloud) o la modifica di un file accanto al
// programma (portable). Chi gestisce il prodotto non poteva ruotarla senza
// chiedere a chi amministra il server, e una chiave scaduta lasciava le
// funzioni AI spente finché qualcuno non interveniva.
//
// Adesso la chiave si scrive dal pannello Servizi a pagamento e vive in
// `public.impostazioni_segreti`, CIFRATA con la chiave del server
// (`src/lib/chiaveServer.ts`). Il valore in chiaro non esiste su nessun
// supporto e non torna mai al browser: il pannello mostra le ultime quattro
// cifre, che bastano a riconoscere quale chiave è in uso.
//
// L'ambiente resta come ripiego, e non è una svista: un'installazione già
// configurata (`ANTHROPIC_API_KEY` fra i secret, o `apikey.txt` nella
// portable) continua a funzionare senza toccare niente. L'ordine è: prima il
// pannello, poi l'ambiente.
//
// PERCHÉ UNA TABELLA GENERICA. La riga si chiama `impostazioni_segreti` e ha
// una colonna `provider`: domani un secondo fornitore — o un fornitore
// diverso per una sola funzione — è una riga con un altro nome, e il registro
// in `src/lib/ai/providers.ts` dice come si chiama. Nessuna migrazione, nessun
// ramo nuovo nel codice che legge.
//
// PERCHÉ UNA CACHE DI UN MINUTO. Ogni richiesta AI leggerebbe la stessa riga e
// pagherebbe una decifratura scrypt (~100 ms). Sessanta secondi sono il
// compromesso: una chiave appena salvata è attiva entro un minuto, e chi
// salva dal pannello svuota la cache subito (`_svuotaCacheChiaveAi`).

import Anthropic from '@anthropic-ai/sdk';
import { pool } from '@/lib/db';
import { cifraConChiaveServer, decifraConChiaveServer, type Ambiente } from '@/lib/chiaveServer';
import { PROVIDER_PREDEFINITO, providerAi, type ProviderAi } from './providers';

/** Nome della riga che contiene la chiave delle funzioni AI. */
const NOME_CHIAVE_AI = 'AI';

/** Quanto resta valida in memoria la chiave letta. */
const ATTESA_CACHE_MS = 60_000;

export type OrigineChiaveAi = 'PANNELLO' | 'AMBIENTE' | 'ASSENTE';

export interface StatoChiaveAi {
  /** true se una chiave utilizzabile esiste, da una delle due fonti. */
  presente: boolean;
  origine: OrigineChiaveAi;
  provider: ProviderAi;
  etichettaProvider: string;
  /** Ultime quattro cifre della chiave: identificano la chiave senza rivelarla. */
  ultime4: string | null;
  aggiornataIl: string | null;
  /** true se la riga del pannello è cifrata con la chiave del server. */
  cifrata: boolean;
  /** Se la riga c'è ma non si apre più (chiave del server cambiata). */
  problemaLettura?: string;
  doveSiPrende: string;
  /** Variabile d'ambiente che resta come ripiego. */
  chiaveEnv: string;
}

interface RigaSegreto {
  nome: string;
  provider: string | null;
  valore_cifrato: string;
  ultime4: string | null;
  aggiornato_il: Date | string | null;
}

let cache: {
  stato: StatoChiaveAi;
  chiave: string | null;
  quando: number;
  dalDatabase: boolean;
} | null = null;

/** Solo per i test e per chi scrive dal pannello. */
export function _svuotaCacheChiaveAi(): void {
  cache = null;
}

/**
 * Garantisce la tabella dei segreti. Idempotente e senza indici: una riga per
 * fornitore, letta per chiave primaria.
 */
async function assicuraTabella(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.impostazioni_segreti (
      nome TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'anthropic',
      valore_cifrato TEXT NOT NULL,
      ultime4 TEXT,
      aggiornato_il TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

/** Ultime quattro cifre di una chiave, per riconoscerla a schermo. */
function ultimeQuattro(chiave: string): string {
  return chiave.slice(-4);
}

function statoDaAmbiente(env: Ambiente): StatoChiaveAi {
  const definizione = providerAi(PROVIDER_PREDEFINITO);
  const dallaVariabile = (env[definizione.chiaveEnv] || '').trim();
  return {
    presente: dallaVariabile.length > 0,
    origine: dallaVariabile ? 'AMBIENTE' : 'ASSENTE',
    provider: definizione.nome,
    etichettaProvider: definizione.etichetta,
    ultime4: dallaVariabile ? ultimeQuattro(dallaVariabile) : null,
    aggiornataIl: null,
    cifrata: false,
    doveSiPrende: definizione.doveSiPrende,
    chiaveEnv: definizione.chiaveEnv,
  };
}

async function leggiRiga(): Promise<RigaSegreto | null> {
  try {
    const r = await pool.query(
      `SELECT nome, provider, valore_cifrato, ultime4, aggiornato_il
         FROM public.impostazioni_segreti WHERE nome = $1`,
      [NOME_CHIAVE_AI]
    );
    return (r.rows[0] as RigaSegreto | undefined) ?? null;
  } catch (errore) {
    // Tabella non ancora creata (database vergine) o database che non
    // risponde: non è un errore da mostrare, si passa all'ambiente.
    console.error('[chiaveAi] lettura dal database non riuscita:', errore);
    return null;
  }
}

/**
 * La chiave in uso e da dove viene. Non lancia: un database irraggiungibile
 * non deve spegnere le funzioni AI configurate per ambiente.
 */
export async function chiaveAi(
  env: Ambiente = process.env
): Promise<{ chiave: string | null; stato: StatoChiaveAi }> {
  // Nei test la cache è disattivata: un test che toglie la variabile
  // d'ambiente dopo un altro che l'aveva impostata vedrebbe il valore vecchio
  // e fallirebbe per una ragione che non c'entra con ciò che sta provando.
  const inTest = process.env.NODE_ENV === 'test';
  if (!inTest && cache && Date.now() - cache.quando < ATTESA_CACHE_MS) {
    return { chiave: cache.chiave, stato: cache.stato };
  }

  const definizione = providerAi(PROVIDER_PREDEFINITO);
  const riga = await leggiRiga();

  let stato: StatoChiaveAi;
  let chiave: string | null = null;

  if (riga) {
    const inChiaro = decifraConChiaveServer(riga.valore_cifrato, env);
    if (inChiaro) {
      chiave = inChiaro;
      stato = {
        presente: true,
        origine: 'PANNELLO',
        provider: providerAi(riga.provider).nome,
        etichettaProvider: providerAi(riga.provider).etichetta,
        ultime4: riga.ultime4 ?? ultimeQuattro(inChiaro),
        aggiornataIl:
          riga.aggiornato_il instanceof Date
            ? riga.aggiornato_il.toISOString()
            : (riga.aggiornato_il ?? null),
        cifrata: true,
        doveSiPrende: providerAi(riga.provider).doveSiPrende,
        chiaveEnv: providerAi(riga.provider).chiaveEnv,
      };
    } else {
      // La riga esiste ma non si apre: la chiave del server è cambiata dopo
      // il salvataggio. Non si ripiega in silenzio sull'ambiente — chi ha
      // scritto la chiave dal pannello deve sapere che non vale più.
      const daAmbiente = statoDaAmbiente(env);
      chiave = (env[definizione.chiaveEnv] || '').trim() || null;
      stato = {
        ...daAmbiente,
        origine: chiave ? 'AMBIENTE' : 'ASSENTE',
        problemaLettura:
          'La chiave salvata dal pannello non è più decifrabile: la chiave del server è cambiata. Reinserirla dal pannello.',
      };
    }
  } else {
    chiave = (env[definizione.chiaveEnv] || '').trim() || null;
    stato = statoDaAmbiente(env);
  }

  if (!inTest) cache = { stato, chiave, quando: Date.now(), dalDatabase: Boolean(riga) };
  return { chiave, stato };
}

/**
 * Il client Anthropic configurato, oppure null se non c'è una chiave.
 *
 * È il sostituto delle due righe che stavano in cima a ogni server action
 * (`process.env.ANTHROPIC_API_KEY` + `new Anthropic(...)`): il resto del
 * codice continua a leggere `anthropic.messages.create(...)` come prima.
 */
export async function clientAi(opzioni?: {
  timeout?: number;
  maxRetries?: number;
}): Promise<Anthropic | null> {
  const { chiave } = await chiaveAi();
  if (!chiave) return null;
  return new Anthropic({ apiKey: chiave, ...opzioni });
}

/** Lo stato della chiave per il pannello dei servizi. */
export async function statoChiaveAi(): Promise<StatoChiaveAi> {
  return (await chiaveAi()).stato;
}

/**
 * Salva (o sostituisce) la chiave scritta dal pannello.
 *
 * Non accetta un valore vuoto: per togliere la chiave c'è
 * `eliminaChiaveAi`. Rifiuta anche un valore con spazi, che è quasi sempre un
 * incolla andato male, e un valore troppo corto, che non è una chiave.
 */
export async function salvaChiaveAi(
  chiave: string,
  provider: string = PROVIDER_PREDEFINITO
): Promise<void> {
  const valore = (chiave || '').trim();
  if (valore.length < 20) {
    throw new Error('La chiave inserita è troppo corta per essere valida (meno di 20 caratteri).');
  }
  if (/\s/.test(valore)) {
    throw new Error('La chiave contiene spazi o a capo: ricopiarla senza interruzioni.');
  }
  const cifrata = cifraConChiaveServer(valore);
  if (!cifrata) {
    throw new Error(
      'Non è possibile cifrare la chiave: sul server manca il materiale per la chiave di cifratura (impostare CHIAVE_SERVER, oppure SUPERADMIN_PASSWORD / DATABASE_URL).'
    );
  }

  await assicuraTabella();
  await pool.query(
    `INSERT INTO public.impostazioni_segreti (nome, provider, valore_cifrato, ultime4, aggiornato_il)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (nome) DO UPDATE
       SET provider = EXCLUDED.provider,
           valore_cifrato = EXCLUDED.valore_cifrato,
           ultime4 = EXCLUDED.ultime4,
           aggiornato_il = now()`,
    [NOME_CHIAVE_AI, providerAi(provider).nome, cifrata, ultimeQuattro(valore)]
  );
  _svuotaCacheChiaveAi();
}

/**
 * Toglie la chiave dal database. Le funzioni AI tornano a usare la variabile
 * d'ambiente, se c'è: è il comportamento voluto anche qui, perché cancellare
 * dal pannello non deve spegnere un'installazione configurata a mano.
 */
export async function eliminaChiaveAi(): Promise<void> {
  try {
    await assicuraTabella();
    await pool.query('DELETE FROM public.impostazioni_segreti WHERE nome = $1', [NOME_CHIAVE_AI]);
  } finally {
    _svuotaCacheChiaveAi();
  }
}
