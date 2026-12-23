from pathlib import Path


def sostituisci(percorso, vecchio, nuovo):
    p = Path(percorso)
    testo = p.read_text(encoding='utf-8')
    if vecchio not in testo:
        raise SystemExit(f'Blocco non trovato in {percorso}')
    p.write_text(testo.replace(vecchio, nuovo, 1), encoding='utf-8')


# 1. Formattatori condivisi
sostituisci(
    'src/lib/formato/numeri.ts',
    """/** Un importo in euro; il valore assente è «—», mai «0 €». */""",
    """/** Un numero con la virgola decimale e le cifre decimali indicate. */
export function formattaDecimale(n: number | null | undefined, cifre = 2): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  const segno = n < 0 ? '-' : '';
  const [interoRaw, decimali = ''] = Math.abs(n).toFixed(cifre).split('.');
  const intero = formattaNumero(Number(interoRaw));
  return decimali.length > 0 ? `${segno}${intero},${decimali}` : `${segno}${intero}`;
}

/** Una percentuale con la virgola decimale e le cifre decimali indicate. */
export function formattaPercentuale(n: number | null | undefined, cifre = 2): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  return `${formattaDecimale(n, cifre)}%`;
}

/** Una soglia testuale con la virgola decimale (es. «> 0.10» diventa «> 0,10»). */
export function formattaSoglia(soglia: string): string {
  return soglia.replace('.', ',');
}

/** Un importo in euro; il valore assente è «—», mai «0 €». */""",
)

sostituisci(
    'src/lib/formato/numeri.test.ts',
    """  formattaEuro,
  formattaEuroONull,
  formattaGiorno,
  formattaGiornoOra,
  formattaNumero,
  soloGiorno,""",
    """  formattaDecimale,
  formattaEuro,
  formattaEuroONull,
  formattaGiorno,
  formattaGiornoOra,
  formattaNumero,
  formattaPercentuale,
  formattaSoglia,
  soloGiorno,""",
)

sostituisci(
    'src/lib/formato/numeri.test.ts',
    """  it('il giorno civile si confronta senza fuso', () => {
    expect(soloGiorno('2026-11-17T23:30:00.000Z')).toBe('2026-11-17');
    expect(soloGiorno('')).toBeNull();
  });
});""",
    """  it('il giorno civile si confronta senza fuso', () => {
    expect(soloGiorno('2026-11-17T23:30:00.000Z')).toBe('2026-11-17');
    expect(soloGiorno('')).toBeNull();
  });

  it('usa la virgola decimale con cifre fisse e la virgola nelle soglie', () => {
    expect(formattaDecimale(0.1)).toBe('0,10');
    expect(formattaDecimale(1234.5)).toBe('1.234,50');
    expect(formattaDecimale(-0.1)).toBe('-0,10');
    expect(formattaDecimale(null)).toBe('—');
    expect(formattaPercentuale(30)).toBe('30,00%');
    expect(formattaPercentuale(0.1)).toBe('0,10%');
    expect(formattaSoglia('> 0.10')).toBe('> 0,10');
    expect(formattaSoglia('informativo')).toBe('informativo');
  });
});""",
)

# 2. Fotografia
sostituisci(
    'src/lib/verificaAzienda/fotografia.ts',
    """import type { ProiezioneContabile } from '@/lib/contabile/proiezione';""",
    """import type { ProiezioneContabile } from '@/lib/contabile/proiezione';
import { formattaEuro, formattaPercentuale } from '@/lib/formato/numeri';""",
)

sostituisci(
    'src/lib/verificaAzienda/fotografia.ts',
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? `${Math.round(n).toLocaleString('it-IT')} €` : '—';""",
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';""",
)

sostituisci(
    'src/lib/verificaAzienda/fotografia.ts',
    "  const coperturaTesto = `${coperturaPct.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%`;",
    "  const coperturaTesto = formattaPercentuale(coperturaPct);",
)

sostituisci(
    'src/lib/verificaAzienda/fotografia.test.ts',
    "    expect(c.dettaglio).toContain('1500 €');",
    "    expect(c.dettaglio).toContain('1.500 €');",
)

# 3. Interpolazione
sostituisci(
    'src/lib/verificaAzienda/interpolazione.ts',
    """import type { DatiFinanziariPeriodo } from '@/lib/xbrl/types';""",
    """import type { DatiFinanziariPeriodo } from '@/lib/xbrl/types';
import { formattaEuro, formattaPercentuale } from '@/lib/formato/numeri';""",
)

sostituisci(
    'src/lib/verificaAzienda/interpolazione.ts',
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? `${Math.round(n).toLocaleString('it-IT')} €` : null;

const TASSO = (n: number | null) =>
  typeof n === 'number' && Number.isFinite(n)
    ? `${n.toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`
    : null;""",
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : null;

const TASSO = (n: number | null) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaPercentuale(n) : null;""",
)

# 4. Sintesi deterministica
sostituisci(
    'src/lib/reportAzienda/sintesi.ts',
    "export interface TestoSezioneSintesi {",
    "import { formattaEuro } from '@/lib/formato/numeri';\n\nexport interface TestoSezioneSintesi {",
)

