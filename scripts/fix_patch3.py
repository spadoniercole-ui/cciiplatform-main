from pathlib import Path

p = Path('scripts/patch_ricevente.py')
s = p.read_text(encoding='utf-8')
marker = 'const FORMULE_VIETATE: RegExp[] = ['
if marker in s:
    start = s.index(marker)
    end = s.index('];', start) + 2
    block = r'''const FORMULE_VIETATE: RegExp[] = [
  /credito accertato/i,
  /debito accertato/i,
  /criticità accertate/i,
  /\bnon gravi\b/i,
  /\bfabbisogno\b/i,
  /379[.,]70[34]/,
  /servono[^.\n]{0,40}in tutto/i,
  /si somma (?:al|il) credito/i,
  /scoperto di cassa/i,
  /manca il piano/i,
];'''
    escaped = block.replace(chr(92), chr(92) * 2)
    p.write_text(s[:start] + escaped + s[end:], encoding='utf-8')
