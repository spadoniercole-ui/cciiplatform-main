from pathlib import Path


def sostituisci(percorso, vecchio, nuovo):
    p = Path(percorso)
    testo = p.read_text(encoding='utf-8')
    if vecchio not in testo:
        raise SystemExit(f'Blocco non trovato in {percorso}')
    p.write_text(testo.replace(vecchio, nuovo, 1), encoding='utf-8')


# 1. fotografia.ts
sostituisci(
    'src/lib/verificaAzienda/fotografia.ts',
    """  /** Disponibilità liquide sul credito vantato, in percentuale. */
  coperturaPct: number | null;
  /** Credito che la cassa disponibile non copre. */
  scoperto: number | null;""",
    """  /** Disponibilità liquide sul credito vantato, in percentuale; 0 se la cassa è negativa. */
  coperturaPct: number | null;
  /** Credito più deficit di cassa, quando la cassa è negativa; 0 se la cassa copre. */
  scoperto: number | null;""",
)

sostituisci(
    'src/lib/verificaAzienda/fotografia.ts',
    """  const coperturaPct = arrotonda((disponibilita / credito) * 100);
  const coperturaTesto = `${coperturaPct.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%`;
  const esito = disponibilita >= credito ? 'INTEGRALE' : 'PARZIALE';
  const scoperto = esito === 'PARZIALE' ? arrotonda(credito - disponibilita) : 0;
  const anniCopertura =
    esito === 'PARZIALE' && flusso !== null && flusso > 0 ? Math.ceil(scoperto / flusso) : null;

  const dettaglio =
    esito === 'INTEGRALE'
      ? `Al ${ultima.anno} l’azienda ha ${euro(disponibilita)} di disponibilità liquide a fronte di ${euro(credito)} di credito vantato: la cassa basta a coprirlo (${coperturaTesto}).`
      : `Al ${ultima.anno} l’azienda ha ${euro(disponibilita)} di disponibilità liquide a fronte di ${euro(credito)} di credito vantato: restano scoperti ${euro(scoperto)} (${coperturaTesto}).${
          anniCopertura !== null
            ? ` Con il flusso dell’esercizio (${euro(flusso as number)}) lo scoperto si colma in ${anniCopertura} ${anniCopertura === 1 ? 'annualità' : 'annualità'}.`
            : ' L’esercizio non produce un flusso positivo: lo scoperto non si colma con la gestione.'
        }`;""",
    """  const cassaNegativa = disponibilita < 0;
  const coperturaPct = cassaNegativa ? 0 : arrotonda((disponibilita / credito) * 100);
  const coperturaTesto = `${coperturaPct.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%`;
  const esito = disponibilita >= credito ? 'INTEGRALE' : 'PARZIALE';
  const scoperto = esito === 'PARZIALE' ? arrotonda(credito - disponibilita) : 0;
  const anniCopertura =
    esito === 'PARZIALE' && flusso !== null && flusso > 0 ? Math.ceil(scoperto / flusso) : null;
  const deficitCassa = cassaNegativa ? arrotonda(-disponibilita) : 0;

  let dettaglio: string;
  if (esito === 'INTEGRALE') {
    dettaglio = `Al ${ultima.anno} l’azienda ha ${euro(disponibilita)} di disponibilità liquide a fronte di ${euro(credito)} di credito vantato: la cassa basta a coprirlo (${coperturaTesto}).`;
  } else if (cassaNegativa) {
    dettaglio = `Al ${ultima.anno} l’azienda ha disponibilità liquide negative (${euro(disponibilita)}): un deficit di cassa di ${euro(deficitCassa)}. A fronte di ${euro(credito)} di credito vantato servono ${euro(scoperto)} in tutto: il credito più il deficit di cassa.${
      anniCopertura !== null
        ? ` Con il flusso dell’esercizio (${euro(flusso as number)}) il fabbisogno si copre in ${anniCopertura} annualità.`
        : ' L’esercizio non produce un flusso positivo: il fabbisogno non si colma con la gestione.'
    }`;
  } else {
    dettaglio = `Al ${ultima.anno} l’azienda ha ${euro(disponibilita)} di disponibilità liquide a fronte di ${euro(credito)} di credito vantato: restano scoperti ${euro(scoperto)} (${coperturaTesto}).${
      anniCopertura !== null
        ? ` Con il flusso dell’esercizio (${euro(flusso as number)}) lo scoperto si colma in ${anniCopertura} ${anniCopertura === 1 ? 'annualità' : 'annualità'}.`
        : ' L’esercizio non produce un flusso positivo: lo scoperto non si colma con la gestione.'
    }`;
  }""",
)

