import fs from 'node:fs';

const f = {
  questionario: 'src/lib/prodotti/questionarioReport.ts',
  questionarioTest: 'src/lib/prodotti/questionarioReport.test.ts',
  sintesi: 'src/lib/reportAzienda/sintesi.ts',
  sintesiTest: 'src/lib/reportAzienda/sintesi.test.ts',
  action: 'src/app/actions/reportVerificaAzienda.ts',
  page: 'src/app/spazio/[codice]/verifica-azienda/[aziendaId]/report/page.tsx',
  component: 'src/components/spazio/ReportVerificaAzienda.tsx',
};

const leggi = (path) => fs.readFileSync(path, 'utf8');
const scrivi = (path, testo) => fs.writeFileSync(path, testo);
const sostituisci = (path, regex, replacement, label) => {
  const prima = leggi(path);
  const dopo = prima.replace(regex, replacement);
  if (dopo === prima) throw new Error(`Patch non applicata: ${label} (${path})`);
  scrivi(path, dopo);
};

// 1. Helper puro: questionario e riepilogo per direttrice.
sostituisci(
  f.questionario,
  /import type \{ RispostaChecklistProdotto, VoceChecklistProdotto \} from '\.\/prodotti';/,
  "import type { ProdottoEnte, RispostaChecklistProdotto, VoceChecklistProdotto } from './prodotti';",
  'import prodotti'
);

const aggiuntaQuestionario = [
  '',
  'export interface RiepilogoDirettriceProdotto {',
  '  titolo: string;',
  '  prodotti: number;',
  '  percentualeProdotti: number;',
  '  voci: number;',
  '  risposte: number;',
  '  positive: number;',
  '  negative: number;',
  '  percentualeNegative: number | null;',
  '}',
  '',
  '/** Quota di prodotti in check list e risposte per direttrice. */',
  'export function riepilogoDirettriciProdotto(',
  '  prodotti: ProdottoEnte[],',
  '  voci: VoceChecklistProdotto[],',
  '  risposte: RispostaChecklistProdotto[]',
  '): RiepilogoDirettriceProdotto[] {',
  '  const inChecklist = prodotti.filter((p) => p.inChecklist && p.domande.length > 0);',
  '  const totaleProdotti = inChecklist.length;',
  '  if (totaleProdotti === 0) return [];',
  '',
  '  const gruppi = new Map<string, { prodotti: number; voci: VoceChecklistProdotto[] }>();',
  '  for (const p of inChecklist) {',
  "    const titolo = p.direttrice.trim() || 'Senza direttrice';",
  '    const gruppo = gruppi.get(titolo) ?? { prodotti: 0, voci: [] };',
  '    gruppo.prodotti += 1;',
  '    gruppi.set(titolo, gruppo);',
  '  }',
  '  for (const v of voci) {',
  "    const titolo = v.direttrice.trim() || 'Senza direttrice';",
  '    const gruppo = gruppi.get(titolo) ?? { prodotti: 0, voci: [] };',
  '    gruppo.voci.push(v);',
  '    gruppi.set(titolo, gruppo);',
  '  }',
  '',
  '  return Array.from(gruppi.entries()).map(([titolo, gruppo]) => {',
  '    let positive = 0;',
  '    let negative = 0;',
  '    let risposteDate = 0;',
  '    for (const v of gruppo.voci) {',
  '      const r = risposte.find(',
  '        (x) => x.prodottoId === v.prodottoId && x.domandaId === v.domandaId',
  '      );',
  '      if (!r) continue;',
  "      if (v.tipo === 'SI_NO') {",
  '        if (r.siNo !== true && r.siNo !== false) continue;',
  '        risposteDate += 1;',
  "        const negativa = v.rispostaNegativa === 'SI' ? r.siNo === true : r.siNo === false;",
  '        if (negativa) negative += 1;',
  '        else positive += 1;',
  "      } else if ((r.testo ?? '').trim() !== '') {",
  '        risposteDate += 1;',
  '      }',
  '    }',
  '    const chiuse = positive + negative;',
  '    return {',
  '      titolo,',
  '      prodotti: gruppo.prodotti,',
  '      percentualeProdotti: Math.round((gruppo.prodotti / totaleProdotti) * 1000) / 10,',
  '      voci: gruppo.voci.length,',
  '      risposte: risposteDate,',
  '      positive,',
  '      negative,',
  '      percentualeNegative: chiuse > 0 ? Math.round((negative / chiuse) * 100) : null,',
  '    };',
  '  });',
  '}',
  '',
].join('\n');
scrivi(f.questionario, leggi(f.questionario).trimEnd() + '\n' + aggiuntaQuestionario);

