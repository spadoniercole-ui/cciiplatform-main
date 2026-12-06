// LA QUADRATURA DEL RIPARTO (0.258.5).
//
// `quadraturaCredito` confronta la stessa cifra fra fonti diverse. Qui si
// controlla un'altra cosa: il riparto — le offerte della proposta, la cassa che
// le deve pagare, il realizzo per classe, le spese e l'ordine dei ranghi. È il
// conto che un revisore rifà a mano prima di firmare, e il suo valore non è
// dire «va bene»: è dire **quale numero non torna e di quanto**.
//
// LA CASSA NON È UN CAMPO NUOVO. Non esiste una tabella della cassa della
// procedura, e inventarne una sarebbe un dato di nessuno. La cassa disponibile
// è il realizzo netto che gli scenari già calcolano per classe
// (`ScenariPerClasse.liquidazione`): il lordo meno le spese di procedura. Se
// quel realizzo non è calcolabile, la verifica è «non verificabile», mai zero.
//
// LA BASE DISTRIBUIBILE, NON IL TOTALE DEI DEBITI. Con un soddisfacimento
// parziale le offerte non possono coincidere con il totale dei debiti ammessi,
// e chiederlo segnalerebbe come errore ogni accordo parziale. La base
// distribuibile è il minore fra la cassa disponibile e i debiti ammessi: è
// quello che si può davvero distribuire, e il riparto deve pareggiare quello.
//
// SEI VERIFICHE, TRE ESITI. `SUPERATA | NON_SUPERATA | NON_VERIFICABILE`: un
// dato che manca non è una verifica superata, è una verifica che non si è
// potuta fare. La tolleranza è un euro, la stessa di `quadraturaCredito`: più
// stretta segnala gli arrotondamenti, più larga nasconde una correzione a mano.
// Per i ranghi la tolleranza è in punti percentuali, perché il confronto è fra
// percentuali di soddisfacimento e non fra importi.
//
// Logica pura, con i suoi test.

import { RANGHI, type RangoCredito } from '@/lib/triage/scenari';
import type { ScenariPerClasse } from '@/lib/debitiEnte/classificazioneCredito';
import { formattaEuro } from '@/lib/formato/numeri';
import type { RigaConRango, RangoLegale } from './rangoLegale';

export type EsitoVerificaRiparto = 'SUPERATA' | 'NON_SUPERATA' | 'NON_VERIFICABILE';

export type CodiceVerificaRiparto =
  | 'OFFERTE_CASSA'
  | 'CAPENZA_CLASSE'
  | 'SPESE_COPERTE'
  | 'RISPETTO_RANGO'
  | 'BASE_DISTRIBUIBILE'
  | 'TOLLERANZA';

export interface VerificaRiparto {
  codice: CodiceVerificaRiparto;
  etichetta: string;
  esito: EsitoVerificaRiparto;
  /** Il valore che la verifica si aspetta, già scritto (euro o percentuale). */
  atteso: string;
  /** Il valore trovato, già scritto; «—» quando non c'è. */
  trovato: string;
  /** Lo scostamento in euro, quando la verifica ne ha uno. */
  scostamento: number | null;
  dettaglio: string;
}

/** Le classi del riparto viste dai due lati: l'offerta e il realizzo. */
export interface ClasseRiparto {
  rango: RangoCredito;
  etichetta: string;
  dovuto: number;
  offerto: number | null;
  /** Realizzo netto attribuito alla classe dagli scenari. */
  risorse: number | null;
  percentuale: number | null;
}

export interface QuadraturaRiparto {
  verifiche: VerificaRiparto[];
  esito: EsitoVerificaRiparto;
  tolleranzaEuro: number;
  dettaglio: string;
  cassaDisponibile: number | null;
  totaleOfferto: number | null;
  totaleDovuto: number | null;
  baseDistribuibile: number | null;
  classi: ClasseRiparto[];
}

export const TOLLERANZA_RIPARTO_EURO = 1;

/**
 * La tolleranza del confronto fra percentuali, in punti. Non è una soglia di
 * merito: è la polvere degli arrotondamenti dei centesimi, che altrimenti
 * farebbe risultare «fuori ordine» due classi pagate allo stesso modo.
 */
