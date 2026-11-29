import { describe, it, expect } from 'vitest';
import { calcolaPiano, euro, type EsercizioStorico, type IpotesiPiano } from './piano';
import { ipotesiAutomatiche } from './automatico';
import {
  conflittoOrizzonte,
  cercaSoluzioneVerde,
  differenzeSoluzione,
  estendiConTrend,
  ipotesiAssoluteDa,
  luceManopola,
  offertaDaPercentuale,
  offertaDiPartenza,
  percentualeOfferta,
  pianoRientroDaAnni,
  pianoVerde,
  rateDaPianoRientro,
  anteprimaRate,
} from './ricevente';

const S: EsercizioStorico = {
  anno: 2026,
  ricaviVendite: 1_000_000,
  valoreProduzione: 1_000_000,
  costiProduzione: 950_000,
  ammortamenti: 20_000,
  oneriFinanziari: 10_000,
  utileEsercizio: 20_000,
  immobilizzazioni: 200_000,
  creditiClienti: 300_000,
  disponibilitaLiquide: 30_000,
  attivoCircolante: 400_000,
  totaleAttivo: 600_000,
  patrimonioNetto: 50_000,
  debitiBanche: 100_000,
  debitiFornitori: 200_000,
  debitiTributari: 50_000,
  debitiPrevidenziali: 150_000,
  totaleDebiti: 550_000,
};

const ipAz: IpotesiPiano = {
  ricaviVendite: [1_100_000, 1_200_000, 1_300_000].map((v) => ({
    tipo: 'abs' as const,
    valore: v,
  })),
  costiOperativi: [1_000_000, 1_060_000, 1_120_000].map((v) => ({
    tipo: 'abs' as const,
    valore: v,
  })),
  creditiClienti: [320_000, 330_000, 340_000].map((v) => ({ tipo: 'abs' as const, valore: v })),
};

describe('piano del Ricevente', () => {
  it('oltre gli anni dell’azienda ricavi e costi seguono il settore', () => {
    const e = estendiConTrend(ipAz, 5, 2);
    expect(e.ricaviVendite?.length).toBe(5);
    expect(e.ricaviVendite?.[3]).toEqual({ tipo: 'pct', valore: 2 });
    expect(e.ricaviVendite?.[2]).toEqual({ tipo: 'abs', valore: 1_300_000 });
  });

  it('piano di rientro: anticipo e rate sul totale, ente e altri in proporzione', () => {
    const r = rateDaPianoRientro(
      { ente: 100_000, altri: 300_000 },
      { modalita: 'RATEALE', mesi: 24, anticipoPct: 10 },
      5
    ).rate;
    // 40.000 subito + 360.000 in 24 mesi: 180.000 il primo anno, 180.000 il secondo.
    expect(r.ente[0] + r.altri[0]).toBeCloseTo(220_000, 0);
    expect(r.ente[1] + r.altri[1]).toBeCloseTo(180_000, 0);
    expect(r.ente[0] / (r.ente[0] + r.altri[0])).toBeCloseTo(0.25, 5);
    expect(r.ente[2]).toBe(0);
    const unica = rateDaPianoRientro(
      { ente: 100, altri: 0 },
      { modalita: 'UNICA', mesi: 0, anticipoPct: 0 },
      3
    ).rate;
    expect(unica.ente).toEqual([100, 0, 0]);
  });

  it('ammortamento più lungo del piano: conflitto, allungabile fino a 10 anni', () => {
    expect(conflittoOrizzonte({ modalita: 'RATEALE', mesi: 60, anticipoPct: 0 }, 5)).toBeNull();
    expect(conflittoOrizzonte({ modalita: 'RATEALE', mesi: 84, anticipoPct: 0 }, 5)).toEqual({
      mesi: 84,
      orizzonte: 5,
      anniNecessari: 7,
      allungabile: true,
    });
    expect(
      conflittoOrizzonte({ modalita: 'RATEALE', mesi: 144, anticipoPct: 0 }, 5)?.allungabile
    ).toBe(false);
  });

  it('luce della manopola: ricavi dell’azienda molto sopra il settore = rosso; rettificati, verde', () => {
    const rif = calcolaPiano(S, 3, ipotesiAutomatiche(S, 3, 0), { ente: [], altri: [] });
    const az = calcolaPiano(S, 3, ipAz, { ente: [], altri: [] });
    expect(luceManopola(az.anni, rif.anni, 'ricaviVendite', { verde: 10, giallo: 25 })).toBe(
      'rosso'
    );
    const sis = calcolaPiano(S, 3, ipotesiAssoluteDa(rif.anni, ['ricaviVendite']), {
      ente: [],
      altri: [],
    });
    expect(luceManopola(sis.anni, rif.anni, 'ricaviVendite', { verde: 10, giallo: 25 })).toBe(
      'verde'
    );
    expect(luceManopola(az.anni, rif.anni, 'apportiSoci', { verde: 10, giallo: 25 })).toBe('nc');
  });

  it('soluzione verde: trova la combinazione e resta vicina al piano dell’azienda', () => {
    const rate = rateDaPianoRientro(
      { ente: 150_000, altri: 150_000 },
      { modalita: 'RATEALE', mesi: 36, anticipoPct: 0 },
      3
    ).rate;
    const ing = {
      storico: S,
      orizzonte: 3,
      ipAzienda: ipAz,
      ipOrdinarie: {},
      rate,
      capitaleSociale: null,
    };
    const partenza = calcolaPiano(S, 3, ipAz, rate);
    expect(pianoVerde(partenza)).toBe(false);
    const sol = cercaSoluzioneVerde(ing);
    expect(sol.verde).toBe(true);
    expect(sol.residui).toEqual([]);
    // Determinismo: stessa entrata, stessa soluzione.
    expect(cercaSoluzioneVerde(ing)).toEqual(sol);
    // Le differenze dichiarano solo le righe mosse.
    const rif = calcolaPiano(S, 3, ipotesiAutomatiche(S, 3, 0), rate);
    const diff = differenzeSoluzione(sol, rif.anni);
    for (const d of diff) expect(d.suAzienda).not.toBe(0);
  });

  it('se il verde non è raggiungibile dichiara i vincoli residui', () => {
    const rate = { ente: [5_000_000, 0, 0], altri: [0, 0, 0] };
    const sol = cercaSoluzioneVerde({
      storico: S,
      orizzonte: 3,
      ipAzienda: ipAz,
      ipOrdinarie: {},
      rate,
      capitaleSociale: null,
    });
    expect(sol.verde).toBe(false);
    expect(sol.residui.length).toBeGreaterThan(0);
  });
});

