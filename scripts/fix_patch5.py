from pathlib import Path

p = Path('scripts/patch_ricevente.py')
s = p.read_text(encoding='utf-8')
if '# FIX5' not in s:
    s += r'''

# FIX5
P = 'src/lib/posizionePratica/breakEven.ts'
sub(P, r"disponibilita === null \? null : arrotonda\(credito - Math\.max\(0, disponibilita\)\);", "disponibilita === null\n      ? null\n      : arrotonda(Math.max(0, credito - Math.max(0, disponibilita)));")
'''
    p.write_text(s, encoding='utf-8')
