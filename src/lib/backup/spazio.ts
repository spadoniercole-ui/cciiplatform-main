// src/lib/backup/spazio.ts
//
// LEGGERE UN BACKUP PER ISTRUZIONI, NON PER RIGHE (0.257.0).
//
// Serve a due cose che prima non esistevano.
//
// 1. RIPRISTINARE UN SOLO SPAZIO. Il ripristino completo è l'operazione
//    giusta quando si torna indietro di un giorno; quando invece è un ente ad
//    avere i dati rovinati, cancellare le tabelle di tutti gli altri enti per
//    rimetterne uno è sproporzionato. Il file di backup contiene già ogni
//    schema separato: qui lo si ritaglia.
//
// 2. VERIFICARE CHE IL RIPRISTINO ABBIA PORTATO TUTTE LE RIGHE. Il controllo
//    di oggi conta le tabelle; non dice se una tabella è tornata con meno
//    righe di quelle scritte nel file. Qui si contano gli INSERT per tabella —
//    con le tabelle vuote a zero, così anche una struttura mancante viene
//    nominata — e il server li confronta con i `count(*)` letti nel database
//    appena scritto, DENTRO la transazione, prima del COMMIT.
//
// Funzioni PURE: nessun database, nessun filesystem. Il testo del backup
// entra, le istruzioni escono.
//
// COME SI RICONOSCE UN'ISTRUZIONE. Non basta cercare il `;` a fine riga: un
// valore di testo può contenere un a capo, quindi un INSERT può occupare più
// righe e il `;` può cadere in mezzo a un'altra istruzione. Si parte invece
// dalle righe che COMINCIANO con una parola chiave del generatore
// (`src/lib/backup/genera.ts`), e un'istruzione dura fino alla successiva.

/** Righe che aprono un'istruzione nel file generato. */
const APRE_ISTRUZIONE =
  /^(CREATE\s+(SCHEMA|SEQUENCE|TABLE|(UNIQUE\s+)?INDEX)|INSERT\s+INTO|ALTER\s+TABLE|SELECT\s+setval)\b/i;

/** Le istruzioni del file, senza commenti e senza righe di contorno. */
export function istruzioniDelBackup(sql: string): string[] {
  const istruzioni: string[] = [];
  let corrente: string[] | null = null;
  for (const riga of sql.split('\n')) {
    if (APRE_ISTRUZIONE.test(riga)) {
      if (corrente) istruzioni.push(corrente.join('\n'));
      corrente = [riga];
      continue;
    }
    if (corrente) corrente.push(riga);
  }
  if (corrente) istruzioni.push(corrente.join('\n'));
  return istruzioni.map((i) => i.trim()).filter((i) => i.length > 0);
}

/** Toglie le virgolette doppie da un identificatore quotato. */
function senzaVirgolette(token: string): string {
  return token.replace(/"/g, '').trim();
}

/**
 * Lo schema a cui appartiene un'istruzione, oppure null se non se ne può
 * dedurre uno (un'istruzione che non conosciamo: viene scartata da chi
 * ritaglia, non eseguita alla cieca).
 *
 * Le forme sono quelle del generatore, e sono diverse fra loro di proposito:
 * struttura e dati quotano gli identificatori, mentre `ALTER TABLE` e
 * `CREATE INDEX` arrivano da `regclass`/`indexdef` e sono già testo SQL.
 */
export function schemaDellIstruzione(istruzione: string): string | null {
  const prima = istruzione.trimStart();

  const quotato =
    /^(?:CREATE\s+(?:SCHEMA|SEQUENCE|TABLE)\s+(?:IF\s+NOT\s+EXISTS\s+)?|INSERT\s+INTO\s+)"([^"]+)"/i.exec(
      prima
    );
  if (quotato) return quotato[1];

  const setval = /^SELECT\s+setval\(\s*'([^.']+)\./i.exec(prima);
  if (setval) return setval[1];

  const alter = /^ALTER\s+TABLE\s+(\S+)/i.exec(prima);
  if (alter) return senzaVirgolette(alter[1]).split('.')[0] ?? null;

  const indice = /^CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?\S+\s+ON\s+(\S+)/i.exec(
    prima
  );
  if (indice) return senzaVirgolette(indice[1]).split('.')[0] ?? null;

  return null;
}

