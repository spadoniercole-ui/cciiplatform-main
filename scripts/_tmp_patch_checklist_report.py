import pathlib
import sys

Q = chr(34)


def q(testo):
    return testo.replace('§Q§', Q)


def patch(percorso, coppie):
    p = pathlib.Path(percorso)
    testo = p.read_text(encoding='utf-8')
    for vecchio, nuovo in coppie:
        vecchio = q(vecchio)
        nuovo = q(nuovo)
        n = testo.count(vecchio)
        if n != 1:
            print('ERRORE', percorso, 'blocco trovato', n, 'volte:', repr(vecchio[:90]))
            sys.exit(1)
        testo = testo.replace(vecchio, nuovo, 1)
    p.write_text(testo, encoding='utf-8')
    print('ok', percorso)


patch('src/components/spazio/ReportVerificaAzienda.tsx', [
    (
        r'''  criticita: { prodotto: string; domanda: string; risposta: string }[];''',
        r'''  criticita: { direttrice: string; prodotto: string; domanda: string; risposta: string }[];''',
    ),
    (
        r'''  const righeConclusione = conclusione.split('\n').filter((r) => r.trim().length > 0);''',
        r'''  type ChiavePasso =
    | 'verifiche'
    | 'complessiva'
    | 'fotografia'
    | 'scenari'
    | 'nota'
    | 'checklist'
    | 'conclusioni';
  const passiVisibili: ChiavePasso[] = ['verifiche'];
  if (complessiva || analisiChecklist) passiVisibili.push('complessiva');
  passiVisibili.push('fotografia');
  if (fotografia && fotografia.scenari.length > 0) passiVisibili.push('scenari');
  if (notaMostrata) passiVisibili.push('nota');
  if (analisiChecklist) passiVisibili.push('checklist');
  passiVisibili.push('conclusioni');
  const numeroPasso = (chiave: ChiavePasso) => passiVisibili.indexOf(chiave) + 1;
  const righeConclusione = conclusione.split('\n').filter((r) => r.trim().length > 0);''',
    ),
    (
        r'''        {complessiva && (
          <Foglio>
            <PassoTitolo
              numero={2}
              titolo=§Q§Fotografia complessiva§Q§
              obiettivo=§Q§Incrociare le due letture in una sola: è il documento che si rilascia all’ente e da cui si parte per gli scenari.§Q§
            />
            <FotografiaComplessivaView complessiva={complessiva} />
          </Foglio>
        )}''',
        r'''        {(complessiva || analisiChecklist) && (
          <Foglio>
            <PassoTitolo
              numero={numeroPasso('complessiva')}
              titolo=§Q§Fotografia complessiva§Q§
              obiettivo=§Q§Incrociare le due letture in una sola: è il documento che si rilascia all’ente, con l’esito della check list dei prodotti, e da cui si parte per gli scenari.§Q§
            />
            {complessiva && <FotografiaComplessivaView complessiva={complessiva} />}
            {analisiChecklist && (
              <div className=§Q§rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1 break-inside-avoid§Q§>
                <p className=§Q§text-[9px] font-bold uppercase tracking-wider text-slate-500§Q§>
                  Check list dei prodotti
                </p>
                <p className=§Q§text-[11px] font-bold text-slate-900§Q§>
                  {analisiChecklist.etichetta} · {analisiChecklist.risposte}/{analisiChecklist.totale}{' '}
                  risposte
                  {analisiChecklist.mancanti > 0
                    ? ` · ${analisiChecklist.mancanti} senza risposta`
                    : ''}
                </p>
                <p className=§Q§text-[10px] text-slate-600 leading-relaxed§Q§>
                  {analisiChecklist.positive} positive · {analisiChecklist.negative} negative
                  {analisiChecklist.percentualeNegative !== null
                    ? ` (${analisiChecklist.percentualeNegative}% delle domande chiuse)`
                    : ''}
                  {direttricePiuCritica
                    ? ` · direttrice più critica: ${direttricePiuCritica.titolo} (${direttricePiuCritica.negative} negative su ${direttricePiuCritica.positive + direttricePiuCritica.negative} risposte chiuse, ${direttricePiuCritica.percentualeNegative}%)`
                    : ' · nessuna risposta negativa'}.
                </p>
                <p className=§Q§text-[10px] text-slate-500 leading-relaxed§Q§>
                  Analisi completa al passo {numeroPasso('checklist')}.
                </p>
              </div>
            )}
          </Foglio>
        )}''',
    ),
    (
        r'''numero={1}''',
        r'''numero={numeroPasso('verifiche')}''',
    ),
    (
        r'''numero={3}''',
        r'''numero={numeroPasso('fotografia')}''',
    ),
    (
        r'''numero={4}''',
        r'''numero={numeroPasso('scenari')}''',
    ),
    (
        r'''numero={5}''',
        r'''numero={numeroPasso('nota')}''',
    ),
    (
        r'''numero={6}''',
        r'''numero={numeroPasso('checklist')}''',
    ),
    (
        r'''numero={7}''',
        r'''numero={numeroPasso('conclusioni')}''',
    ),
    (
        r'''              <div className=§Q§rounded-lg border border-slate-200 bg-slate-50 p-3 break-inside-avoid§Q§>
                <p className=§Q§text-[9px] font-bold uppercase tracking-wider text-slate-500§Q§>
                  Direttrice più critica
                </p>
                <p className=§Q§text-[12px] font-bold text-slate-900§Q§>
                  {direttricePiuCritica
                    ? `${direttricePiuCritica.titolo} (${direttricePiuCritica.percentualeNegative}%)`
                    : 'Nessuna risposta negativa'}
                </p>''',
        r'''              <div
                className={`rounded-lg border p-3 break-inside-avoid ${
                  direttricePiuCritica
                    ? 'border-red-300 bg-red-50/70'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <p
                  className={`text-[9px] font-bold uppercase tracking-wider ${
                    direttricePiuCritica ? 'text-red-700' : 'text-slate-500'
                  }`}
                >
                  Direttrice più critica
                </p>
                <p
                  className={`text-[12px] font-bold ${
                    direttricePiuCritica ? 'text-red-800' : 'text-slate-900'
                  }`}
                >
                  {direttricePiuCritica
                    ? `${direttricePiuCritica.titolo} (${direttricePiuCritica.percentualeNegative}%)`
                    : 'Nessuna risposta negativa'}
                </p>''',
    ),
    (
        r'''                    {analisiChecklist.direttrici.map((d) => (
                      <tr key={d.titolo}>
                        <td className=§Q§py-1 pr-2 text-slate-700§Q§>{d.titolo}</td>''',
        r'''                    {analisiChecklist.direttrici.map((d) => {
                      const critica = direttricePiuCritica?.titolo === d.titolo;
                      return (
                        <tr key={d.titolo} className={critica ? 'bg-red-50' : ''}>
                          <td
                            className={`py-1 pr-2 ${
                              critica ? 'font-bold text-red-800' : 'text-slate-700'
                            }`}
                          >
                            {d.titolo}
                            {critica && (
                              <span className=§Q§ml-1.5 rounded bg-red-100 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-red-700§Q§>
                                più critica
                              </span>
                            )}
                          </td>''',
    ),
    (
        r'''                        <td className=§Q§py-1 px-1 text-right tabular-nums text-slate-700§Q§>
                          {d.percentualeNegative !== null ? `${d.percentualeNegative}%` : '—'}
                        </td>
                      </tr>
                    ))}''',
        r'''                          <td
                            className={`py-1 px-1 text-right tabular-nums ${
                              critica ? 'font-bold text-red-700' : 'text-slate-700'
                            }`}
                          >
                            {d.percentualeNegative !== null ? `${d.percentualeNegative}%` : '—'}
                          </td>
                        </tr>
                      );
                    })}''',
    ),
    (
        r'''                    <li key={i} className=§Q§text-[11px] text-slate-700 leading-relaxed§Q§>
                      <strong>{c.prodotto}</strong> — {c.domanda} — <strong>{c.risposta}</strong>
                    </li>''',
        r'''                    <li key={i} className=§Q§text-[11px] text-slate-700 leading-relaxed§Q§>
                      <span className=§Q§mr-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-600§Q§>
                        {c.direttrice}
                      </span>
                      <strong>{c.prodotto}</strong> — {c.domanda} — <strong>{c.risposta}</strong>
                    </li>''',
    ),
])