# 2. interpolazione.ts
sostituisci(
    'src/lib/verificaAzienda/interpolazione.ts',
    """  if (c?.capacita && c.capacita.esito !== 'NON_CALCOLABILE') {
    const copertura = TASSO(c.capacita.coperturaPct);
    incroci.push({
      codice: 'CASSA',
      tema: 'La capacità di risposta e il credito',
      amministrativa:
        a?.credito != null
          ? `Credito vantato ${euro(a.credito)}.`
          : 'Credito vantato non accertato.',
      contabile:
        c.capacita.esito === 'INTEGRALE'
          ? `La cassa al ${c.annoVerifica ?? 'anno della verifica'} copre il credito${copertura ? ` (${copertura})` : ''}.`
          : `La cassa copre ${copertura ?? 'una parte'} del credito: restano scoperti ${euro(c.capacita.scoperto) ?? '—'}.`,
      natura: c.capacita.esito === 'INTEGRALE' ? 'CONCORDE' : 'DIVERGENTE',
      lettura:
        c.capacita.esito === 'INTEGRALE'
          ? 'La posizione ha una capacità di risposta piena: il credito è coperto dalla cassa che l’azienda ha alla data.'
          : 'La capacità di risposta non è piena: il credito è coperto solo in parte, e la differenza è quello che la proposta deve colmare con il flusso o con il tempo.',
      rischio:
        c.capacita.esito === 'INTEGRALE'
          ? null
          : 'Confondere la copertura parziale con un recupero: la cassa non è l’incasso, e la parte scoperta resta un credito da procedure o da piano.',
    });""",
    """  if (c?.capacita && c.capacita.esito !== 'NON_CALCOLABILE') {
    const copertura = TASSO(c.capacita.coperturaPct);
    const cassa = c.capacita.disponibilita;
    const cassaNegativa = cassa !== null && cassa < 0;
    const deficitCassa = cassaNegativa && cassa !== null ? Math.round(-cassa) : null;
    const scoperto = euro(c.capacita.scoperto) ?? '—';
    incroci.push({
      codice: 'CASSA',
      tema: 'La capacità di risposta e il credito',
      amministrativa:
        a?.credito != null
          ? `Credito vantato ${euro(a.credito)}.`
          : 'Credito vantato non accertato.',
      contabile:
        c.capacita.esito === 'INTEGRALE'
          ? `La cassa al ${c.annoVerifica ?? 'anno della verifica'} copre il credito${copertura ? ` (${copertura})` : ''}.`
          : cassaNegativa
            ? `Disponibilità liquide negative (${euro(cassa) ?? '—'}): l’azienda non ha cassa e il deficit di ${euro(deficitCassa) ?? '—'} si somma al credito vantato${a?.credito != null ? ` (${euro(a.credito)})` : ''}. Servono ${scoperto} in tutto per credito e deficit.`
            : `La cassa copre ${copertura ?? 'una parte'} del credito: restano scoperti ${scoperto}.`,
      natura: c.capacita.esito === 'INTEGRALE' ? 'CONCORDE' : 'DIVERGENTE',
      lettura:
        c.capacita.esito === 'INTEGRALE'
          ? 'La posizione ha una capacità di risposta piena: il credito è coperto dalla cassa che l’azienda ha alla data.'
          : cassaNegativa
            ? 'La capacità di risposta non è piena: la cassa è negativa, quindi il credito resta scoperto e il deficit di cassa si somma ad esso. Il fabbisogno va colmato con nuovo flusso o con il tempo.'
            : 'La capacità di risposta non è piena: il credito è coperto solo in parte, e la differenza è quello che la proposta deve colmare con il flusso o con il tempo.',
      rischio:
        c.capacita.esito === 'INTEGRALE'
          ? null
          : cassaNegativa
            ? 'Confondere il fabbisogno con il credito: lo scoperto somma il credito vantato e il deficit di cassa, e la cassa non è l’incasso.'
            : 'Confondere la copertura parziale con un recupero: la cassa non è l’incasso, e la parte scoperta resta un credito da procedure o da piano.',
    });""",
)

