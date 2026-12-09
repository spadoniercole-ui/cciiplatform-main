import { describe, expect, it } from 'vitest';
import { ErroreModello } from './modello';
import {
  leggiModelloDaTesto,
  modelloPredefinito,
  tipoModelloValido,
  validaModelloDocumento,
  variabiliSenzaValore,
  type ModelloDocumentoSpazio,
} from './modelliSpazio';

const modello = (blocchi: unknown[]) => ({ titolo: 'Asseverazione', blocchi });

function spazio(id: number, tipo: ModelloDocumentoSpazio['tipo'], predefinito: boolean) {
  return {
    id,
    tipo,
    nome: `Modello ${id}`,
    contenuto: { titolo: 'T', blocchi: [{ tipo: 'paragrafo' as const, testo: 'x' }] },
    predefinito,
    aggiornatoIl: null,
  };
}

describe('validazione del modello dello spazio', () => {
  it('accetta un modello con i blocchi previsti', () => {
    const valido = validaModelloDocumento(
      modello([
        { tipo: 'titolo', testo: 'Asseverazione' },
        { tipo: 'paragrafo', testo: 'Il sottoscritto {{esperto}}.', allineamento: 'destra' },
        { tipo: 'elenco', voci: ['uno', 'due'] },
        { tipo: 'tabella', intestazioni: ['A', 'B'], righe: [['1', '2']], nota: 'fonte' },
        { tipo: 'salto' },
      ])
    );
    expect(valido.titolo).toBe('Asseverazione');
    expect(valido.blocchi).toHaveLength(5);
  });

  it('tiene solo i campi previsti', () => {
    const valido = validaModelloDocumento({
      titolo: 'T',
      colore: 'rosso',
      blocchi: [{ tipo: 'paragrafo', testo: 'x', css: 'y' }],
    });
    expect(Object.keys(valido)).toEqual(['titolo', 'blocchi']);
    expect(Object.keys(valido.blocchi[0])).toEqual(['tipo', 'testo']);
  });

  it('rifiuta un JSON storto con un messaggio leggibile', () => {
    expect(() => leggiModelloDaTesto('{ titolo: ')).toThrow(ErroreModello);
    expect(() => leggiModelloDaTesto('{ titolo: ')).toThrow(/non è JSON valido/);
  });

  it('rifiuta un modello senza blocchi', () => {
    expect(() => validaModelloDocumento(modello([]))).toThrow(/almeno un blocco/);
  });

  it('rifiuta un titolo vuoto', () => {
    expect(() => validaModelloDocumento({ titolo: '  ', blocchi: [{ tipo: 'salto' }] })).toThrow(
      /Titolo/
    );
  });

  it('rifiuta un tipo di blocco sconosciuto, con il numero del blocco', () => {
    expect(() =>
      validaModelloDocumento(modello([{ tipo: 'salto' }, { tipo: 'immagine', src: 'x' }]))
    ).toThrow(/Blocco 2.*non riconosciuto/);
  });

  it('rifiuta una tabella con righe di lunghezza diversa', () => {
    expect(() =>
      validaModelloDocumento(
        modello([{ tipo: 'tabella', intestazioni: ['A', 'B'], righe: [['1']] }])
      )
    ).toThrow(/Blocco 1.*riga 1: 1 celle per 2 intestazioni/);
  });

  it('rifiuta un elenco vuoto e un allineamento inventato', () => {
    expect(() => validaModelloDocumento(modello([{ tipo: 'elenco', voci: [] }]))).toThrow(/elenco/);
    expect(() =>
      validaModelloDocumento(
        modello([{ tipo: 'paragrafo', testo: 'x', allineamento: 'giustificato' }])
      )
    ).toThrow(/allineamento/);
  });
});

describe('scelta del modello e variabili', () => {
  it('prende il predefinito del tipo richiesto, e niente se non c’è', () => {
    const modelli = [spazio(1, 'ASSEVERAZIONE', false), spazio(2, 'ASSEVERAZIONE', true)];
    expect(modelloPredefinito(modelli, 'ASSEVERAZIONE')?.titolo).toBe('T');
    expect(modelloPredefinito(modelli, 'VERBALE')).toBeNull();
  });

  it('ignora azienda e data quando elenca le variabili da compilare', () => {
    const valido = validaModelloDocumento(
      modello([{ tipo: 'paragrafo', testo: '{{azienda}} {{data}} {{esperto}}' }])
    );
    expect(variabiliSenzaValore(valido)).toEqual(['esperto']);
  });

  it('conosce solo i quattro tipi di corredo', () => {
    expect(tipoModelloValido('ASSEVERAZIONE')).toBe(true);
    expect(tipoModelloValido('RELAZIONE')).toBe(false);
  });
});
