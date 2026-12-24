'use server';

// LE CONCLUSIONI DEL NUOVO REPORT — generate dall'AI sul report gia composto.
//
// L'AI non aggiunge numeri: i numeri arrivano dalla fotografia e stanno nel
// prompt. I testi di partenza sono le sezioni del report gia composto (analisi
// di inquadramento, supporto decisionale, decisione finale, esito): se il
// report non e mai stato emesso, si compone qui una volta e resta lo snapshot.
// Senza chiave AI resta il modello fisso, composto dalla sezione «decisione».

import Anthropic from '@anthropic-ai/sdk';
import { richiediAccessoSchema } from '@/lib/autorizzazione';
import { clientAi } from '@/lib/ai/cliente';
import { erroreServizioEsterno, messaggioChiaveAiMancante } from '@/lib/serviziEsterni';
import { generaReportAziendaAction, ottieniReportAziendaAction } from '@/app/actions/reportAzienda';
import { leggiVerificaAzienda } from '@/lib/verificaAzienda/letturaVerifica';
import {
  assicuraRigaChecklist,
  componiPromptSintesi,
  conclusioneAmmessa,
  pulisciSintesi,
  rigaChecklistGarantita,
  type DatiChecklistSintesi,
  type TestoSezioneSintesi,
} from '@/lib/reportAzienda/sintesi';
import { formattaEuro } from '@/lib/formato/numeri';
import { ottieniChecklistProdottiAction } from '@/app/actions/checklistProdottiTriage';
import {
  questionarioPerDirettrici,
  riepilogoDirettriciProdotto,
} from '@/lib/prodotti/questionarioReport';

export interface RisultatoConclusioniReport {
  success: boolean;
  conclusione?: string;
  origine?: 'AI' | 'DETERMINISTICA';
  avviso?: string;
  error?: string;
}

const OPZIONI_AI = { timeout: 90 * 1000, maxRetries: 1 } as const;
const schemaOk = (n: string) => /^[a-z0-9_]+$/.test(n);
const euro = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? formattaEuro(n) : '—';