# 3. breakEven.ts
sostituisci(
    'src/lib/posizionePratica/breakEven.ts',
    """  } else if (scoperto === 0) {
    pezzi.push(`La cassa (${euro(disponibilita)}) copre il credito: lo scoperto è zero.`);
  } else {""",
    """  } else if (scoperto === 0) {
    pezzi.push(`La cassa (${euro(disponibilita)}) copre il credito: lo scoperto è zero.`);
  } else if (disponibilita < 0) {
    const deficit = arrotonda(-disponibilita);
    const fabbisogno = scoperto as number;
    const anni = flusso !== null && flusso > 0 ? Math.ceil(fabbisogno / flusso) : null;
    pezzi.push(
      `Le disponibilità liquide sono negative (${euro(disponibilita)}): l’azienda non ha cassa e ha un deficit di ${euro(deficit)}. A fronte di ${euro(credito)} di credito vantato servono ${euro(fabbisogno)} in tutto: il credito più il deficit di cassa.${
        anni !== null
          ? ` Con il flusso dell’esercizio (${euro(flusso)}) servono ${anni} annualità.`
          : ' L’esercizio non produce un flusso positivo: il fabbisogno non si colma con la gestione.'
      }`
    );
  } else {""",
)

# 4. fotografia.test.ts
sostituisci(
    'src/lib/verificaAzienda/fotografia.test.ts',
    """    expect(c.dettaglio).toContain('scoperti');
  });
""",
    """    expect(c.dettaglio).toContain('scoperti');
  });

  it('con cassa negativa dice il deficit e il fabbisogno, non una copertura negativa', () => {
    const anni = colonneFotografia(proiezione({ disponibilitaLiquide: -500, utileEsercizio: -300 }));
    const c = capacitaRisposta(anni, 1000);
    expect(c.esito).toBe('PARZIALE');
    expect(c.coperturaPct).toBe(0);
    expect(c.scoperto).toBe(1500);
    expect(c.flusso).toBe(-300);
    expect(c.anniCopertura).toBeNull();
    expect(c.dettaglio).toContain('disponibilità liquide negative');
    expect(c.dettaglio).toContain('deficit di cassa di 500 €');
    expect(c.dettaglio).toContain('1500 €');
    expect(c.dettaglio).not.toContain('-95');
    expect(c.dettaglio).toContain('non si colma');
  });
""",
)

# 5. interpolazione.test.ts
sostituisci(
    'src/lib/verificaAzienda/interpolazione.test.ts',
    """    expect(f.lacune.join(' ')).toContain('dimensione amministrativa non determinata');
  });
});""",
    """    expect(f.lacune.join(' ')).toContain('dimensione amministrativa non determinata');
  });

  it('con cassa negativa dice il fabbisogno, non una copertura negativa', () => {
    const f = interpolaVerifiche({
      amministrativa: amministrativa({ credito: 194_712 }),
      contabile: contabile({
        capacita: {
          esito: 'PARZIALE',
          coperturaPct: 0,
          scoperto: 379_704,
          disponibilita: -184_992,
          dettaglio: 'Disponibilità liquide negative (…): servono 379.704 € in tutto.',
        },
      }),
    });
    const cassa = f.incroci.find((i) => i.codice === 'CASSA')!;
    expect(cassa.contabile).toContain('Disponibilità liquide negative');
    expect(cassa.contabile).toContain('379.704 €');
    expect(cassa.contabile).not.toContain('-95');
    expect(cassa.lettura).toContain('deficit di cassa');
  });
});""",
)

# 6. breakEven.test.ts
sostituisci(
    'src/lib/posizionePratica/breakEven.test.ts',
    """    expect(b.dettaglio).toContain('recupero');
  });
});""",
    """    expect(b.dettaglio).toContain('recupero');
  });

  it('con cassa negativa il fabbisogno somma credito e deficit', () => {
    const b = breakEvenAccordo({
      credito: 80_000,
      disponibilita: -30_000,
      flusso: -10_000,
      liquidazioneNetta: 12_000,
      cramDownNetto: 24_000,
    });
    expect(b.scoperto).toBe(110_000);
    expect(b.dettaglio).toContain('disponibilità liquide negative');
    expect(b.dettaglio).toContain('deficit di 30.000 €');
    expect(b.dettaglio).toContain('110.000 €');
    expect(b.dettaglio).not.toContain('lascia scoperti');
  });
});""",
)

print('Modifiche applicate.')