patch('src/app/spazio/[codice]/verifica-azienda/[aziendaId]/report/page.tsx', [
    (
        r'''  const analisiChecklist =
    checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
      ? {''',
        r'''  const direttriciChecklist =
    checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
      ? riepilogoDirettriciProdotto(
          checklistProdottiRis.stato.prodotti,
          checklistProdottiRis.stato.voci,
          checklistProdottiRis.stato.risposte
        )
      : [];
  const direttriceCriticaChecklist =
    [...direttriciChecklist]
      .filter((d) => d.percentualeNegative !== null && d.negative > 0)
      .sort((a, b) => (b.percentualeNegative ?? 0) - (a.percentualeNegative ?? 0))[0] ?? null;

  const analisiChecklist =
    checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
      ? {''',
    ),
    (
        r'''          direttrici: riepilogoDirettriciProdotto(
            checklistProdottiRis.stato.prodotti,
            checklistProdottiRis.stato.voci,
            checklistProdottiRis.stato.risposte
          ),''',
        r'''          direttrici: direttriciChecklist,''',
    ),
    (
        r'''          criticita: checklistProdottiRis.stato.sintesi.voci
            .filter((v) => v.lettura === 'NEGATIVA')
            .map((v) => ({ prodotto: v.prodotto, domanda: v.domanda, risposta: v.risposta })),''',
        r'''          criticita: checklistProdottiRis.stato.sintesi.voci.flatMap((v, i) => {
            if (v.lettura !== 'NEGATIVA') return [];
            const direttrice = checklistProdottiRis.stato.voci[i]?.direttrice.trim();
            return [
              {
                direttrice: direttrice || 'Senza direttrice',
                prodotto: v.prodotto,
                domanda: v.domanda,
                risposta: v.risposta,
              },
            ];
          }),''',
    ),
    (
        r'''        checklist:
          checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
            ? {
                etichetta: checklistProdottiRis.stato.sintesi.etichetta,
                risposte: checklistProdottiRis.stato.sintesi.risposte,
                totale: checklistProdottiRis.stato.sintesi.totale,
                positive: checklistProdottiRis.stato.sintesi.positive,
                negative: checklistProdottiRis.stato.sintesi.negative,
                mancanti: checklistProdottiRis.stato.sintesi.mancanti,
              }
            : null,''',
        r'''        checklist:
          checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
            ? {
                etichetta: checklistProdottiRis.stato.sintesi.etichetta,
                risposte: checklistProdottiRis.stato.sintesi.risposte,
                totale: checklistProdottiRis.stato.sintesi.totale,
                positive: checklistProdottiRis.stato.sintesi.positive,
                negative: checklistProdottiRis.stato.sintesi.negative,
                mancanti: checklistProdottiRis.stato.sintesi.mancanti,
                percentualeNegative: checklistProdottiRis.stato.sintesi.percentualeNegative,
                direttriceCritica: direttriceCriticaChecklist
                  ? {
                      titolo: direttriceCriticaChecklist.titolo,
                      negative: direttriceCriticaChecklist.negative,
                      chiuse:
                        direttriceCriticaChecklist.positive + direttriceCriticaChecklist.negative,
                      percentualeNegative: direttriceCriticaChecklist.percentualeNegative,
                    }
                  : null,
              }
            : null,''',
    ),
])


