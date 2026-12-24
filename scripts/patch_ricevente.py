from pathlib import Path
import re

ROOT = Path('.')

def read(p):
    return (ROOT / p).read_text(encoding='utf-8')

def write(p, s):
    (ROOT / p).write_text(s, encoding='utf-8')

def fail(p, msg):
    raise SystemExit(f'[{p}] {msg}')

def rep(p, old, new, n=1):
    s = read(p)
    c = s.count(old)
    if c != n:
        fail(p, f'atteso {n} trovato {c}: {old[:100]!r}')
    write(p, s.replace(old, new))

def sub(p, pattern, new, n=1):
    s = read(p)
    s2, c = re.subn(pattern, lambda m: new, s, count=n, flags=re.S)
    if c != n:
        fail(p, f'regex attesa {n} trovata {c}: {pattern[:120]}')
    write(p, s2)

# ---------------------------------------------------------------------------
# fotografia.ts
# ---------------------------------------------------------------------------
P = 'src/lib/verificaAzienda/fotografia.ts'
sub(P, r"  /\*\* Credito più deficit di cassa[\s\S]*?scoperto: number \| null;", '''  /** Credito non coperto dalla cassa: se la cassa è negativa, è l’intero credito. */
  scoperto: number | null;
  /** Deficit di cassa dell’ultima annualità; 0 se la cassa è positiva. */
  deficitCassa: number | null;''')
rep(P, '      scoperto: null,\n      anniCopertura: null,', '      scoperto: null,\n      deficitCassa: null,\n      anniCopertura: null,', 3)
rep(P, "const scoperto = esito === 'PARZIALE' ? arrotonda(credito - disponibilita) : 0;", "const scoperto =\n    esito === 'PARZIALE' ? arrotonda(credito - Math.max(0, disponibilita)) : 0;")
rep(P, '  let dettaglio: string;', '''  const periodo = `${
    ultima.tipo === 'CALCOLATO' ? 'Nell’annualità calcolata' : 'Nell’annualità'
  } ${ultima.anno}`;
  let dettaglio: string;''')
sub(P, r"  \} else if \(cassaNegativa\) \{[\s\S]*?\n  \} else \{", '''  } else if (cassaNegativa) {
    dettaglio = `${periodo} le disponibilità liquide sono negative (${euro(disponibilita)}): un deficit di cassa di ${euro(deficitCassa)}. Il credito vantato è ${euro(credito)} e resta distinto dal deficit: non si somma ad esso.${
      anniCopertura !== null
        ? ` Con il flusso dell’esercizio (${euro(flusso as number)}) il credito si coprirebbe in ${anniCopertura} annualità.`
        : ' L’esercizio chiude in perdita e non produce un flusso positivo: il credito non si copre con la gestione.'
    }`;
  } else {''')
rep(P, 'Al ${ultima.anno} l’azienda', '${periodo} l’azienda', 2)
rep(P, 'Il credito vantato non è accertato: la verifica amministrativa non ha ancora chiuso il debito dell’ente.', 'Il credito vantato non è stato certificato: la verifica amministrativa non ha ancora chiuso il debito dell’ente.')
rep(P, '    scoperto,\n    anniCopertura,\n    esito,', '    scoperto,\n    deficitCassa,\n    anniCopertura,\n    esito,')
rep(P, 'Rango del credito non scelto nel triage: le due procedure', 'Rango del credito non indicato: le due procedure')
rep(P, 'Restano fuori dai conti', 'Restano fuori dal calcolo')
rep(P, 'posizioni non determinate, cartelle senza riparto, crediti a favore dell’azienda.', 'posizioni non determinate, cartelle senza riparto, poste non attribuite.')
rep(P, "'Rango del credito non scelto nel triage dell’azienda: le percentuali per rango non si possono applicare.'", "'Rango del credito non indicato: le percentuali per rango non si possono applicare. Il rango dipende dalla natura del credito e dalle prelazioni legali; non è una scelta libera.'")
sub(P, r"      perdita:\n        recupero !== null && creditoDelConto !== null\n          \? arrotonda\(creditoDelConto - recupero\)\n          : null,", '      perdita:\n        recupero !== null && credito !== null ? arrotonda(credito - recupero) : null,')
sub(P, r"      dettaglio: daQuoteQui\n        \? `Quote classificate[\s\S]*?\n        : ipotesi\.dettaglio,", '''      dettaglio: daQuoteQui
        ? `Quote classificate della certificazione per ${euro(creditoDelConto)}, ognuna alla percentuale del proprio rango${
            esclusoQuote > 0 ? `; fuori dal calcolo ${euro(esclusoQuote)}` : ''
          }. La perdita è calcolata sul credito intero.`
        : ipotesi.dettaglio,''')

