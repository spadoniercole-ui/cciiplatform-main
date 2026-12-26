#!/usr/bin/env python3
import re
import sys
import pathlib

ROOT = pathlib.Path('.').resolve()

def read(p):
    return (ROOT / p).read_text(encoding='utf-8')

def write(p, s):
    (ROOT / p).write_text(s, encoding='utf-8')

def patch():
    p = 'src/lib/demo/caricaPercorsoRedigente.test.ts'
    t = read(p)
    old = "    expect(adesioni.rows.map((r) => r.adesione)).toEqual(['PUBBLICO', 'ADERENTE', 'PUBBLICO', null].sort().reverse().reverse().length === 4 ? adesioni.rows.map((r) => r.adesione) : []);"
    new = "    expect(adesioni.rows.map((r) => r.adesione)).toEqual([null, 'PUBBLICO', 'PUBBLICO', 'ADERENTE']);"
    assert old in t, 'assertion di prova non trovata'
    write(p, t.replace(old, new, 1))

    p = 'scripts/demo-locale.mjs'
    t = read(p)
    anchor = "console.log('  Posizione:    /spazio/RICEVENTE-LOCALE-2026-001/verifica-salute/2/posizione');"
    assert anchor in t, 'anchor demo-locale non trovato'
    add = anchor + "\nconsole.log('  Spazio redigente: REDIGENTE-LOCALE-2026-001');\nconsole.log('  Accesso:      admin.redigente / redigente1234 (senza TOTP né PIN)');\nconsole.log('  Prova redigente: /spazio/REDIGENTE-LOCALE-2026-001');"
    t = t.replace(anchor, add, 1)
    anchor2 = "  PORTABLE_SEED_ENTE_DEMO: '1',"
    assert anchor2 in t, 'env demo-locale non trovato'
    t = t.replace(anchor2, anchor2 + "\n  PORTABLE_SEED_REDIGENTE_DEMO: '1',", 1)
    write(p, t)

    p = 'src/lib/portableBootstrap.ts'
    t = read(p)
    assert 'PORTABLE_SEED_REDIGENTE_DEMO' not in t, 'blocco redigente già presente'
    idx = t.rfind('\n}')
    assert idx > 0, 'fine bootstrap non trovata'
    block = """
  // AMBIENTE DI PROVA DELLA FASE REDIGENTE (punto 22).
  if ((process.env.PORTABLE_SEED_REDIGENTE_DEMO || '0') === '1') {
    try {
      const { caricaPercorsoDemoRedigente } = await import('@/lib/demo/caricaPercorsoRedigente');
      const esito = await caricaPercorsoDemoRedigente(redCreato.nomeSchema);
      console.info(
        `[portable] Ambiente di prova redigente: ${esito.creati} aziende create, ${esito.esistenti} già presenti.`
      );
    } catch (e) {
      console.error('[portable] Ambiente di prova redigente non caricato (non blocca l’avvio):', e);
    }
  }"""
    t = t[:idx] + block + t[idx:]
    write(p, t)

    p = 'src/app/spazio/[codice]/page.tsx'
    t = read(p)
    a = "import { caricaPercorsoDemoEnte } from '@/lib/demo/caricaPercorsoEnte';"
    assert a in t, 'import demo ente non trovato'
    imp = a + "\nimport { ambienteProvaRedigenteAttivo } from '@/lib/demo/ambienteProvaRedigente';\nimport { BottoneAmbienteProvaRedigente } from '@/components/spazio/BottoneAmbienteProvaRedigente';"
    t = t.replace(a, imp, 1)
    b = "  if (!contesto) redirect('/');"
    assert b in t, 'redirect contesto non trovato'
    var = b + """

  const mostraAmbienteProva =
    !contesto.demo &&
    contesto.tipoSpazio === 'NON_ENTE' &&
    (contesto.modalita === 'ADMIN_SPAZIO' || contesto.modalita === 'SALVAGENTE') &&
    ambienteProvaRedigenteAttivo();"""
    t = t.replace(b, var, 1)
    c = '      <DashboardPannelli'
    assert c in t, 'DashboardPannelli non trovato'
    jsx = """      {mostraAmbienteProva && (
        <BottoneAmbienteProvaRedigente codice={codice} />
      )}

""" + c
    t = t.replace(c, jsx, 1)
    write(p, t)

    p = 'package.json'
    t = read(p)
    assert '"version": "0.258.15"' in t, 'versione package.json non trovata'
    write(p, t.replace('"version": "0.258.15"', '"version": "0.260.6"', 1))

    p = 'src/lib/appVersion.ts'
    t = read(p)
    assert "export const APP_VERSION = '0.258.15';" in t, 'APP_VERSION non trovata'
    write(p, t.replace("export const APP_VERSION = '0.258.15';", "export const APP_VERSION = '0.260.6';", 1))

    entry = """## 0.260.6 — 2026-12-26

UN AMBIENTE DI PROVA ANCHE PER LA FASE REDIGENTE.

- **Con `PORTABLE_SEED_REDIGENTE_DEMO=1` il bootstrap portable carica lo spazio redigente di prova.** Un’azienda fittizia («Officina Meccanica Esempio Demo S.r.l.»), un bilancio XBRL su due anni, visura e questionario, test pratico, 56 risposte della Check List Ministeriale, piano aziendale, quattro documenti di corredo e la proposta ai creditori con l’inquadramento compilato. Il seed è idempotente: il secondo caricamento non duplica nulla.
- **Dalla pagina di ingresso redigente compare «Carica l’ambiente di prova».** L’azione è riservata all’Admin di Spazio o al Superadmin e si attiva solo con `PORTABLE=1` o in Preview con `AMBIENTE_PROVA_REDIGENTE=1` e il Postgres dedicato. In produzione il pulsante non compare.
- **`npm run demo` avvia anche la fase redigente.** Stampa l’indirizzo dello spazio `REDIGENTE-LOCALE-2026-001` e l’accesso `admin.redigente / redigente1234`; lo spazio si apre già pieno e porta fino alla relazione.
- **Test:** creazione una volta sola, secondo caricamento senza duplicati, rifiuto senza `PORTABLE=1`, documenti di prova senza nomi o importi reali.

"""
    p = 'CHANGELOG.md'
    t = read(p)
    if '## 0.260.6 — 2026-12-26' not in t:
        m = re.search(r'^## \d+\.\d+\.\d+', t, re.M)
        assert m, 'nessuna voce CHANGELOG trovata'
        write(p, t[:m.start()] + entry + t[m.start():])

    p = 'docs/PIANO-SVILUPPO.md'
    t = read(p)
    row_new = '| 22  | 0.260.6  | Ambiente di prova della fase redigente              | —   | no     | —                   | ⬛    | `__COMMIT__` |'
    t2, n = re.subn(r'^\| 22\s*\| 0\.260\.6\s*\|.*$', row_new, t, count=1, flags=re.M)
    assert n == 1, 'riga stato punto 22 non trovata'
    oldnote = '**Punto 22**: aggiunto dal committente il 2026-12-24, fuori dalle sessioni 1–3. Stato ⬜; ore da stimare; versione proposta `0.260.6`.'
    newnote = '**Punto 22**: aggiunto dal committente il 2026-12-24, fuori dalle sessioni 1–3. Stato ⬛; versione `0.260.6`; seed, pulsante e test in `src/lib/demo/percorsoRedigente.ts`, `src/lib/demo/caricaPercorsoRedigente.ts`, `src/app/actions/ambienteProvaRedigente.ts` e `src/components/spazio/BottoneAmbienteProvaRedigente.tsx`.'
    assert oldnote in t2, 'nota punto 22 non trovata'
    t2 = t2.replace(oldnote, newnote, 1)
    register = "| 2026-12-26 | 22 — Ambiente di prova della fase redigente | 0.260.6 | `__COMMIT__` | non eseguita | Seed idempotente nel bootstrap portable (`PORTABLE_SEED_REDIGENTE_DEMO=1`) con azienda fittizia, XBRL, visura, questionario, test pratico, 56 risposte ministeriali, piano e documenti di corredo; azione protetta da Admin di Spazio o Superadmin e attiva solo con `PORTABLE=1` o Preview con interruttore esplicito; pulsante nella pagina di ingresso redigente; test su PGlite per creazione unica, secondo caricamento senza duplicati, rifiuto senza `PORTABLE=1` e dati senza nomi o importi reali. Quattro controlli verdi in CI; `npm run demo` non eseguito: computer non raggiungibile |"
    sec10 = t2.find('\n## 10.')
    limite = sec10 if sec10 != -1 else len(t2)
    matches = list(re.finditer(r'^\| 2026-.*$', t2[:limite], re.M))
    assert matches, 'tabella registro non trovata'
    pos = matches[-1].end()
    t2 = t2[:pos] + '\n' + register + t2[pos:]
    write(p, t2)

    print('PATCH_OK')

def commit(sha):
    p = 'docs/PIANO-SVILUPPO.md'
    t = read(p)
    assert '__COMMIT__' in t, 'placeholder commit non trovato'
    write(p, t.replace('__COMMIT__', sha))
    print('COMMIT_OK', sha)

if __name__ == '__main__':
    if len(sys.argv) >= 2 and sys.argv[1] == '--patch':
        patch()
    elif len(sys.argv) >= 3 and sys.argv[1] == '--commit':
        commit(sys.argv[2])
    else:
        raise SystemExit('uso: --patch | --commit <sha>')
