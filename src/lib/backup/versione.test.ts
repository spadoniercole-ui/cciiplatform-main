import { describe, expect, it } from 'vitest';
import { avvisiVersione, confrontaVersioni } from './versione';

// Il confronto fra la versione del file e quella installata è l'unica cosa che
// dice, PRIMA di cancellare il database, che le tabelle aggiunte dopo quel
// backup non ci saranno. Se sbaglia il verso, l'avviso è peggio di nessun
// avviso: dice «tutto a posto» quando non lo è.

describe('confrontaVersioni', () => {
  it('riconosce le versioni uguali', () => {
    expect(confrontaVersioni('0.256.72', '0.256.72')).toBe(0);
  });

  it('ordina per numero, non per testo', () => {
    // Il caso che un confronto alfabetico sbaglia: 256 < 257 ma '256' > '99'.
    expect(confrontaVersioni('0.99.1', '0.256.0')).toBe(-1);
    expect(confrontaVersioni('0.256.0', '0.99.1')).toBe(1);
    expect(confrontaVersioni('0.256.9', '0.256.10')).toBe(-1);
  });

  it('considera la parte mancante come zero', () => {
    expect(confrontaVersioni('0.257', '0.257.0')).toBe(0);
    expect(confrontaVersioni('0.257.1', '0.257')).toBe(1);
  });

  it('accetta il prefisso v e ciò che non è un numero', () => {
    expect(confrontaVersioni('v0.257.0', '0.257.0')).toBe(0);
    expect(confrontaVersioni('0.257.0-portable', '0.257.0')).toBe(0);
  });
});

describe('avvisiVersione', () => {
  it('un backup più vecchio avverte che le tabelle nuove mancheranno', () => {
    const a = avvisiVersione('0.240.1', '0.257.0', 120);
    expect(a).toHaveLength(1);
    expect(a[0].livello).toBe('attenzione');
    expect(a[0].testo).toContain('0.240.1');
    expect(a[0].testo).toContain('0.257.0');
    expect(a[0].testo).toContain('120 tabelle');
  });

  it('un backup più recente dice di aggiornare la piattaforma', () => {
    const a = avvisiVersione('0.260.0', '0.257.0', 130);
    expect(a[0].livello).toBe('attenzione');
    expect(a[0].testo).toContain('aggiornare');
  });

  it('la stessa versione è un’informazione, non un allarme', () => {
    const a = avvisiVersione('0.257.0', '0.257.0', 128);
    expect(a[0].livello).toBe('informazione');
  });

  it('senza versione nel file lo dice, invece di assumere che vada bene', () => {
    const a = avvisiVersione(null, '0.257.0', null);
    expect(a[0].livello).toBe('attenzione');
    expect(a[0].testo).toContain('non dichiara la versione');
  });
});
