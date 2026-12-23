from pathlib import Path

p = Path('src/components/spazio/ConfrontoScenario.test.tsx')
testo = p.read_text(encoding='utf-8')
if "toContain('6000')" not in testo:
    raise SystemExit('Attesa 6000 non trovata')
p.write_text(testo.replace("toContain('6000')", "toContain('6.000')", 1), encoding='utf-8')
print('Test aggiornato.')