// 2. Test dell'helper.
sostituisci(
  f.questionarioTest,
  /import \{ questionarioPerDirettrici \} from '\.\/questionarioReport';/,
  "import { questionarioPerDirettrici, riepilogoDirettriciProdotto } from './questionarioReport';",
  'import test'
);
sostituisci(
  f.questionarioTest,
  /import type \{ RispostaChecklistProdotto, VoceChecklistProdotto \} from '\.\/prodotti';/,
  "import type { ProdottoEnte, RispostaChecklistProdotto, VoceChecklistProdotto } from './prodotti';",
  'import tipi test'
);

const testDirettrici = `
  it('calcola quota prodotti e risposte per direttrice', () => {
    const prodotti: ProdottoEnte[] = [
      {
        id: 1,
        direttrice: 'Vigilanza',
        nome: 'DURC',
        inChecklist: true,
        domande: [
          {
            id: 'q1',
            testo: 'Il DURC è valido?',
            tipo: 'SI_NO',
            maxCaratteri: null,
            rispostaNegativa: 'NO',
          },
        ],
        ordine: 0,
      },
      {
        id: 2,
        direttrice: 'Vigilanza',
        nome: 'Diffide',
        inChecklist: true,
        domande: [
          {
            id: 'q1',
            testo: 'Le diffide sono gestite?',
            tipo: 'SI_NO',
            maxCaratteri: null,
            rispostaNegativa: 'NO',
          },
        ],
        ordine: 1,
      },
      {
        id: 3,
        direttrice: 'Credito',
        nome: 'Note',
        inChecklist: true,
        domande: [
          {
            id: 'q1',
            testo: 'Note',
            tipo: 'TESTO_LIBERO',
            maxCaratteri: 1000,
            rispostaNegativa: 'NO',
          },
        ],
        ordine: 2,
      },
      { id: 4, direttrice: 'Credito', nome: 'Fuori', inChecklist: false, domande: [], ordine: 3 },
    ];
    const voci = [
      voce('Vigilanza', 1, 'DURC', 'q1', 'Il DURC è valido?'),
      voce('Vigilanza', 2, 'Diffide', 'q1', 'Le diffide sono gestite?'),
      voce('Credito', 3, 'Note', 'q1', 'Note', 'TESTO_LIBERO'),
    ];
    const risposte: RispostaChecklistProdotto[] = [
      { prodottoId: 1, domandaId: 'q1', siNo: true, testo: null },
      { prodottoId: 2, domandaId: 'q1', siNo: false, testo: null },
      { prodottoId: 3, domandaId: 'q1', siNo: null, testo: 'Nessuna nota' },
    ];

    expect(riepilogoDirettriciProdotto(prodotti, voci, risposte)).toEqual([
      {
        titolo: 'Vigilanza',
        prodotti: 2,
        percentualeProdotti: 66.7,
        voci: 2,
        risposte: 2,
        positive: 1,
        negative: 1,
        percentualeNegative: 50,
      },
      {
        titolo: 'Credito',
        prodotti: 1,
        percentualeProdotti: 33.3,
        voci: 1,
        risposte: 1,
        positive: 0,
        negative: 0,
        percentualeNegative: null,
      },
    ]);
  });
`;
sostituisci(f.questionarioTest, /\n\}\);\s*$/, `${testDirettrici}\n});\n`, 'test direttrici');

