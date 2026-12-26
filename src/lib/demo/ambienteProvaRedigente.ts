// src/lib/demo/ambienteProvaRedigente.ts
//
// Guardia pura dell'ambiente di prova della fase redigente (punto 22).
// Attivo solo nell'edizione portable (`PORTABLE=1`) oppure in Preview con il
// Postgres dedicato e l'interruttore esplicito. In produzione non compare.

export const MESSAGGIO_AMBIENTE_PROVA_NON_ATTIVO =
  'L’ambiente di prova redigente non è attivo in questo ambiente.';

export function ambienteProvaRedigenteAttivo(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.PORTABLE === '1') return true;
  return env.VERCEL_ENV === 'preview' && env.AMBIENTE_PROVA_REDIGENTE === '1';
}