export async function generaConclusioniReportAction(
  nomeSchema: string,
  aziendaId: number
): Promise<RisultatoConclusioniReport> {
  try {
    await richiediAccessoSchema(nomeSchema, { soloAdmin: true });
    if (!schemaOk(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    if (!Number.isInteger(aziendaId) || aziendaId <= 0) {
      return { success: false, error: 'Azienda non valida.' };
    }

    const stato = await ottieniReportAziendaAction(nomeSchema, aziendaId).catch(() => null);
    let contenuto = stato?.success ? (stato.report?.contenuto ?? null) : null;
    if (!contenuto) {
      const emesso = await generaReportAziendaAction(nomeSchema, aziendaId, {});
      if (!emesso.success || !emesso.report) {
        return {
          success: false,
          error: emesso.error ?? 'Non e stato possibile comporre i testi del report.',
        };
      }
      contenuto = emesso.report.contenuto;
    }

    const testi: TestoSezioneSintesi[] = contenuto.sezioni.flatMap((s) =>
      s.tipo === 'testo' && s.testo.trim().length > 0
        ? [{ id: s.id, titolo: s.titolo, testo: s.testo }]
        : []
    );

    const numeri: string[] = [];
    const lettura = await leggiVerificaAzienda(nomeSchema, aziendaId).catch(() => null);
    if (lettura) {
      const f = lettura.fotografia;
      numeri.push(
        lettura.debito
          ? `Credito vantato dell’ente: ${euro(lettura.debito.totale)} (fonte: ${lettura.debito.fonte}).`
          : 'Credito dell’ente non ancora certificato.'
      );
      numeri.push(`Capacita di risposta: ${f.capacita.dettaglio}`);
      const fuoriConti =
        f.importiPercentuali.find((r) => r.codice === 'LIQUIDAZIONE')?.escluso ?? 0;
      for (const s of f.scenari) {
        numeri.push(
          s.calcolabile && s.recupero !== null
            ? `${s.nome}: recupero ${euro(s.recupero)}, perdita sul credito intero ${euro(s.perdita)}${
                fuoriConti > 0 && s.codice !== 'ACCORDO'
                  ? ` (fuori dal calcolo ${euro(fuoriConti)} di quote non classificate)`
                  : ''
              }.`
            : `${s.nome}: non calcolabile${s.motivo ? ` (${s.motivo})` : ''}. ${s.dettaglio}`
        );
      }
      const ultima = f.anni.length > 0 ? f.anni[f.anni.length - 1] : null;
      if (ultima) {
        numeri.push(
          `Annualità ${ultima.anno}${ultima.tipo === 'CALCOLATO' ? ' (calcolata)' : ''}: patrimonio netto ${euro(ultima.dati.patrimonioNetto)}, disponibilita liquide ${euro(ultima.dati.disponibilitaLiquide)}, risultato d’esercizio ${euro(ultima.dati.utileEsercizio)}.`
        );
      }
      for (const a of f.avvertenze) numeri.push(a);
    }

    let rigaChecklist: string | null = null;
    let datiChecklist: DatiChecklistSintesi | null = null;
    const checklistRis = await ottieniChecklistProdottiAction(nomeSchema, aziendaId).catch(
      () => null
    );
    if (checklistRis?.success) {
      const { stato } = checklistRis;
      const s = stato.sintesi;
      if (stato.voci.length === 0) {
        rigaChecklist = 'Nessun prodotto in check list.';
        numeri.push(`Check list dei prodotti: ${rigaChecklist}`);
      } else {
        const direttrici = riepilogoDirettriciProdotto(stato.prodotti, stato.voci, stato.risposte);
        const critica =
          [...direttrici]
            .filter((d) => d.percentualeNegative !== null && d.negative > 0)
            .sort((a, b) => (b.percentualeNegative ?? 0) - (a.percentualeNegative ?? 0))[0] ?? null;
        const dati: DatiChecklistSintesi = {
          etichetta: s.etichetta,
          risposte: s.risposte,
          totale: s.totale,
          positive: s.positive,
          negative: s.negative,
          mancanti: s.mancanti,
          percentualeNegative: s.percentualeNegative,
          direttriceCritica: critica
            ? {
                titolo: critica.titolo,
                negative: critica.negative,
                chiuse: critica.positive + critica.negative,
                percentualeNegative: critica.percentualeNegative,
              }
            : null,
        };
        datiChecklist = dati;
        rigaChecklist = rigaChecklistGarantita(dati);
        numeri.push(`Check list dei prodotti: ${rigaChecklist}`);
        for (const d of direttrici) {
          numeri.push(
            `Direttrice ${d.titolo}: ${d.prodotti} prodotti in check list (${d.percentualeProdotti}% del totale); ${d.risposte}/${d.voci} risposte; ${d.positive} lette come positive e ${d.negative} lette come negative${
              d.percentualeNegative !== null ? ` (${d.percentualeNegative}% negative)` : ''
            }.`
          );
        }
        const questionario = questionarioPerDirettrici(stato.voci, stato.risposte);
        for (const sez of questionario) {
          for (const q of sez.domande) {
            if (q.risposta === 'senza risposta') continue;
            const testo = q.risposta.length > 240 ? `${q.risposta.slice(0, 237)}…` : q.risposta;
            numeri.push(
              `Risposta ${sez.titolo} — ${q.domanda}: ${testo}${
                q.lettura
                  ? ` (letta come ${q.lettura === 'NEGATIVA' ? 'negativa' : 'positiva'})`
                  : ''
              }.`
            );
          }
        }
      }
    }

    const fallbackRighe: string[] = [];
    if (lettura?.debito) {
      fallbackRighe.push(
        `ESITO — Credito vantato: ${euro(lettura.debito.totale)} (${lettura.debito.fonte}).`
      );
    }
    if (lettura) {
      const f = lettura.fotografia;
      const ultima = f.anni.length > 0 ? f.anni[f.anni.length - 1] : null;
      if (ultima) {
        fallbackRighe.push(
          `NUMERI — Annualità ${ultima.anno}${ultima.tipo === 'CALCOLATO' ? ' (calcolata)' : ''}: patrimonio netto ${euro(ultima.dati.patrimonioNetto)}, disponibilità liquide ${euro(ultima.dati.disponibilitaLiquide)}, risultato d’esercizio ${euro(ultima.dati.utileEsercizio)}.`
        );
      }
    }
    if (rigaChecklist) fallbackRighe.push(`CHECK LIST — ${rigaChecklist}`);
    if (lettura) {
      const f = lettura.fotografia;
      const fuoriConti =
        f.importiPercentuali.find((r) => r.codice === 'LIQUIDAZIONE')?.escluso ?? 0;
      for (const s of f.scenari) {
        const nome = s.nome.toLowerCase();
        if (!nome.includes('liquidazione') && !nome.includes('cram')) continue;
        fallbackRighe.push(
          s.calcolabile
            ? `SCENARI — ${s.nome}: recupero ${euro(s.recupero)}, perdita sul credito intero ${euro(s.perdita)}${
                fuoriConti > 0
                  ? ` (fuori dal calcolo ${euro(fuoriConti)} di quote non classificate)`
                  : ''
              }.`
            : `SCENARI — ${s.nome}: non calcolabile con i parametri attuali.`
        );
      }
      if (f.avvertenze.length > 0) fallbackRighe.push(`COSA MANCA — ${f.avvertenze.join(' ')}`);
    }
    const fallback = fallbackRighe.join(String.fromCharCode(10));
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic) {
      return fallback
        ? {
            success: true,
            conclusione: fallback,
            origine: 'DETERMINISTICA',
            avviso: messaggioChiaveAiMancante(),
          }
        : { success: false, error: messaggioChiaveAiMancante() };
    }

    const risposta = await anthropic.messages.create({
      model: 'claude-sonnet-5',
      max_tokens: 1200,
      thinking: { type: 'disabled' },
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: componiPromptSintesi({
                ragioneSociale: contenuto.ragioneSociale,
                testi,
                numeri,
              }),
            },
          ],
        },
      ],
    });
    const grezzo = risposta.content
      .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n');
    const conclusione = assicuraRigaChecklist(pulisciSintesi(grezzo), datiChecklist);
    if (conclusione && !conclusioneAmmessa(conclusione)) {
      return fallback
        ? {
            success: true,
            conclusione: fallback,
            origine: 'DETERMINISTICA',
            avviso:
              'La sintesi AI usava formule non ammesse nel documento per l’ente: resta il testo del report.',
          }
        : { success: false, error: 'La sintesi AI usava formule non ammesse. Riprova.' };
    }
    if (!conclusione) {
      return fallback
        ? {
            success: true,
            conclusione: fallback,
            origine: 'DETERMINISTICA',
            avviso: 'La sintesi AI non ha restituito testo: resta il modello fisso.',
          }
        : { success: false, error: 'La sintesi AI non ha restituito testo. Riprova.' };
    }
    return { success: true, conclusione, origine: 'AI' };
  } catch (error: unknown) {
    console.error('[generaConclusioniReportAction] Errore:', error);
    return {
      success: false,
      error:
        erroreServizioEsterno(error, 'AI') ??
        `Conclusioni non generate: ${(error as Error).message || error}`,
    };
  }
}
