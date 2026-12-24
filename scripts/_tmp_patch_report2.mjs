import { readFileSync, writeFileSync } from 'node:fs';

function patch(path, fn) {
  const prima = readFileSync(path, 'utf8');
  const dopo = fn(prima);
  if (dopo === prima) throw new Error('Nessuna modifica: ' + path);
  writeFileSync(path, dopo, 'utf8');
  console.log('Aggiornato: ' + path);
}

const pagePath = 'src/app/spazio/[codice]/verifica-azienda/[aziendaId]/report/page.tsx';
patch(pagePath, (s) => {
  let out = s.replace(
    /import \{ questionarioPerDirettrici \} from '@\/lib\/prodotti\/questionarioReport';/,
    "import {\n  questionarioPerDirettrici,\n  riepilogoDirettriciProdotto,\n} from '@/lib/prodotti/questionarioReport';"
  );
  if (out === s) throw new Error('Import questionarioReport non trovato in page.tsx');
  const analisi = `  const analisiChecklist =
    checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
      ? {
          etichetta: checklistProdottiRis.stato.sintesi.etichetta,
          dettaglio: checklistProdottiRis.stato.sintesi.dettaglio,
          totale: checklistProdottiRis.stato.sintesi.totale,
          risposte: checklistProdottiRis.stato.sintesi.risposte,
          mancanti: checklistProdottiRis.stato.sintesi.mancanti,
          chiuse: checklistProdottiRis.stato.sintesi.chiuse,
          positive: checklistProdottiRis.stato.sintesi.positive,
          negative: checklistProdottiRis.stato.sintesi.negative,
          percentualeNegative: checklistProdottiRis.stato.sintesi.percentualeNegative,
          direttrici: riepilogoDirettriciProdotto(
            checklistProdottiRis.stato.prodotti,
            checklistProdottiRis.stato.voci,
            checklistProdottiRis.stato.risposte
          ),
          criticita: checklistProdottiRis.stato.sintesi.voci
            .filter((v) => v.lettura === 'NEGATIVA')
            .map((v) => ({ prodotto: v.prodotto, domanda: v.domanda, risposta: v.risposta })),
          mancanze: checklistProdottiRis.stato.sintesi.mancanze,
        }
      : null;

`;
  const anchor = '  const fotografia = lettura?.fotografia ?? null;';
  if (!out.includes(anchor)) throw new Error('Ancora fotografia non trovata in page.tsx');
  out = out.replace(anchor, analisi + anchor);
  if (!out.includes('questionario={questionario}'))
    throw new Error('Prop questionario non trovata in page.tsx');
  out = out.replace(
    'questionario={questionario}',
    'questionario={questionario}\n        analisiChecklist={analisiChecklist}'
  );
  return out;
});

