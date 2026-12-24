import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { APP_VERSION } from '@/lib/appVersion';
import { ottieniContestoAccessoSpazio } from '@/app/actions/spazi';
import { ottieniAziendaPerId } from '@/app/actions/aziende';
import { ottieniIndiciSpazio } from '@/app/actions/parametriSpazio';
import { statoVerificaContabileAction } from '@/app/actions/verificaContabile';
import { ottieniAttenzioneScreeningAction } from '@/app/actions/attenzioneScreening';
import { debitoEnteMemorizzatoAction } from '@/app/actions/debitiEnteMemorizzati';
import { ottieniStoricoVerificheAction } from '@/app/actions/aziendaInVerifica';
import { ottieniScreeningAzienda } from '@/app/actions/screeningAzienda';
import { ottieniChecklistDocumentaleAction } from '@/app/actions/checklistDocumentale';
import { ottieniChecklistProdottiAction } from '@/app/actions/checklistProdottiTriage';
import {
  questionarioPerDirettrici,
  riepilogoDirettriciProdotto,
} from '@/lib/prodotti/questionarioReport';
import { congruenzaAzienda } from '@/lib/flussiEnte/leggiCongruenza';
import { pianoInEssere } from '@/lib/posizionePratica/pianoInEssere';
import { leggiFotografiaComplessiva } from '@/lib/verificaAzienda/fotografiaComplessiva';
import { leggiVerificaAzienda } from '@/lib/verificaAzienda/letturaVerifica';
import type { LetturaAmministrativa } from '@/lib/verificaAzienda/interpolazione';
import { sintesiDeterministica } from '@/lib/reportAzienda/sintesi';
import { pulisciAnalisiInquadramento } from '@/lib/reportAzienda/analisiInquadramento';
import { ReportVerificaAzienda } from '@/components/spazio/ReportVerificaAzienda';