export const TOLLERANZA_RANGO_PUNTI = 0.01;

export const ETICHETTA_ESITO_RIPARTO: Record<EsitoVerificaRiparto, string> = {
  SUPERATA: 'Superata',
  NON_SUPERATA: 'Non superata',
  NON_VERIFICABILE: 'Non verificabile',
};

/** L'ordine legale dei ranghi dello scenario, dal primo all'ultimo. */
const ORDINE_RANGHI: RangoCredito[] = [
  'PREDEDUCIBILE',
  'PRIVILEGIATO',
  'CHIROGRAFARIO',
  'POSTERGATO',
];

const arrotonda = (n: number) => Math.round(n * 100) / 100;

const valido = (n: number | null | undefined): n is number =>
  typeof n === 'number' && Number.isFinite(n);

const euro = (n: number | null) => (n === null ? '—' : formattaEuro(n));

const punti = (n: number) => `${String(arrotonda(n)).replace('.', ',')}%`;

const etichettaRangoScenario = (rango: RangoCredito): string =>
  RANGHI.find((r) => r.codice === rango)?.etichetta ?? rango;

/**
 * Il rango dello scenario che corrisponde al rango legale della riga. I tre
 * privilegi della proposta (ipoteca, generale, non specificato) sono lo stesso
 * livello nella scala a quattro gradi che gli scenari conoscono: collassarli è
 * la classificazione di legge, non una scelta di comodo. Un rango nullo o
 * sconosciuto resta fuori: non gli si attribuisce un grado.
 */
export function rangoDellaProposta(rango: RangoLegale | null): RangoCredito | null {
  switch (rango) {
    case 'PREDEDUCIBILE':
      return 'PREDEDUCIBILE';
    case 'PRIVILEGIATO_IPOTECA':
    case 'PRIVILEGIATO_GENERALE':
    case 'PRIVILEGIATO':
      return 'PRIVILEGIATO';
    case 'CHIROGRAFARIO':
      return 'CHIROGRAFARIO';
    case 'POSTERGATO':
      return 'POSTERGATO';
    default:
      return null;
  }
}

export interface InputQuadraturaRiparto {
  /** Le righe della proposta: dovuto, percentuale offerta e rango legale. */
  righe: RigaConRango[];
  /** Le due ipotesi per classe: da qui vengono il realizzo e le spese. */
  classi: ScenariPerClasse | null;
  /**
   * Il realizzo netto disponibile. Se non è indicato si legge da
   * `classi.liquidazione`: è la stessa cifra, e non se ne introduce un'altra.
   */
  cassaDisponibile?: number | null;
}

/** Le classi del riparto, con l'offerta della proposta e il realizzo degli scenari. */
function classiDelRiparto(righe: RigaConRango[], classi: ScenariPerClasse | null): ClasseRiparto[] {
  const proposta = new Map<RangoCredito, { dovuto: number; offerto: number }>();
  for (const riga of righe) {
    const dovuto = valido(riga.importoDovuto) ? riga.importoDovuto : 0;
    const percentuale = valido(riga.percentualeOfferta) ? riga.percentualeOfferta : 0;
    const rango = rangoDellaProposta(riga.rangoLegale);
    if (!rango) continue;
    const voce = proposta.get(rango) ?? { dovuto: 0, offerto: 0 };
    voce.dovuto += dovuto;
    voce.offerto += (dovuto * percentuale) / 100;
    proposta.set(rango, voce);
  }

  const risorse = new Map<RangoCredito, number | null>();
  for (const quota of classi?.quote ?? []) {
    if (risorse.get(quota.rango) === null) continue;
    if (!valido(quota.nettoLiquidazione)) {
      risorse.set(quota.rango, null);
      continue;
    }
    risorse.set(quota.rango, arrotonda((risorse.get(quota.rango) ?? 0) + quota.nettoLiquidazione));
  }

  return ORDINE_RANGHI.filter((rango) => proposta.has(rango) || risorse.has(rango)).map((rango) => {
    const voce = proposta.get(rango) ?? null;
    const dovuto = voce ? arrotonda(voce.dovuto) : 0;
    const offerto = voce ? arrotonda(voce.offerto) : null;
    return {
      rango,
      etichetta: etichettaRangoScenario(rango),
      dovuto,
      offerto,
      risorse: risorse.has(rango) ? risorse.get(rango)! : null,
      percentuale: dovuto > 0 && offerto !== null ? arrotonda((offerto / dovuto) * 100) : null,
    };
  });
}

