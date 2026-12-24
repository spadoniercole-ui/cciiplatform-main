from pathlib import Path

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


def between(p, start, end, new):
    s = read(p)
    i = s.find(start)
    if i < 0:
        fail(p, f'inizio non trovato: {start[:80]!r}')
    j = s.find(end, i)
    if j < 0:
        fail(p, f'fine non trovata: {end[:80]!r}')
    j += len(end)
    write(p, s[:i] + new + s[j:])


# ---------------------------------------------------------------------------
# fotografia.ts: avvertenza senza linguaggio interno
# ---------------------------------------------------------------------------
P = 'src/lib/verificaAzienda/fotografia.ts'
rep(
    P,
    "      'Debito dell’ente non accertato: senza credito vantato gli scenari non si misurano. Chiudi la verifica amministrativa, o rinnova il dato dalla sua scheda.'",
    "      'Credito vantato non ancora certificato: senza il credito gli scenari non si misurano. Completa la verifica amministrativa o aggiorna il dato.'",
)

# ---------------------------------------------------------------------------
# sintesi.ts: scenario stimato sulle percentuali dell'ente
# ---------------------------------------------------------------------------
P = 'src/lib/reportAzienda/sintesi.ts'
rep(
    P,
    '- Per la liquidazione e il cram down di’ che sono stime sulle quote classificate e che la perdita è sul credito intero. Non dire che l’accordo recupera il credito.',
    '- Per la liquidazione e il cram down di’ che sono stime sulle percentuali dell’ente e che la perdita è sul credito intero. Non dire che l’accordo recupera il credito.',
)

# ---------------------------------------------------------------------------
# reportVerificaAzienda.ts (azione)
# ---------------------------------------------------------------------------
P = 'src/app/actions/reportVerificaAzienda.ts'
rep(
    P,
    'import {\n  assicuraRigaChecklist,\n  componiPromptSintesi,\n  pulisciSintesi,',
    'import {\n  assicuraRigaChecklist,\n  componiPromptSintesi,\n  conclusioneAmmessa,\n  pulisciSintesi,',
)
between(
    P,
    '/** Il modello fisso',
    'export async function generaConclusioniReportAction',
    'export async function generaConclusioniReportAction',
)
rep(
    P,
    '          ? `Debito accertato dell’ente: ${euro(lettura.debito.totale)} (fonte: ${lettura.debito.fonte}).`\n          : \'Debito dell’ente non ancora accertato.\'',
    '          ? `Credito vantato dell’ente: ${euro(lettura.debito.totale)} (fonte: ${lettura.debito.fonte}).`\n          : \'Credito dell’ente non ancora certificato.\'',
)
between(
    P,
    '      for (const s of f.scenari) {',
    '      const ultima = f.anni.length > 0 ? f.anni[f.anni.length - 1] : null;',
    '''      const fuoriConti =
        f.importiPercentuali.find((r) => r.codice === 'LIQUIDAZIONE')?.escluso ?? 0;
      for (const s of f.scenari) {
        numeri.push(
          s.calcolabile && s.recupero !== null
            ? `${s.nome}: recupero ${euro(s.recupero)}, perdita sul credito intero ${euro(s.perdita)}${
                fuoriConti > 0 && s.codice !== 'ACCORDO'
                  ? ` (fuori dal calcolo ${euro(fuoriConti)} di quote non classificate)`
                  : ''
              }.`
            : `${s.nome}: non calcolabile${s.motivo ? ` (${s.motivo})` : ''}. ${s.dettaglio}`
        );
      }
      const ultima = f.anni.length > 0 ? f.anni[f.anni.length - 1] : null;''',
)
rep(
    P,
    '`Annualita ${ultima.anno}: patrimonio netto',
    "`Annualità ${ultima.anno}${ultima.tipo === 'CALCOLATO' ? ' (calcolata)' : ''}: patrimonio netto",
)
rep(
    P,
    '${d.positive} positive e ${d.negative} negative',
    '${d.positive} lette come positive e ${d.negative} lette come negative',
)
rep(
    P,
    '            numeri.push(`Risposta ${sez.titolo} — ${q.domanda}: ${testo}`);',
    '''            numeri.push(
              `Risposta ${sez.titolo} — ${q.domanda}: ${testo}${
                q.lettura ? ` (letta come ${q.lettura === 'NEGATIVA' ? 'negativa' : 'positiva'})` : ''
              }.`
            );''',
)
between(
    P,
    '    const baseFallback = conclusioniDaDecisione(testi);',
    '    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);',
    '''    const fallbackRighe: string[] = [];
    if (lettura?.debito) {
      fallbackRighe.push(
        `ESITO — Credito vantato: ${euro(lettura.debito.totale)} (${lettura.debito.fonte}).`
      );
    }
    if (lettura) {
      const f = lettura.fotografia;
      const ultima = f.anni.length > 0 ? f.anni[f.anni.length - 1] : null;
      if (ultima) {
        fallbackRighe.push(
          `NUMERI — Annualità ${ultima.anno}${ultima.tipo === 'CALCOLATO' ? ' (calcolata)' : ''}: patrimonio netto ${euro(ultima.dati.patrimonioNetto)}, disponibilità liquide ${euro(ultima.dati.disponibilitaLiquide)}, risultato d’esercizio ${euro(ultima.dati.utileEsercizio)}.`
        );
      }
    }
    if (rigaChecklist) fallbackRighe.push(`CHECK LIST — ${rigaChecklist}`);
    if (lettura) {
      const f = lettura.fotografia;
      const fuoriConti =
        f.importiPercentuali.find((r) => r.codice === 'LIQUIDAZIONE')?.escluso ?? 0;
      for (const s of f.scenari) {
        const nome = s.nome.toLowerCase();
        if (!nome.includes('liquidazione') && !nome.includes('cram')) continue;
        fallbackRighe.push(
          s.calcolabile
            ? `SCENARI — ${s.nome}: recupero ${euro(s.recupero)}, perdita sul credito intero ${euro(s.perdita)}${
                fuoriConti > 0
                  ? ` (fuori dal calcolo ${euro(fuoriConti)} di quote non classificate)`
                  : ''
              }.`
            : `SCENARI — ${s.nome}: non calcolabile con i parametri attuali.`
        );
      }
      if (f.avvertenze.length > 0) fallbackRighe.push(`COSA MANCA — ${f.avvertenze.join(' ')}`);
    }
    const fallback = fallbackRighe.join('\n');
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);''',
)
rep(
    P,
    '    const conclusione = assicuraRigaChecklist(pulisciSintesi(grezzo), datiChecklist);\n    if (!conclusione) {',
    '''    const conclusione = assicuraRigaChecklist(pulisciSintesi(grezzo), datiChecklist);
    if (conclusione && !conclusioneAmmessa(conclusione)) {
      return fallback
        ? {
            success: true,
            conclusione: fallback,
            origine: 'DETERMINISTICA',
            avviso:
              'La sintesi AI usava formule non ammesse nel documento per l’ente: resta il testo del report.',
          }
        : { success: false, error: 'La sintesi AI usava formule non ammesse. Riprova.' };
    }
    if (!conclusione) {''',
)