patch('src/lib/reportAzienda/sintesi.ts', [
    (
        r'''- Nella riga CHECK LIST leggi la check list dei prodotti: qualificazione, risposte positive e negative, quota di prodotti e percentuale di risposte negative per direttrice. Indica la direttrice più critica e spiega che cosa dicono dell’operato dell’azienda, senza aggiungere numeri e senza giudizi legali. Se la check list è incompleta o assente, dillo.''',
        r'''- Nella riga CHECK LIST riporta sempre i numeri certi: qualificazione, risposte/totale, risposte positive e negative, percentuale di risposte negative, direttrice più critica con negative su risposte chiuse e percentuale. Spiega in una frase che cosa dicono dell’operato dell’azienda, senza giudizi legali. Non ripetere «CHECK LIST» o «Check list dei prodotti» all’inizio della frase: l’etichetta c’è già. Se la check list è incompleta o assente, dillo.''',
    ),
    (
        r'''export interface DatiSintesiDeterministica {''',
        r'''export interface DirettriceCriticaSintesi {
  titolo: string;
  negative: number;
  chiuse: number;
  percentualeNegative: number | null;
}

export interface DatiChecklistSintesi {
  etichetta: string;
  risposte: number;
  totale: number;
  positive: number;
  negative: number;
  mancanti: number;
  percentualeNegative?: number | null;
  direttriceCritica?: DirettriceCriticaSintesi | null;
}

export interface DatiSintesiDeterministica {''',
    ),
    (
        r'''  checklist?: {
    etichetta: string;
    risposte: number;
    totale: number;
    positive: number;
    negative: number;
    mancanti: number;
  } | null;''',
        r'''  checklist?: DatiChecklistSintesi | null;''',
    ),
    (
        r'''/** Il modello fisso: si usa all'apertura e quando l'AI non risponde. */
export function sintesiDeterministica(''',
        r'''const PREFISSI_ETICHETTA_CHECKLIST = [
  'CHECK LIST — ',
  'CHECK LIST – ',
  'CHECK LIST - ',
  'CHECK LIST: ',
];

function corpoRigaChecklist(riga: string): string | null {
  const tagliata = riga.trim();
  const maiuscola = tagliata.toUpperCase();
  const prefisso = PREFISSI_ETICHETTA_CHECKLIST.find((p) => maiuscola.startsWith(p));
  if (!prefisso) return null;
  let corpo = tagliata.slice(prefisso.length).trim();
  for (const testa of [
    'check list dei prodotti',
    'check list',
    'checklist dei prodotti',
    'checklist',
  ]) {
    if (corpo.toLowerCase().startsWith(testa)) {
      corpo = corpo
        .slice(testa.length)
        .replace(/^[ :—–-]+/, '')
        .trim();
      break;
    }
  }
  return corpo;
}

/**
 * La frase della check list per le Conclusioni: solo numeri certificati e
 * nessuna ripetizione di «CHECK LIST» o «Check list dei prodotti» in testa.
 */
export function rigaChecklistGarantita(c: DatiChecklistSintesi): string {
  const chiuse = c.positive + c.negative;
  const parti = [
    `${c.etichetta}.`,
    `${c.risposte}/${c.totale} risposte.`,
    `${c.positive} positive e ${c.negative} negative su ${chiuse} domande chiuse${
      c.percentualeNegative != null ? ` (${c.percentualeNegative}% negative)` : ''
    }.`,
  ];
  if (c.mancanti > 0) parti.push(`${c.mancanti} senza risposta.`);
  if (c.direttriceCritica) {
    const d = c.direttriceCritica;
    parti.push(
      `Direttrice più critica: ${d.titolo}, ${d.negative} negative su ${d.chiuse} risposte chiuse${
        d.percentualeNegative != null ? ` (${d.percentualeNegative}%)` : ''
      }.`
    );
  } else if (c.negative === 0) {
    parti.push('Nessuna risposta negativa.');
  }
  return parti.join(' ');
}

/**
 * Obbliga le Conclusioni a portare la riga CHECK LIST con i numeri e una sola
 * etichetta: toglie la ripetizione «Check list dei prodotti», scarta le righe
 * CHECK LIST doppie e, se i numeri mancano o la riga non c'è, la sostituisce o
 * la aggiunge con la frase certificata.
 */
export function assicuraRigaChecklist(
  conclusione: string,
  c: DatiChecklistSintesi | null
): string {
  if (!c || c.totale <= 0) return conclusione;
  const certificata = rigaChecklistGarantita(c);
  const attesi = [`${c.risposte}/${c.totale}`, String(c.positive), String(c.negative)];
  if (c.percentualeNegative != null) attesi.push(`${c.percentualeNegative}%`);
  if (c.direttriceCritica) {
    attesi.push(c.direttriceCritica.titolo);
    if (c.direttriceCritica.percentualeNegative != null)
      attesi.push(`${c.direttriceCritica.percentualeNegative}%`);
  }

  const righe = conclusione
    .split('\n')
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
  const out: string[] = [];
  let trovata = false;
  for (const riga of righe) {
    const corpo = corpoRigaChecklist(riga);
    if (corpo === null) {
      out.push(riga);
      continue;
    }
    if (trovata) continue;
    trovata = true;
    const completo = attesi.every((a) => corpo.includes(a));
    out.push(`CHECK LIST — ${completo ? corpo : certificata}`);
  }
  if (!trovata) {
    const nuova = `CHECK LIST — ${certificata}`;
    const indiceNumeri = out.findIndex((r) => r.toUpperCase().startsWith('NUMERI'));
    const indiceEsito = out.findIndex((r) => r.toUpperCase().startsWith('ESITO'));
    if (indiceNumeri >= 0) out.splice(indiceNumeri + 1, 0, nuova);
    else if (indiceEsito >= 0) out.splice(indiceEsito + 1, 0, nuova);
    else out.push(nuova);
  }
  return out.join('\n');
}

/** Il modello fisso: si usa all'apertura e quando l'AI non risponde. */
export function sintesiDeterministica(''',
    ),
    (
        r'''  if (dati.checklist && dati.checklist.totale > 0) {
    const c = dati.checklist;
    righe.push(
      `CHECK LIST — Check list dei prodotti: ${c.etichetta}. ${c.risposte}/${c.totale} risposte, ${c.positive} positive e ${c.negative} negative${c.mancanti > 0 ? `; ${c.mancanti} senza risposta` : ''}.`
    );
  }''',
        r'''  if (dati.checklist && dati.checklist.totale > 0) {
    righe.push(`CHECK LIST — ${rigaChecklistGarantita(dati.checklist)}`);
  }''',
    ),
])


