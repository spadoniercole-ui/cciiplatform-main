from pathlib import Path

p = Path('scripts/patch_ricevente.py')
s = p.read_text(encoding='utf-8')
old = "righe.join('\\n')"
new = "righe.join('\\\\n')"
if old in s:
    p.write_text(s.replace(old, new), encoding='utf-8')
