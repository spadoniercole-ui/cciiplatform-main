// Le due letture della risposta AI che servono a più azioni (0.258.14):
// il testo dei blocchi e l'oggetto JSON dentro il testo.

import Anthropic from '@anthropic-ai/sdk';

/** Il testo dei blocchi di una risposta AI, senza blocchi vuoti. */
export function testoRisposta(blocchi: Anthropic.Messages.ContentBlock[]): string {
  return blocchi
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

/** L'oggetto JSON contenuto nel testo, togliendo gli eventuali recinti di codice. */
export function jsonDaTesto(testo: string): unknown {
  const pulito = testo
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  const inizio = pulito.indexOf('{');
  const fine = pulito.lastIndexOf('}');
  if (inizio < 0 || fine <= inizio) throw new Error('La risposta non contiene un oggetto JSON.');
  return JSON.parse(pulito.slice(inizio, fine + 1));
}
