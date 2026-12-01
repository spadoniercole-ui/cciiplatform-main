import { describe, expect, it } from 'vitest';
import {
  cifraConChiaveServer,
  decifraConChiaveServer,
  etichettaOrigineChiave,
  materialeChiaveServer,
  sembraCifrataConChiaveServer,
} from './chiaveServer';

// La chiave del server cifra la copia di sicurezza e la chiave API salvata dal
// pannello. Due cose non devono mai succedere: che un contenuto «cifrato» si
// apra con la chiave sbagliata, e che un contenuto cifrato passi per testo
// leggibile.

const AMBIENTE = { CHIAVE_SERVER: 'chiave-di-prova-2026' };
const ALTRO = { CHIAVE_SERVER: 'chiave-diversa' };

describe('materialeChiaveServer', () => {
  it('usa la variabile dedicata quando c’è', () => {
    const o = materialeChiaveServer(AMBIENTE);
    expect(o?.origine).toBe('CHIAVE_SERVER');
  });

  it('altrimenti deriva dalle credenziali del server', () => {
    const o = materialeChiaveServer({ SUPERADMIN_PASSWORD: 'pw', DATABASE_URL: 'postgres://x' });
    expect(o?.origine).toBe('DERIVATA');
  });

  it('senza nulla da cui derivare non inventa una chiave', () => {
    expect(materialeChiaveServer({})).toBeNull();
  });

  it('due ambienti diversi non producono lo stesso materiale', () => {
    const a = materialeChiaveServer({ CHIAVE_SERVER: 'a' })?.materiale;
    const b = materialeChiaveServer({ CHIAVE_SERVER: 'b' })?.materiale;
    expect(a).not.toBe(b);
  });
});

describe('cifra e decifra', () => {
  it('il giro si chiude: quello che entra è quello che esce', () => {
    const testo = '-- backup\nCREATE TABLE "public"."a" ("id" integer);\n';
    const cifrato = cifraConChiaveServer(testo, AMBIENTE);
    expect(cifrato).not.toBeNull();
    expect(cifrato).not.toContain('CREATE TABLE');
    expect(sembraCifrataConChiaveServer(cifrato!)).toBe(true);
    expect(decifraConChiaveServer(cifrato!, AMBIENTE)).toBe(testo);
  });

  it('con la chiave sbagliata non si apre, e non produce rumore plausibile', () => {
    const cifrato = cifraConChiaveServer('contenuto', AMBIENTE)!;
    expect(decifraConChiaveServer(cifrato, ALTRO)).toBeNull();
  });

  it('senza chiave non si cifra affatto (null, non un finto cifrato)', () => {
    expect(cifraConChiaveServer('contenuto', {})).toBeNull();
    expect(
      decifraConChiaveServer('-- CCII-CONTENUTO-CIFRATO-CON-CHIAVE-DEL-SERVER v1\nabc', {})
    ).toBeNull();
  });

  it('un testo in chiaro non passa per cifrato', () => {
    expect(decifraConChiaveServer('-- un backup normale', AMBIENTE)).toBeNull();
    expect(sembraCifrataConChiaveServer('-- un backup normale')).toBe(false);
  });
});

describe('etichettaOrigineChiave', () => {
  it('dice a parole da dove viene la chiave', () => {
    expect(etichettaOrigineChiave('CHIAVE_SERVER')).toContain('CHIAVE_SERVER');
    expect(etichettaOrigineChiave('DERIVATA')).toContain('derivata');
    expect(etichettaOrigineChiave(null)).toContain('nessuna');
  });
});
