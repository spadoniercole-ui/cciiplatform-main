'use server';

// Azzeramento completo del database — stessa identica logica già scritta
// e verificata in reset_database.sql (schemi tenant_* eliminati, tabelle
// globali svuotate), qui richiamabile da un pulsante invece che da un
// client psql esterno. Pensata per un solo uso: subito dopo aver
// "battezzato" la versione definitiva stabile, prima di consegnare
// l'ambiente pulito. IRREVERSIBILE — la conferma forte sta
// nell'interfaccia (va scritta una frase esatta), non qui: questa
// funzione esegue senza ulteriori domande una volta chiamata.
//
// DALLA 0.257.6 LE TABELLE NON SONO PIÙ UN ELENCO. La lista scritta a mano si
// era fermata alle tabelle di allora: `uso_ai`, `tentativi_accesso`, le due
// tabelle MFA, `impostazioni_segreti`, `ripristini_registro`,
// `ripristino_blocco` e `backup_frammenti` erano nate dopo, e un azzeramento
// per «consegnare un ambiente pulito» le lasciava intatte. Fra queste
// `backup_frammenti` contiene frammenti di backup completi, cioè hash delle
// password, segreti TOTP e sessioni. Adesso le tabelle si leggono dal catalogo
// (`src/lib/backup/azzeramento.ts`): si svuota tutto ciò che in `public` c'è,
// e una tabella aggiunta domani non richiede di ricordarsi questa action.

import { pool } from '@/lib/db';
import { seedXbrlTagMappings } from '@/db/seedXbrlTagMappings';
import { dimenticaTabelleGarantite } from '@/db/provision';
import { richiediSuperadmin } from '@/lib/autorizzazione';
import { azzeraSpaziETabelle } from '@/lib/backup/azzeramento';

export interface RisultatoAzzeramento {
  success: boolean;
  schemiEliminati?: number;
  tabelleSvuotate?: number;
  error?: string;
}

export async function azzeraDatabaseCompletoAction(): Promise<RisultatoAzzeramento> {
  try {
    await richiediSuperadmin();
    const esito = await azzeraSpaziETabelle(pool);
    // Il DDL idempotente è già stato eseguito in questo processo: senza
    // dimenticarlo, i nuovi schemi con lo stesso nome non lo riceverebbero
    // più (le tabelle non verrebbero create).
    dimenticaTabelleGarantite();

    // Le mappature XBRL sono l'unica tabella globale che deve ripopolarsi da
    // sola: senza, gli indici non trovano i tag e ogni bilancio risulta non
    // classificabile. Fa parte della stessa operazione, non è un passo manuale.
    await seedXbrlTagMappings();

    return {
      success: true,
      schemiEliminati: esito.schemi.length,
      tabelleSvuotate: esito.tabelle.length,
    };
  } catch (error: any) {
    console.error('[azzeraDatabaseCompletoAction] Errore:', error);
    return {
      success: false,
      error: `Impossibile azzerare il database: ${error.message || error}`,
    };
  }
}