# ---------------------------------------------------------------------------
# breakEven.ts
# ---------------------------------------------------------------------------
P = 'src/lib/posizionePratica/breakEven.ts'
rep(P, '  /** Credito che la cassa non copre; 0 se lo copre. */\n  scoperto: number | null;', '''  /** Credito che la cassa non copre: se la cassa è negativa, è l’intero credito. */
  scoperto: number | null;
  /** Deficit di cassa: importo distinto dal credito, non si somma ad esso. */
  deficitCassa: number | null;''')
rep(P, '      scoperto: null,\n      recuperoMinimo: null,', '      scoperto: null,\n      deficitCassa: null,\n      recuperoMinimo: null,')
rep(P, "        'Il credito vantato non è accertato: senza di esso né il recupero minimo né lo scoperto di cassa si calcolano.',", "        'Il credito vantato non è stato certificato: senza di esso né il recupero minimo né lo scoperto di cassa si calcolano.',")
rep(P, '  const scoperto = disponibilita === null ? null : arrotonda(Math.max(0, credito - disponibilita));', '''  const scoperto =
    disponibilita === null ? null : arrotonda(credito - Math.max(0, disponibilita));
  const deficitCassa =
    disponibilita === null ? null : disponibilita < 0 ? arrotonda(-disponibilita) : 0;''')
sub(P, r"  \} else if \(disponibilita < 0\) \{[\s\S]*?\n  \} else \{", '''  } else if (disponibilita < 0) {
    const anni = flusso !== null && flusso > 0 ? Math.ceil((scoperto as number) / flusso) : null;
    pezzi.push(
      `Le disponibilità liquide sono negative (${euro(disponibilita)}): l’azienda ha un deficit di cassa di ${euro(deficitCassa as number)}. Il credito vantato è ${euro(credito)} e resta distinto dal deficit: non si somma ad esso.${
        anni !== null
          ? ` Con il flusso dell’esercizio (${euro(flusso as number)}) il credito si coprirebbe in ${anni} annualità.`
          : ' L’esercizio non produce un flusso positivo: il credito non si copre con la gestione.'
      }`
    );
  } else {''')
rep(P, '    scoperto,\n    recuperoMinimo,', '    scoperto,\n    deficitCassa,\n    recuperoMinimo,')

# ---------------------------------------------------------------------------
# interpolazione.ts
# ---------------------------------------------------------------------------
P = 'src/lib/verificaAzienda/interpolazione.ts'
rep(P, "export type NaturaIncrocio = 'CONCORDE' | 'DIVERGENTE' | 'SOLO_AMMINISTRATIVA' | 'SOLO_CONTABILE';", "export type NaturaIncrocio =\n  | 'CONCORDE'\n  | 'DIVERGENTE'\n  | 'STESSA_BASE'\n  | 'SOLO_AMMINISTRATIVA'\n  | 'SOLO_CONTABILE';")
rep(P, '  divergenze: number;\n', '  divergenze: number;\n  /** Incroci in cui la verifica amministrativa richiama gli stessi indici di bilancio. */\n  stessaBase: number;\n')
sub(P, r"    if \(ponte\) \{[\s\S]*?\n    \} else \{", '''    if (ponte) {
      const concorde = Math.abs(credito - ponte.debitoContabileUltimo) <= TOLLERANZA;
      const creditoSupera = credito > ponte.debitoContabileUltimo + TOLLERANZA;
      incroci.push({
        codice: 'CREDITO',
        tema: 'Il credito dell’ente e il debito dichiarato',
        amministrativa: `Credito vantato ${euro(credito)}${a.debitoIl ? ` (${a.debitoIl})` : ''}.`,
        contabile: `Ultimo bilancio: ${euro(ponte.debitoContabileUltimo)} fra debiti tributari e previdenziali; differenza ${euro(ponte.differenza)}.`,
        natura: concorde ? 'CONCORDE' : 'DIVERGENTE',
        lettura: concorde
          ? 'Il credito vantato coincide con il debito dichiarato nel bilancio: le due fonti portano lo stesso stock.'
          : creditoSupera
            ? `Il credito vantato supera di ${euro(credito - ponte.debitoContabileUltimo)} il debito dichiarato nel bilancio. La differenza va riconciliata: può essere debito sorto dopo l’ultimo bilancio o non contabilizzato. Il credito certificato è uno stock, non un costo di competenza delle annualità calcolate.`
            : 'Il bilancio dichiara un debito maggiore di quello che l’ente vanta: la quota in più va spiegata, non sommata.',
        rischio: concorde
          ? null
          : creditoSupera
            ? 'Trattare la differenza come crescita accertata: l’origine non è dimostrata dai dati e la proiezione la attribuisce per differenza alle annualità calcolate.'
            : 'Leggere la differenza come crescita quando è il contrario: il bilancio dichiara più di quanto l’ente vanta, e la quota in più va spiegata, non sommata.',
      });
    } else {''')
