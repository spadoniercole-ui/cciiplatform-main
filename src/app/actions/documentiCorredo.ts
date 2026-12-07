'use server';

// Documenti di corredo alla proposta — solo percorso Redigente. Bozze
// scritte per intero dall'AI (come la Relazione), poi liberamente
// modificabili a mano dal professionista che le firma. Nessun dato
// inventato: il modello riceve il quadro già raccolto (Brogliaccio,
// proposta, confronto liquidatorio, test pratico) e per ogni
// informazione mancante deve lasciare un segnaposto tra parentesi
// quadre, non riempirlo a caso.

import { richiediAccessoScenario } from '@/lib/autorizzazione';
import { perimetroPerPrompt } from '@/lib/revisore/perimetro';
import { correggiConRevisore, notaCorrezione } from '@/lib/revisore/correzioneServer';
import { istruzioniLessicoPerPrompt } from '@/lib/lessico/lessico';
import Anthropic from '@anthropic-ai/sdk';
import { clientAi } from '@/lib/ai/cliente';
import { erroreServizioEsterno, messaggioChiaveAiMancante } from '@/lib/serviziEsterni';
import { pool } from '@/lib/db';
import { assicuraTabellaDocumentiCorredo } from '@/db/provision';
import { ottieniScenarioPerId } from '@/app/actions/scenari';
import { ottieniAziendaPerId } from '@/app/actions/aziende';
import { verificaRicevibilitaProposta } from '@/app/actions/propostaScenario';
import { ottieniBrogliaccio } from '@/app/actions/brogliaccio';
import { generaBrogliaccioRedigenteAction } from '@/app/actions/brogliaccioRedigente';
import { ottieniConfrontoLiquidatorio } from '@/app/actions/confrontoLiquidatorio';
import { ottieniTestPraticoAzienda } from '@/app/actions/testPraticoAzienda';
import { DOCUMENTI_CORREDO, type TipoDocumentoCorredo } from '@/lib/documentiCorredo/costanti';
// I testi dei prompt stanno in un modulo puro: qui si importano soltanto (un
// file 'use server' può esportare solo funzioni async, quindi non si
// potrebbero leggere da un test).
import { PROMPT_PER_TIPO } from '@/lib/documentiCorredo/prompt';

// timeout esplicito + maxRetries: 1 (non il default 2): evita che un retry
// lento sfori il limite della funzione serverless e la faccia uccidere da
// Vercel (spinner infinito lato browser).
const OPZIONI_AI = { timeout: 150 * 1000, maxRetries: 1 } as const;

function validaSchema(nomeSchema: string): boolean {
  return /^[a-z0-9_]+$/.test(nomeSchema);
}

function tipoValido(tipo: string): tipo is TipoDocumentoCorredo {
  return DOCUMENTI_CORREDO.some((d) => d.tipo === tipo);
}

export interface DocumentoCorredo {
  tipo: TipoDocumentoCorredo;
  testo: string | null;
  generatoIl: string | null;
  aggiornatoIl: string | null;
}

export interface RisultatoDocumentiCorredo {
  success: boolean;
  documenti: DocumentoCorredo[];
  error?: string;
}

export async function ottieniDocumentiCorredo(
  nomeSchema: string,
  scenarioId: number
): Promise<RisultatoDocumentiCorredo> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId);
    if (!validaSchema(nomeSchema)) {
      return { success: false, documenti: [], error: 'Nome schema non valido.' };
    }
    await assicuraTabellaDocumentiCorredo(nomeSchema);
    const r = await pool.query(
      `SELECT tipo, testo, generato_il, aggiornato_il
       FROM "${nomeSchema}".documenti_corredo WHERE scenario_id = $1`,
      [scenarioId]
    );
    const perTipo = new Map(r.rows.map((row) => [row.tipo, row]));
    const documenti: DocumentoCorredo[] = DOCUMENTI_CORREDO.map((meta) => {
      const row = perTipo.get(meta.tipo);
      return {
        tipo: meta.tipo,
        testo: row?.testo ?? null,
        generatoIl: row?.generato_il ? row.generato_il.toString() : null,
        aggiornatoIl: row?.aggiornato_il ? row.aggiornato_il.toString() : null,
      };
    });
    return { success: true, documenti };
  } catch (error: any) {
    console.error('[ottieniDocumentiCorredo] Errore:', error);
    return {
      success: false,
      documenti: [],
      error: `Impossibile caricare i documenti: ${error.message || error}`,
    };
  }
}