// 3. Prompt e modello fisso delle conclusioni.
sostituisci(
  f.sintesi,
  /ESITO, NUMERI, COSA MANCA, SCENARI, PROSSIMI PASSI\./,
  'ESITO, NUMERI, CHECK LIST, COSA MANCA, SCENARI, PROSSIMI PASSI.',
  'etichette prompt'
);
sostituisci(
  f.sintesi,
  /(- Usa queste etichette[^\n]*\n)/,
  "$1- Nella riga CHECK LIST leggi la check list dei prodotti: qualificazione, risposte positive e negative, quota di prodotti e criticità per direttrice. Spiega che cosa dicono dell’operato dell’azienda senza aggiungere numeri e senza giudizi legali. Se la check list è incompleta o assente, dillo.\n",
  'regola check list'
);
sostituisci(
  f.sintesi,
  /\n  avvertenze: string\[\];\n\}/,
  [
    '',
    '  checklist?: {',
    '    etichetta: string;',
    '    risposte: number;',
    '    totale: number;',
    '    positive: number;',
    '    negative: number;',
    '    mancanti: number;',
    '  } | null;',
    '  avvertenze: string[];',
    '}',
  ].join('\n'),
  'tipo checklist sintesi'
);
const bloccoDeterministico = [
  '  if (dati.checklist && dati.checklist.totale > 0) {',
  '    const c = dati.checklist;',
  '    righe.push(',
  "      `CHECK LIST — Check list dei prodotti: ${c.etichetta}. ${c.risposte}/${c.totale} risposte, ${c.positive} positive e ${c.negative} negative${c.mancanti > 0 ? `; ${c.mancanti} senza risposta` : ''}.`",
  '    );',
  '  }',
  '',
  '',
].join('\n');
sostituisci(
  f.sintesi,
  /(for \(const s of dati\.scenari\) \{)/,
  bloccoDeterministico + '$1',
  'blocco deterministico checklist'
);

// 4. Test sintesi.
sostituisci(
  f.sintesiTest,
  /'ESITO, NUMERI, COSA MANCA, SCENARI, PROSSIMI PASSI'/,
  "'ESITO, NUMERI, CHECK LIST, COSA MANCA, SCENARI, PROSSIMI PASSI'",
  'test etichette'
);
const testChecklist = `
  it('modello fisso: riporta anche la check list dei prodotti', () => {
    const s = sintesiDeterministica({
      amministrativa: null,
      complessiva: null,
      scenari: [],
      avvertenze: [],
      checklist: {
        etichetta: 'Quadro misto: da approfondire',
        risposte: 5,
        totale: 6,
        positive: 3,
        negative: 2,
        mancanti: 1,
      },
    });
    expect(s).toContain(
      'CHECK LIST — Check list dei prodotti: Quadro misto: da approfondire. 5/6 risposte, 3 positive e 2 negative; 1 senza risposta.'
    );
  });
`;
sostituisci(f.sintesiTest, /\n\}\);\s*$/, `${testChecklist}\n});\n`, 'test checklist sintesi');

// 5. Azione conclusioni: legge la check list dei prodotti.
sostituisci(
  f.action,
  /import \{ formattaEuro \} from '@\/lib\/formato\/numeri';/,
  "import { formattaEuro } from '@/lib/formato/numeri';\nimport { ottieniChecklistProdottiAction } from '@/app/actions/checklistProdottiTriage';\nimport {\n  questionarioPerDirettrici,\n  riepilogoDirettriciProdotto,\n} from '@/lib/prodotti/questionarioReport';",
  'import action'
);
const bloccoChecklist = [
  '    let rigaChecklist: string | null = null;',
  '    const checklistRis = await ottieniChecklistProdottiAction(nomeSchema, aziendaId).catch(',
  '      () => null',
  '    );',
  '    if (checklistRis?.success) {',
  '      const { stato } = checklistRis;',
  '      const s = stato.sintesi;',
  '      if (stato.voci.length === 0) {',
  "        rigaChecklist = 'Check list dei prodotti: nessun prodotto in check list.';",
  '        numeri.push(rigaChecklist);',
  '      } else {',
  '        rigaChecklist = `Check list dei prodotti: ${s.etichetta}. ${s.risposte}/${s.totale} risposte; ${s.positive} positive e ${s.negative} negative sulle ${s.chiuse} domande a risposta chiusa${',
  "          s.percentualeNegative !== null ? ` (${s.percentualeNegative}% negative)` : ''",
  "        }${s.mancanti > 0 ? `; ${s.mancanti} senza risposta` : ''}.`;",
  '        numeri.push(rigaChecklist);',
  '        const direttrici = riepilogoDirettriciProdotto(stato.prodotti, stato.voci, stato.risposte);',
  '        for (const d of direttrici) {',
  '          numeri.push(',
  '            `Direttrice ${d.titolo}: ${d.prodotti} prodotti in check list (${d.percentualeProdotti}% del totale); ${d.risposte}/${d.voci} risposte; ${d.positive} positive e ${d.negative} negative${',
  "              d.percentualeNegative !== null ? ` (${d.percentualeNegative}% negative)` : ''",
  '            }.`',
  '          );',
  '        }',
  '        const questionario = questionarioPerDirettrici(stato.voci, stato.risposte);',
  '        for (const sez of questionario) {',
  '          for (const q of sez.domande) {',
  "            if (q.risposta === 'senza risposta') continue;",
  '            const testo = q.risposta.length > 240 ? `${q.risposta.slice(0, 237)}…` : q.risposta;',
  '            numeri.push(`Risposta ${sez.titolo} — ${q.domanda}: ${testo}`);',
  '          }',
  '        }',
  '      }',
  '    }',
  '',
  '    const baseFallback = conclusioniDaDecisione(testi);',
  '    const fallback = rigaChecklist',
  "      ? [baseFallback, `CHECK LIST — ${rigaChecklist}`].filter((r) => r.length > 0).join('\\n')",
  '      : baseFallback;',
].join('\n');
sostituisci(
  f.action,
  /const fallback = conclusioniDaDecisione\(testi\);/,
  bloccoChecklist,
  'fallback checklist'
);

