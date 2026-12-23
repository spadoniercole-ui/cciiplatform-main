from pathlib import Path


def sostituisci(percorso, vecchio, nuovo):
    p = Path(percorso)
    testo = p.read_text(encoding='utf-8')
    if vecchio not in testo:
        raise SystemExit(f'Blocco non trovato in {percorso}')
    p.write_text(testo.replace(vecchio, nuovo, 1), encoding='utf-8')


sostituisci(
    'src/lib/posizionePratica/breakEven.ts',
    "euro(flusso)}) servono ${anni} annualità.",
    "euro(flusso as number)}) servono ${anni} annualità.",
)

sostituisci(
    'src/lib/verificaAzienda/fotografia.test.ts',
    "    const anni = colonneFotografia(proiezione({ disponibilitaLiquide: -500, utileEsercizio: -300 }));",
    "    const anni = colonneFotografia(\n      proiezione({ disponibilitaLiquide: -500, utileEsercizio: -300 })\n    );",
)

print('Modifiche applicate.')
