from pathlib import Path

p = Path('src/lib/posizionePratica/breakEven.test.ts')
testo = p.read_text(encoding='utf-8')
vecchio = "expect(b.dettaglio).toContain('disponibilità liquide negative');"
n = testo.count(vecchio)
if n != 1:
    raise SystemExit(f'Trovate {n} occorrenze')
p.write_text(
    testo.replace(vecchio, "expect(b.dettaglio).toContain('disponibilità liquide sono negative');"),
    encoding='utf-8',
)
print('Modifica applicata.')
