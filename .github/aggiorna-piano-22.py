from pathlib import Path
import re
import sys

p = Path('docs/PIANO-SVILUPPO.md')
t = p.read_text(encoding='utf-8')

if '**Numerazione**: 1…21, continua.' in t:
    t = t.replace('**Numerazione**: 1…21, continua.', '**Numerazione**: 1…22, continua.', 1)
else:
    print('ANCHOR numerazione non trovato')
    sys.exit(1)

sezione = '''---

### Punto 22 — Un ambiente di prova anche per la fase redigente

`0.260.6` · **ore da stimare** · schema: **no** · dipende da: **A** · focus: — (aggiunto dal committente il 2026-12-24)

**Obiettivo.** La fase ricevente ha già il suo ambiente di prova: `npm run demo` avvia un database
PGlite locale con lo spazio demo dell'ente e i dati fittizi già pronti (`PORTABLE_SEED_ENTE_DEMO=1`,
`scripts/demo-locale.mjs`, `src/lib/demoAccesso.ts`). La fase redigente non ha un equivalente: chi
vuole provarla deve costruire a mano azienda, scenario, documenti, bilancio, questionario e piano.
Questo punto definisce un ambiente di prova della fase redigente che si carica con lo stesso
meccanismo previsto per la fase ricevente: stesso comando o stesso pulsante, stessi dati fittizi,
nessun dato di produzione.

**Cosa esiste.** `scripts/demo-locale.mjs` (demo locale PGlite, accesso senza TOTP né PIN con
`DEMO_SENZA_MFA=1` e `PORTABLE=1`), `PORTABLE_SEED_ENTE_DEMO=1` letto dal bootstrap portable,
`src/lib/demoAccesso.ts`, `scripts/genera-demo-files.mjs` per i file fittizi, il percorso redigente
(`src/lib/proposta/inquadramento.ts`, `LavorazioneRedigente.tsx`, `PropostaScenario.tsx`) e le sue
aazioni.

**Cosa fare.**

1. Lo stesso comando della demo ricevente (`npm run demo`, o la variante indicata dal committente)
   carica anche la fase redigente con `PORTABLE_SEED_REDIGENTE_DEMO=1`: uno spazio `NON_ENTE` di
   prova, un'azienda fittizia, uno scenario del percorso redigente (tipo proposta diverso da
   `RICEVUTA`) con i passi compilati (anagrafica, visura, bilancio XBRL, checklist ministeriale,
   questionario, piano aziendale, documenti di corredo) e l'accesso demo senza MFA. I dati sono
   fittizi e generati dal repository, mai copiati da un caso reale.
2. Stesso meccanismo del ricevente: il seed sta nel bootstrap portable, l'azione di caricamento è
   idempotente (due caricamenti non duplicano nulla), è protetta da `richiediSuperadmin` o admin di
   spazio e si attiva solo con `PORTABLE=1` o in Preview con il Postgres dedicato (**A**). In
   produzione il comando non compare.
3. Dalla pagina di ingresso dello spazio redigente, un pulsante «Carica l'ambiente di prova» porta
   allo spazio redigente demo già pronto, senza compilare a mano.
4. Test: il seed crea spazio e scenario una volta sola; un secondo avvio non duplica; senza
   `PORTABLE=1` l'azione rifiuta; i documenti di prova non contengono nomi o importi reali.

**Confini.** Non toccare i dati di produzione né il database delle demo dell'ente; nessun dato reale,
nessun `reset_database.sql`. Non cambiare il percorso redigente né il report: il punto prepara solo
l'ambiente di prova. Non aggiungere dipendenze.

**Accettazione.** Quattro controlli verdi; con `npm run demo` (o in anteprima con il Postgres
dedicato) lo spazio redigente di prova si apre già pieno e il percorso si percorre fino alla
relazione; un secondo caricamento non duplica le righe.

'''
if t.count('\n## 7.') != 1:
    print('ANCHOR sezione 7 non trovato')
    sys.exit(1)
t = t.replace('\n## 7.', '\n' + sezione + '\n## 7.', 1)

m = list(re.finditer(r'(?m)^\| 21\s+\| 0\.260\.5[^\n]*$', t))
if len(m) != 1:
    print('ANCHOR riga 21 non trovato: ' + str(len(m)))
    sys.exit(1)
riga = '\n| 22  | 0.260.6  | Ambiente di prova della fase redigente              | —   | no     | —                   | ⬜    | —         |'
t = t[:m[0].end()] + riga + t[m[0].end():]

vecchio = '**Totale**: 21 punti, 149 ore, 21 versioni'
nuovo = '**Totale**: 22 punti, 149 ore più le ore del punto 22 (da stimare), 22 versioni'
if t.count(vecchio) != 1:
    print('ANCHOR totale non trovato')
    sys.exit(1)
t = t.replace(vecchio, nuovo, 1)

nota = '**Punto 22**: aggiunto dal committente il 2026-12-24, fuori dalle sessioni 1–3. Stato ⬜; ore da stimare; versione proposta `0.260.6`.\n\n'
if t.count('\n**Punto 1**:') != 1:
    print('ANCHOR nota punto 1 non trovato')
    sys.exit(1)
t = t.replace('\n**Punto 1**:', '\n' + nota + '**Punto 1**:', 1)

p.write_text(t, encoding='utf-8')
print('Piano aggiornato: punto 22 aggiunto.')