rep(P, '      const concordi = (rosso && indici > 0) || (!rosso && indici === 0);', '''      const concordi = (rosso && indici > 0) || (!rosso && indici === 0);
      const stessaBase =
        rosso &&
        indici > 0 &&
        (/indici diagnostici/i.test(a.fattore ?? '') ||
          a.accertato.some((x) => /indici diagnostici/i.test(x)));''')
rep(P, '''        natura: concordi ? 'CONCORDE' : 'DIVERGENTE',
        lettura: concordi
          ? indici > 0''', '''        natura: stessaBase ? 'STESSA_BASE' : concordi ? 'CONCORDE' : 'DIVERGENTE',
        lettura: stessaBase
          ? 'La verifica amministrativa richiama gli stessi indici diagnostici di bilancio: la concordanza non è una conferma indipendente.'
          : concordi
            ? indici > 0''')
rep(P, '''        rischio: concordi
          ? null
          : 'Tenere la sola lettura favorevole: un fatto amministrativo non si cancella con un indice in soglia, e un indice oltre soglia non si cancella con un rapporto regolare.',''', '''        rischio: stessaBase
          ? 'Presentare la verifica amministrativa come conferma indipendente del bilancio: la sua criticità nasce dagli stessi indici.'
          : concordi
            ? null
            : 'Tenere la sola lettura favorevole: un fatto amministrativo non si cancella con un indice in soglia, e un indice oltre soglia non si cancella con un rapporto regolare.',''')
rep(P, '  const patrimonio = ultimo?.dati.patrimonioNetto ?? null;', '''  const patrimonio = ultimo?.dati.patrimonioNetto ?? null;
  const annoUltimo = ultimo
    ? `${ultimo.anno}${ultimo.tipo === 'CALCOLATO' ? ' (annualità calcolata)' : ''}`
    : 'ultimo anno';''')
rep(P, "contabile: `Patrimonio netto ${euro(patrimonio)} nel ${ultimo?.anno ?? 'ultimo anno'}.`", 'contabile: `Patrimonio netto ${euro(patrimonio)} nel ${annoUltimo}.`', 2)
rep(P, "amministrativa: 'La nota integrativa non porta una dichiarazione di continuità leggibile.',", "amministrativa: 'La nota integrativa non porta una dichiarazione di continuità aziendale leggibile.',")
rep(P, "          'Sul patrimonio si legge un fatto; sulla continuità non c’è nulla da confrontare, e il documento non la presume.',", "          'Sul patrimonio si legge un fatto; sulla continuità non c’è una dichiarazione confrontabile. Il documento non la presume.',")
rep(P, "lacune.push('Nessuna dichiarazione di continuità leggibile nella nota integrativa.');", "lacune.push(\n        `Nessuna dichiarazione di continuità aziendale leggibile nella nota integrativa dell’esercizio ${annoUltimo}.`\n      );")
rep(P, "    const scoperto = euro(c.capacita.scoperto) ?? '—';", '''    const scoperto = euro(c.capacita.scoperto) ?? '—';
    const ultimaColonna = c.anni[c.anni.length - 1];
    const annoTesto = `${
      ultimaColonna?.tipo === 'CALCOLATO' ? 'annualità calcolata' : 'annualità'
    } ${c.annoVerifica ?? ultimaColonna?.anno ?? 'della verifica'}`;''')
sub(P, r"      contabile:\n        c\.capacita\.esito === 'INTEGRALE'[\s\S]*?\n    \}\);\n  \} else if \(c\) \{", '''      contabile:
        c.capacita.esito === 'INTEGRALE'
          ? `La cassa nell’${annoTesto} copre il credito${copertura ? ` (${copertura})` : ''}.`
          : cassaNegativa
            ? `Le disponibilità liquide nell’${annoTesto} sono negative (${euro(cassa) ?? '—'}): deficit di cassa di ${euro(deficitCassa) ?? '—'}. Il credito vantato è ${euro(a?.credito ?? null) ?? 'non certificato'}: è un importo distinto e non si somma al deficit.`
            : `La cassa copre ${copertura ?? 'una parte'} del credito: restano scoperti ${scoperto}.`,
      natura: c.capacita.esito === 'INTEGRALE' ? 'CONCORDE' : 'DIVERGENTE',
      lettura:
        c.capacita.esito === 'INTEGRALE'
          ? 'La posizione ha una capacità di risposta piena: il credito è coperto dalla cassa dell’ultima annualità.'
          : cassaNegativa
            ? 'La capacità di risposta non è piena: la cassa dell’ultima annualità è negativa e il credito resta scoperto. Il deficit di cassa e il credito sono due importi distinti: non si sommano. Il fabbisogno si valuta sul piano e sui flussi.'
            : 'La capacità di risposta non è piena: il credito è coperto solo in parte, e la differenza è quello che la proposta deve colmare con il flusso o con il tempo.',
      rischio:
        c.capacita.esito === 'INTEGRALE'
          ? null
          : cassaNegativa
            ? 'Sommare il credito al deficit di cassa: sono due grandezze distinte e il deficit può già riflettere il costo del credito. La cassa è uno stock, non un incasso.'
            : 'Confondere la copertura parziale con un recupero: la cassa non è l’incasso, e la parte scoperta resta un credito da procedure o da piano.',
    });
  } else if (c) {''')
