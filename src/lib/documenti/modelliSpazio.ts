// IL MODELLO DOCUMENTO DELLO SPAZIO (0.258.10).
//
// Il testo di un documento di corredo lo scrive l'AI; la sua FORMA, invece,
// cambia da studio a studio. Qui vive il controllo del modello che lo spazio
// salva nel suo schema: un `ModelloDocumento` (titolo + blocchi con variabili)
// scritto in JSON dalla pagina dei parametri.
//
// LA REGOLA. Se lo spazio ha un modello predefinito per quel tipo, il DOCX ha
// quella forma; se non ce l'ha, resta il percorso di sempre (testo dell'AI
// convertito da `daTesto`). Un modello storto non deve rompere il download:
// chi lo salva lo vede rifiutato con il motivo, e chi scarica trova il vecchio
// percorso.
//
// Logica pura, con i suoi test.

import {
  ErroreModello,
  variabiliDelModello,
  type Allineamento,
  type BloccoDocumento,
  type ModelloDocumento,
} from './modello';
import type { TipoDocumentoCorredo } from '@/lib/documentiCorredo/costanti';

/** I quattro tipi di `DOCUMENTI_CORREDO`: la relazione non è un corredo. */
export type TipoModelloDocumento = TipoDocumentoCorredo;

export const TIPI_MODELLO: readonly TipoModelloDocumento[] = [
  'ASSEVERAZIONE',
  'CONVOCAZIONE',
  'VERBALE',
  'MEMORIA',
];

/** Le variabili che il generatore del DOCX riempie da sé. */
export const VARIABILI_NOTE = ['azienda', 'data'] as const;

export interface ModelloDocumentoSpazio {
  id: number;
  tipo: TipoModelloDocumento;
  nome: string;
  contenuto: ModelloDocumento;
  predefinito: boolean;
  aggiornatoIl: string | null;
}

export function tipoModelloValido(valore: string): valore is TipoModelloDocumento {
  return (TIPI_MODELLO as readonly string[]).includes(valore);
}

const ALLINEAMENTI: readonly Allineamento[] = ['sinistra', 'centro', 'destra'];

function testoRichiesto(valore: unknown, dove: string): string {
  if (typeof valore !== 'string' || valore.trim() === '') {
    throw new ErroreModello(`${dove}: serve un testo, e non può essere vuoto.`);
  }
  return valore;
}

function elencoDiTesti(valore: unknown, dove: string): string[] {
  if (!Array.isArray(valore) || valore.length === 0) {
    throw new ErroreModello(`${dove}: serve un elenco con almeno una voce.`);
  }
  return valore.map((voce, i) => testoRichiesto(voce, `${dove}, voce ${i + 1}`));
}

function validaBlocco(grezzo: unknown, indice: number): BloccoDocumento {
  const dove = `Blocco ${indice + 1}`;
  if (typeof grezzo !== 'object' || grezzo === null || Array.isArray(grezzo)) {
    throw new ErroreModello(`${dove}: non è un oggetto.`);
  }
  const blocco = grezzo as Record<string, unknown>;
  const tipo = blocco.tipo;

  switch (tipo) {
    case 'titolo':
    case 'sottotitolo':
      return { tipo, testo: testoRichiesto(blocco.testo, `${dove} (${tipo})`) };
    case 'paragrafo': {
      const allineamento = blocco.allineamento;
      if (allineamento !== undefined && !ALLINEAMENTI.includes(allineamento as Allineamento)) {
        throw new ErroreModello(
          `${dove} (paragrafo): allineamento «${String(allineamento)}» non ammesso: usa sinistra, centro o destra.`
        );
      }
      return {
        tipo: 'paragrafo',
        testo: testoRichiesto(blocco.testo, `${dove} (paragrafo)`),
        ...(allineamento ? { allineamento: allineamento as Allineamento } : {}),
      };
    }
    case 'elenco':
      return { tipo: 'elenco', voci: elencoDiTesti(blocco.voci, `${dove} (elenco)`) };
    case 'tabella': {
      const intestazioni = elencoDiTesti(blocco.intestazioni, `${dove} (tabella)`);
      if (!Array.isArray(blocco.righe)) {
        throw new ErroreModello(`${dove} (tabella): «righe» deve essere un elenco.`);
      }
      const righe = (blocco.righe as unknown[]).map((riga, r) => {
        if (!Array.isArray(riga) || riga.length !== intestazioni.length) {
          throw new ErroreModello(
            `${dove} (tabella), riga ${r + 1}: ${Array.isArray(riga) ? riga.length : 0} celle per ${intestazioni.length} intestazioni.`
          );
        }
        return riga.map((cella, c) =>
          testoRichiesto(cella, `${dove}, riga ${r + 1}, cella ${c + 1}`)
        );
      });
      const nota = blocco.nota;
      if (nota !== undefined && typeof nota !== 'string') {
        throw new ErroreModello(`${dove} (tabella): «nota» deve essere un testo.`);
      }
      return {
        tipo: 'tabella',
        intestazioni,
        righe,
        ...(nota !== undefined ? { nota } : {}),
      };
    }
    case 'salto':
      return { tipo: 'salto' };
    default:
      throw new ErroreModello(
        `${dove}: tipo «${String(tipo ?? '')}» non riconosciuto: usa titolo, sottotitolo, paragrafo, elenco, tabella o salto.`
      );
  }
}

/**
 * Controlla un modello arrivato da fuori e ne restituisce la copia pulita:
 * solo i campi previsti, così in `modelli_documento.contenuto` non finiscono
 * chiavi che il generatore non legge.
 */
export function validaModelloDocumento(grezzo: unknown): ModelloDocumento {
  if (typeof grezzo !== 'object' || grezzo === null || Array.isArray(grezzo)) {
    throw new ErroreModello('Il modello deve essere un oggetto con «titolo» e «blocchi».');
  }
  const oggetto = grezzo as Record<string, unknown>;
  const titolo = testoRichiesto(oggetto.titolo, 'Titolo');
  if (!Array.isArray(oggetto.blocchi) || oggetto.blocchi.length === 0) {
    throw new ErroreModello('«blocchi» deve essere un elenco con almeno un blocco.');
  }
  const blocchi = (oggetto.blocchi as unknown[]).map(validaBlocco);
  return { titolo, blocchi };
}

/** Dal testo della textarea al modello: il JSON storto è un errore spiegato, non un crash. */
export function leggiModelloDaTesto(json: string): ModelloDocumento {
  let letto: unknown;
  try {
    letto = JSON.parse(json);
  } catch (errore) {
    throw new ErroreModello(`Il contenuto non è JSON valido: ${(errore as Error).message}`);
  }
  return validaModelloDocumento(letto);
}

/**
 * Il modello che il DOCX deve usare per quel tipo: quello predefinito, se c'è.
 * Nessun predefinito significa «percorso di codice», cioè il testo dell'AI.
 */
export function modelloPredefinito(
  modelli: readonly ModelloDocumentoSpazio[],
  tipo: TipoModelloDocumento
): ModelloDocumento | null {
  const trovato = modelli.find((m) => m.tipo === tipo && m.predefinito);
  return trovato ? trovato.contenuto : null;
}

/** Le variabili chieste dal modello che il generatore non sa riempire da solo. */
export function variabiliSenzaValore(modello: ModelloDocumento): string[] {
  const note = new Set<string>(VARIABILI_NOTE);
  return variabiliDelModello(modello).filter((chiave) => !note.has(chiave));
}