// 6. Pagina report: passa la sintesi della check list al modello iniziale.
const rigaChecklistPagina = [
  '    checklist:',
  '      checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0',
  '        ? {',
  '            etichetta: checklistProdottiRis.stato.sintesi.etichetta,',
  '            risposte: checklistProdottiRis.stato.sintesi.risposte,',
  '            totale: checklistProdottiRis.stato.sintesi.totale,',
  '            positive: checklistProdottiRis.stato.sintesi.positive,',
  '            negative: checklistProdottiRis.stato.sintesi.negative,',
  '            mancanti: checklistProdottiRis.stato.sintesi.mancanti,',
  '          }',
  '        : null,',
].join('\n');
sostituisci(
  f.page,
  /(avvertenze: fotografia\?\.avvertenze \?\? \[\],)/,
  '$1\n' + rigaChecklistPagina,
  'checklist sintesi iniziale'
);

// 7. Componente report: «Nessuna selezione» e pulsante AI legato alla scelta.
sostituisci(
  f.component,
  /const \[allegati, setAllegati\] = useState<AllegatiScelti>\(\{[\s\S]*?\}\);/,
  (match) =>
    match +
    '\n  const [nessunaSelezione, setNessunaSelezione] = useState(false);\n  const sceltaAllegati = nessunaSelezione || Object.values(allegati).some(Boolean);',
  'stato nessuna selezione'
);
sostituisci(
  f.component,
  /key=\{v\.chiave\}(\s+)className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"/,
  (match, spazi) =>
    'key={v.chiave}' +
    spazi +
    "className={`flex items-start gap-2 text-xs text-slate-700 ${nessunaSelezione ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}",
  'classe voci allegati'
);
sostituisci(
  f.component,
  /<input\s+type="checkbox"\s+checked=\{allegati\[v\.chiave\]\}\s+onChange=\{\(e\) => setAllegati\(\(a\) => \(\{ \.\.\.a, \[v\.chiave\]: e\.target\.checked \}\)\)\}\s+className="mt-0\.5"\s*\/>/,
  [
    '<input',
    '                type="checkbox"',
    '                checked={allegati[v.chiave]}',
    '                disabled={nessunaSelezione}',
    '                onChange={(e) => {',
    '                  const attiva = e.target.checked;',
    '                  if (attiva) setNessunaSelezione(false);',
    '                  setAllegati((a) => ({ ...a, [v.chiave]: attiva }));',
    '                }}',
    '                className="mt-0.5"',
    '              />',
  ].join('\n'),
  'input voci allegati'
);
const etichettaNessuna = [
  '<label',
  '            key="nessuna"',
  '            className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"',
  '          >',
  '            <input',
  '              type="checkbox"',
  '              checked={nessunaSelezione}',
  '              onChange={(e) => {',
  '                const attiva = e.target.checked;',
  '                setNessunaSelezione(attiva);',
  '                if (attiva)',
  '                  setAllegati({',
  '                    analisi: false,',
  '                    checklist: false,',
  '                    note: false,',
  '                    questionario: false,',
  '                  });',
  '              }}',
  '              className="mt-0.5"',
  '            />',
  '            <span>',
  '              <span className="font-bold">Nessuna selezione</span>',
  '              <span className="block text-[10px] text-slate-500 mt-0.5">',
  '                Stampa il report senza allegati. Le altre voci si oscurano.',
  '              </span>',
  '            </span>',
  '          </label>',
  '',
].join('\n');
sostituisci(
  f.component,
  /\{vociAllegati\.map\(\(v\) => \(/,
  (match) => etichettaNessuna + match,
  'etichetta nessuna selezione'
);
sostituisci(
  f.component,
  /disabled=\{inCorso\}/,
  'disabled={inCorso || !sceltaAllegati}',
  'pulsante AI disabilitato'
);
const avvisoSelezione = [
  '{!sceltaAllegati && (',
  '            <span className="text-[10px] text-amber-800">',
  '              Scegli prima gli allegati (anche «Nessuna selezione») per attivare le conclusioni AI.',
  '            </span>',
  '          )}',
].join('\n');
sostituisci(
  f.component,
  /(<button\s+type="button"\s+onClick=\{\(\) => window\.print\(\)\})/,
  avvisoSelezione + '\n$1',
  'avviso selezione AI'
);

console.log('Patch report applicata.');