/** Salvataggio manuale — il professionista ha ritoccato la bozza. Non
 * tocca generato_il (resta la data della generazione AI), aggiorna solo
 * aggiornato_il: così l'interfaccia può dire "modificato dopo la
 * generazione". */
export async function salvaDocumentoCorredoAction(
  nomeSchema: string,
  scenarioId: number,
  tipo: string,
  testo: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: ['report'],
      livello: 'SCRITTURA',
    });
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    if (!tipoValido(tipo)) return { success: false, error: 'Tipo di documento non valido.' };
    await assicuraTabellaDocumentiCorredo(nomeSchema);
    await pool.query(
      `INSERT INTO "${nomeSchema}".documenti_corredo (scenario_id, tipo, testo, aggiornato_il)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (scenario_id, tipo) DO UPDATE SET testo = $3, aggiornato_il = now()`,
      [scenarioId, tipo, testo]
    );
    return { success: true };
  } catch (error: any) {
    console.error('[salvaDocumentoCorredoAction] Errore:', error);
    return { success: false, error: `Impossibile salvare: ${error.message || error}` };
  }
}

export interface RisultatoGeneraDocumentoCorredo {
  success: boolean;
  testo?: string;
  troncata?: boolean;
  error?: string;
}

export async function generaDocumentoCorredoAction(
  nomeSchema: string,
  scenarioId: number,
  tipo: string
): Promise<RisultatoGeneraDocumentoCorredo> {
  try {
    await richiediAccessoScenario(nomeSchema, scenarioId, {
      modulo: ['report'],
      livello: 'SCRITTURA',
    });
    const anthropic: Anthropic | null = await clientAi(OPZIONI_AI);
    if (!anthropic) {
      return { success: false, error: messaggioChiaveAiMancante() };
    }
    if (!validaSchema(nomeSchema)) return { success: false, error: 'Nome schema non valido.' };
    if (!tipoValido(tipo)) return { success: false, error: 'Tipo di documento non valido.' };

    const scenarioRis = await ottieniScenarioPerId(nomeSchema, scenarioId);
    if (!scenarioRis.success || !scenarioRis.scenario) {
      return { success: false, error: scenarioRis.error || 'Scenario non trovato.' };
    }
    // I documenti di corredo sono un istituto del percorso Redigente:
    // per una proposta ricevuta (Ricevente) non si redige nulla, si
    // valuta soltanto.
    if (scenarioRis.scenario.tipoProposta === 'RICEVUTA') {
      return {
        success: false,
        error:
          'I documenti di corredo si redigono solo nel percorso Redigente, non per le proposte ricevute.',
      };
    }
    const aziendaId = scenarioRis.scenario.aziendaId;

    await assicuraTabellaDocumentiCorredo(nomeSchema);

    // Sintesi dello scenario (ex Brogliaccio): la compone la piattaforma ora,
    // aggiornata, senza un passo dell'utente; prepara anche il confronto
    // liquidatorio se manca. Se non riesce si usa l'ultima salvata.
    const sintesiFresca = await generaBrogliaccioRedigenteAction(nomeSchema, scenarioId);
    const [aziendaRis, esitoRis, brogliaccioRis, confrontoRis, testPraticoRis] = await Promise.all([
      ottieniAziendaPerId(nomeSchema, aziendaId),
      verificaRicevibilitaProposta(nomeSchema, scenarioId, 'NON_ENTE'),
      sintesiFresca.success ? sintesiFresca : ottieniBrogliaccio(nomeSchema, scenarioId),
      ottieniConfrontoLiquidatorio(nomeSchema, scenarioId),
      ottieniTestPraticoAzienda(nomeSchema, aziendaId),
    ]);

    const blocchi: string[] = [];
    blocchi.push(
      `AZIENDA: ${aziendaRis.success && aziendaRis.azienda ? `${aziendaRis.azienda.ragioneSociale}${aziendaRis.azienda.codiceAteco ? `, ATECO ${aziendaRis.azienda.codiceAteco}` : ''}` : 'anagrafica non disponibile'}.`
    );
    blocchi.push(`SCENARIO: ${scenarioRis.scenario.nome}.`);

    if (esitoRis.success && esitoRis.esito && esitoRis.esito.righe.length > 0) {
      blocchi.push(
        `PROPOSTA AI CREDITORI (per categoria):\n${esitoRis.esito.righe
          .map(
            (r) =>
              `- ${r.categoriaCreditore}: dovuto € ${r.importoDovuto.toLocaleString('it-IT')}, offerta ${r.percentualeOfferta}%, modalità ${r.modalita === 'UNICA_SOLUZIONE' ? 'unica soluzione' : 'rateale'}${r.numeroRate ? ` (${r.numeroRate} rate)` : ''}`
          )
          .join('\n')}`
      );
    } else {
      blocchi.push(
        'PROPOSTA AI CREDITORI: nessuna riga ancora inserita — descrivi la proposta in termini generali e lascia segnaposto per gli importi.'
      );
    }

    if (testPraticoRis.success && testPraticoRis.stato.compilato) {
      const tp = testPraticoRis.stato.risultato;
      blocchi.push(
        `TEST PRATICO (Sezione I): fascia "${tp.etichetta}", rapporto A/B ${tp.rapporto === null ? 'non applicabile (disequilibrio a regime)' : tp.rapporto.toFixed(2).replace('.', ',')} (debito da ristrutturare € ${Math.round(tp.totaleA).toLocaleString('it-IT')}, flussi annui a regime € ${Math.round(tp.totaleB).toLocaleString('it-IT')}).`
      );
    } else {
      blocchi.push('TEST PRATICO (Sezione I): non ancora compilato.');
    }

    if (brogliaccioRis.success && brogliaccioRis.stato.livello1Testo) {
      blocchi.push(`SINTESI DELLO SCENARIO:\n${brogliaccioRis.stato.livello1Testo}`);
    } else {
      blocchi.push('SINTESI DELLO SCENARIO: non disponibile.');
    }

    if (confrontoRis.success && confrontoRis.testo) {
      blocchi.push(`CONFRONTO CON LO SCENARIO LIQUIDATORIO:\n${confrontoRis.testo}`);
    } else {
      blocchi.push(
        'CONFRONTO CON LO SCENARIO LIQUIDATORIO: non ancora disponibile — non citarne cifre precise, eventualmente richiamalo come da completare.'
      );
    }

    const userPrompt = `Quadro raccolto per questo scenario — usa SOLO questi dati, non aggiungerne di inventati:\n\n${blocchi.join('\n\n')}\n\nRedigi ora il documento richiesto.`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-5',
      max_tokens: 5000,
      thinking: { type: 'disabled' },
      system: PROMPT_PER_TIPO[tipo] + perimetroPerPrompt('CORREDO') + istruzioniLessicoPerPrompt(),
      messages: [{ role: 'user', content: userPrompt }],
    });

    const bloccoTesto = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text');
    if (!bloccoTesto?.text) {
      return { success: false, error: 'Nessun testo restituito dal modello AI.' };
    }

    // Passata correttiva del revisore: i rilievi bloccanti tornano al modello
    // per una riscrittura mirata; cio' che resta viene riportato nel PDF.
    const esitoCorr = await correggiConRevisore(anthropic, bloccoTesto.text, 'DOCUMENTO_CORREDO');
    const testoFinale = notaCorrezione(esitoCorr) + esitoCorr.testo;

    await pool.query(
      `INSERT INTO "${nomeSchema}".documenti_corredo (scenario_id, tipo, testo, generato_il, aggiornato_il)
       VALUES ($1, $2, $3, now(), now())
       ON CONFLICT (scenario_id, tipo)
       DO UPDATE SET testo = $3, generato_il = now(), aggiornato_il = now()`,
      [scenarioId, tipo, testoFinale]
    );

    return {
      success: true,
      testo: testoFinale,
      troncata: response.stop_reason === 'max_tokens',
    };
  } catch (error: any) {
    console.error('[generaDocumentoCorredoAction] Errore:', error);
    return {
      success: false,
      error:
        erroreServizioEsterno(error, 'AI') ??
        `Errore durante la generazione del documento: ${error.message || error}`,
    };
  }
}
