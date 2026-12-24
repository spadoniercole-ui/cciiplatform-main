import pathlib
import re
import sys

Q = chr(34)


def q(testo):
    return testo.replace('§Q§', Q)


p = pathlib.Path('src/components/spazio/ReportVerificaAzienda.tsx')
testo = p.read_text(encoding='utf-8')
pattern = re.compile(
    r'(?s)\{analisiChecklist\.criticita\.slice\(0, 12\)\.map\(\(c, i\) => \(\n\s*<li key=\{i\}[^>]*>\n.*?\n\s*</li>\n\s*\)\)\}'
)
nuovo = q(r'''{analisiChecklist.criticita.slice(0, 12).map((c, i) => (
  <li key={i} className=§Q§text-[11px] text-slate-700 leading-relaxed§Q§>
    <span className=§Q§block text-slate-900§Q§>
      <span className=§Q§text-[9px] font-bold uppercase tracking-wider text-slate-500§Q§>
        Direttrice
      </span>{' '}
      <strong>{c.direttrice}</strong>
      <span className=§Q§text-slate-400§Q§> · </span>
      <span className=§Q§text-[9px] font-bold uppercase tracking-wider text-slate-500§Q§>
        Prodotto
      </span>{' '}
      <strong>{c.prodotto}</strong>
    </span>
    <span className=§Q§block text-slate-700§Q§>
      {c.domanda} — <strong>{c.risposta}</strong>
    </span>
  </li>
))}''')
testo2, n = pattern.subn(lambda m: nuovo, testo, count=1)
if n != 1:
    print('ERRORE: blocco risposte negative trovato', n, 'volte')
    sys.exit(1)
p.write_text(testo2, encoding='utf-8')
print('patch ok')
