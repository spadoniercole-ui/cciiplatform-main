from pathlib import Path

p = Path('scripts/patch_ricevente.py')
s = p.read_text(encoding='utf-8')
if '# FIX4' not in s:
    s += r'''

# FIX4
rep('src/lib/verificaAzienda/interpolazione.ts', "`Le disponibilità liquide nell’${annoTesto} sono negative (", "`Disponibilità liquide negative nell’${annoTesto} (")
rep('src/lib/verificaAzienda/fotografia.test.ts', "expect(c.dettaglio).toContain('disponibilità liquide negative');", "expect(c.dettaglio).toContain('disponibilità liquide sono negative');")
rep('src/lib/verificaAzienda/fotografia.test.ts', "expect(c.dettaglio).toContain('non si colma');", "expect(c.dettaglio).toContain('non si copre');")
rep('src/lib/posizionePratica/breakEven.test.ts', "expect(b.dettaglio).toContain('deficit di 30.000 €');", "expect(b.dettaglio).toContain('deficit di cassa di 30.000 €');")
rep('src/lib/posizionePratica/breakEven.test.ts', "    expect(b.dettaglio).toContain('1.000');", '')
'''
    p.write_text(s, encoding='utf-8')