function verificaOfferteCassa(totaleOfferto: number | null, cassa: number | null): VerificaRiparto {
  const etichetta = 'Somma delle offerte e cassa disponibile';
  if (totaleOfferto === null || cassa === null) {
    const mancante =
      totaleOfferto === null ? 'la proposta non ha righe' : 'il realizzo netto non è calcolabile';
    return {
      codice: 'OFFERTE_CASSA',
      etichetta,
      esito: 'NON_VERIFICABILE',
      atteso: euro(cassa),
      trovato: euro(totaleOfferto),
      scostamento: null,
      dettaglio: `La somma delle offerte non si confronta con la cassa: ${mancante}.`,
    };
  }
  const delta = arrotonda(totaleOfferto - cassa);
  return {
    codice: 'OFFERTE_CASSA',
    etichetta,
    esito: Math.abs(delta) <= TOLLERANZA_RIPARTO_EURO ? 'SUPERATA' : 'NON_SUPERATA',
    atteso: euro(cassa),
    trovato: euro(totaleOfferto),
    scostamento: delta,
    dettaglio:
      Math.abs(delta) <= TOLLERANZA_RIPARTO_EURO
        ? `Le offerte (${euro(totaleOfferto)}) pareggiano la cassa disponibile (${euro(cassa)}) entro la tolleranza di ${TOLLERANZA_RIPARTO_EURO} €.`
        : `Le offerte (${euro(totaleOfferto)}) non pareggiano la cassa disponibile (${euro(cassa)}): ${
            delta > 0 ? 'si distribuisce' : 'resta non distribuito'
          } ${euro(Math.abs(delta))}.`,
  };
}

function verificaCapienzaClassi(classi: ClasseRiparto[]): VerificaRiparto {
  const etichetta = 'Capienza per classe';
  const comparabili = classi.filter((c) => c.offerto !== null && c.risorse !== null);
  if (comparabili.length === 0) {
    return {
      codice: 'CAPENZA_CLASSE',
      etichetta,
      esito: 'NON_VERIFICABILE',
      atteso: '—',
      trovato: '—',
      scostamento: null,
      dettaglio:
        'La capienza non si verifica: nessuna classe ha insieme l’offerta della proposta e il realizzo netto attribuito dagli scenari.',
    };
  }
  const sforamenti = comparabili
    .map((c) => ({
      classe: c,
      eccesso: arrotonda((c.offerto as number) - (c.risorse as number)),
    }))
    .filter((s) => s.eccesso > TOLLERANZA_RIPARTO_EURO)
    .sort((a, b) => b.eccesso - a.eccesso);

  if (sforamenti.length === 0) {
    return {
      codice: 'CAPENZA_CLASSE',
      etichetta,
      esito: 'SUPERATA',
      atteso: 'offerta ≤ realizzo della classe',
      trovato: `${comparabili.length} classi a confronto`,
      scostamento: null,
      dettaglio: `Nessuna offerta supera il realizzo netto della propria classe (${comparabili.length} classi a confronto, tolleranza ${TOLLERANZA_RIPARTO_EURO} €).`,
    };
  }

  const peggiore = sforamenti[0];
  return {
    codice: 'CAPENZA_CLASSE',
    etichetta,
    esito: 'NON_SUPERATA',
    atteso: euro(peggiore.classe.risorse),
    trovato: euro(peggiore.classe.offerto),
    scostamento: peggiore.eccesso,
    dettaglio: `La classe «${peggiore.classe.etichetta}» riceve ${euro(peggiore.classe.offerto)} a fronte di ${euro(peggiore.classe.risorse)} di realizzo attribuito: sfora di ${euro(peggiore.eccesso)}.${
      sforamenti.length > 1 ? ` Altre ${sforamenti.length - 1} classi sforano.` : ''
    }`,
  };
}