// IL REPORT È LA PAGINA DELLA VERIFICA AZIENDA, STAMPATA.
//
// Le schede della verifica azienda dicono tutto in colori, numeri e poche
// parole: questo e il documento. La rotta vecchia del report rimanda qui.
// L'operatore sceglie gli allegati e stampa con «Salva come PDF».
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export default async function ReportVerificaAziendaPage({
  params,
}: {
  params: Promise<{ codice: string; aziendaId: string }>;
}) {
  const { codice, aziendaId } = await params;
  const contesto = await ottieniContestoAccessoSpazio(codice);
  if (!contesto) redirect('/');
  if (contesto.modalita === 'OPERATORE') redirect(`/spazio/${codice}`);

  const id = Number(aziendaId);
  if (!Number.isInteger(id) || id <= 0) redirect(`/spazio/${codice}/verifica-azienda`);

  const risultato = await ottieniAziendaPerId(contesto.nomeSchema, id);
  if (!risultato.success || !risultato.azienda) redirect(`/spazio/${codice}/verifica-azienda`);

  const [
    statoContabile,
    attenzioneRis,
    debitoRis,
    storicoRis,
    indiciRis,
    congruenza,
    lettura,
    screeningRis,
    checklistProdottiRis,
    checklistRis,
  ] = await Promise.all([
    statoVerificaContabileAction(contesto.nomeSchema),
    ottieniAttenzioneScreeningAction(contesto.nomeSchema, id).catch(() => null),
    debitoEnteMemorizzatoAction(contesto.nomeSchema, id).catch(() => null),
    ottieniStoricoVerificheAction(contesto.nomeSchema).catch(() => null),
    ottieniIndiciSpazio(contesto.nomeSchema).catch(() => null),
    congruenzaAzienda(contesto.nomeSchema, id).catch(() => null),
    leggiVerificaAzienda(contesto.nomeSchema, id).catch(() => null),
    ottieniScreeningAzienda(contesto.nomeSchema, id).catch(() => null),
    ottieniChecklistProdottiAction(contesto.nomeSchema, id).catch(() => null),
    contesto.tipoSpazio === 'NON_ENTE'
      ? ottieniChecklistDocumentaleAction(contesto.nomeSchema, id).catch(() => null)
      : Promise.resolve(null),
  ]);

  const rigaContabile = statoContabile.success
    ? statoContabile.aziende.find((a) => a.aziendaId === id)
    : undefined;
  const attenzione = attenzioneRis?.success ? (attenzioneRis.attenzione ?? null) : null;
  const verificataIl = storicoRis?.success
    ? (storicoRis.righe?.find((v) => v.id === id)?.eseguitaIl ?? null)
    : null;

  const letturaAmministrativa: LetturaAmministrativa | null = attenzione
    ? {
        esito: attenzione.esito,
        etichetta: attenzione.etichetta,
        fattore: attenzione.fattoreDeterminante,
        copertura: attenzione.copertura,
        credito: debitoRis?.debito?.totale ?? null,
        debitoIl: debitoRis?.memorizzatoIl ?? null,
        accertato: attenzione.accertato ?? [],
        daAccertare: attenzione.daAccertare ?? [],
      }
    : null;
  const complessiva = await leggiFotografiaComplessiva(
    contesto.nomeSchema,
    id,
    letturaAmministrativa
  )
    .then((r) => r.complessiva)
    .catch(() => null);

  const questionario = questionarioPerDirettrici(
    checklistProdottiRis?.success ? checklistProdottiRis.stato.voci : [],
    checklistProdottiRis?.success ? checklistProdottiRis.stato.risposte : []
  );

  const direttriciChecklist =
    checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
      ? riepilogoDirettriciProdotto(
          checklistProdottiRis.stato.prodotti,
          checklistProdottiRis.stato.voci,
          checklistProdottiRis.stato.risposte
        )
      : [];
  const direttriceCriticaChecklist =
    [...direttriciChecklist]
      .filter((d) => d.percentualeNegative !== null && d.negative > 0)
      .sort((a, b) => (b.percentualeNegative ?? 0) - (a.percentualeNegative ?? 0))[0] ?? null;

  const analisiChecklist =
    checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
      ? {
          etichetta: checklistProdottiRis.stato.sintesi.etichetta,
          dettaglio: checklistProdottiRis.stato.sintesi.dettaglio,
          totale: checklistProdottiRis.stato.sintesi.totale,
          risposte: checklistProdottiRis.stato.sintesi.risposte,
          mancanti: checklistProdottiRis.stato.sintesi.mancanti,
          chiuse: checklistProdottiRis.stato.sintesi.chiuse,
          positive: checklistProdottiRis.stato.sintesi.positive,
          negative: checklistProdottiRis.stato.sintesi.negative,
          percentualeNegative: checklistProdottiRis.stato.sintesi.percentualeNegative,
          direttrici: direttriciChecklist,
          criticita: checklistProdottiRis.stato.sintesi.voci.flatMap((v, i) => {
            if (v.lettura !== 'NEGATIVA') return [];
            const direttrice = checklistProdottiRis.stato.voci[i]?.direttrice.trim();
            return [
              {
                direttrice: direttrice || 'Senza direttrice',
                prodotto: v.prodotto,
                domanda: v.domanda,
                risposta: v.risposta,
              },
            ];
          }),
          mancanze: checklistProdottiRis.stato.sintesi.mancanze,
        }
      : null;

  const fotografia = lettura?.fotografia ?? null;
  const fuoriContiScenari =
    fotografia?.importiPercentuali.find((r) => r.codice === 'LIQUIDAZIONE')?.escluso ?? null;
  const sintesiIniziale = sintesiDeterministica({
    amministrativa: attenzione
      ? {
          etichetta: attenzione.etichetta,
          esito: attenzione.esito,
          debitoTotale: debitoRis?.debito?.totale ?? null,
        }
      : null,
    complessiva: complessiva ? { sintesi: complessiva.sintesi, lacune: complessiva.lacune } : null,
    scenari: (fotografia?.scenari ?? []).map((s) => ({
      nome: s.nome,
      calcolabile: s.calcolabile,
      recupero: s.recupero,
      perdita: s.perdita,
      fuoriConti: fuoriContiScenari,
    })),
    avvertenze: fotografia?.avvertenze ?? [],
    checklist:
      checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
        ? {
            etichetta: checklistProdottiRis.stato.sintesi.etichetta,
            risposte: checklistProdottiRis.stato.sintesi.risposte,
            totale: checklistProdottiRis.stato.sintesi.totale,
            positive: checklistProdottiRis.stato.sintesi.positive,
            negative: checklistProdottiRis.stato.sintesi.negative,
            mancanti: checklistProdottiRis.stato.sintesi.mancanti,
            percentualeNegative: checklistProdottiRis.stato.sintesi.percentualeNegative,
            direttriceCritica: direttriceCriticaChecklist
              ? {
                  titolo: direttriceCriticaChecklist.titolo,
                  negative: direttriceCriticaChecklist.negative,
                  chiuse: direttriceCriticaChecklist.positive + direttriceCriticaChecklist.negative,
                  percentualeNegative: direttriceCriticaChecklist.percentualeNegative,
                }
              : null,
          }
        : null,
  });

  return (
    <div className="space-y-3">
      <Link
        href={`/spazio/${codice}/verifica-azienda/${id}`}
        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-700 print:hidden"
      >
        <ArrowLeft className="w-3 h-3" /> Verifica azienda
      </Link>
      <ReportVerificaAzienda
        nomeSchema={contesto.nomeSchema}
        aziendaId={id}
        ragioneSociale={risultato.azienda.ragioneSociale}
        codice={codice}
        tipoSpazio={contesto.tipoSpazio}
        versione={APP_VERSION}
        generatoIl={new Date().toLocaleDateString('it-IT')}
        amministrativa={
          attenzione
            ? {
                etichetta: attenzione.etichetta,
                esito: attenzione.esito,
                copertura: `${attenzione.copertura.determinate}/${attenzione.copertura.totali}`,
                verificataIl,
                debitoTotale: debitoRis?.debito?.totale ?? null,
                debitoFonte: debitoRis?.debito?.fonte ?? null,
                debitoIl: debitoRis?.memorizzatoIl ?? null,
              }
            : null
        }
        contabile={
          rigaContabile
            ? {
                anniXbrl: rigaContabile.anniXbrl,
                visuraIl: rigaContabile.visuraIl,
                parametriPresenti: rigaContabile.parametriPresenti,
                completa: rigaContabile.completa,
              }
            : null
        }
        pianoInEssere={pianoInEssere({
          esiti: (congruenza?.esiti ?? []).map((e) => ({
            ente: e.ente,
            flusso: e.flusso,
            attesi: e.attesi,
            senzaDenuncia: e.senzaDenuncia.length,
            senzaDelega: e.senzaDelega.length,
            sospesi: e.sospesi.length,
            completo: e.completo,
          })),
        })}
        complessiva={complessiva}
        fotografia={fotografia}
        nota={lettura?.nota ?? null}
        asse={lettura?.asse ?? null}
        indiciAbilitati={
          indiciRis?.success ? indiciRis.indici.filter((i) => i.abilitato).map((i) => i.codice) : []
        }
        analisi={
          screeningRis?.success
            ? pulisciAnalisiInquadramento(screeningRis.stato.relazioneTesto)
            : null
        }
        questionario={questionario}
        analisiChecklist={analisiChecklist}
        checklist={
          contesto.tipoSpazio === 'NON_ENTE' && checklistRis?.success
            ? (checklistRis.esito ?? null)
            : null
        }
        sintesiIniziale={sintesiIniziale}
      />
    </div>
  );
}
