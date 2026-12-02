// src/lib/migrazioni/debitiEnteLegacy.ts
//
// Quando rinominare `debiti_ente` in `debiti_ente_per_scenario_legacy`.
//
// Sembra una condizione da due righe, ed è il punto in cui questo progetto si
// è già fatto male due volte: vale la pena averla isolata e coperta.
//
// STORIA, perché la regola si capisca.
// La Situazione Debitoria era per SCENARIO; è stata spostata su AZIENDA, e la
// migrazione rinominava la vecchia tabella come archivio. Dalla 0.109.58 è
// tornata nello scenario, e `debiti_ente` ha di nuovo una colonna
// `scenario_id`.
//
// PRIMO GUAIO (0.109.62). La presenza di `scenario_id` era il SEGNALE che
// faceva scattare la migrazione. Rimettendo la colonna, su ogni database già
// migrato la vecchia migrazione ripartiva e tentava di rinominare in una
// tabella che esiste già, fallendo con
//   relation "debiti_ente_per_scenario_legacy" already exists
// L'errore faceva cadere OGNI operazione che passa da lì — fra cui il calcolo
// dell'indicatore di attenzione, che restava "non calcolabile" senza dire il
// perché. La prima guardia aggiunta è stata: la tabella legacy è la prova che
// la migrazione è già avvenuta.
//
// SECONDO GUAIO (0.257.7). Quella guardia non bastava, perché `scenario_id`
// non è un segnale della tabella VECCHIA: è una colonna della tabella di oggi,
// che il provisioning stesso aggiunge. Su uno schema appena creato, la seconda
// chiamata — il seed demo ne fa una — vedeva una tabella nuova, con
// `scenario_id` e senza archivio, e la scambiava per quella vecchia.
// Rinominava la tabella appena creata e poi la ricreazione veniva saltata
// (DDL già eseguito in quel processo): l'avvio da zero si fermava con
//   relation "tenant_…".debiti_ente does not exist
//
// LA REGOLA CORRETTA. La forma della tabella, non una sua colonna a caso: la
// tabella vecchia ha `scenario_id` e NON ha `azienda_id` (l'azienda si
// ricavava dallo scenario). Quella di oggi `azienda_id` ce l'ha sempre, fin
// dal primo CREATE. Quindi il segnale è l'assenza di `azienda_id`, e resta la
// guardia sull'archivio già presente.

export interface FormaTabellaDebitiEnte {
  /** `debiti_ente` ha una colonna scenario_id? */
  haScenarioId: boolean;
  /** `debiti_ente` ha una colonna azienda_id? La tabella di oggi ce l'ha sempre. */
  haAziendaId: boolean;
  /** La tabella legacy esiste già? */
  legacyEsiste: boolean;
}

export function deveRinominareInLegacy({
  haScenarioId,
  haAziendaId,
  legacyEsiste,
}: FormaTabellaDebitiEnte): boolean {
  return haScenarioId && !haAziendaId && !legacyEsiste;
}
