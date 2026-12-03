// src/lib/composeServer.ts
//
// IL COMPOSE DELL'EDIZIONE SERVER, LETTO COME UN CONTRATTO (0.257.x).
//
// PERCHÉ ESISTE. Il 3 dicembre 2026 `CHIAVE_SERVER` era già nel codice
// (`src/lib/chiaveServer.ts`), nella guida e nel modello `.env`, ma non nel
// `server/docker-compose.yml`: la variabile non arrivava mai al container
// `app`, quindi la chiave restava quella derivata da `SUPERADMIN_PASSWORD` e
// `DATABASE_URL` e cambiare una delle due rendeva illeggibili le copie
// conservate. Nessun test poteva accorgersene: il compose non è codice che i
// test eseguono. Da qui il controllo (`scripts/check-env-server.mjs`, dentro
// `npm run type-check`) che confronta le variabili dichiarate con quelle che
// l'edizione server legge.
//
// PERCHÉ UN PARSER A MANO. Il repository non ha un lettore YAML fra le
// dipendenze (`yaml` c'è solo come dipendenza indiretta, e non si importa una
// dipendenza indiretta). Il compose è nostro e ha una forma fissa — blocchi
// `services:` a due spazi, un blocco `environment:` per servizio — quindi si
// leggono le chiavi con l'indentazione, senza un parser generale: se il file
// cambia forma il controllo lo dice (`letto: false`) invece di mentire.
//
// Funzioni PURE: si provano nei test con stringhe, senza leggere il disco.

/** Le variabili che l'edizione server legge e che l'amministratore configura. */
export const VARIABILI_SERVER = ['CHIAVE_SERVER', 'BACKUP_DIR', 'ARCHIVIO_FILE_DIR'] as const;

/** Il servizio che esegue la piattaforma (gli altri sono db, caddy, backup). */
export const SERVIZIO_APP = 'app';

const INIZIO_SERVIZI = /^(\s*)services:\s*$/;
const COMMENTO = /^\s*#/;

function indentazione(riga: string): number {
  return /^(\s*)/.exec(riga)?.[1].length ?? 0;
}

/**
 * Le chiavi dichiarate in `environment:` del servizio, nell'ordine del file.
 * `null` se il servizio o il suo `environment:` non si leggono: è diverso da
 * «nessuna variabile», e chi chiama deve poterlo dire.
 */
export function ambienteDelServizio(
  righe: string[],
  servizio: string = SERVIZIO_APP
): string[] | null {
  const inizioServizi = righe.findIndex((r) => INIZIO_SERVIZI.test(r));
  if (inizioServizi < 0) return null;
  const indentServizi = indentazione(righe[inizioServizi]) + 2;

  // Il blocco `services:` finisce alla prima riga meno indentata (i `volumes:`
  // di primo livello, o `networks:`).
  let fineServizi = righe.length;
  for (let i = inizioServizi + 1; i < righe.length; i += 1) {
    if (!righe[i].trim() || COMMENTO.test(righe[i])) continue;
    if (indentazione(righe[i]) < indentServizi) {
      fineServizi = i;
      break;
    }
  }

  const inizioServizio = righe.findIndex(
    (r, i) =>
      i > inizioServizi &&
      i < fineServizi &&
      indentazione(r) === indentServizi &&
      r.trim() === `${servizio}:`
  );
  if (inizioServizio < 0) return null;

  let fineServizio = fineServizi;
  for (let i = inizioServizio + 1; i < fineServizi; i += 1) {
    if (!righe[i].trim() || COMMENTO.test(righe[i])) continue;
    if (indentazione(righe[i]) <= indentServizi) {
      fineServizio = i;
      break;
    }
  }

  const inizioAmbiente = righe.findIndex(
    (r, i) =>
      i > inizioServizio &&
      i < fineServizio &&
      r.trim() === 'environment:' &&
      indentazione(r) > indentServizi
  );
  if (inizioAmbiente < 0) return null;
  const indentAmbiente = indentazione(righe[inizioAmbiente]);

  const nomi: string[] = [];
  for (let i = inizioAmbiente + 1; i < fineServizio; i += 1) {
    const riga = righe[i];
    if (!riga.trim() || COMMENTO.test(riga)) continue;
    if (indentazione(riga) <= indentAmbiente) break;
    const testo = riga.trim();
    // Forma a lista (`- NOME=valore`) e forma a mappa (`NOME: valore`): il
    // compose di oggi usa la seconda, la prima è quella che si trova nei
    // manuali Docker e non deve sembrare un errore.
    if (testo.startsWith('-')) {
      const nome = testo.slice(1).trim().split('=')[0].trim();
      if (nome) nomi.push(nome);
      continue;
    }
    const trovato = /^([A-Za-z_][A-Za-z0-9_]*)\s*:/.exec(testo);
    if (trovato) nomi.push(trovato[1]);
  }
  return nomi;
}

export interface EsitoCompose {
  /** false se il servizio o il suo `environment:` non si leggono. */
  letto: boolean;
  presenti: string[];
  mancanti: string[];
}

/**
 * Confronta le variabili attese con quelle che il compose passa al servizio.
 *
 * `attese` è l'elenco di ciò che il codice legge davvero: una variabile che
 * compare solo nel `Dockerfile` (ENV) o solo nel `.env` non basta, perché il
 * container la vede solo se il compose la inoltra.
 */
export function verificaCompose(
  compose: string,
  attese: readonly string[],
  servizio: string = SERVIZIO_APP
): EsitoCompose {
  const righe = compose.replace(/\r\n/g, '\n').split('\n');
  const presenti = ambienteDelServizio(righe, servizio);
  if (presenti === null) {
    return { letto: false, presenti: [], mancanti: [...attese] };
  }
  return { letto: true, presenti, mancanti: attese.filter((n) => !presenti.includes(n)) };
}
