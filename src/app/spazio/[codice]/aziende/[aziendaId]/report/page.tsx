import { redirect } from 'next/navigation';
import { ottieniContestoAccessoSpazio } from '@/app/actions/spazi';

// IL REPORT È CAMBIATO (nuovo report verifica azienda).
//
// Il documento nuovo e la stampa della verifica azienda: schede, colori e
// numeri, con le Conclusioni sintetiche e gli allegati scelti dall'operatore.
// Questa rotta resta come rimando, per i collegamenti gia salvati.
export const dynamic = 'force-dynamic';

export default async function ReportAziendaPage({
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

  redirect(`/spazio/${codice}/verifica-azienda/${id}/report`);
}