describe('offerta di partenza del piano di rientro', () => {
  const proposta = { ente: 134_750, altri: 362_500 };

  it('senza piano salvato si parte dalla percentuale in uso, non dal debito intero', () => {
    // Il caso del pannello (0.256.62): scrivere i 5 anni senza un piano di
    // rientro salvato non deve portare il campo dal 55% della proposta al 100%
    // del debito.
    const base = offertaDiPartenza(proposta, 245_000, 55, 245_000);
    expect(base).toEqual(proposta);
    expect(percentualeOfferta(245_000, base.ente)).toBe(55);
    const piano = rateDaPianoRientro(base, pianoRientroDaAnni(5, base), 5);
    expect(piano.promesso).toBe(497_250);
    expect(piano.rataMensile).toBe(8_287.5);
    expect(piano.rate.ente[0] + piano.rate.altri[0]).toBeCloseTo(99_450, 2);
  });

  it('senza cifre nella proposta il piano nasce dalla percentuale in uso', () => {
    // Il caso che restava aperto (0.256.62): il lancio ricorda il 55%, la
    // proposta non porta importi. La base è il 55% del dovuto, non il debito
    // intero: 134.750 € in 60 rate da 2.245,83 €, non 245.000 € al 100%.
    const base = offertaDiPartenza({ ente: 0, altri: 0 }, 245_000, 55, 245_000);
    expect(base).toEqual({ ente: 134_750, altri: 0 });
    expect(percentualeOfferta(245_000, base.ente)).toBe(55);
    const piano = pianoRientroDaAnni(5, base);
    expect(piano.offerto).toEqual(base);
    const rate = rateDaPianoRientro({ ente: 0, altri: 0 }, piano, 5);
    expect(rate.promesso).toBe(134_750);
    expect(rate.rataMensile).toBe(2_245.83);
    expect(rate.totale).toBe(134_750);
  });

  it('senza percentuale e senza cifre offerte la base resta il debito accertato', () => {
    expect(offertaDiPartenza({ ente: 0, altri: 0 }, 245_000, null, 0)).toEqual({
      ente: 245_000,
      altri: 0,
    });
    expect(offertaDiPartenza({ ente: 0, altri: 0 }, 0, null, 0)).toEqual({ ente: 0, altri: 0 });
  });

  it('il piano che nasce dagli anni è l’unico posto in cui «0» diventa unica soluzione', () => {
    expect(pianoRientroDaAnni(5, proposta)).toEqual({
      modalita: 'RATEALE',
      mesi: 60,
      anticipoPct: 0,
      offerto: proposta,
    });
    expect(pianoRientroDaAnni(0, proposta, 10)).toEqual({
      modalita: 'UNICA',
      mesi: 0,
      anticipoPct: 10,
      offerto: proposta,
    });
    // Senza cifre offerte il piano resta senza totale: le rate vengono dalla proposta.
    expect(pianoRientroDaAnni(5, null)).toEqual({ modalita: 'RATEALE', mesi: 60, anticipoPct: 0 });
  });
});

