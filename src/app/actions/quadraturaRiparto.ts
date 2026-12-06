'use server';

// LA QUADRATURA DEL RIPARTO, LETTA DAL DATO CHE C'È (0.258.5).
//
// Il motore è puro (`src/lib/proposta/quadraturaRiparto.ts`); qui si raccoglie
// quello che gli serve — le righe della proposta, i parametri degli scenari, le
// quote della certificazione — con le stesse esclusioni dei doppioni che usa la
// pagina del confronto. Nessun campo nuovo, nessuna cassa inserita a mano: la
// cassa è il realizzo netto che gli scenari calcolano per classe.

import { richiediAccessoScenario } from '@/lib/autorizzazione';
import { ottieniScenarioPerId } from '@/app/actions/scenari';
import { ottieniParametriScenariAction } from '@/app/actions/parametriScenari';
import { ottieniPropostaScenario } from '@/app/actions/propostaScenario';
import { ottieniDebitiVera } from '@/app/actions/posizioneVera';
import { denunceDuplicateVera, insiemeEsclusi } from '@/lib/debitiEnte/duplicatiVera';
import { scenariPerClasse } from '@/lib/debitiEnte/classificazioneCredito';
import { quadraturaRiparto, type QuadraturaRiparto } from '@/lib/proposta/quadraturaRiparto';

export interface RisultatoQuadraturaRiparto {
  success: boolean;
  quadratura?: QuadraturaRiparto;
  error?: string;
}

const schemaOk = (nome: string) => /^[a-z0-9_]+$/.test(nome);

export async function ottieniQuadraturaRipartoAction(
  nomeSchema: string,
  scenarioId: number
): Promise<RisultatoQuadraturaRiparto> {
  try {
    // La quadratura è una lettura: chi vede la proposta o la relazione la vede.
    await richiediAccessoScenario(nomeSchema, scenarioId);
    if (!schemaOk(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };

    const scenarioRis = await ottieniScenarioPerId(nomeSchema, scenarioId);
    if (!scenarioRis.success || !scenarioRis.scenario) {
      return { success: false, error: scenarioRis.error || 'Scenario non trovato.' };
    }

    const [parametri, proposta, vera] = await Promise.all([
      ottieniParametriScenariAction(nomeSchema).catch(() => null),
      ottieniPropostaScenario(nomeSchema, scenarioId).catch(() => null),
      ottieniDebitiVera(nomeSchema, scenarioRis.scenario.aziendaId).catch(() => null),
    ]);

    const righeVera = vera?.success ? vera.righe : [];
    const escluse = insiemeEsclusi(denunceDuplicateVera(righeVera));
    const classi =
      parametri?.success && parametri.parametri
        ? scenariPerClasse(
            righeVera
              .filter((_, i) => !escluse.has(i))
              .map((r) => ({
                voce: r.voce,
                importo: r.importo,
                stato: r.stato,
                contributi: r.contributi,
                sanzioni: r.sanzioni,
                ambito: r.ambito,
              })),
            parametri.parametri
          )
        : null;

    return {
      success: true,
      quadratura: quadraturaRiparto({
        righe: proposta?.success ? proposta.righe : [],
        classi,
      }),
    };
  } catch (error: unknown) {
    console.error('[ottieniQuadraturaRipartoAction] Errore:', error);
    return { success: false, error: `Lettura non riuscita: ${(error as Error).message}` };
  }
}