patch('src/app/actions/reportVerificaAzienda.ts', [
    (
        r'''import {
  componiPromptSintesi,
  pulisciSintesi,
  type TestoSezioneSintesi,
} from '@/lib/reportAzienda/sintesi';''',
        r'''import {
  assicuraRigaChecklist,
  componiPromptSintesi,
  pulisciSintesi,
  rigaChecklistGarantita,
  type DatiChecklistSintesi,
  type TestoSezioneSintesi,
} from '@/lib/reportAzienda/sintesi';''',
    ),
    (
        r'''    let rigaChecklist: string | null = null;
    const checklistRis = await ottieniChecklistProdottiAction(nomeSchema, aziendaId).catch(
      () => null
    );
    if (checklistRis?.success) {
      const { stato } = checklistRis;
      const s = stato.sintesi;
      if (stato.voci.length === 0) {
        rigaChecklist = 'Check list dei prodotti: nessun prodotto in check list.';
        numeri.push(rigaChecklist);
      } else {
        rigaChecklist = `Check list dei prodotti: ${s.etichetta}. ${s.risposte}/${s.totale} risposte; ${s.positive} positive e ${s.negative} negative sulle ${s.chiuse} domande a risposta chiusa${
          s.percentualeNegative !== null ? ` (${s.percentualeNegative}% negative)` : ''
        }${s.mancanti > 0 ? `; ${s.mancanti} senza risposta` : ''}.`;
        numeri.push(rigaChecklist);
        const direttrici = riepilogoDirettriciProdotto(stato.prodotti, stato.voci, stato.risposte);
        for (const d of direttrici) {''',
        r'''    let rigaChecklist: string | null = null;
    let datiChecklist: DatiChecklistSintesi | null = null;
    const checklistRis = await ottieniChecklistProdottiAction(nomeSchema, aziendaId).catch(
      () => null
    );
    if (checklistRis?.success) {
      const { stato } = checklistRis;
      const s = stato.sintesi;
      if (stato.voci.length === 0) {
        rigaChecklist = 'Nessun prodotto in check list.';
        numeri.push(`Check list dei prodotti: ${rigaChecklist}`);
      } else {
        const direttrici = riepilogoDirettriciProdotto(stato.prodotti, stato.voci, stato.risposte);
        const critica =
          [...direttrici]
            .filter((d) => d.percentualeNegative !== null && d.negative > 0)
            .sort((a, b) => (b.percentualeNegative ?? 0) - (a.percentualeNegative ?? 0))[0] ?? null;
        const dati: DatiChecklistSintesi = {
          etichetta: s.etichetta,
          risposte: s.risposte,
          totale: s.totale,
          positive: s.positive,
          negative: s.negative,
          mancanti: s.mancanti,
          percentualeNegative: s.percentualeNegative,
          direttriceCritica: critica
            ? {
                titolo: critica.titolo,
                negative: critica.negative,
                chiuse: critica.positive + critica.negative,
                percentualeNegative: critica.percentualeNegative,
              }
            : null,
        };
        datiChecklist = dati;
        rigaChecklist = rigaChecklistGarantita(dati);
        numeri.push(`Check list dei prodotti: ${rigaChecklist}`);
        for (const d of direttrici) {''',
    ),
    (
        r'''    const conclusione = pulisciSintesi(grezzo);''',
        r'''    const conclusione = assicuraRigaChecklist(pulisciSintesi(grezzo), datiChecklist);''',
    ),
])


