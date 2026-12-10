import { describe, expect, it } from 'vitest';
import {
  dataDaTesto,
  esitoValido,
  normalizzaPropostaEsito,
  proponiEsito,
  promptEsitoProvvedimento,
} from './lettura';

describe('lettura dell esito nel decreto', () => {
  it('riconosce un provvedimento che omologa, con il passo che lo dice', () => {
    const proposta = proponiEsito([
      {
        documento: 'Decreto 12 marzo 2025',
        testo:
          'Il Tribunale di Milano, visto il ricorso depositato, omologa l’accordo di composizione della crisi presentato dal debitore. Nulla sulle spese.',
      },
    ]);
    expect(proposta).not.toBeNull();
    expect(proposta!.esito).toBe('OMOLOGATA');
    expect(proposta!.passo).toContain('omologa');
    expect(proposta!.tribunale).toBe('Tribunale di Milano');
    expect(proposta!.dataProvvedimento).toBe('2025-03-12');
    expect(proposta!.documento).toBe('Decreto 12 marzo 2025');
  });

  it('«omologa il piano e rigetta le opposizioni» resta un omologa', () => {
    const proposta = proponiEsito([
      {
        documento: 'Decreto',
        testo:
          'Il tribunale omologa il piano del consumatore e rigetta le opposizioni dei creditori.',
      },
    ]);
    expect(proposta?.esito).toBe('OMOLOGATA');
  });

  it('riconosce il rigetto del ricorso, non del piano', () => {
    const proposta = proponiEsito([
      {
        documento: 'Decreto',
        testo:
          'Il Tribunale di Torino rigetta il ricorso per l’omologazione dell’accordo presentato dal debitore.',
      },
    ]);
    expect(proposta?.esito).toBe('RIGETTATA');
  });

  it('una procedura pendente è in corso, non omologata', () => {
    const proposta = proponiEsito([
      {
        documento: 'Provvedimento',
        testo: 'La procedura è in corso e il giudice delegato ha fissato la prossima udienza.',
      },
    ]);
    expect(proposta?.esito).toBe('IN_CORSO');
  });

  it('senza una frase che afferma l’esito non propone nulla', () => {
    expect(
      proponiEsito([
        {
          documento: 'Decreto',
          testo:
            'Crediti ammessi: € 29.664 privilegiati, € 12.000 chirografari. Spese di procedura 8%.',
        },
      ])
    ).toBeNull();
    expect(proponiEsito([])).toBeNull();
    expect(proponiEsito([{ documento: 'Decreto', testo: '' }])).toBeNull();
  });

  it('la data si legge all’italiana e in formato ISO, e una data impossibile resta nulla', () => {
    expect(dataDaTesto('sentenza del 3 febbraio 2024')).toBe('2024-02-03');
    expect(dataDaTesto('depositato il 2024-02-03')).toBe('2024-02-03');
    expect(dataDaTesto('il 31 febbraio 2024')).toBeNull();
    expect(dataDaTesto('nessuna data')).toBeNull();
  });

  it('valida i quattro esiti e rifiuta gli altri', () => {
    expect(esitoValido('OMOLOGATA')).toBe(true);
    expect(esitoValido('ALTRO')).toBe(true);
    expect(esitoValido('omologata')).toBe(false);
    expect(esitoValido(null)).toBe(false);
  });
});

describe('normalizzazione della proposta di esito', () => {
  it('accetta la proposta con il passo', () => {
    const proposta = normalizzaPropostaEsito({
      esito: 'OMOLOGATA',
      dataProvvedimento: '12 marzo 2025',
      tribunale: '  Tribunale di Milano ',
      documento: 'Decreto',
      passo: '  Il tribunale   omologa l’accordo. ',
    });
    expect(proposta).toMatchObject({
      esito: 'OMOLOGATA',
      dataProvvedimento: '2025-03-12',
      tribunale: 'Tribunale di Milano',
      passo: 'Il tribunale omologa l’accordo.',
    });
  });

  it('senza passo, o con un esito che non esiste, non c’è proposta', () => {
    expect(normalizzaPropostaEsito({ esito: 'OMOLOGATA' })).toBeNull();
    expect(normalizzaPropostaEsito({ esito: 'OMOLOGATA', passo: 'omologa' })).toBeNull();
    expect(
      normalizzaPropostaEsito({ esito: 'FAVOREVOLE', passo: 'Il tribunale omologa l’accordo.' })
    ).toBeNull();
    expect(normalizzaPropostaEsito(null)).toBeNull();
  });
});

describe('prompt della lettura dell esito', () => {
  it('chiede il passo e vieta di dedurre l’esito', () => {
    const prompt = promptEsitoProvvedimento();
    expect(prompt).toContain('"passo"');
    expect(prompt).toContain('Non dedurre');
    expect(prompt).toContain('RIGETTATA');
  });
});