sostituisci(
    'src/lib/reportAzienda/sintesi.ts',
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? `${Math.round(n).toLocaleString('it-IT')} €` : '—';""",
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';""",
)

sostituisci(
    'src/lib/reportAzienda/sintesi.test.ts',
    """    expect(s).toContain('194.712 €');
    expect(s).toContain('Liquidazione giudiziale: recupero 3337 €');
    expect(s).toContain('Nota integrativa mancante');
  });
});""",
    """    expect(s).toContain('194.712 €');
    expect(s).toContain('Liquidazione giudiziale: recupero 3.337 €');
    expect(s).toContain('Cram down omologato: recupero 6.904 €, perdita 7.319 €.');
    expect(s).toContain('Nota integrativa mancante');
  });

  it('mette il separatore delle migliaia anche nei recuperi a quattro cifre', () => {
    const s = sintesiDeterministica({
      amministrativa: null,
      complessiva: null,
      scenari: [
        { nome: 'Liquidazione giudiziale', calcolabile: true, recupero: 7120, perdita: 9254 },
      ],
      avvertenze: [],
    });
    expect(s).toContain('recupero 7.120 €, perdita 9.254 €');
  });
});""",
)

# 5. Componente del report
sostituisci(
    'src/components/spazio/ReportVerificaAzienda.tsx',
    "import { breakEvenAccordo } from '@/lib/posizionePratica/breakEven';",
    """import { breakEvenAccordo } from '@/lib/posizionePratica/breakEven';
import {
  formattaDecimale,
  formattaEuro,
  formattaPercentuale,
  formattaSoglia,
} from '@/lib/formato/numeri';""",
)

sostituisci(
    'src/components/spazio/ReportVerificaAzienda.tsx',
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? `${Math.round(n).toLocaleString('it-IT')} €` : '—';

const num = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n)
    ? n.toLocaleString('it-IT', { maximumFractionDigits: 2 })
    : 'n/d';

const pct = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? `${num(n)}%` : '—';""",
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';

const num = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaDecimale(n, 2) : 'n/d';

const pct = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaPercentuale(n) : '—';""",
)

sostituisci(
    'src/components/spazio/ReportVerificaAzienda.tsx',
    """                          <td className="py-1 px-1 text-right text-slate-500 text-[10px]">
                            {ind.soglia}
                          </td>""",
    """                          <td className="py-1 px-1 text-right text-slate-500 text-[10px]">
                            {formattaSoglia(ind.soglia)}
                          </td>""",
)

sostituisci(
    'src/components/spazio/ReportVerificaAzienda.tsx',
    "                          {r.percentuale === null ? '—' : `${r.percentuale}%`}",
    "                          {pct(r.percentuale)}",
)

sostituisci(
    'src/components/spazio/ReportVerificaAzienda.tsx',
    "                  {checklist.nonPertinenti} · completezza {checklist.percentuale}%",
    "                  {checklist.nonPertinenti} · completezza {pct(checklist.percentuale)}",
)

# 6. Scenari del triage
sostituisci(
    'src/lib/triage/scenari.ts',
    "export type RangoCredito =",
    "import { formattaEuro, formattaPercentuale } from '@/lib/formato/numeri';\n\nexport type RangoCredito =",
)

sostituisci(
    'src/lib/triage/scenari.ts',
    "const euro = (n: number) => `${n.toLocaleString('it-IT', { maximumFractionDigits: 2 })} €`;",
    "const euro = (n: number) => formattaEuro(n);",
)

sostituisci(
    'src/lib/triage/scenari.ts',
    """      ? `Realizzo lordo ${euro(lordo as number)} (${tasso}% del credito ${etichettaRango ? `«${etichettaRango}»` : ''}), meno le spese di procedura ${costiPct as number}% (${euro(
          costi as number
        )}): restano ${euro(netto as number)}.`""",
    """      ? `Realizzo lordo ${euro(lordo as number)} (${formattaPercentuale(tasso)} del credito ${etichettaRango ? `«${etichettaRango}»` : ''}), meno le spese di procedura ${formattaPercentuale(costiPct)} (${euro(
          costi as number
        )}): restano ${euro(netto as number)}.`""",
)

sostituisci(
    'src/lib/triage/scenari.ts',
    "      ? `Soddisfacimento al ${pctCram}% del credito: ${euro(importoCram as number)}.",
    "      ? `Soddisfacimento al ${formattaPercentuale(pctCram)} del credito: ${euro(importoCram as number)}.",
)

# 7. Azione delle conclusioni
sostituisci(
    'src/app/actions/reportVerificaAzienda.ts',
    """import {
  componiPromptSintesi,
  pulisciSintesi,
  type TestoSezioneSintesi,
} from '@/lib/reportAzienda/sintesi';""",
    """import {
  componiPromptSintesi,
  pulisciSintesi,
  type TestoSezioneSintesi,
} from '@/lib/reportAzienda/sintesi';
import { formattaEuro } from '@/lib/formato/numeri';""",
)

sostituisci(
    'src/app/actions/reportVerificaAzienda.ts',
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? `${Math.round(n).toLocaleString('it-IT')} €` : '—';""",
    """const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';""",
)

print('Modifiche applicate.')