rep(P, "'Credito dell’ente non accertato: la verifica amministrativa non ha chiuso il debito.'", "'Credito dell’ente non certificato: la verifica amministrativa non ha chiuso il debito.'")
rep(P, "'Credito vantato non accertato.'", "'Credito vantato non certificato.'", 2)
sub(P, r"  const concordanze = incroci\.filter[\s\S]*?  const daRilasciare: BloccoDaRilasciare\[\] = \[\];", '''  const concordanze = incroci.filter((i) => i.natura === 'CONCORDE').length;
  const divergenze = incroci.filter((i) => i.natura === 'DIVERGENTE').length;
  const stessaBase = incroci.filter((i) => i.natura === 'STESSA_BASE').length;
  const parziali = incroci.filter(
    (i) => i.natura === 'SOLO_AMMINISTRATIVA' || i.natura === 'SOLO_CONTABILE'
  ).length;

  const esitoParola =
    a?.esito === 'ROSSO'
      ? 'attenzione alta'
      : a?.esito === 'GIALLO'
        ? 'attenzione'
        : a?.esito === 'ATTENZIONE_MINIMA'
          ? 'attenzione contenuta'
          : 'esito amministrativo non letto';

  const sintesi =
    incroci.length === 0
      ? 'Le due verifiche non hanno ancora elementi da incrociare: la fotografia complessiva si compone quando ci sono il credito certificato e il prospetto contabile.'
      : `La posizione è in ${esitoParola}; delle ${incroci.length} letture incrociate, ${concordanze === 1 ? '1 concorda' : `${concordanze} concordano`}, ${divergenze === 1 ? '1 diverge' : `${divergenze} divergono`}${
          stessaBase > 0
            ? `, ${stessaBase === 1 ? '1 richiama gli stessi dati' : `${stessaBase} richiamano gli stessi dati`}`
            : ''
        }${
          parziali > 0
            ? ` e ${parziali} ${parziali === 1 ? 'resta su una sola verifica' : 'restano su una sola verifica'}`
            : ''
        }. Credito vantato ${euro(a?.credito ?? null) ?? 'non certificato'}; patrimonio netto ${
          euro(patrimonio) ?? 'non disponibile'
        } ${ultimo?.tipo === 'CALCOLATO' ? `nell’annualità calcolata ${ultimo.anno}` : `al ${ultimo?.anno ?? '—'}`}.`;

  const daRilasciare: BloccoDaRilasciare[] = [];''')
rep(P, "Credito ${euro(a.credito) ?? 'non accertato'}${a.debitoIl ? `, accertato il ${a.debitoIl}` : ''}.", "Credito ${euro(a.credito) ?? 'non certificato'}${a.debitoIl ? `, certificato il ${a.debitoIl}` : ''}.")
rep(P, "Patrimonio netto ${euro(patrimonio) ?? '—'} al ${ultimo.anno}${", "Patrimonio netto ${euro(patrimonio) ?? '—'} ${ultimo.tipo === 'CALCOLATO' ? `nell’annualità calcolata ${ultimo.anno}` : `al ${ultimo.anno}`}${")
rep(P, 'Gli anni calcolati sono dichiarati come tali, non come previsioni.', 'Gli anni calcolati sono costruiti per differenza dal prospetto contabile: non sono bilanci depositati né previsioni.')
rep(P, 'La fotografia complessiva incrocia dati accertati e dati dichiarati: le divergenze si spiegano, non si compensano.', 'La fotografia complessiva incrocia dati della verifica amministrativa e dati del prospetto contabile: le divergenze si spiegano, non si compensano.')
rep(P, 'Le annualità «calcolate» sono costruite dai differenziali, non previste: entrano nella lettura per quello che sono.', 'Le annualità «calcolate» sono costruite per differenza dal prospetto contabile: non sono previsioni e si leggono per quello che sono.')
rep(P, 'return { sintesi, incroci, concordanze, divergenze, lacune, daRilasciare, avvertenze };', 'return { sintesi, incroci, concordanze, divergenze, stessaBase, lacune, daRilasciare, avvertenze };')

# ---------------------------------------------------------------------------
# FotografiaComplessiva.tsx
# ---------------------------------------------------------------------------
P = 'src/components/spazio/FotografiaComplessiva.tsx'
rep(P, "  DIVERGENTE: { parola: 'divergono', classe: 'bg-red-50 text-red-700 border-red-200' },", "  DIVERGENTE: { parola: 'divergono', classe: 'bg-red-50 text-red-700 border-red-200' },\n  STESSA_BASE: { parola: 'stessa base', classe: 'bg-amber-50 text-amber-800 border-amber-200' },")
rep(P, '  compatta?: boolean;\n}) {\n  return (', '''  compatta?: boolean;
}) {
  const parziali =
    complessiva.incroci.length -
    complessiva.concordanze -
    complessiva.divergenze -
    (complessiva.stessaBase ?? 0);
  return (''')