const componentPath = 'src/components/spazio/ReportVerificaAzienda.tsx';
patch(componentPath, (s) => {
  let out = s;
  const interfaccia = `export interface ReportAnalisiChecklist {
  etichetta: string;
  dettaglio: string;
  totale: number;
  risposte: number;
  mancanti: number;
  chiuse: number;
  positive: number;
  negative: number;
  percentualeNegative: number | null;
  direttrici: {
    titolo: string;
    prodotti: number;
    percentualeProdotti: number;
    voci: number;
    risposte: number;
    positive: number;
    negative: number;
    percentualeNegative: number | null;
  }[];
  criticita: { prodotto: string; domanda: string; risposta: string }[];
  mancanze: string[];
}

`;
  const anchorInterfaccia = 'interface AllegatiScelti {';
  if (!out.includes(anchorInterfaccia)) throw new Error('Ancora AllegatiScelti non trovata');
  out = out.replace(anchorInterfaccia, interfaccia + anchorInterfaccia);

  const primaDestrutturazione = out;
  out = out.replace(
    /  questionario,\n  checklist,\n  sintesiIniziale,/,
    '  questionario,\n  checklist,\n  analisiChecklist,\n  sintesiIniziale,'
  );
  if (out === primaDestrutturazione) throw new Error('Destrutturazione props non trovata');

  const primaTipo = out;
  out = out.replace(
    /  checklist: EsitoChecklist \| null;\n  sintesiIniziale: string;/,
    '  checklist: EsitoChecklist | null;\n  analisiChecklist: ReportAnalisiChecklist | null;\n  sintesiIniziale: string;'
  );
  if (out === primaTipo) throw new Error('Tipo prop checklist non trovato');

  const primaCalcolo = out;
  out = out.replace(
    /  const righeConclusione =/,
    `  const direttricePiuCritica =
    analisiChecklist && analisiChecklist.direttrici.length > 0
      ? ([...analisiChecklist.direttrici]
          .filter((d) => d.percentualeNegative !== null && d.negative > 0)
          .sort((a, b) => (b.percentualeNegative ?? 0) - (a.percentualeNegative ?? 0))[0] ?? null)
      : null;
  const righeConclusione =`
  );
  if (out === primaCalcolo) throw new Error('Ancora righeConclusione non trovata');

  const sezione = `        {analisiChecklist && (
          <Foglio>
            <PassoTitolo
              numero={6}
              titolo="Check list dei prodotti — analisi"
              obiettivo="Leggere le risposte del triage, direttrice per direttrice: quote dei prodotti in check list, risposte positive e negative, criticità."
            />
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 break-inside-avoid">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Qualificazione
                </p>
                <p className="text-[12px] font-bold text-slate-900">{analisiChecklist.etichetta}</p>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {analisiChecklist.risposte}/{analisiChecklist.totale} risposte
                  {analisiChecklist.mancanti > 0
                    ? \` · \${analisiChecklist.mancanti} senza risposta\`
                    : ''}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 break-inside-avoid">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Risposte chiuse
                </p>
                <p className="text-[12px] font-bold tabular-nums text-slate-900">
                  {analisiChecklist.positive} positive · {analisiChecklist.negative} negative
                </p>
                <p className="text-[10px] text-slate-600">
                  {analisiChecklist.percentualeNegative !== null
                    ? \`\${analisiChecklist.percentualeNegative}% negative su \${analisiChecklist.chiuse} domande chiuse\`
                    : 'Nessuna risposta chiusa da contare'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 break-inside-avoid">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Direttrice più critica
                </p>
                <p className="text-[12px] font-bold text-slate-900">
                  {direttricePiuCritica
                    ? \`\${direttricePiuCritica.titolo} (\${direttricePiuCritica.percentualeNegative}%)\`
                    : 'Nessuna risposta negativa'}
                </p>
                <p className="text-[10px] text-slate-600 leading-relaxed">
                  {direttricePiuCritica
                    ? \`\${direttricePiuCritica.negative} negative su \${direttricePiuCritica.positive + direttricePiuCritica.negative} risposte chiuse\`
                    : 'Le risposte chiuse non segnalano criticità.'}
                </p>
              </div>
            </div>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              {analisiChecklist.dettaglio}
            </p>
            {analisiChecklist.direttrici.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-[9px] uppercase text-slate-400 border-b border-slate-200">
                      <th className="text-left py-1.5 pr-2">Direttrice</th>
                      <th className="text-right py-1.5 px-1">Prodotti</th>
                      <th className="text-right py-1.5 px-1">Quota prodotti</th>
                      <th className="text-right py-1.5 px-1">Risposte</th>
                      <th className="text-right py-1.5 px-1">Positive</th>
                      <th className="text-right py-1.5 px-1">Negative</th>
                      <th className="text-right py-1.5 px-1">% negative</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {analisiChecklist.direttrici.map((d) => (
                      <tr key={d.titolo}>
                        <td className="py-1 pr-2 text-slate-700">{d.titolo}</td>
                        <td className="py-1 px-1 text-right tabular-nums text-slate-700">
                          {d.prodotti}
                        </td>
                        <td className="py-1 px-1 text-right tabular-nums text-slate-700">
                          {pct(d.percentualeProdotti)}
                        </td>
                        <td className="py-1 px-1 text-right tabular-nums text-slate-700">
                          {d.risposte}/{d.voci}
                        </td>
                        <td className="py-1 px-1 text-right tabular-nums text-emerald-700">
                          {d.positive}
                        </td>
                        <td className="py-1 px-1 text-right tabular-nums text-red-700">
                          {d.negative}
                        </td>
                        <td className="py-1 px-1 text-right tabular-nums text-slate-700">
                          {d.percentualeNegative !== null ? \`\${d.percentualeNegative}%\` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[9px] text-slate-500 leading-relaxed pt-1">
                  Quota prodotti: prodotti in check list della direttrice sul totale dei prodotti in
                  check list. % negative: risposte chiuse lette come negative sul totale delle
                  risposte chiuse della direttrice.
                </p>
              </div>
            )}
            {analisiChecklist.criticita.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Risposte lette come negative
                </p>
                <ul className="space-y-0.5">
                  {analisiChecklist.criticita.slice(0, 12).map((c, i) => (
                    <li key={i} className="text-[11px] text-slate-700 leading-relaxed">
                      <strong>{c.prodotto}</strong> — {c.domanda} — <strong>{c.risposta}</strong>
                    </li>
                  ))}
                </ul>
                {analisiChecklist.criticita.length > 12 && (
                  <p className="text-[10px] text-slate-500">
                    Altre {analisiChecklist.criticita.length - 12} risposte negative: vedi
                    l’allegato «Questionario per direttrici».
                  </p>
                )}
              </div>
            )}
            {analisiChecklist.mancanze.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Domande senza risposta
                </p>
                <ul className="space-y-0.5">
                  {analisiChecklist.mancanze.map((m, i) => (
                    <li key={i} className="text-[11px] text-amber-900 leading-relaxed">
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-[9px] text-slate-400 leading-relaxed">
              La check list è un orientamento istruttorio: non è un accertamento e non dà giudizi
              legali. La decisione resta all’ente.
            </p>
          </Foglio>
        )}

`;
  const primaSezione = out;
  out = out.replace(
    /        <Foglio>\n          <PassoTitolo\n            numero=\{6\}\n            titolo="Conclusioni"/,
    `${sezione}        <Foglio>
          <PassoTitolo
            numero={7}
            titolo="Conclusioni"`
  );
  if (out === primaSezione) throw new Error('Ancora Conclusioni non trovata');
  return out;
});

patch('src/lib/reportAzienda/sintesi.ts', (s) => {
  const re = /- Nella riga CHECK LIST leggi[\s\S]*?dillo\./;
  if (!re.test(s)) throw new Error('Istruzione CHECK LIST non trovata in sintesi.ts');
  return s.replace(
    re,
    '- Nella riga CHECK LIST leggi la check list dei prodotti: qualificazione, risposte positive e negative, quota di prodotti e percentuale di risposte negative per direttrice. Indica la direttrice più critica e spiega che cosa dicono dell’operato dell’azienda, senza aggiungere numeri e senza giudizi legali. Se la check list è incompleta o assente, dillo.'
  );
});