function verificaSpese(classi: ScenariPerClasse | null, cassa: number | null): VerificaRiparto {
  const etichetta = 'Spese di procedura coperte';
  const quote = classi?.quote ?? [];
  const completa =
    quote.length > 0 &&
    quote.every(
      (q) => valido(q.importo) && valido(q.tassoLiquidazionePct) && valido(q.nettoLiquidazione)
    );

  if (!completa) {
    return {
      codice: 'SPESE_COPERTE',
      etichetta,
      esito: 'NON_VERIFICABILE',
      atteso: '—',
      trovato: '—',
      scostamento: null,
      dettaglio:
        'Il realizzo lordo e le spese non si ricavano: mancano le quote per classe o il tasso di realizzo di una di esse.',
    };
  }

  const lordo = arrotonda(
    quote.reduce(
      (a, q) => a + ((q.importo as number) * (q.tassoLiquidazionePct as number)) / 100,
      0
    )
  );
  const netto = arrotonda(quote.reduce((a, q) => a + (q.nettoLiquidazione as number), 0));
  const spese = arrotonda(lordo - netto);

  if (spese < -TOLLERANZA_RIPARTO_EURO) {
    return {
      codice: 'SPESE_COPERTE',
      etichetta,
      esito: 'NON_SUPERATA',
      atteso: euro(lordo),
      trovato: euro(spese),
      scostamento: spese,
      dettaglio: `Le spese risultano negative (${euro(spese)}): il realizzo netto supera quello lordo, quindi il dato non è coerente.`,
    };
  }

  if (cassa !== null && Math.abs(arrotonda(cassa - netto)) > TOLLERANZA_RIPARTO_EURO) {
    return {
      codice: 'SPESE_COPERTE',
      etichetta,
      esito: 'NON_SUPERATA',
      atteso: euro(netto),
      trovato: euro(cassa),
      scostamento: arrotonda(cassa - netto),
      dettaglio: `La cassa disponibile (${euro(cassa)}) non è il realizzo netto delle classi (${euro(netto)}): la differenza di ${euro(Math.abs(arrotonda(cassa - netto)))} non è coperta da una spiegazione.`,
    };
  }

  const incidenza = lordo > 0 ? arrotonda((spese / lordo) * 100) : 0;
  return {
    codice: 'SPESE_COPERTE',
    etichetta,
    esito: 'SUPERATA',
    atteso: euro(lordo),
    trovato: euro(spese),
    scostamento: 0,
    dettaglio: `Il realizzo lordo (${euro(lordo)}) copre le spese di procedura (${euro(spese)}, ${punti(incidenza)} del lordo): restano ${euro(netto)}, che sono la cassa disponibile.`,
  };
}

function verificaRango(classi: ClasseRiparto[]): VerificaRiparto {
  const etichetta = 'Rispetto del rango';
  const conPercentuale = classi.filter((c) => c.percentuale !== null);
  if (conPercentuale.length < 2) {
    return {
      codice: 'RISPETTO_RANGO',
      etichetta,
      esito: 'NON_VERIFICABILE',
      atteso: '—',
      trovato: '—',
      scostamento: null,
      dettaglio:
        'Il rispetto del rango non si verifica: servono almeno due classi con una percentuale di offerta calcolabile.',
    };
  }

  const violazioni: { superiore: ClasseRiparto; inferiore: ClasseRiparto; eccesso: number }[] = [];
  for (let i = 1; i < conPercentuale.length; i += 1) {
    const superiore = conPercentuale[i - 1];
    const inferiore = conPercentuale[i];
    const eccesso = arrotonda(
      (inferiore.percentuale as number) - (superiore.percentuale as number)
    );
    if (eccesso > TOLLERANZA_RANGO_PUNTI) violazioni.push({ superiore, inferiore, eccesso });
  }

  if (violazioni.length === 0) {
    return {
      codice: 'RISPETTO_RANGO',
      etichetta,
      esito: 'SUPERATA',
      atteso: 'nessuna classe inferiore sopra la superiore',
      trovato: `${conPercentuale.length} classi a confronto`,
      scostamento: null,
      dettaglio: `Nessuna classe di rango inferiore è pagata più della superiore (${conPercentuale.length} classi a confronto).`,
    };
  }

  const peggiore = violazioni.sort((a, b) => b.eccesso - a.eccesso)[0];
  return {
    codice: 'RISPETTO_RANGO',
    etichetta,
    esito: 'NON_SUPERATA',
    atteso: `${punti(peggiore.superiore.percentuale as number)} (${peggiore.superiore.etichetta})`,
    trovato: `${punti(peggiore.inferiore.percentuale as number)} (${peggiore.inferiore.etichetta})`,
    scostamento: null,
    dettaglio: `La classe «${peggiore.inferiore.etichetta}» è pagata al ${punti(
      peggiore.inferiore.percentuale as number
    )}, più della superiore «${peggiore.superiore.etichetta}» (${punti(
      peggiore.superiore.percentuale as number
    )}): ${punti(peggiore.eccesso)} in più. Nessuna classe di rango inferiore può essere pagata più della superiore.`,
  };
}