rep(P, '''            {complessiva.concordanze} concordi · {complessiva.divergenze} divergenti''', '''            {complessiva.concordanze === 1 ? '1 concorde' : `${complessiva.concordanze} concordi`} ·{' '}
            {complessiva.divergenze === 1 ? '1 divergente' : `${complessiva.divergenze} divergenti`}
            {(complessiva.stessaBase ?? 0) > 0 &&
              ` · ${
                complessiva.stessaBase === 1
                  ? '1 stessa base'
                  : `${complessiva.stessaBase} stessa base`
              }`}
            {parziali > 0 && ` · ${parziali} su una sola lettura`}''')
rep(P, 'Ciò che il documento consegnato all’ente porta', 'I fatti della fotografia')

# ---------------------------------------------------------------------------
# questionarioReport.ts
# ---------------------------------------------------------------------------
P = 'src/lib/prodotti/questionarioReport.ts'
rep(P, '''export interface SezioneQuestionarioReport {
  titolo: string;
  domande: { id: string; domanda: string; risposta: string }[];
}''', '''export interface SezioneQuestionarioReport {
  titolo: string;
  domande: {
    id: string;
    domanda: string;
    risposta: string;
    /** Polarità della domanda: quale risposta è negativa per il prodotto. */
    rispostaNegativa: 'SI' | 'NO' | null;
    /** Come si legge la risposta data, secondo la polarità del prodotto. */
    lettura: 'POSITIVA' | 'NEGATIVA' | null;
  }[];
}''')
rep(P, "      const testo = (risposta?.testo ?? '').trim();\n      return {", '''      const testo = (risposta?.testo ?? '').trim();
      const siNo =
        voce.tipo === 'SI_NO' && (risposta?.siNo === true || risposta?.siNo === false)
          ? risposta.siNo
          : null;
      const negativa =
        siNo === null
          ? false
          : voce.rispostaNegativa === 'SI'
            ? siNo === true
            : siNo === false;
      return {''')
rep(P, '''            : testo || 'senza risposta',
      };''', '''            : testo || 'senza risposta',
        rispostaNegativa: voce.tipo === 'SI_NO' ? voce.rispostaNegativa : null,
        lettura: siNo === null ? null : negativa ? 'NEGATIVA' : 'POSITIVA',
      };''')

# ---------------------------------------------------------------------------
# sintesi.ts
# ---------------------------------------------------------------------------
P = 'src/lib/reportAzienda/sintesi.ts'
sub(P, r"  return `Sei un assistente[\s\S]*?`;\n}", '''  return `Sei un assistente che scrive la sezione «Conclusioni» del report di verifica di un’azienda per un ente creditore.

Regole vincolanti:
- Scrivi SOLO quanto i testi e i numeri qui sotto dicono. Non aggiungere numeri, importi o percentuali che non compaiono qui.
- Rispondi con 4-6 righe, ognuna in questa forma esatta: ETICHETTA — frase.
- Usa queste etichette, in quest’ordine e senza ripeterle: ESITO, NUMERI, CHECK LIST, COSA MANCA, SCENARI, PROSSIMI PASSI. Salta una riga solo se non hai nulla da scrivere per quella etichetta.
- Chiama il credito «credito vantato» o «credito certificato»: non scrivere «credito accertato» o «debito accertato».
- Chiama il 2025 e il 2026 «annualità calcolate»; non presentarle come bilanci depositati o previsioni.
- Il credito e il deficit di cassa sono importi distinti: non sommarli. Non usare «fabbisogno», «scoperto di cassa» né «servono … in tutto».
- Non scrivere «criticità accertate», «gravi», «non gravi» o giudizi di gravità.
- Per la liquidazione e il cram down di’ che sono stime sulle quote classificate e che la perdita è sul credito intero. Non dire che l’accordo recupera il credito.
- Nella riga CHECK LIST riporta i numeri certi: qualificazione, risposte/totale, risposte lette come positive e negative secondo la polarità del prodotto, percentuale di risposte negative, direttrice con la quota più alta di risposte negative. Non presentare la lettura come un giudizio.
- Se la check list è incompleta o assente, dillo.
- Ogni frase: massimo 30 parole, italiano, verbo attivo, una sola idea.
- Niente introduzioni, niente titolo, niente elenchi puntati, niente grassetto, niente markdown.
- Non scrivere «si deve» e non dare giudizi legali: la decisione resta all’ente.

NUMERI CERTIFICATI
${numeri}

TESTI DEL REPORT
${testi || '(nessun testo disponibile)'}`;
}''')
rep(P, '''  scenari: {
    nome: string;
    calcolabile: boolean;
    recupero: number | null;
    perdita: number | null;
  }[];''', '''  scenari: {
    nome: string;
    calcolabile: boolean;
    recupero: number | null;
    perdita: number | null;
    fuoriConti?: number | null;
  }[];''')
