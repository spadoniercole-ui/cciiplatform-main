import { describe, expect, it } from 'vitest';
import { CATALOGO } from './catalogo';
import { componiStato, testoRichiestaDocumenti, validaVoce, type RigaChecklist } from './stato';

const obbligatorie = CATALOGO.filter((v) => v.obbligatoria).length;

describe('lo stato della checklist documentale', () => {
  it('senza righe salvate tutte le voci sono mancanti', () => {
    const esito = componiStato([]);
    expect(esito.sezioni).toHaveLength(7);
    expect(esito.attese).toBe(29);
    expect(esito.ricevute).toBe(0);
    expect(esito.percentuale).toBe(0);
    expect(esito.mancantiObbligatorie).toHaveLength(obbligatorie);
    expect(esito.completa).toBe(false);
  });

  it('una voce ricevuta alza la percentuale, una mancante la lascia dov’è', () => {
    const righe: RigaChecklist[] = [
      { codice: 'ANA_VISURA', stato: 'RICEVUTO', note: null, documentoId: null },
      { codice: 'CONT_ULTIMO_BILANCIO', stato: 'MANCANTE', note: null, documentoId: null },
    ];
    const esito = componiStato(righe);
    expect(esito.ricevute).toBe(2 - 1);
    expect(esito.percentuale).toBe(Math.round((1 / 29) * 100));
    expect(esito.mancantiObbligatorie.map((v) => v.codice)).not.toContain('ANA_VISURA');
  });

  it('una voce non pertinente resta visibile con il motivo e non conta fra le attese', () => {
    const esito = componiStato([
      {
        codice: 'CON_CAUSE',
        stato: 'NON_PERTINENTE',
        note: 'Nessuna causa in corso',
        documentoId: null,
      },
    ]);
    const voce = esito.sezioni.flatMap((s) => s.voci).find((v) => v.codice === 'CON_CAUSE');
    expect(voce?.stato).toBe('NON_PERTINENTE');
    expect(voce?.note).toBe('Nessuna causa in corso');
    expect(esito.attese).toBe(28);
    expect(esito.nonPertinenti).toBe(1);
    expect(esito.mancantiObbligatorie.map((v) => v.codice)).not.toContain('CON_CAUSE');
  });

  it('le righe di un codice che il catalogo non ha più si ignorano', () => {
    const esito = componiStato([
      { codice: 'NON_ESISTE', stato: 'RICEVUTO', note: null, documentoId: null },
      {
        codice: 'ANA_VISURA',
        stato: 'ALTRO' as unknown as RigaChecklist['stato'],
        note: null,
        documentoId: null,
      },
    ]);
    expect(esito.ricevute).toBe(0);
    expect(esito.attese).toBe(29);
  });

  it('«non pertinente» senza motivo non si salva', () => {
    expect(validaVoce({ codice: 'CON_CAUSE', stato: 'NON_PERTINENTE', note: '' }).valida).toBe(
      false
    );
    expect(
      validaVoce({ codice: 'CON_CAUSE', stato: 'NON_PERTINENTE', note: 'Nessuna causa' }).valida
    ).toBe(true);
    expect(validaVoce({ codice: 'CON_CAUSE', stato: 'RICEVUTO', note: '' }).valida).toBe(true);
    expect(validaVoce({ codice: 'ALTRO', stato: 'RICEVUTO' }).valida).toBe(false);
  });

  it('la richiesta elenca solo gli obbligatori mancanti, divisi per sezione', () => {
    const esito = componiStato([
      { codice: 'ANA_VISURA', stato: 'RICEVUTO', note: null, documentoId: null },
    ]);
    const testo = testoRichiestaDocumenti({
      ragioneSociale: 'Tessitura Lario S.p.A.',
      esito,
      data: '2026-12-09',
    });
    expect(testo).toContain('documenti da consegnare — Tessitura Lario S.p.A.');
    expect(testo).toContain('ANAGRAFICA E SOCI');
    expect(testo).not.toContain('1. Visura camerale aggiornata');
    expect(testo).toContain('1. Atto costitutivo e statuto vigente');
    expect(testo).toContain('Serve a:');
    expect(testo).not.toContain('Libro cespiti');
    expect(testo).toContain('non contiene valutazioni giuridiche');
  });

  it('senza obbligatori mancanti il testo lo dice', () => {
    const righe: RigaChecklist[] = CATALOGO.filter((v) => v.obbligatoria).map((v) => ({
      codice: v.codice,
      stato: 'RICEVUTO',
      note: null,
      documentoId: null,
    }));
    const esito = componiStato(righe);
    expect(esito.completa).toBe(true);
    expect(
      testoRichiestaDocumenti({ ragioneSociale: 'Azienda', esito }).includes(
        'Non risultano documenti obbligatori mancanti'
      )
    ).toBe(true);
  });
});
