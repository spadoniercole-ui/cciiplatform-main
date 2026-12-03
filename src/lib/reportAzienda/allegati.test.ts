import { describe, expect, it } from 'vitest';
import {
  componiAllegati,
  htmlAllegati,
  htmlRiferimentoAllegati,
  intervalloAllegati,
} from '@/lib/reportAzienda/allegati';
import type { SezioneReport } from '@/lib/reportAzienda/report';

function sezione(id: string, titolo: string, nota: string | null): SezioneReport {
  return { id, titolo, tipo: 'voci', voci: [], nota };
}

describe('componiAllegati', () => {
  it('dà una lettera alle sole sezioni che hanno una nota, nell’ordine in cui stanno', () => {
    const allegati = componiAllegati([
      sezione('identikit', '1. Identikit dell’impresa', 'Sono dati riferiti ai documenti.'),
      sezione('vuota', '2. Senza nota', null),
      sezione('esito', '3. Esito della verifica contabile', 'Un solo giudizio.'),
    ]);

    expect(allegati.elenco.map((a) => a.codice)).toEqual(['A', 'B']);
    expect(allegati.elenco[0].titolo).toBe('Identikit dell’impresa');
    expect(allegati.perSezione).toEqual({ identikit: 'A', esito: 'B' });
    expect(allegati.perSezione.vuota).toBeUndefined();
  });

  it('non fa un allegato del questionario, che è già un allegato di lavoro', () => {
    const allegati = componiAllegati([
      sezione('questionario', 'Allegato — Questionario per direttrici', 'Materiale di lavoro.'),
      sezione('riferimenti', 'Riferimenti e metodo', null),
    ]);

    expect(allegati.elenco).toEqual([]);
    expect(intervalloAllegati(allegati)).toBeNull();
  });
});

describe('stampa degli allegati', () => {
  const allegati = componiAllegati([
    sezione('identikit', '1. Identikit', 'Anagrafica e visura, non valutazioni.'),
    sezione('esito', '2. Esito', 'I presupposti di legge sono fatti.'),
  ]);

  it('accoda gli allegati con titolo e testo quando sono inclusi', () => {
    const html = htmlAllegati(allegati);
    expect(html).toContain('Allegati — come si leggono i dati');
    expect(html).toContain('Allegato A — Identikit');
    expect(html).toContain('Allegato B — Esito');
    expect(html).toContain('Anagrafica e visura, non valutazioni.');
  });

  it('fuori dalla stampa lascia il solo rimando, con l’intervallo delle lettere', () => {
    const html = htmlRiferimentoAllegati(allegati);
    expect(html).toContain('allegati A–B');
    expect(html).toContain('non acclusi a questa stampa');
    expect(html).not.toContain('Anagrafica e visura');
  });

  it('senza allegati non stampa né la coda né il rimando', () => {
    const vuoti = componiAllegati([sezione('x', '1. Senza nota', null)]);
    expect(htmlAllegati(vuoti)).toBe('');
    expect(htmlRiferimentoAllegati(vuoti)).toBe('');
  });
});