rep(P, "    `${c.positive} positive e ${c.negative} negative su ${chiuse} domande chiuse${\n      c.percentualeNegative != null ? ` (${c.percentualeNegative}% negative)` : ''\n    }.`,", "    `${c.positive} lette come positive e ${c.negative} lette come negative su ${chiuse} domande chiuse${\n      c.percentualeNegative != null ? ` (${c.percentualeNegative}% negative)` : ''\n    }. La lettura segue la polarità configurata per ogni prodotto.`,")
rep(P, "      `Direttrice più critica: ${d.titolo}, ${d.negative} negative su ${d.chiuse} risposte chiuse${", "      `Direttrice con la quota più alta di risposte negative: ${d.titolo}, ${d.negative} negative su ${d.chiuse} risposte chiuse${")
rep(P, '''        ? `SCENARI — ${s.nome}: recupero ${euro(s.recupero)}, perdita ${euro(s.perdita)}.`
        : `SCENARI — ${s.nome}: non calcolabile con i parametri configurati.`''', '''        ? `SCENARI — ${s.nome}: recupero ${euro(s.recupero)}, perdita sul credito intero ${euro(
            s.perdita
          )}${
            s.fuoriConti != null && s.fuoriConti > 0
              ? `; fuori dal calcolo ${euro(s.fuoriConti)} di quote non classificate`
              : ''
          }.`
        : `SCENARI — ${s.nome}: non calcolabile con i parametri attuali.`''')
rep(P, "  if (dati.avvertenze.length > 0) righe.push(`PROSSIMI PASSI — ${dati.avvertenze[0]}`);\n", '')
rep(P, '''  return righe.length > 0
    ? righe.join('\\n')
    : 'ESITO — Dati insufficienti per comporre le conclusioni: completa le verifiche e riprova.';
}''', '''  return righe.length > 0
    ? righe.join('\\n')
    : 'ESITO — Dati insufficienti per comporre le conclusioni: completa le verifiche e riprova.';
}

const FORMULE_VIETATE: RegExp[] = [
  /credito accertato/i,
  /debito accertato/i,
  /criticità accertate/i,
  /\\bnon gravi\\b/i,
  /\\bfabbisogno\\b/i,
  /379[.,]70[34]/,
  /servono[^.\\n]{0,40}in tutto/i,
  /si somma (?:al|il) credito/i,
  /scoperto di cassa/i,
  /manca il piano/i,
];

/** Il testo per l’ente non deve riportare formule della lettura interna. */
export function conclusioneAmmessa(testo: string): boolean {
  return !FORMULE_VIETATE.some((r) => r.test(testo));
}''')

# ---------------------------------------------------------------------------
# Test: fotografia.test.ts
# ---------------------------------------------------------------------------
P = 'src/lib/verificaAzienda/fotografia.test.ts'
rep(P, "it('con cassa negativa dice il deficit e il fabbisogno, non una copertura negativa', () => {", "it('con cassa negativa dice il deficit e il credito distinto, non una somma', () => {")
rep(P, '    expect(c.scoperto).toBe(1500);', '    expect(c.scoperto).toBe(1000);\n    expect(c.deficitCassa).toBe(500);')
rep(P, "    expect(c.dettaglio).toContain('1.500 €');", "    expect(c.dettaglio).toContain('1.000 €');\n    expect(c.dettaglio).toContain('non si somma');\n    expect(c.dettaglio).not.toContain('1.500 €');")
rep(P, "    expect(c.dettaglio).toContain('non è accertato');", "    expect(c.dettaglio).toContain('non è stato certificato');")
rep(P, "    expect(f.avvertenze.join(' ')).toContain('Rango del credito non scelto');", "    expect(f.avvertenze.join(' ')).toContain('Rango del credito non indicato');")

# ---------------------------------------------------------------------------
# Test: breakEven.test.ts
# ---------------------------------------------------------------------------
P = 'src/lib/posizionePratica/breakEven.test.ts'
rep(P, "    expect(b.dettaglio).toContain('non è accertato');", "    expect(b.dettaglio).toContain('non è stato certificato');")
rep(P, "  it('con cassa negativa il fabbisogno somma credito e deficit', () => {", "  it('con cassa negativa il credito resta distinto dal deficit', () => {")
rep(P, '    expect(b.scoperto).toBe(110_000);', '    expect(b.scoperto).toBe(80_000);\n    expect(b.deficitCassa).toBe(30_000);')
rep(P, "    expect(b.dettaglio).toContain('110.000 €');", "    expect(b.dettaglio).not.toContain('110.000 €');\n    expect(b.dettaglio).toContain('1.000');\n    expect(b.dettaglio).toContain('non si somma');")