function verificaBase(
  totaleOfferto: number | null,
  totaleDovuto: number | null,
  cassa: number | null
): { verifica: VerificaRiparto; base: number | null } {
  const etichetta = 'Totale del riparto e base distribuibile';
  if (totaleOfferto === null || totaleDovuto === null || cassa === null) {
    return {
      base: null,
      verifica: {
        codice: 'BASE_DISTRIBUIBILE',
        etichetta,
        esito: 'NON_VERIFICABILE',
        atteso: '—',
        trovato: euro(totaleOfferto),
        scostamento: null,
        dettaglio:
          'La base distribuibile non si calcola: servono la cassa disponibile e il totale dei debiti ammessi, e qui ne manca almeno uno.',
      },
    };
  }

  const base = arrotonda(Math.min(cassa, totaleDovuto));
  const delta = arrotonda(totaleOfferto - base);
  return {
    base,
    verifica: {
      codice: 'BASE_DISTRIBUIBILE',
      etichetta,
      esito: Math.abs(delta) <= TOLLERANZA_RIPARTO_EURO ? 'SUPERATA' : 'NON_SUPERATA',
      atteso: euro(base),
      trovato: euro(totaleOfferto),
      scostamento: delta,
      dettaglio: `Il riparto distribuisce ${euro(totaleOfferto)}; la base distribuibile è ${euro(
        base
      )}, il minore fra la cassa disponibile (${euro(cassa)}) e i debiti ammessi (${euro(
        totaleDovuto
      )}). Con un soddisfacimento parziale il confronto è con la cassa, non con il totale dei debiti ammessi.`,
    },
  };
}

function verificaTolleranza(verifiche: VerificaRiparto[]): VerificaRiparto {
  const etichetta = 'Tolleranza dichiarata';
  const calcolabili = verifiche.filter((v) => v.esito !== 'NON_VERIFICABILE');
  if (calcolabili.length === 0) {
    return {
      codice: 'TOLLERANZA',
      etichetta,
      esito: 'NON_VERIFICABILE',
      atteso: `${TOLLERANZA_RIPARTO_EURO} €`,
      trovato: '—',
      scostamento: null,
      dettaglio: `La tolleranza è ${TOLLERANZA_RIPARTO_EURO} €, ma nessuna verifica è calcolabile: non c'è uno scostamento da confrontare.`,
    };
  }

  const fallite = calcolabili.filter((v) => v.esito === 'NON_SUPERATA');
  const scostamenti = calcolabili
    .map((v) => (v.scostamento === null ? 0 : Math.abs(v.scostamento)))
    .filter((n) => Number.isFinite(n));
  const massimo = scostamenti.length > 0 ? arrotonda(Math.max(...scostamenti)) : 0;

  if (fallite.length > 0) {
    return {
      codice: 'TOLLERANZA',
      etichetta,
      esito: 'NON_SUPERATA',
      atteso: `${TOLLERANZA_RIPARTO_EURO} €`,
      trovato: euro(massimo),
      scostamento: massimo,
      dettaglio: `Tolleranza ${TOLLERANZA_RIPARTO_EURO} €: ${fallite.length} ${
        fallite.length === 1 ? 'verifica la supera' : 'verifiche la superano'
      } (${fallite.map((v) => v.etichetta).join(', ')}).${
        massimo > 0 ? ` Lo scostamento più grande è ${euro(massimo)}.` : ''
      }`,
    };
  }

  return {
    codice: 'TOLLERANZA',
    etichetta,
    esito: 'SUPERATA',
    atteso: `${TOLLERANZA_RIPARTO_EURO} €`,
    trovato: euro(massimo),
    scostamento: massimo,
    dettaglio: `Tolleranza ${TOLLERANZA_RIPARTO_EURO} €: nessuna delle ${calcolabili.length} verifiche calcolabili la supera.${
      massimo > 0 ? ` Lo scostamento più grande è ${euro(massimo)}.` : ''
    }`,
  };
}