/** Gli schemi di spazio (`tenant_…`) presenti nel file, in ordine alfabetico. */
export function schemiTenantNelBackup(sql: string): string[] {
  const trovati = new Set<string>();
  for (const istruzione of istruzioniDelBackup(sql)) {
    const schema = schemaDellIstruzione(istruzione);
    if (schema && /^tenant_[a-z0-9_]+$/.test(schema)) trovati.add(schema);
  }
  return [...trovati].sort();
}

export interface RitaglioSchema {
  /** Le istruzioni dello schema scelto, pronte da eseguire, senza CREATE SCHEMA. */
  sql: string;
}

/**
 * Ritaglia da un backup le istruzioni di UN solo schema.
 *
 * `null` se lo schema non compare nel file: meglio dirlo che eseguire un
 * ritaglio vuoto e lasciare uno spazio cancellato e non ricostruito.
 *
 * Il `CREATE SCHEMA` dello schema scelto non viene rimesso nel ritaglio: chi
 * esegue lo schema lo elimina e lo ricrea, e due CREATE in fila con
 * `IF NOT EXISTS` darebbero l'illusione di averlo ricreato mentre è ancora
 * quello vecchio.
 *
 * Le righe attese non si contano qui: si contano con `righeAtteseNelBackup`,
 * che serve identico al ripristino completo. Due conteggi dello stesso file
 * erano due occasioni di divergere.
 */
export function estraiSchemaDaBackup(sql: string, schema: string): RitaglioSchema | null {
  const scelte: string[] = [];
  let trovato = false;

  for (const istruzione of istruzioniDelBackup(sql)) {
    if (schemaDellIstruzione(istruzione) !== schema) continue;
    trovato = true;
    if (/^CREATE\s+SCHEMA\b/i.test(istruzione)) continue;
    scelte.push(istruzione.endsWith(';') ? istruzione : `${istruzione};`);
  }

  if (!trovato) return null;
  return { sql: scelte.join('\n') };
}

/**
 * Quante righe il file dichiara per ogni tabella, quelle VUOTE comprese.
 *
 * Contare solo gli INSERT lascerebbe fuori le tabelle che nel backup non
 * avevano righe: una tabella persa dal ripristino e una tabella vuota
 * darebbero lo stesso numero, cioè nessuno. Mettendo ogni `CREATE TABLE` a
 * zero, il confronto con i `count(*)` copre anche la struttura — e il numero
 * di tabelle non va più contato a parte: se ne manca una, il confronto la
 * nomina.
 *
 * Senza `schema` vale per tutte le tabelle del file, con `schema` per quelle
 * di uno spazio solo.
 */
export function righeAtteseNelBackup(sql: string, schema?: string): Map<string, number> {
  const attese = new Map<string, number>();
  for (const istruzione of istruzioniDelBackup(sql)) {
    const nome =
      /^(CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?|INSERT\s+INTO\s+)"([^"]+)"\."([^"]+)"/i.exec(
        istruzione
      );
    if (!nome) continue;
    if (schema && nome[2] !== schema) continue;
    const chiave = `${nome[2]}.${nome[3]}`;
    if (/^INSERT\s+INTO/i.test(istruzione)) {
      attese.set(chiave, (attese.get(chiave) ?? 0) + 1);
    } else if (!attese.has(chiave)) {
      attese.set(chiave, 0);
    }
  }
  return attese;
}

export interface RigaIncoerente {
  tabella: string;
  attese: number;
  lette: number;
}

/**
 * Confronta le righe che il file dichiara con quelle davvero presenti dopo
 * l'esecuzione. Restituisce solo le differenze: un elenco vuoto è un
 * ripristino completo.
 *
 * Una tabella che il database non ha restituito (`lette` assente) vale -1:
 * è un guasto più grave di un conteggio sbagliato e va distinto.
 */
export function confrontaRighe(
  attese: Map<string, number>,
  lette: Map<string, number>
): RigaIncoerente[] {
  const differenze: RigaIncoerente[] = [];
  for (const [tabella, n] of attese) {
    const trovate = lette.get(tabella);
    if (trovate === undefined) {
      differenze.push({ tabella, attese: n, lette: -1 });
      continue;
    }
    if (trovate !== n) differenze.push({ tabella, attese: n, lette: trovate });
  }
  return differenze;
}