patch('src/lib/reportAzienda/sintesi.test.ts', [
    (
        r'''import { componiPromptSintesi, pulisciSintesi, sintesiDeterministica } from './sintesi';''',
        r'''import {
  assicuraRigaChecklist,
  componiPromptSintesi,
  pulisciSintesi,
  sintesiDeterministica,
} from './sintesi';''',
    ),
    (
        r'''    expect(s).toContain(
      'CHECK LIST — Check list dei prodotti: Quadro misto: da approfondire. 5/6 risposte, 3 positive e 2 negative; 1 senza risposta.'
    );
  });
});''',
        r'''    expect(s).toContain(
      'CHECK LIST — Quadro misto: da approfondire. 5/6 risposte. 3 positive e 2 negative su 5 domande chiuse. 1 senza risposta.'
    );
  });

  it('obbliga la riga CHECK LIST: numeri certificati e nessuna etichetta doppia', () => {
    const r = assicuraRigaChecklist(
      'ESITO — Bene.\nCHECK LIST — Check list dei prodotti: quadro misto senza numeri.',
      {
        etichetta: 'Quadro misto: da approfondire',
        risposte: 19,
        totale: 19,
        positive: 15,
        negative: 4,
        mancanti: 0,
        percentualeNegative: 21,
        direttriceCritica: {
          titolo: 'Presidio flussi informativi',
          negative: 3,
          chiuse: 7,
          percentualeNegative: 43,
        },
      }
    );
    expect(r).not.toContain('Check list dei prodotti');
    expect(r).toContain('CHECK LIST — Quadro misto: da approfondire. 19/19 risposte.');
    expect(r).toContain('15 positive e 4 negative su 19 domande chiuse (21% negative).');
    expect(r).toContain(
      'Direttrice più critica: Presidio flussi informativi, 3 negative su 7 risposte chiuse (43%).'
    );
  });
});''',
    ),
])
