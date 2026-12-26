from pathlib import Path
import re
import sys

NUOVA = '0.258.15'

p = Path('CHANGELOG.md')
t = p.read_text(encoding='utf-8')
pat = re.compile(r'^## 0\.258\.15 —[^\n]*$', re.M)
if len(pat.findall(t)) != 1:
    print('Voce 0.258.15 non trovata una sola volta')
    sys.exit(1)
t = pat.sub('## ' + NUOVA + ' — 2026-12-24', t, count=1)
p.write_text(t, encoding='utf-8')

p = Path('package.json')
t = p.read_text(encoding='utf-8')
nuovo = '"version": "' + NUOVA + '"'
vecchio = '"version": "0.257.19"'
if t.count(vecchio) == 1:
    t = t.replace(vecchio, nuovo, 1)
    p.write_text(t, encoding='utf-8')
elif t.count(nuovo) == 1:
    print('package.json gia allineato')
else:
    print('Versione package.json non riconosciuta')
    sys.exit(1)

p = Path('src/lib/appVersion.ts')
t = p.read_text(encoding='utf-8')
nuovo = "export const APP_VERSION = '" + NUOVA + "';"
vecchio = "export const APP_VERSION = '0.257.19';"
if t.count(vecchio) == 1:
    t = t.replace(vecchio, nuovo, 1)
    p.write_text(t, encoding='utf-8')
elif t.count(nuovo) == 1:
    print('APP_VERSION gia allineata')
else:
    print('APP_VERSION non riconosciuta')
    sys.exit(1)

print('Versione e changelog allineati a ' + NUOVA)