# ---------------------------------------------------------------------------
# Test: interpolazione.test.ts
# ---------------------------------------------------------------------------
P = 'src/lib/verificaAzienda/interpolazione.test.ts'
rep(P, "  fattore: 'Soglie dell’art. 25-novies superate',", "  fattore: 'Ritardi nei versamenti',")
rep(P, "  accertato: ['4 indici diagnostici di bilancio oltre la soglia di riferimento'],", '  accertato: [],')
rep(P, '''  it('con il credito coperto dal bilancio dichiara la divergenza, non la crescita', () => {
    const f = interpolaVerifiche({
      amministrativa: amministrativa({ credito: 100_000 }),
      contabile: contabile(),
    });
    const credito = f.incroci.find((i) => i.codice === 'CREDITO')!;
    expect(credito.natura).toBe('DIVERGENTE');
    expect(credito.lettura).toContain('non aggiunge nulla');
  });

  it('con il credito che supera il dichiarato legge la crescita del periodo', () => {
    const f = interpolaVerifiche({ amministrativa: amministrativa(), contabile: contabile() });
    const credito = f.incroci.find((i) => i.codice === 'CREDITO')!;
    expect(credito.natura).toBe('CONCORDE');
    expect(credito.lettura).toContain('crescita del debito');
  });''', '''  it('quando il credito è minore del debito di bilancio, lo dice senza leggerlo come crescita', () => {
    const f = interpolaVerifiche({
      amministrativa: amministrativa({ credito: 100_000 }),
      contabile: contabile(),
    });
    const credito = f.incroci.find((i) => i.codice === 'CREDITO')!;
    expect(credito.natura).toBe('DIVERGENTE');
    expect(credito.lettura).toContain('bilancio dichiara un debito maggiore');
  });

  it('quando il credito supera il dichiarato, chiede la riconciliazione e non lo chiama costo del periodo', () => {
    const f = interpolaVerifiche({ amministrativa: amministrativa(), contabile: contabile() });
    const credito = f.incroci.find((i) => i.codice === 'CREDITO')!;
    expect(credito.natura).toBe('DIVERGENTE');
    expect(credito.lettura).toContain('va riconciliata');
    expect(credito.lettura).toContain('stock');
  });

  it('quando la criticità amministrativa nasce dagli stessi indici, non la chiama conferma indipendente', () => {
    const f = interpolaVerifiche({
      amministrativa: amministrativa({
        fattore: 'Indici diagnostici di bilancio oltre la soglia di riferimento',
      }),
      contabile: contabile(),
    });
    const segnali = f.incroci.find((i) => i.codice === 'SEGNALI')!;
    expect(segnali.natura).toBe('STESSA_BASE');
    expect(segnali.lettura).toContain('stessi indici');
    expect(f.stessaBase).toBe(1);
  });''')
rep(P, "  it('con cassa negativa dice il fabbisogno, non una copertura negativa', () => {", "  it('con cassa negativa tiene distinti credito e deficit di cassa', () => {")
rep(P, "          scoperto: 379_704,", "          scoperto: 194_712,")
rep(P, "          dettaglio: 'Disponibilità liquide negative (…): servono 379.704 € in tutto.',", "          dettaglio: 'Disponibilità liquide negative: deficit di cassa di 184.992 €.',")
rep(P, "    expect(cassa.contabile).toContain('379.704 €');", "    expect(cassa.contabile).toContain('194.712 €');\n    expect(cassa.contabile).toContain('non si somma');\n    expect(cassa.contabile).not.toContain('379.704');")
rep(P, "    expect(cassa.lettura).toContain('deficit di cassa');", "    expect(cassa.lettura).toContain('non si sommano');")

# ---------------------------------------------------------------------------
# Test: questionarioReport.test.ts
# ---------------------------------------------------------------------------
P = 'src/lib/prodotti/questionarioReport.test.ts'
rep(P, "          { id: '1.1', domanda: 'DURC — Il DURC è valido?', risposta: 'Sì' },", "          {\n            id: '1.1',\n            domanda: 'DURC — Il DURC è valido?',\n            risposta: 'Sì',\n            rispostaNegativa: 'NO',\n            lettura: 'POSITIVA',\n          },")
rep(P, "          { id: '1.2', domanda: 'DURC — Note sul DURC', risposta: 'DURC in corso' },", "          {\n            id: '1.2',\n            domanda: 'DURC — Note sul DURC',\n            risposta: 'DURC in corso',\n            rispostaNegativa: null,\n            lettura: null,\n          },")
rep(P, '''            domanda: 'Diffide — Le diffide sono state gestite?',
            risposta: 'No',''', '''            domanda: 'Diffide — Le diffide sono state gestite?',
            risposta: 'No',
            rispostaNegativa: 'NO',
            lettura: 'NEGATIVA',''')