/**
 * Le sei verifiche del riparto, dalla proposta e dagli scenari già calcolati.
 * Non legge il database e non inventa una cassa: se un numero manca, la
 * verifica che lo usa è «non verificabile» e lo dice.
 */
export function quadraturaRiparto(input: InputQuadraturaRiparto): QuadraturaRiparto {
  const { righe, classi } = input;
  const cassa = valido(input.cassaDisponibile)
    ? arrotonda(input.cassaDisponibile)
    : (classi?.liquidazione ?? null);

  const totaleDovuto =
    righe.length > 0
      ? arrotonda(righe.reduce((a, r) => a + (valido(r.importoDovuto) ? r.importoDovuto : 0), 0))
      : null;
  const totaleOfferto =
    righe.length > 0
      ? arrotonda(
          righe.reduce(
            (a, r) =>
              a +
              ((valido(r.importoDovuto) ? r.importoDovuto : 0) *
                (valido(r.percentualeOfferta) ? r.percentualeOfferta : 0)) /
                100,
            0
          )
        )
      : null;

  const classiRiparto = classiDelRiparto(righe, classi);
  const { verifica: baseVerifica, base } = verificaBase(totaleOfferto, totaleDovuto, cassa);

  const primeCinque: VerificaRiparto[] = [
    verificaOfferteCassa(totaleOfferto, cassa),
    verificaCapienzaClassi(classiRiparto),
    verificaSpese(classi, cassa),
    verificaRango(classiRiparto),
    baseVerifica,
  ];
  const verifiche = [...primeCinque, verificaTolleranza(primeCinque)];

  const fallite = verifiche.filter((v) => v.esito === 'NON_SUPERATA');
  const nonVerificabili = verifiche.filter((v) => v.esito === 'NON_VERIFICABILE');
  const esito: EsitoVerificaRiparto =
    fallite.length > 0
      ? 'NON_SUPERATA'
      : nonVerificabili.length > 0
        ? 'NON_VERIFICABILE'
        : 'SUPERATA';

  const dettaglio =
    esito === 'SUPERATA'
      ? `Il riparto quadra: sei verifiche su sei superate, con la tolleranza dichiarata di ${TOLLERANZA_RIPARTO_EURO} €.`
      : esito === 'NON_SUPERATA'
        ? `Il riparto non quadra: ${fallite
            .map((v) => v.etichetta.toLowerCase())
            .join(', ')}. Il numero che non torna è nella riga rossa.`
        : `La quadratura del riparto non si verifica: ${nonVerificabili.length} ${
            nonVerificabili.length === 1 ? 'verifica è' : 'verifiche sono'
          } senza i dati necessari. Un dato che manca non è una verifica superata.`;

  return {
    verifiche,
    esito,
    tolleranzaEuro: TOLLERANZA_RIPARTO_EURO,
    dettaglio,
    cassaDisponibile: cassa,
    totaleOfferto,
    totaleDovuto,
    baseDistribuibile: base,
    classi: classiRiparto,
  };
}

/**
 * La tabella delle sei verifiche in Markdown, per il DOCX. Sta qui e non nel
 * generatore del documento perché il testo della tabella è parte del controllo:
 * se cambia una verifica, cambia in un posto solo.
 */
export function tabellaQuadraturaRiparto(quadratura: QuadraturaRiparto): string {
  const righe = quadratura.verifiche.map(
    (v) => `| ${v.etichetta} | ${ETICHETTA_ESITO_RIPARTO[v.esito]} | ${v.atteso} | ${v.trovato} |`
  );
  return [
    '## Quadratura del riparto',
    '',
    '| Verifica | Esito | Atteso | Trovato |',
    '| --- | --- | --- | --- |',
    ...righe,
    '',
    quadratura.dettaglio,
  ].join('\n');
}
