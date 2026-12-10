import { redirect } from 'next/navigation';
import { ottieniContestoAccessoSpazio } from '@/app/actions/spazi';
import { ottieniScenarioPerId } from '@/app/actions/scenari';
import { NucleoFamiliareRedigente } from '@/components/spazio/NucleoFamiliareRedigente';
import { destinazioneRitorno } from '@/lib/ritorno';
import { BannerRitorno } from '@/components/spazio/BannerRitorno';

// I REDDITI DEL NUCLEO FAMILIARE (0.258.12).
//
// È del percorso Redigente: chi redige la proposta raccoglie i redditi, che
// servono al minimo vitale e alla sostenibilità (punti 13 e 15). I redditi sono
// dell'azienda, non dello scenario: la pagina si apre dallo scenario per
// comodità, ma il dato vale per tutti i suoi scenari.
export default async function NucleoFamiliarePage({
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
    redirect(`/spazio/${codice}/scenari/${scenarioId}`);
  }

  return (
    <div className="space-y-6">
      {rit && <BannerRitorno ritorno={rit} />}
      <NucleoFamiliareRedigente
        nomeSchema={contesto.nomeSchema}
        aziendaId={scenario.aziendaId}
        ragioneSociale={scenario.ragioneSocialeAzienda}
      />
    </div>
  );
}
