// IL RIQUADRO DELLA QUADRATURA DEL RIPARTO (0.258.5).
//
// Le sei verifiche in tabella, con l'esito scritto a parole e il colore che lo
// ripete: verde superata, rosso non superata, grigio non verificabile. Il
// numero che non torna sta nella riga, non in una nota a fondo pagina.

import { LegendaColori } from '@/components/spazio/LegendaColori';
import type { Tono } from '@/lib/colori/significato';
import { formattaEuro } from '@/lib/formato/numeri';
import {
  ETICHETTA_ESITO_RIPARTO,
  type EsitoVerificaRiparto,
  type QuadraturaRiparto as Quadratura,
} from '@/lib/proposta/quadraturaRiparto';

const TONO: Record<EsitoVerificaRiparto, Tono> = {
  SUPERATA: 'verde',
  NON_SUPERATA: 'rosso',
  NON_VERIFICABILE: 'grigio',
};

const BADGE: Record<Tono, string> = {
  verde: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  giallo: 'bg-amber-50 text-amber-900 border-amber-200',
  rosso: 'bg-red-50 text-red-800 border-red-200',
  grigio: 'bg-slate-50 text-slate-700 border-slate-200',
};

const PALLINO: Record<Tono, string> = {
  verde: 'bg-emerald-500',
  giallo: 'bg-amber-400',
  rosso: 'bg-red-500',
  grigio: 'bg-slate-300',
};

export function QuadraturaRiparto({ quadratura }: { quadratura: Quadratura | null }) {
  if (!quadratura) return null;
  const tono = TONO[quadratura.esito];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 print:break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
          Quadratura del riparto
        </h3>
        <span
          className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-bold ${BADGE[tono]}`}
        >
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${PALLINO[tono]}`} />
          {ETICHETTA_ESITO_RIPARTO[quadratura.esito]}
        </span>
      </div>
      <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-slate-500">
        {quadratura.dettaglio}
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[11px]">
          <thead>
            <tr className="border-b border-slate-200 text-[9px] uppercase tracking-wider text-slate-500">
              <th className="py-2 pr-3 font-bold">Verifica</th>
              <th className="px-2 py-2 font-bold">Esito</th>
              <th className="px-2 py-2 text-right font-bold">Atteso</th>
              <th className="px-2 py-2 text-right font-bold">Trovato</th>
              <th className="px-2 py-2 text-right font-bold">Scostamento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {quadratura.verifiche.map((v) => {
              const t = TONO[v.esito];
              return (
                <tr key={v.codice} className="align-top">
                  <td className="py-2 pr-3">
                    <p className="font-semibold text-slate-900">{v.etichetta}</p>
                    <p className="text-[10px] leading-relaxed text-slate-500">{v.dettaglio}</p>
                  </td>
                  <td className="px-2 py-2">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${BADGE[t]}`}
                    >
                      {ETICHETTA_ESITO_RIPARTO[v.esito]}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono">{v.atteso}</td>
                  <td className="px-2 py-2 text-right font-mono">{v.trovato}</td>
                  <td className="px-2 py-2 text-right font-mono">
                    {v.scostamento === null
                      ? '—'
                      : `${v.scostamento > 0 ? '+' : ''}${formattaEuro(v.scostamento)}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3">
        <LegendaColori
          toni={['verde', 'rosso', 'grigio']}
          etichette={{
            verde: 'superata',
            rosso: 'non superata',
            grigio: 'non verificabile',
          }}
          nota={`Tolleranza dichiarata: ${quadratura.tolleranzaEuro} €, come la quadratura del credito. Un dato che manca non è una verifica superata.`}
        />
      </div>
    </div>
  );
}
