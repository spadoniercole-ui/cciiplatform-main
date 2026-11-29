import { describe, expect, it } from 'vitest';
import {
  LANCIO_PREDEFINITO,
  avvisoAnniRidotti,
  lancioDaSalvato,
  lancioPianoValido,
  testoAnniRientro,
  testoAttenzioneContabile,
  testoLancio,
  vincoliDaAttenzioneContabile,
} from './contestoContabile';
import type { Attenzione } from '@/lib/screening/indicatore';

const GIUDIZIO = {
  etichetta: 'Criticità rilevante',
  fattoreDeterminante: 'Indici diagnostici di bilancio oltre la soglia di riferimento',
} as unknown as Attenzione;

const ESITO = {
  giudizio: GIUDIZIO,
  dimensioni: [
    {
      dimensione: 'A' as const,
      punteggio: 60,
      motivi: ['INPS: presupposti oggettivi rilevati'],
      lacune: [],
    },
    {
      dimensione: 'B' as const,
      punteggio: 10,
      motivi: [],
      lacune: ['nessun bilancio XBRL caricato'],
    },
    {
      dimensione: 'D' as const,
      punteggio: 70,
      motivi: ['1 importi non noti nel fascicolo'],
      lacune: ['fatti della visura non estratti'],
    },
  ],
  determinanti: [],
};

describe('attenzione della contabile come contesto della simulazione', () => {
  it('porta nel testo solo le dimensioni sopra soglia, con intensità e lacune', () => {
    const t = testoAttenzioneContabile({ esito: ESITO, debitoInBilancio: null });
    expect(t).toContain('Criticità rilevante');
    expect(t).toContain('- A (intensità 60)');
    expect(t).toContain('- D (intensità 70)');
    expect(t).toContain('Lacune: fatti della visura non estratti');
    expect(t).not.toContain('- B (');
  });

  it('la soglia è quella dello spazio', () => {
    const t = testoAttenzioneContabile({ esito: ESITO, debitoInBilancio: null }, 5);
    expect(t).toContain('- B (intensità 10)');
    expect(t).toContain('nessun bilancio XBRL caricato');
  });

  it('senza dimensioni accese e senza debito da iscrivere il testo è vuoto', () => {
    const t = testoAttenzioneContabile({
      esito: { ...ESITO, dimensioni: [] },
      debitoInBilancio: null,
    });
    expect(t).toBe('');
  });

  it('un vincolo per ogni dimensione accesa, e uno per il debito non iscritto', () => {
    const vincoli = vincoliDaAttenzioneContabile({
      esito: ESITO,
      debitoInBilancio: {
        stato: 'NON_CONTABILIZZATO',
        esposizione: 194_712,
        inBilancio: 0,
        voce: null,
        testo: 'Il debito accertato non risulta iscritto in bilancio.',
      },
    });
    expect(vincoli).toHaveLength(3);
    expect(vincoli.join(' ')).toContain('L’esposizione verso l’ente è accesa');
    expect(vincoli.join(' ')).toContain('L’affidabilità dei dati è bassa');
    expect(vincoli.join(' ')).toContain('non è iscritto in bilancio');
  });

  it('i parametri di lancio dicono procedura, impostazione e offerta', () => {
    const t = testoLancio({
      ...LANCIO_PREDEFINITO,
      procedura: 'CRAM_DOWN',
      percentualeOfferta: 40,
      prudenza: 'NEUTRA',
    });
    expect(t).toContain('cram down');
    expect(t).toContain('neutra');
    expect(t).toContain('40%');
    expect(testoLancio(LANCIO_PREDEFINITO)).not.toContain('OFFERTA IPOTIZZATA');
  });
  it('gli anni di restituzione entrano nel testo del lancio', () => {
    expect(testoLancio({ ...LANCIO_PREDEFINITO, anniRientro: 5 })).toContain('in 5 anni');
  });
  it('0 anni è l’unica soluzione, non un campo vuoto', () => {
    expect(testoLancio({ ...LANCIO_PREDEFINITO, anniRientro: 0 })).toContain(
      'in un’unica soluzione'
    );
    expect(testoAnniRientro(0)).toBe('un’unica soluzione');
    expect(testoAnniRientro(1)).toBe('1 anno');
    expect(testoAnniRientro(5)).toBe('5 anni');
    expect(testoAnniRientro(null)).toBe('come la proposta');
  });
});

describe('lancioPianoValido', () => {
  it('tiene solo i valori ammessi, e riporta agli anni dentro l’orizzonte', () => {
    const l = lancioPianoValido({
      procedura: 'CRAM_DOWN',
      percentualeOfferta: 42.567,
      prudenza: 'NEUTRA',
      anniRientro: 99,
    });
    expect(l).toEqual({
      procedura: 'CRAM_DOWN',
      percentualeOfferta: 42.57,
      prudenza: 'NEUTRA',
      anniRientro: 10,
    });
  });

  it('0 anni resta 0: è l’unica soluzione, non il minimo di un anno', () => {
    expect(lancioPianoValido({ anniRientro: 0 }).anniRientro).toBe(0);
    expect(lancioPianoValido({ anniRientro: -3 }).anniRientro).toBe(0);
  });

  it('un valore che non si riconosce non fa fallire il salvataggio', () => {
    const l = lancioPianoValido({ procedura: 'FALLIMENTO', prudenza: 'OTTIMISTA' });
    expect(l.procedura).toBe('ACCORDO');
    expect(l.prudenza).toBe('PRUDENTE');
    expect(l.percentualeOfferta).toBeNull();
    expect(l.anniRientro).toBeNull();
  });

  it('gli anni stanno dentro l’orizzonte del piano che li salva', () => {
    // Il lancio si salva con la variante, e la variante ha il suo orizzonte:
    // otto anni su un piano di cinque non sono un arco di restituzione, sono
    // una rata calcolata su anni che il piano non mostra.
    expect(lancioPianoValido({ anniRientro: 8 }, 5).anniRientro).toBe(5);
    expect(lancioPianoValido({ anniRientro: 3 }, 5).anniRientro).toBe(3);
  });

  it('gli anni tagliati all’orizzonte si dicono a chi li ha scritti', () => {
    // Gli anni salvati sono quelli del piano: `lancioPianoValido` taglia all'orizzonte.
    expect(lancioPianoValido({ anniRientro: 8 }, 5).anniRientro).toBe(5);
    expect(avvisoAnniRidotti(8, 5)).toBe(
      'Gli anni di restituzione chiesti nel lancio (8) superano l’orizzonte del piano di 5 anni: il lancio è stato salvato con 5 anni, gli stessi della tabella.'
    );
    // Dentro l'orizzonte non c'è niente da dire, e un lancio senza anni nemmeno.
    expect(avvisoAnniRidotti(3, 5)).toBeNull();
    expect(avvisoAnniRidotti(null, 5)).toBeNull();
    expect(avvisoAnniRidotti(0, 5)).toBeNull();
    expect(avvisoAnniRidotti('', 5)).toBeNull();
  });

  it('null quando la variante non ha un lancio salvato', () => {
    expect(lancioDaSalvato(null)).toBeNull();
    expect(lancioDaSalvato('x')).toBeNull();
  });
});