# ---------------------------------------------------------------------------
# report/page.tsx
# ---------------------------------------------------------------------------
P = 'src/app/spazio/[codice]/verifica-azienda/[aziendaId]/report/page.tsx'
rep(
    P,
    '''  const sintesiIniziale = sintesiDeterministica({''',
    '''  const fuoriContiScenari =
    fotografia?.importiPercentuali.find((r) => r.codice === 'LIQUIDAZIONE')?.escluso ?? null;
  const sintesiIniziale = sintesiDeterministica({''',
)
rep(
    P,
    '''      perdita: s.perdita,
    })),''',
    '''      perdita: s.perdita,
      fuoriConti: fuoriContiScenari,
    })),''',
)

# ---------------------------------------------------------------------------
# ReportVerificaAzienda.tsx
# ---------------------------------------------------------------------------
P = 'src/components/spazio/ReportVerificaAzienda.tsx'
rep(
    P,
    '''export interface ReportQuestionario {
  titolo: string;
  domande: { id: string; domanda: string; risposta: string }[];
}''',
    '''export interface ReportQuestionario {
  titolo: string;
  domande: {
    id: string;
    domanda: string;
    risposta: string;
    rispostaNegativa?: 'SI' | 'NO' | null;
    lettura?: 'POSITIVA' | 'NEGATIVA' | null;
  }[];
}''',
)
rep(
    P,
    "    descrizione: 'Il testo integrale della relazione, se generato.',",
    "    descrizione:\n      'Il testo della relazione di inquadramento, se generato. Può essere precedente al report e non è aggiornato.',",
)
between(
    P,
    'const NOTE_SPIEGAZIONI:',
    '\n];\n\nfunction PassoTitolo',
    '''const NOTE_SPIEGAZIONI: { titolo: string; testo: string }[] = [
  {
    titolo: 'Come si legge la verifica azienda',
    testo:
      'La verifica amministrativa legge il credito vantato e la situazione dell’azienda; la verifica contabile legge i bilanci depositati e le annualità calcolate. La fotografia aziendale mette insieme queste due letture: le colonne del prospetto contabile e, sul credito vantato, i tre scenari dell’ente.',
  },
  {
    titolo: 'Asse della contabile',
    testo:
      '«Storico» è il dato depositato nel bilancio. «Calcolato» è il dato costruito per differenza dal prospetto contabile fino all’anno della verifica: non è un bilancio depositato né una previsione.',
  },
  {
    titolo: 'Come si leggono gli indici',
    testo:
      'Gli indici sono quelli abilitati dall’ente e si calcolano sui dati del bilancio. Il DSCR non si calcola dal bilancio depositato: serve il servizio del debito, che non è un dato di bilancio.',
  },
  {
    titolo: 'Come si leggono i tre scenari',
    testo:
      'L’accordo non è un recupero: misura la capacità dell’azienda di rispondere del credito con la cassa che ha e con quella che l’esercizio produce. La soglia di riscontro è la percentuale minima che la proposta deve rispettare. Le percentuali di liquidazione e cram down sono i parametri dell’ente; quando il rango del credito non è indicato, le due procedure si calcolano sulle quote classificate della certificazione. La perdita è calcolata sul credito intero e le quote non classificate restano fuori dal calcolo.',
  },
  {
    titolo: 'Validità della fotografia',
    testo:
      'Il documento è messo a disposizione della direzione dell’ente per le valutazioni del caso. La fotografia riporta i bilanci depositati e le annualità calcolate per differenza dal prospetto contabile, senza aggiungere previsioni; la verifica amministrativa resta il dato del credito vantato. Nessuna conclusione giuridica.',
  },
];

function PassoTitolo''',
)
rep(
    P,
    '''const pct = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaPercentuale(n) : '—';''',
    '''const pct = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaPercentuale(n) : '—';

const STATO_PIANO: Record<PianoInEssere['stato'], string> = {
  RISPETTATO: 'rispettato',
  IN_RITARDO: 'in ritardo',
  SOSPESO: 'sospeso',
  NON_DISPONIBILE: 'non disponibile',
};

function fonteImporto(r: {
  codice: string;
  fonte: string;
  calcolabile: boolean;
  motivo: string | null;
}): string {
  if (r.calcolabile) {
    return r.codice === 'ACCORDO'
      ? 'soglia minima stabilita dall’ente per il riscontro della proposta; non è un recupero'
      : r.fonte;
  }
  const motivo = (r.motivo ?? 'dati insufficienti')
    .replace(/accertato/gi, 'certificato')
    .replace(/Parametri di Spazio/gi, 'parametri dell’ente')
    .replace(/triage/gi, 'parametri dell’ente');
  return `Non si calcola: ${motivo}.`;
}''',
)
rep(
    P,
    'obiettivo="Sapere che cosa hanno accertato l’amministrativa (il credito e la situazione dell’azienda) e la contabile (i numeri depositati), e se sono chiuse."',
    'obiettivo="Sapere che cosa dicono la verifica amministrativa (il credito e la situazione dell’azienda) e la contabile (i numeri depositati), e se sono complete."',
)
rep(
    P,
    'obiettivo="Incrociare le due letture in una sola: è il documento che si rilascia all’ente, con l’esito della check list dei prodotti, e da cui si parte per gli scenari."',
    'obiettivo="Incrociare le due letture in una sola: che cosa dicono l’amministrativa e la contabile, dove concordano e dove divergono."',
)
rep(
    P,
    'obiettivo="Leggere anno per anno i valori depositati e quelli costruiti dai differenziali, con gli indici e la loro soglia."',
    'obiettivo="Leggere anno per anno i valori depositati e le annualità calcolate per differenza dal prospetto contabile, con gli indici e la loro soglia."',
)
rep(
    P,
    'obiettivo="Misurare quanto l’ente recupererebbe con l’accordo, in liquidazione e in cram down, sulle percentuali fissate per il rango."',
    'obiettivo="Misurare la capacità di risposta dell’azienda all’accordo e stimare il recupero in liquidazione e in cram down con le percentuali dell’ente."',
)
rep(
    P,
    'obiettivo="Leggere le risposte del triage, direttrice per direttrice: quote dei prodotti in check list, risposte positive e negative, criticità."',
    'obiettivo="Leggere le risposte della check list dei prodotti, direttrice per direttrice: quote dei prodotti, risposte lette come positive e negative."',
)
rep(
    P,
    'obiettivo="La sintesi del report: esito, numeri, lacune, scenari. I numeri vengono dal motore; l’assistente scrive le righe."',
    'obiettivo="La sintesi del report: esito, numeri, lacune, scenari. I numeri vengono dal report; il testo è una sintesi."',
)
rep(
    P,
    'Nessun debito memorizzato: la verifica amministrativa non è ancora chiusa.',
    'Credito vantato non ancora memorizzato: la verifica amministrativa non è chiusa.',
)
rep(
    P,
    '{analisiChecklist.positive} positive · {analisiChecklist.negative} negative',
    '{analisiChecklist.positive} lette come positive · {analisiChecklist.negative} lette come negative',
    2,
)
rep(
    P,
    '· direttrice più critica: ${direttricePiuCritica.titolo}',
    '· direttrice con la quota più alta di risposte negative: ${direttricePiuCritica.titolo}',
)
between(
    P,
    'La «Voce dell’ente»',
    'della voce dell’ente.',
    'La crescita dei debiti verso l’ente è costruita per differenza dal prospetto contabile e non è un dato depositato. Il totale dei debiti comprende i debiti già esposti in bilancio e la crescita accumulata.',
)
rep(P, "' · rango non scelto'", "' · rango non indicato'")
rep(P, 'Credito: <strong', 'Credito vantato: <strong')
rep(
    P,
    '''Recupero
                                </p>''',
    '''Recupero stimato
                                </p>''',
)
rep(
    P,
    '''Perdita
                                </p>''',
    '''Perdita sul credito intero
                                </p>''',
)
rep(
    P,
    '''{s.dettaglio}
                            </p>''',
    '''{s.dettaglio}
                            {!s.dettaglio.includes('credito intero') && ' Stima sulle percentuali dell’ente; la perdita è calcolata sul credito intero.'}
                            </p>''',
)
rep(
    P,
    '<span className="block font-bold text-slate-800">{r.etichetta}</span>',
    "<span className=\"block font-bold text-slate-800\">{r.codice === 'ACCORDO' ? 'Soglia di riscontro dell’accordo' : r.etichetta}</span>",
)
rep(
    P,
    '{r.calcolabile ? r.fonte : `Non si calcola: ${r.motivo}.`}',
    '{fonteImporto(r)}',
)
rep(P, 'Scoperto di cassa', 'Credito non coperto dalla cassa')
rep(
    P,
    'flusso necessario {euro(be.flussoNecessario)}',
    'deficit di cassa {euro(be.deficitCassa)} · flusso necessario {euro(be.flussoNecessario)}',
)
rep(
    P,
    "{pianoInEssere?.stato ?? 'non disponibile'}",
    "{pianoInEssere ? STATO_PIANO[pianoInEssere.stato] : 'non disponibile'}",
)
rep(P, 'Risposte chiuse', 'Risposte lette')
rep(P, 'Direttrice più critica', 'Direttrice con la quota più alta di risposte negative')
rep(P, 'più critica', 'quota più alta')
rep(P, '>Positive</th>', '>Lette positive</th>')
rep(P, '>Negative</th>', '>Lette negative</th>')
between(
    P,
    'Quota prodotti: prodotti in check list della direttrice',
    'risposte chiuse della direttrice.',
    'Quota prodotti: prodotti in check list della direttrice sul totale dei prodotti in check list. % negative: risposte chiuse lette come negative sul totale delle risposte chiuse della direttrice. La polarità delle risposte è quella configurata per ogni prodotto.',
)
rep(
    P,
    '''              La check list è un orientamento istruttorio: non è un accertamento e non dà giudizi
              legali. La decisione resta all’ente.''',
    '''              La check list è un orientamento per la lettura: non è una verifica formale e non dà giudizi
              legali. La decisione resta all’ente.''',
)
rep(
    P,
    '''              Allegato — Analisi di inquadramento
            </h2>
            {analisi ? (''',
    '''              Allegato — Analisi di inquadramento
            </h2>
            <p className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5 leading-relaxed">
              Questa analisi è stata generata prima del report e può contenere testi non allineati. Ai fini del documento valgono i dati e le conclusioni del report.
            </p>
            {analisi ? (''',
)
between(
    P,
    'Le domande della check list dei prodotti',
    '(verifica amministrativa).',
    'Le domande della check list dei prodotti, raggruppate per direttrice. Le risposte arrivano dalla verifica amministrativa.',
)
rep(
    P,
    '''                        {d.domanda} — <strong>{d.risposta}</strong>''',
    '''                        {d.domanda} — <strong>{d.risposta}</strong>
                        {d.lettura && (
                          <span className="ml-1.5 rounded border border-slate-200 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                            letta come {d.lettura === 'NEGATIVA' ? 'negativa' : 'positiva'}
                          </span>
                        )}''',
)

print('patch fase 2 applicata')
