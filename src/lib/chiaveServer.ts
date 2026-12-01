// src/lib/chiaveServer.ts
//
// LA CHIAVE CON CUI IL SERVER CIFRA CIÒ CHE CONSERVA (0.257.0).
//
// Due cose, in questa consegna, smettono di stare in chiaro su un supporto
// che non controlliamo: la copia di sicurezza che precede un ripristino e la
// chiave API di Anthropic scritta dal pannello. Entrambe hanno lo stesso
// problema — un file di backup o una riga di database che finisce nelle mani
// sbagliate — e la stessa risposta: cifratura simmetrica con una chiave che
// esiste solo nella configurazione del server.
//
// DOVE STA LA CHIAVE. In `CHIAVE_SERVER`, se impostata: è la forma giusta e
// quella da usare in produzione, perché è indipendente da tutto il resto e si
// può cambiare senza toccare né il database né le credenziali di accesso.
//
// Se non c'è, la chiave si DERIVA da ciò che il server ha già — la password
// del Superadmin, la stringa di connessione, la cartella dati del portable —
// mescolate in un contesto fisso con scrypt. Non è la stessa cosa di un
// segreto dedicato, ma è molto meglio del chiaro: senza accesso a quelle
// variabili il file non si apre. Il pannello DICE quale delle due origini è in
// uso, così la scelta non resta implicita.
//
// CONSEGUENZA DA CONOSCERE. Se il materiale cambia (password del Superadmin
// ruotata, stringa di connessione diversa) le copie già depositate diventano
// illeggibili. Le copie vivono ventiquattro ore e la chiave AI si reinserisce
// dal pannello in dieci secondi: è il motivo per cui questa cifratura è
// accettabile senza una gestione delle chiavi più elaborata.
//
// Funzioni PURE sull'ambiente: si provano nei test.

import { cifra, decifra, trasformazioneDecifra } from '@/lib/portableCrypto';

/** Riga che apre un contenuto cifrato con la chiave del server. */
const ETICHETTA = 'CCII-CONTENUTO-CIFRATO-CON-CHIAVE-DEL-SERVER';

/**
 * La riga d'intestazione, esportata perché chi consegna un file a blocchi deve
 * riconoscerla e saltarla senza decifrare nulla (0.257.1).
 */
export const INTESTAZIONE_CIFRATA = `-- ${ETICHETTA} v1\n`;
/** Contesto nella derivazione: due usi diversi non producono mai la stessa chiave. */
const CONTESTO = 'cciiplatform/chiave-server/v1';

/**
 * Le variabili d'ambiente come le vedono queste funzioni.
 *
 * Non `NodeJS.ProcessEnv`: quel tipo, in questo progetto, richiede `NODE_ENV`,
 * e i test devono poter passare due variabili e nient'altro.
 */
export type Ambiente = Record<string, string | undefined>;

export interface OrigineChiave {
  /** Materiale su cui si deriva la chiave: non esce mai da qui. */
  materiale: string;
  /** Da dove viene: la variabile dedicata, oppure una derivazione. */
  origine: 'CHIAVE_SERVER' | 'DERIVATA';
}

/**
 * Il materiale con cui cifrare, secondo l'ambiente.
 *
 * Nessun materiale disponibile significa un database senza credenziali note
 * al processo: in quel caso non si cifra, si dice perché e si conserva in
 * chiaro — meglio un file leggibile che un file perduto.
 */
export function materialeChiaveServer(env: Ambiente = process.env): OrigineChiave | null {
  const dedicata = (env.CHIAVE_SERVER || '').trim();
  if (dedicata) return { materiale: `${CONTESTO}|dedicata|${dedicata}`, origine: 'CHIAVE_SERVER' };

  const pezzi = [env.SUPERADMIN_PASSWORD, env.DATABASE_URL, env.PORTABLE_DATA_DIR]
    .map((v) => (v || '').trim())
    .filter((v) => v.length > 0);
  if (pezzi.length === 0) return null;
  return { materiale: `${CONTESTO}|derivata|${pezzi.join('|')}`, origine: 'DERIVATA' };
}

/** true se il contenuto è stato prodotto da `cifraConChiaveServer`. */
export function sembraCifrataConChiaveServer(contenuto: string): boolean {
  return typeof contenuto === 'string' && contenuto.startsWith(`-- ${ETICHETTA}`);
}

/**
 * Cifra un testo con la chiave del server. `null` se una chiave non c'è: chi
 * chiama decide che cosa fare (conservare in chiaro, avvisare), invece di
 * ricevere un contenuto che sembra cifrato e non lo è.
 */
export function cifraConChiaveServer(testo: string, env: Ambiente = process.env): string | null {
  const origine = materialeChiaveServer(env);
  if (!origine) return null;
  const cifrato = cifra(Buffer.from(testo, 'utf8'), origine.materiale).toString('base64');
  return INTESTAZIONE_CIFRATA + cifrato;
}

/**
 * Il testo in chiaro di un contenuto cifrato con la chiave del server.
 * `null` se non è cifrato così, oppure se la chiave non si può più derivare
 * (materiale cambiato): AES-GCM fallisce sul tag, non produce rumore.
 */
export function decifraConChiaveServer(
  contenuto: string,
  env: Ambiente = process.env
): string | null {
  if (!sembraCifrataConChiaveServer(contenuto)) return null;
  const origine = materialeChiaveServer(env);
  if (!origine) return null;
  const base64 = contenuto.slice(INTESTAZIONE_CIFRATA.length);
  try {
    return decifra(Buffer.from(base64, 'base64'), origine.materiale).toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Decifratura a blocchi di un contenuto prodotto da `cifraConChiaveServer`.
 *
 * `null` se una chiave non c'è: chi consegna il file deve dirlo, non restituire
 * un flusso che morirà a metà. Una chiave DIVERSA da quella del deposito non
 * si riconosce qui — il tag si verifica alla fine del flusso — e per questo la
 * consegna fa prima una passata di sola verifica.
 */
export function decifratoreAFlusso(
  env: Ambiente = process.env
): TransformStream<Uint8Array, Uint8Array> | null {
  const origine = materialeChiaveServer(env);
  return origine ? trasformazioneDecifra(origine.materiale) : null;
}

/** Etichetta breve per il pannello: da dove viene la chiave in uso. */
export function etichettaOrigineChiave(origine: OrigineChiave['origine'] | null): string {
  if (origine === 'CHIAVE_SERVER') return 'variabile CHIAVE_SERVER del server';
  if (origine === 'DERIVATA') return 'chiave derivata dalle credenziali del server';
  return 'nessuna chiave disponibile';
}
