from pathlib import Path

p = Path('scripts/patch_ricevente2.py')
s = p.read_text(encoding='utf-8')

old_join = r"fallbackRighe.join('\n')"
assert s.count(old_join) == 1, s.count(old_join)
s = s.replace(old_join, 'fallbackRighe.join(String.fromCharCode(10))')

old_tipo = "Record<PianoInEssere['stato'], string>"
assert s.count(old_tipo) == 1, s.count(old_tipo)
s = s.replace(old_tipo, 'Record<string, string>')

start = "between(\n    P,\n    'Le domande della check list dei prodotti',"
end = "Le risposte arrivano dalla verifica amministrativa.',\n)\n"
i = s.find(start)
assert i >= 0, 'between questionario non trovato'
j = s.find(end, i)
assert j >= 0, 'fine between questionario non trovata'
j += len(end)
s = s[:i] + s[j:]

p.write_text(s, encoding='utf-8')
print('fix6 ok')
