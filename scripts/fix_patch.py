from pathlib import Path

p = Path('scripts/patch_ricevente.py')
s = p.read_text(encoding='utf-8')
old = 'sub(P, r"  return `Sei un assistente di[\'\\"]?[\\s\\S]*?`;\\n}",'
new = 'sub(P, r"  return `Sei un assistente[\\s\\S]*?`;\\n}",'
if old in s:
    p.write_text(s.replace(old, new), encoding='utf-8')
