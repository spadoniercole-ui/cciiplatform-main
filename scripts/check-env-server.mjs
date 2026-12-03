#!/usr/bin/env node
// Le variabili che l'edizione server legge devono arrivare al container `app`.
//
// CHIAVE_SERVER era nel codice, nella guida e nel modello `.env`, ma non nel
// compose: la chiave restava derivata dalle credenziali e nessuno se ne
// accorgeva, perché il compose non è codice che i test eseguono. Questo
// controllo trasforma quella deriva in un errore di `npm run type-check`,
// quindi in una CI rossa.
//
// L'elenco sta in `src/lib/composeServer.ts` (VARIABILI_SERVER): aggiungerne
// una significa dire che il codice la legge davvero.
import fs from 'node:fs';
import path from 'node:path';
import { SERVIZIO_APP, VARIABILI_SERVER, verificaCompose } from '../src/lib/composeServer.ts';

const RELATIVO = path.join('server', 'docker-compose.yml');
const FILE = path.join(import.meta.dirname, '..', RELATIVO);

let compose;
try {
  compose = fs.readFileSync(FILE, 'utf8');
} catch {
  console.error(`ERRORE: ${RELATIVO} non si legge: il controllo delle variabili non può dire nulla.`);
  process.exit(1);
}

const esito = verificaCompose(compose, VARIABILI_SERVER);

if (!esito.letto) {
  console.error(
    `ERRORE: ${RELATIVO} non ha un servizio "${SERVIZIO_APP}" con un blocco "environment:" leggibile.\n` +
      `  Il controllo confronta le chiavi in quel blocco: se il compose cambia forma, va aggiornato\n` +
      `  src/lib/composeServer.ts, non ignorato.`
  );
  process.exit(1);
}

if (esito.mancanti.length) {
  console.error(
    `ERRORE: il servizio "${SERVIZIO_APP}" di ${RELATIVO} non riceve:\n  ` +
      esito.mancanti.join('\n  ') +
      `\nAggiungerle al blocco "environment:" del servizio (es. \`NOME: \${NOME:-}\`),\n` +
      `altrimenti il codice che le legge resta sul valore predefinito — è così che\n` +
      `CHIAVE_SERVER è rimasta fuori dal container.`
  );
  process.exit(1);
}

console.info(
  `✔ ${RELATIVO}: il servizio "${SERVIZIO_APP}" riceve ${VARIABILI_SERVER.join(', ')}.`
);
