import { redirect } from 'next/navigation';
import { ottieniContestoAccessoSpazio } from '@/app/actions/spazi';
import { ottieniScenarioPerId } from '@/app/actions/scenari';
import { ChecklistDocumentaleRedigente } from '@/components/spazio/ChecklistDocumentaleRedigente';
import { destinazioneRitorno } from '@/lib/ritorno';
import { BannerRitorno } from '@/components/spazio/BannerRitorno';

// LA CHECKLIST DOCUMENTALE DEL REDIGENTE (0.258.11).
//
// Accanto ai documenti dello scenario, una pagina sola: le 7 sezioni, le 29
// voci, lo stato di ciascuna e il testo della richiesta al debitore. È del
// percorso Redigente: chi riceve una proposta non chiede documenti all'azienda
// con questa lista (quella è `posizionePratica/richieste.ts`, altra cosa).
//
// Lo stato è dell'azienda e non dello scenario: la pagina si apre dallo
// scenario per comodità, ma la riga salvata vale per tutti i suoi scenari.
export default async function ChecklistDocumentalePage({
  params,
  searchParams,
}: {
  params: Promise<{ codice: string; scenarioId: string }>;
  searchParams: Promise<{ ritorno?: string }>;
}) {
  const { codice, scenarioId } = await params;
  const rit = destinazioneRitorno(codice, scenarioId, (await searchParams).ritorno);
  const contesto = await ottieniContestoAccessoSpazio(codice);
  if (!contesto) redirect('/');
  if (contesto.modalita === 'OPERATORE' && (contesto.permessi?.report || 'NESSUNO') === 'NESSUNO') {
    redirect(`/spazio/${codice}/scenari/${scenarioId}`);
  }

  const risultato = await ottieniScenarioPerId(contesto.nomeSchema, Number(scenarioId));
  if (!risultato.success || !risultato.scenario) {
    redirect(`/spazio/${codice}/scenari`);
  }
  const scenario = risultato.scenario!;
  if (scenario.tipoProposta === 'RICEVUTA') {
    redirect(`/spazio/${codice}/scenari/${scenarioId}/checklist`);
  }

  return (
    <div className="space-y-6">
      {rit && <BannerRitorno ritorno={rit} />}
      <ChecklistDocumentaleRedigente
        nomeSchema={contesto.nomeSchema}
        aziendaId={scenario.aziendaId}
        ragioneSociale={scenario.ragioneSocialeAzienda}
      />
    </div>
  );
}
