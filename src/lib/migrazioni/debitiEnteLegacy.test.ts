import { describe, it, expect } from 'vitest';
import { deveRinominareInLegacy } from './debitiEnteLegacy';

describe('migrazione debiti_ente -> legacy', () => {
  it('database MAI migrato: si rinomina', () => {
    // Vecchia tabella per scenario, senza azienda_id, nessun archivio: è il
    // caso per cui la migrazione è stata scritta.
    expect(
      deveRinominareInLegacy({ haScenarioId: true, haAziendaId: false, legacyEsiste: false })
    ).toBe(true);
  });

  it('database GIÀ migrato: NON si rinomina, anche se scenario_id è tornato', () => {
    // È il difetto della 0.109.62. Dalla 0.109.58 `scenario_id` esiste di
    // nuovo, perché la Situazione Debitoria è tornata nello scenario: la sua
    // presenza non è più il segnale che la migrazione serva. La tabella
    // legacy è la prova che è già avvenuta.
    expect(
      deveRinominareInLegacy({ haScenarioId: true, haAziendaId: true, legacyEsiste: true })
    ).toBe(false);
  });

  it('spazio appena creato: scenario_id c’è, azienda_id anche, quindi NON si rinomina', () => {
    // È il difetto della 0.257.7, quello visto dalla prova da zero. La tabella
    // è stata creata da questo stesso provisioning e ha già `scenario_id`:
    // rinominarla la faceva sparire sotto al seed demo.
    expect(
      deveRinominareInLegacy({ haScenarioId: true, haAziendaId: true, legacyEsiste: false })
    ).toBe(false);
  });

  it('nessuna colonna scenario_id: niente da migrare', () => {
    expect(
      deveRinominareInLegacy({ haScenarioId: false, haAziendaId: false, legacyEsiste: false })
    ).toBe(false);
    expect(
      deveRinominareInLegacy({ haScenarioId: false, haAziendaId: true, legacyEsiste: true })
    ).toBe(false);
  });

  it('la migrazione è idempotente: rieseguirla non fa nulla', () => {
    // Prima esecuzione: rinomina. Da allora la legacy esiste e `debiti_ente`
    // è quella nuova, con azienda_id: qualunque riesecuzione è un no-op — che
    // è ciò che ci si aspetta da un provisioning chiamato a ogni richiesta.
    const prima = deveRinominareInLegacy({
      haScenarioId: true,
      haAziendaId: false,
      legacyEsiste: false,
    });
    const dopo = deveRinominareInLegacy({
      haScenarioId: true,
      haAziendaId: true,
      legacyEsiste: prima,
    });
    expect(prima).toBe(true);
    expect(dopo).toBe(false);
  });
});