describe('anteprima delle rate del lancio', () => {
  const offerto = { ente: 100_000, altri: 50_000 };
  const rateale = rateDaPianoRientro(
    offerto,
    { modalita: 'RATEALE', mesi: 60, anticipoPct: 10 },
    5
  );

  it('legge la rata dalle rate del piano, anticipo compreso', () => {
    // 150.000 promessi: 15.000 subito, 135.000 in 60 mesi = 2.250 al mese.
    expect(rateale.anticipo).toBe(15_000);
    expect(rateale.rataMensile).toBe(2_250);
    expect(rateale.totale).toBe(150_000);
    // La rata per i mesi più l'anticipo è il totale promesso: tabella e riga leggono gli stessi numeri.
    expect(rateale.rataMensile! * rateale.mesi + rateale.anticipo).toBeCloseTo(rateale.promesso, 2);
    const a = anteprimaRate(rateale, 5, 150_000);
    expect(a.testo).toContain(`60 rate da ${euro(2_250)}`);
    expect(a.testo).toContain('15.000 € in anticipo');
    expect(a.avvisi).toEqual([]);
  });

  it('se le rate restituiscono meno del dovuto lo dice, invece di mostrare due cifre', () => {
    const a = anteprimaRate(rateale, 5, 200_000);
    expect(a.avvisi).toHaveLength(1);
    expect(a.avvisi[0]).toContain('150.000 € dei 200.000 € dovuti');
    expect(a.avvisi[0]).toContain('50.000 € resta fuori dal piano di rientro');
  });

  it('se i mesi del piano non sono gli anni scritti lo dice', () => {
    const trenta = rateDaPianoRientro(
      offerto,
      { modalita: 'RATEALE', mesi: 30, anticipoPct: 0 },
      5
    );
    expect(trenta.totale).toBe(150_000);
    expect(trenta.rataMensile).toBe(5_000);
    const a = anteprimaRate(trenta, 3, 150_000);
    expect(a.testo).toContain(`30 rate da ${euro(5_000)}`);
    expect(a.avvisi).toEqual([
      'Il piano ammortizza in 30 mesi, non in 36: gli anni scritti qui sopra non sono le rate della tabella.',
    ]);
  });

  it('un ammortamento più lungo del piano: la tabella ne mostra una parte e la riga lo dice', () => {
    const lungo = rateDaPianoRientro(offerto, { modalita: 'RATEALE', mesi: 72, anticipoPct: 0 }, 3);
    expect(lungo.oltreOrizzonte).toBe(true);
    const a = anteprimaRate(lungo, 6, 150_000);
    expect(a.avvisi[0]).toContain('esce dai 3 anni del piano');
    expect(a.avvisi[0]).toContain('dei 150.000 € del piano di rientro');
  });

  it('unica soluzione: tutto nel primo anno, nessuna rata da dividere', () => {
    const unica = rateDaPianoRientro(offerto, { modalita: 'UNICA', mesi: 0, anticipoPct: 0 }, 5);
    expect(unica.rataMensile).toBeNull();
    const a = anteprimaRate(unica, 0, 150_000);
    expect(a.testo).toBe('Unica soluzione: 150.000 € nel primo anno, su un piano di 5 anni.');
    expect(a.avvisi).toEqual([]);
  });
});

describe('offerta in percentuale sul dovuto dell’ente', () => {
  it('la percentuale è l’offerta sul dovuto, e torna indietro come cifra', () => {
    expect(percentualeOfferta(214_387, 85_754.8)).toBe(40);
    expect(offertaDaPercentuale(214_387, 40)).toBe(85_754.8);
  });

  it('senza dovuto non c’è una percentuale da riportare', () => {
    expect(percentualeOfferta(0, 10_000)).toBeNull();
    expect(offertaDaPercentuale(0, 40)).toBe(0);
  });
});