rep(P, "        domande: [{ id: '1.1', domanda: 'DURC — Il DURC è valido?', risposta: 'senza risposta' }],", "        domande: [{\n          id: '1.1',\n          domanda: 'DURC — Il DURC è valido?',\n          risposta: 'senza risposta',\n          rispostaNegativa: 'NO',\n          lettura: null,\n        }],")

# ---------------------------------------------------------------------------
# Test: sintesi.test.ts
# ---------------------------------------------------------------------------
P = 'src/lib/reportAzienda/sintesi.test.ts'
rep(P, "import {\n  assicuraRigaChecklist,\n  componiPromptSintesi,\n  pulisciSintesi,\n  sintesiDeterministica,\n} from './sintesi';", "import {\n  assicuraRigaChecklist,\n  componiPromptSintesi,\n  conclusioneAmmessa,\n  pulisciSintesi,\n  sintesiDeterministica,\n} from './sintesi';")
rep(P, "    expect(s).toContain('Liquidazione giudiziale: recupero 3.337 €');", "    expect(s).toContain('Liquidazione giudiziale: recupero 3.337 €');\n    expect(s).toContain('perdita sul credito intero');")
rep(P, "    expect(s).toContain('Cram down omologato: recupero 6.904 €, perdita 7.319 €.');", "    expect(s).toContain('Cram down omologato: recupero 6.904 €, perdita sul credito intero 7.319 €.');")
rep(P, "    expect(s).toContain('recupero 7.120 €, perdita 9.254 €');", "    expect(s).toContain('recupero 7.120 €, perdita sul credito intero 9.254 €');")
rep(P, "      'CHECK LIST — Quadro misto: da approfondire. 5/6 risposte. 3 positive e 2 negative su 5 domande chiuse. 1 senza risposta.'", "      'CHECK LIST — Quadro misto: da approfondire. 5/6 risposte. 3 lette come positive e 2 lette come negative su 5 domande chiuse. La lettura segue la polarità configurata per ogni prodotto. 1 senza risposta.'")
rep(P, "    expect(r).toContain('15 positive e 4 negative su 19 domande chiuse (21% negative).');", "    expect(r).toContain(\n      '15 lette come positive e 4 lette come negative su 19 domande chiuse (21% negative).'\n    );")
rep(P, "      'Direttrice più critica: Presidio flussi informativi, 3 negative su 7 risposte chiuse (43%).'", "      'Direttrice con la quota più alta di risposte negative: Presidio flussi informativi, 3 negative su 7 risposte chiuse (43%).'")
rep(P, '''    expect(r).toContain(
      'Direttrice con la quota più alta di risposte negative: Presidio flussi informativi, 3 negative su 7 risposte chiuse (43%).'
    );
  });
});''', '''    expect(r).toContain(
      'Direttrice con la quota più alta di risposte negative: Presidio flussi informativi, 3 negative su 7 risposte chiuse (43%).'
    );
  });

  it('rifiuta le formule interne che il documento per l’ente non deve portare', () => {
    expect(conclusioneAmmessa('ESITO — Credito vantato 194.712 €.')).toBe(true);
    expect(conclusioneAmmessa('ESITO — Credito accertato 194.712 €.')).toBe(false);
    expect(conclusioneAmmessa('SCENARI — Servono 379.703 € in tutto.')).toBe(false);
    expect(conclusioneAmmessa('NUMERI — Il fabbisogno di cassa è 184.992 €.')).toBe(false);
  });
});''')

print('patch fase 1 applicata')


# FIX4
rep('src/lib/verificaAzienda/interpolazione.ts', "`Le disponibilità liquide nell’${annoTesto} sono negative (", "`Disponibilità liquide negative nell’${annoTesto} (")
rep('src/lib/verificaAzienda/fotografia.test.ts', "expect(c.dettaglio).toContain('disponibilità liquide negative');", "expect(c.dettaglio).toContain('disponibilità liquide sono negative');")
rep('src/lib/verificaAzienda/fotografia.test.ts', "expect(c.dettaglio).toContain('non si colma');", "expect(c.dettaglio).toContain('non si copre');")
rep('src/lib/posizionePratica/breakEven.test.ts', "expect(b.dettaglio).toContain('deficit di 30.000 €');", "expect(b.dettaglio).toContain('deficit di cassa di 30.000 €');")
rep('src/lib/posizionePratica/breakEven.test.ts', "    expect(b.dettaglio).toContain('1.000');", '')


# FIX5
P = 'src/lib/posizionePratica/breakEven.ts'
sub(P, r"disponibilita === null \? null : arrotonda\(credito - Math\.max\(0, disponibilita\)\);", "disponibilita === null\n      ? null\n      : arrotonda(Math.max(0, credito - Math.max(0, disponibilita)));")
