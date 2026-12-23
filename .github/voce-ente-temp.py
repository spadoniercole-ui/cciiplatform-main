from pathlib import Path


def sostituisci(percorso, vecchio, nuovo):
    p = Path(percorso)
    testo = p.read_text(encoding='utf-8')
    if vecchio not in testo:
        raise SystemExit(f'Blocco non trovato in {percorso}: {vecchio[:80]}')
    p.write_text(testo.replace(vecchio, nuovo, 1), encoding='utf-8')


# 1. Etichetta e formula della voce dell'ente.
sostituisci(
    'src/lib/contabile/proiezione.ts',
    "etichetta: 'Voce dell’ente (contribuzione, assicurazione, fiscalità)',",
    "etichetta: 'Voce dell’ente — quota dell’anno (contribuzione, assicurazione, fiscalità)',",
)
sostituisci(
    'src/lib/contabile/proiezione.ts',
    "'quota ricostruita per differenza fra il debito accertato nella verifica amministrativa e quello dichiarato nell’ultimo bilancio, ripartita sulle annualità',",
    "'quota annuale ricostruita per differenza fra il debito accertato nella verifica amministrativa e quello dichiarato nell’ultimo bilancio, ripartita sulle annualità: è il flusso dell’anno, non un cumulato',",
)
sostituisci(
    'src/lib/contabile/proiezione.ts',
    "distinta dagli oneri sociali che restano quelli depositati: l’onere e il passivo raccontano la stessa cifra.",
    "distinta dagli oneri sociali che restano quelli depositati: l’onere e il passivo raccontano la stessa cifra. La quota della voce dell’ente è il flusso dell’anno, non un cumulato: si somma ai costi di ogni anno; il totale dei debiti porta la crescita accumulata.",
)

# 2. Nota accanto alla tabella contabile del report.
sostituisci(
    'src/components/spazio/ReportVerificaAzienda.tsx',
    '              {indiciRiga.length > 0 && (',
    """              <p className="text-[10px] text-slate-500 leading-relaxed">
                La «Voce dell’ente» è la quota dell’anno: si somma ai costi di quell’anno. Il
                totale dei debiti porta la crescita accumulata.
              </p>

              {indiciRiga.length > 0 && (""",
)

# 3. Nota della simulazione nel report contabile.
sostituisci(
    'src/lib/contabile/reportContabile.ts',
    "«Storico» è il dato depositato, così com’è.",
    "«Storico» è il dato depositato, così com’è.${proiezione.ponteEnte?.applicato ? ' La voce dell’ente è la quota dell’anno, non un cumulato: si somma ai costi di ogni anno; il totale dei debiti porta la crescita accumulata.' : ''}",
)

# 4. Nota del documento HTML sulla proiezione.
sostituisci(
    'src/lib/contabile/documentoHtml.ts',
    "; alla data della verifica le due voci tornano allo stock accertato.",
    "; alla data della verifica le due voci tornano allo stock accertato. La quota della voce dell’ente è il flusso dell’anno: si somma ai costi di quell’anno; il totale dei debiti porta la crescita accumulata.",
)

# 5. Test: la quota dell'anno non si cumula.
sostituisci(
    'src/lib/contabile/proiezione.test.ts',
    '    expect(d2025.voceEnte).toBeGreaterThan(0);',
    """    expect(d2025.voceEnte).toBeGreaterThan(0);
    const quota2026 = p.ponteEnte!.quote[1]?.quota ?? 0;
    expect(d2026.voceEnte).toBeCloseTo(quota2026, 2);
    expect(d2026.voceEnte).toBeLessThan((d2025.voceEnte ?? 0) + (d2026.voceEnte ?? 0));""",
)
sostituisci(
    'src/lib/contabile/proiezione.test.ts',
    '    const ponte = p.ponteEnte!;',
    """    const ponte = p.ponteEnte!;
    const voceEnte = p.voci.find((v) => v.chiave === 'voceEnte')!;
    expect(voceEnte.etichetta).toContain('quota dell’anno');
    expect(voceEnte.formula).toContain('flusso dell’anno');""",
)

print('Modifiche applicate.')
