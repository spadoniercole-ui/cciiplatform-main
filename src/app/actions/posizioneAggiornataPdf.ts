'use server';

// Posizione Aggiornata letta da un PDF (situazione contabile infrannuale
// ricevuta dall'azienda). Restituisce i valori per il prospetto: si salvano
// solo con «Salva», dopo il controllo dell'istruttore. Il file non si
// conserva.

import Anthropic from '@anthropic-ai/sdk';
import { clientAi } from '@/lib/ai/cliente';
import { del, get } from '@/lib/blobStore';
import { richiediAccessoScenario, verificaFileDelloSpazio } from '@/lib/autorizzazione';
import { erroreServizioEsterno, messaggioChiaveAiMancante } from '@/lib/serviziEsterni';
import { verificaScenarioNonBloccato } from '@/app/actions/scenari';
import type { LetturaPosizionePdf } from '@/lib/posizioneAggiornata/letturaPdf';
import { leggiPosizioneDaPdf } from '@/lib/posizioneAggiornata/letturaPdfServer';

const OPZIONI_AI = { timeout: 120 * 1000, maxRetries: 1 } as const;

export async function leggiPosizioneDaPdfAction(
  nomeSchema: string,
  scenarioId: number,
  documento: { nome: string; url: string }
): Promise<{ success: boolean; lettura?: LetturaPosizionePdf; error?: string }> {
  const contesto = await richiediAccessoScenario(nomeSchema, scenarioId, {
    modulo: ['scenari'],
    livello: 'SCRITTURA',
  });
  verificaFileDelloSpazio(contesto, documento.url);
  try {
    if (!/^[a-z0-9_]+$/.test(nomeSchema))
      return { success: false, error: 'Nome schema non valido.' };
    const bloccato = await verificaScenarioNonBloccato(nomeSchema, scenarioId);
    if (bloccato) return { success: false, error: bloccato };
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic) return { success: false, error: messaggioChiaveAiMancante() };

    const r = await get(documento.url, { access: 'private' });
    if (!r || r.statusCode !== 200)
      return { success: false, error: `Impossibile leggere «${documento.nome}».` };
    const buffer = Buffer.from(await new Response(r.stream).arrayBuffer());
    if (!buffer.subarray(0, 5).toString('latin1').startsWith('%PDF-'))
      return { success: false, error: `«${documento.nome}» non è un PDF valido.` };

    const lettura = await leggiPosizioneDaPdf(anthropic, buffer.toString('base64'), documento.nome);
    if (!lettura)
      return {
        success: false,
        error:
          'Nel documento non sono stati trovati valori di bilancio da riportare nel prospetto: riprova o compila a mano.',
      };
    return { success: true, lettura };
  } catch (error: unknown) {
    console.error('[leggiPosizioneDaPdfAction]', error);
    return {
      success: false,
      error:
        erroreServizioEsterno(error, 'AI') ?? `Lettura non riuscita: ${(error as Error).message}`,
    };
  } finally {
    // Il documento ha finito il suo lavoro: i valori sono nel prospetto.
    await del(documento.url).catch(() => undefined);
  }
}
