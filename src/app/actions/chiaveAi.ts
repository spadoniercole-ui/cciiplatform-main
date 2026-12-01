'use server';

// LA CHIAVE DELLE FUNZIONI AI, SCRITTA DAL PANNELLO (0.257.0).
//
// Tre azioni, tutte riservate al Superadmin e tutte con la guardia come prima
// istruzione: leggere lo stato, salvare la chiave, toglierla. Il valore in
// chiaro entra qui e non esce mai più — né verso il browser, né nei log, né
// nei messaggi d'errore. Il pannello riceve le ultime quattro cifre, che
// bastano a riconoscere quale chiave è in uso.
//
// PRIMA DI SALVARE, LA CHIAVE SI PROVA. Una chiave sbagliata salvata senza
// controlli è peggio di nessuna chiave: le funzioni AI smettono di funzionare
// e il pannello dice «configurata». Si chiede quindi al fornitore se la
// risponde, e la domanda è UNA SOLA: la chiave è valida?
//
// Solo il rifiuto della credenziale ferma il salvataggio (401, 403). Un conto
// senza credito o un limite di richieste raggiunto non dicono niente sulla
// chiave — il fornitore l'ha letta e ha risposto di no per un'altra ragione —
// quindi la chiave si salva, con un'avvertenza che dice cosa sistemare. La
// stessa regola vale quando il fornitore non è raggiungibile: una rete chiusa
// non deve impedire di configurare il prodotto.
//
// PERCHÉ L'AVVERTENZA È DIVERSA DALL'ERRORE. Chi salva una chiave valida e si
// vede rispondere «chiave non accettata» la rigenera, o peggio rinuncia alle
// funzioni AI: il difetto stava nel messaggio, non nella chiave.

import { richiediSuperadmin } from '@/lib/autorizzazione';
import {
  eliminaChiaveAi,
  salvaChiaveAi,
  statoChiaveAi,
  type StatoChiaveAi,
} from '@/lib/ai/cliente';
import {
  leggiAnthropic,
  verdettoChiaveAi,
  type VerdettoChiave,
} from '@/lib/serviziEsterni/crediti';

const ATTESA_MS = 8000;

/**
 * Verifica la chiave presso il fornitore, senza salvarla.
 *
 * Decide `verdettoChiaveAi` (in `src/lib/serviziEsterni/crediti.ts`, con i suoi
 * test): qui c'è solo la chiamata di rete.
 */
async function provaChiave(chiave: string): Promise<VerdettoChiave> {
  try {
    const risposta = await fetch('https://api.anthropic.com/v1/models?limit=1', {
      headers: { 'x-api-key': chiave, 'anthropic-version': '2023-06-01' },
      signal: AbortSignal.timeout(ATTESA_MS),
      cache: 'no-store',
    });
    return verdettoChiaveAi(leggiAnthropic(risposta.status, (await risposta.text()).slice(0, 400)));
  } catch (errore) {
    return {
      salva: true,
      avvertenza: `La chiave è stata salvata, ma il server non ha potuto provarla adesso (${(errore as Error).message || 'errore di rete'}). La verifica dei servizi dirà se funziona.`,
    };
  }
}

export interface EsitoChiaveAi {
  success: boolean;
  stato?: StatoChiaveAi;
  /** Messaggio informativo: la chiave è salvata ma con una riserva. */
  avvertenza?: string;
  error?: string;
}

export async function statoChiaveAiAction(): Promise<EsitoChiaveAi> {
  await richiediSuperadmin();
  try {
    return { success: true, stato: await statoChiaveAi() };
  } catch (errore: unknown) {
    return { success: false, error: (errore as Error).message };
  }
}

export async function impostaChiaveAiAction(chiave: string): Promise<EsitoChiaveAi> {
  await richiediSuperadmin();
  const valore = (chiave || '').trim();
  if (valore.length < 20) {
    return { success: false, error: 'La chiave inserita è troppo corta per essere valida.' };
  }

  const prova = await provaChiave(valore);
  if (!prova.salva) {
    return {
      success: false,
      error: `La chiave non è stata accettata dal fornitore. ${prova.problema}`,
    };
  }

  try {
    await salvaChiaveAi(valore);
    return {
      success: true,
      stato: await statoChiaveAi(),
      avvertenza: prova.avvertenza,
    };
  } catch (errore: unknown) {
    return { success: false, error: (errore as Error).message };
  }
}

export async function eliminaChiaveAiAction(): Promise<EsitoChiaveAi> {
  await richiediSuperadmin();
  try {
    await eliminaChiaveAi();
    return {
      success: true,
      stato: await statoChiaveAi(),
      avvertenza:
        'Chiave rimossa dal database. Se sul server è ancora impostata la variabile d’ambiente, le funzioni AI continuano a usare quella.',
    };
  } catch (errore: unknown) {
    return { success: false, error: (errore as Error).message };
  }
}
