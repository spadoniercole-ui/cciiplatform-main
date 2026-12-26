'use server';

// Carica l'ambiente di prova della fase redigente nello spazio indicato
// (punto 22). Stesso meccanismo del caricamento demo dell'ente: idempotente,
// riservato all'Admin di Spazio o al Superadmin, attivo solo in portable o in
// Preview con il Postgres dedicato. In produzione il comando non compare.

import {
  ambienteProvaRedigenteAttivo,
  MESSAGGIO_AMBIENTE_PROVA_NON_ATTIVO,
} from '@/lib/demo/ambienteProvaRedigente';

export interface RisultatoAmbienteProvaRedigente {
  success: boolean;
  scenarioId?: number;
  creati?: number;
  esistenti?: number;
  error?: string;
}

export async function caricaAmbienteProvaRedigenteAction(
  codiceSpazio: string
): Promise<RisultatoAmbienteProvaRedigente> {
  if (!ambienteProvaRedigenteAttivo()) {
    return { success: false, error: MESSAGGIO_AMBIENTE_PROVA_NON_ATTIVO };
  }
  try {
    const { richiediAccessoSpazio } = await import('@/lib/autorizzazione');
    const contesto = await richiediAccessoSpazio(codiceSpazio, { soloAdmin: true });
    if (contesto.tipoSpazio !== 'NON_ENTE') {
      return {
        success: false,
        error: 'L’ambiente di prova redigente si carica solo in uno spazio redigente.',
      };
    }
    const { caricaPercorsoDemoRedigente } = await import('@/lib/demo/caricaPercorsoRedigente');
    const esito = await caricaPercorsoDemoRedigente(contesto.nomeSchema);
    if (esito.scenarioId === null) {
      return { success: false, error: 'Ambiente di prova presente, ma scenario non trovato.' };
    }
    return {
      success: true,
      scenarioId: esito.scenarioId,
      creati: esito.creati,
      esistenti: esito.esistenti,
    };
  } catch (errore) {
    return {
      success: false,
      error:
        errore instanceof Error
          ? errore.message
          : 'Caricamento dell’ambiente di prova non riuscito.',
    };
  }
}
