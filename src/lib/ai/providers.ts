// src/lib/ai/providers.ts
//
// I FORNITORI DI INTELLIGENZA ARTIFICIALE, IN UN SOLO POSTO (0.257.0).
//
// Oggi la piattaforma parla con un solo fornitore. La chiave, però, è appena
// passata dal file di ambiente a una riga di database scritta dal pannello: è
// il momento in cui conviene smettere di spargere per sedici file il nome del
// fornitore, la variabile che lo accende e la frase che spiega dove si prende
// la chiave. Da qui in poi un secondo fornitore è una voce in questa tabella,
// non una ricerca in tutto `src/app/actions`.
//
// Il registro è PURO: nessuna rete, nessun database. Lo legge il client
// (`src/lib/ai/cliente.ts`) e lo mostra il pannello dei servizi.

export type ProviderAi = 'anthropic';

export interface DefinizioneProvider {
  /** Nome tecnico, quello salvato nella riga di `impostazioni_segreti`. */
  nome: ProviderAi;
  /** Come si chiama a schermo. */
  etichetta: string;
  /** Variabile d'ambiente che lo accende, quando la chiave non è nel database. */
  chiaveEnv: string;
  /** Dove si prende la chiave: serve a chi la deve creare. */
  doveSiPrende: string;
}

export const PROVIDER_AI: Record<ProviderAi, DefinizioneProvider> = {
  anthropic: {
    nome: 'anthropic',
    etichetta: 'Anthropic (funzioni AI)',
    chiaveEnv: 'ANTHROPIC_API_KEY',
    doveSiPrende: 'console.anthropic.com → API Keys',
  },
};

/**
 * Fornitore attivo. Un solo valore oggi; la funzione esiste perché il resto
 * del codice non debba sapere come si chiama, e perché domani la scelta possa
 * arrivare da una riga di configurazione senza toccare i chiamanti.
 */
export const PROVIDER_PREDEFINITO: ProviderAi = 'anthropic';

/** Il fornitore richiesto, o quello predefinito se il nome non è noto. */
export function providerAi(nome?: string | null): DefinizioneProvider {
  const chiave = (nome || '').trim() as ProviderAi;
  return PROVIDER_AI[chiave] ?? PROVIDER_AI[PROVIDER_PREDEFINITO];
}
