// LA QUADRATURA DEL RIPARTO (0.258.5). Quattro righe dalla 0.258.6.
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
// distribuibile è il minore fra la cassa disponibile e i debiti ammessi
// dell'ente: è quello che si può davvero distribuire, e il riparto deve
// pareggiare quello.
//
// SEI VERIFICHE, TRE ESITI. `SUPERATA | NON_SUPERATA | NON_VERIFICABILE`: un
// dato che manca non è una verifica superata, è una verifica che non si è
// potuta fare. La tolleranza è un euro, la stessa di `quadraturaCredito`: più
// stretta segnala gli arrotondamenti, più larga nasconde una correzione a mano.
// Per i ranghi la tolleranza è in punti percentuali, perché il confronto è fra
// percentuali di soddisfacimento e non fra importi.
//
// DUE PERIMETRI, LO STESSO UNIVERSO. Il realizzo per classe degli scenari
// (`ScenariPerClasse.liquidazione` e le sue quote) nasce dalla certificazione
// dei debiti dell'ente: riguarda il solo credito dell'ente. La proposta, invece,
// elenca le offerte di tutti i creditori. Sommare tutte le righe e confrontarle
// con quel realizzo mette a confronto due popolazioni diverse: basta un
// creditore terzo in una classe perché la classe risulti «non capiente» senza
// che l'ente abbia offerto più di quanto può incassare. La capienza si calcola
// quindi sulle sole righe segnate come credito dell'ente (`rilevante_per_ente`,
// lo stesso predicato che circoscrive la proposta all'ente destinatario).
//
// LO STESSO PERIMETRO VALE PER LA BASE (0.258.8). La base distribuibile è un
// confronto fra due cifre omogenee: quanto l'ente offre e quanto può
// distribuire. Prendere il totale delle offerte di tutti i creditori e
// metterlo accanto a una cassa che è il realizzo del solo credito dell'ente
// avrebbe lo stesso difetto corretto nella capienza, un livello più su: un
// creditore terzo che offre molto farebbe «non quadrare» un riparto che l'ente
// paga dentro le proprie possibilità. Il totale del riparto si conta quindi
// sulle righe dell'ente, e i debiti ammessi della base sono i loro. Se una
// classe ha un realizzo ma nessuna offerta dell'ente, quel realizzo entra nella
// cassa senza un'offerta da confrontargli: la base è «non verificabile» e nomina
// la classe, la stessa regola della capienza — uno scarto strutturale non è un
// numero che non torna. Il perimetro allargato resta dove si confrontano
// percentuali e non importi: l'ordine dei ranghi.
//
// OGNI RIGA DEVE DIRE UNA COSA DIVERSA. La prima versione ne aveva sei, e due
// erano di troppo:
//   - «offerte e cassa» e «base distribuibile» erano la stessa riga finché il
//     soddisfacimento è parziale: la base è il minore fra cassa e debiti
//     ammessi, quindi con la cassa sotto il dovuto le due verifiche
//     confrontavano lo stesso numero con lo stesso numero. Resta una riga sola,
//     la base, che dice anche di più: quando la cassa copre tutto, l'atteso è il
//     dovuto e non la cassa;
//   - «spese di procedura coperte» era quasi tautologica: le spese non arrivano
//     da fuori, sono il lordo meno il netto delle quote, e quel netto lo
//     calcolano gli scenari dai parametri dell'ente. La riga rifaceva il conto
//     già fatto e poteva fallire solo su un dato interno incoerente. Il loro
//     effetto non sparisce dal documento: la cassa è già al netto delle spese,
//     ed è quella che la base distribuibile confronta.
//
// La riga della tolleranza resta: non è una verifica in più, è la sintesi che
// dice in un colpo d'occhio quanto pesano gli scostamenti delle altre.
//
// Logica pura, con i suoi test.

import { RANGHI, type RangoCredito } from '@/lib/triage/scenari';
import type { ScenariPerClasse } from '@/lib/debitiEnte/classificazioneCredito';
import { formattaEuro } from '@/lib/formato/numeri';
import type { RigaConRango, RangoLegale } from './rangoLegale';

export type EsitoVerificaRiparto = 'SUPERATA' | 'NON_SUPERATA' | 'NON_VERIFICABILE';

export type CodiceVerificaRiparto =
  'CAPENZA_CLASSE' | 'RISPETTO_RANGO' | 'BASE_DISTRIBUIBILE' | 'TOLLERANZA';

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
  /** L'offerta di tutte le righe della proposta: parla della proposta intera. */
  offerto: number | null;
  /** L'offerta delle sole righe dell'ente: è il perimetro omogeneo al realizzo. */
  offertoEnte: number | null;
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
  /** Le offerte di tutte le righe: parla della proposta intera. */
  totaleOfferto: number | null;
  /** I debiti ammessi di tutte le righe: parla della proposta intera. */
  totaleDovuto: number | null;
  /** Le offerte delle sole righe dell'ente: è il perimetro della base. */
  totaleOffertoEnte: number | null;
  /** I debiti ammessi delle sole righe dell'ente: è l'altro lato della base. */
  totaleDovutoEnte: number | null;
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
  // Lo stesso giro, ma solo sulle righe dell'ente: è il numeratore della
  // capienza, l'unico confrontabile con il realizzo che riguarda il suo credito.
  const propostaEnte = new Map<RangoCredito, number>();
  for (const riga of righe) {
    const dovuto = valido(riga.importoDovuto) ? riga.importoDovuto : 0;
    const percentuale = valido(riga.percentualeOfferta) ? riga.percentualeOfferta : 0;
    const rango = rangoDellaProposta(riga.rangoLegale);
    if (!rango) continue;
    const voce = proposta.get(rango) ?? { dovuto: 0, offerto: 0 };
    voce.dovuto += dovuto;
    voce.offerto += (dovuto * percentuale) / 100;
    proposta.set(rango, voce);
    if (riga.rilevantePerEnte) {
      propostaEnte.set(rango, (propostaEnte.get(rango) ?? 0) + (dovuto * percentuale) / 100);
    }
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
      offertoEnte: propostaEnte.has(rango) ? arrotonda(propostaEnte.get(rango)!) : null,
      risorse: risorse.has(rango) ? risorse.get(rango)! : null,
      percentuale: dovuto > 0 && offerto !== null ? arrotonda((offerto / dovuto) * 100) : null,
    };
  });
}

/**
 * La capienza di ogni classe: l'offerta dell'ente contro il realizzo della
 * classe. Due perimetri omogenei, perché il realizzo degli scenari è calcolato
 * sul solo credito dell'ente: le offerte dei creditori terzi non c'entrano con
 * quel realizzo e, sommate, farebbero sforare classi che l'ente paga dentro le
 * proprie possibilità. Se nessuna riga è segnata come credito dell'ente, la
 * verifica è «non verificabile»: senza quel perimetro non c'è nulla da
 * confrontare, e uno zero non sarebbe una risposta.
 *
 * Una classe che dopo il filtro resta senza offerte dell'ente non si conta come
 * zero. Zero è ciò che l'ente offre, non ciò che può incassare: la classe non è
 * stata confrontata, e dichiararla capiente sarebbe una capienza per somma zero.
 * Se nessuna classe sfora e una è rimasta così, la riga è «non verificabile» e
 * le nomina; uno sforamento vero, se c'è, resta comunque «non superata».
 */
function verificaCapienzaClassi(classi: ClasseRiparto[]): VerificaRiparto {
  const etichetta = 'Capienza per classe';
  const comparabili = classi.filter((c) => c.offertoEnte !== null && c.risorse !== null);
  if (comparabili.length === 0) {
    const conRealizzo = classi.filter((c) => c.risorse !== null);
    const nessunaRigaEnte =
      conRealizzo.length > 0 && conRealizzo.every((c) => c.offertoEnte === null);
    return {
      codice: 'CAPENZA_CLASSE',
      etichetta,
      esito: 'NON_VERIFICABILE',
      atteso: '—',
      trovato: '—',
      scostamento: null,
      dettaglio: nessunaRigaEnte
        ? 'La capienza non si verifica: nessuna riga della proposta è segnata come credito dell’ente, e le offerte dei soli creditori terzi non si confrontano con un realizzo che riguarda il credito dell’ente.'
        : 'La capienza non si verifica: nessuna classe ha insieme l’offerta dell’ente e il realizzo netto attribuito dagli scenari.',
    };
  }
  const sforamenti = comparabili
    .map((c) => ({
      classe: c,
      eccesso: arrotonda((c.offertoEnte as number) - (c.risorse as number)),
    }))
    .filter((s) => s.eccesso > TOLLERANZA_RIPARTO_EURO)
    .sort((a, b) => b.eccesso - a.eccesso);

  const senzaOfferteEnte = classi.filter((c) => c.risorse !== null && c.offertoEnte === null);
  if (sforamenti.length === 0 && senzaOfferteEnte.length > 0) {
    const elenco = senzaOfferteEnte.map((c) => `«${c.etichetta}»`).join(', ');
    const una = senzaOfferteEnte.length === 1;
    return {
      codice: 'CAPENZA_CLASSE',
      etichetta,
      esito: 'NON_VERIFICABILE',
      atteso: 'offerta dell’ente ≤ realizzo della classe',
      trovato: `${senzaOfferteEnte.length} classi senza offerte dell’ente`,
      scostamento: null,
      dettaglio: `La capienza non si verifica del tutto: ${elenco} ${
        una ? 'ha' : 'hanno'
      } un realizzo attribuito dagli scenari ma nessuna offerta dell’ente, quindi non si può dire se ${
        una ? 'sia capiente' : 'siano capienti'
      }. Le altre ${comparabili.length} classi non sforano — ma un’offerta che non c’è non è zero, e non è una capienza.`,
    };
  }

  if (sforamenti.length === 0) {
    return {
      codice: 'CAPENZA_CLASSE',
      etichetta,
      esito: 'SUPERATA',
      atteso: 'offerta dell’ente ≤ realizzo della classe',
      trovato: `${comparabili.length} classi a confronto`,
      scostamento: null,
      dettaglio: `Nessuna offerta dell’ente supera il realizzo netto della propria classe (${comparabili.length} classi a confronto, tolleranza ${TOLLERANZA_RIPARTO_EURO} €).`,
    };
  }

  const peggiore = sforamenti[0];
  return {
    codice: 'CAPENZA_CLASSE',
    etichetta,
    esito: 'NON_SUPERATA',
    atteso: euro(peggiore.classe.risorse),
    trovato: euro(peggiore.classe.offertoEnte),
    scostamento: peggiore.eccesso,
    dettaglio: `La classe «${peggiore.classe.etichetta}» riceve dall’ente ${euro(peggiore.classe.offertoEnte)} a fronte di ${euro(peggiore.classe.risorse)} di realizzo attribuito: sfora di ${euro(peggiore.eccesso)}.${
      sforamenti.length > 1 ? ` Altre ${sforamenti.length - 1} classi sforano.` : ''
    }`,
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

/**
 * Il totale del riparto contro la base distribuibile. Anche qui il perimetro è
 * quello delle righe dell'ente (0.258.8): la cassa è il realizzo del solo
 * credito dell'ente, e sommare le offerte dei creditori terzi a quella cassa
 * avrebbe lo stesso difetto corretto nella capienza un livello più su. Se
 * nessuna riga è dell'ente non c'è un totale da confrontare: la verifica è
 * «non verificabile» e lo dice, invece di confrontare due popolazioni diverse e
 * chiamare errore la differenza. Lo stesso vale quando nella cassa entra il
 * realizzo di una classe dove l'ente non offre nulla: la verifica è «non
 * verificabile» e nomina la classe.
 */
function verificaBase(
  totaleOffertoEnte: number | null,
  totaleDovutoEnte: number | null,
  cassa: number | null,
  propostaSenzaRighe: boolean,
  classiScoperte: ClasseRiparto[]
): { verifica: VerificaRiparto; base: number | null } {
  const etichetta = 'Totale del riparto e base distribuibile';
  if (totaleOffertoEnte === null || totaleDovutoEnte === null || cassa === null) {
    const mancante = propostaSenzaRighe
      ? 'la proposta non ha righe'
      : totaleOffertoEnte === null
        ? 'nessuna riga della proposta è segnata come credito dell’ente, e la cassa è il realizzo del solo credito dell’ente: le offerte dei creditori terzi non si confrontano con quel realizzo'
        : cassa === null
          ? 'il realizzo netto non è calcolabile'
          : 'il totale dei debiti ammessi dell’ente non è calcolabile';
    return {
      base: null,
      verifica: {
        codice: 'BASE_DISTRIBUIBILE',
        etichetta,
        esito: 'NON_VERIFICABILE',
        atteso: '—',
        trovato: euro(totaleOffertoEnte),
        scostamento: null,
        dettaglio: `La base distribuibile non si calcola: ${mancante}.`,
      },
    };
  }

  // Una classe con realizzo e senza offerte dell'ente mette nella cassa una
  // cifra a cui non corrisponde nulla da confrontare: lo scarto con il totale
  // delle offerte sarebbe strutturale, non un errore del riparto. Stessa regola
  // della capienza: «non verificabile», con le classi nominate.
  if (classiScoperte.length > 0) {
    const elenco = classiScoperte.map((c) => `«${c.etichetta}»`).join(', ');
    const una = classiScoperte.length === 1;
    return {
      base: null,
      verifica: {
        codice: 'BASE_DISTRIBUIBILE',
        etichetta,
        esito: 'NON_VERIFICABILE',
        atteso: '—',
        trovato: euro(totaleOffertoEnte),
        scostamento: null,
        dettaglio: `La base distribuibile non si calcola: ${elenco} ${
          una ? 'ha' : 'hanno'
        } un realizzo attribuito dagli scenari ma nessuna offerta dell’ente, e quel realizzo entra nella cassa. Il totale delle offerte dell’ente non si confronta con una cassa che comprende classi dove l’ente non offre nulla.`,
      },
    };
  }

  const base = arrotonda(Math.min(cassa, totaleDovutoEnte));
  const delta = arrotonda(totaleOffertoEnte - base);
  // Una riga, due casi: la cifra da sola non direbbe quale dei due sta parlando.
  const percheBase =
    cassa < totaleDovutoEnte
      ? `la cassa disponibile (${euro(cassa)}) non copre i debiti ammessi dell’ente (${euro(
          totaleDovutoEnte
        )}): con un soddisfacimento parziale la base è la cassa`
      : `la cassa disponibile (${euro(cassa)}) copre i debiti ammessi dell’ente (${euro(
          totaleDovutoEnte
        )}): la base è il dovuto, perché non si distribuisce più di quanto si deve`;

  if (Math.abs(delta) <= TOLLERANZA_RIPARTO_EURO) {
    return {
      base,
      verifica: {
        codice: 'BASE_DISTRIBUIBILE',
        etichetta,
        esito: 'SUPERATA',
        atteso: euro(base),
        trovato: euro(totaleOffertoEnte),
        scostamento: delta,
        dettaglio: `Il riparto distribuisce ${euro(
          totaleOffertoEnte
        )} (offerte dell’ente) e pareggia la base distribuibile (${euro(base)}) entro la tolleranza di ${
          TOLLERANZA_RIPARTO_EURO
        } €: ${percheBase}.`,
      },
    };
  }

  return {
    base,
    verifica: {
      codice: 'BASE_DISTRIBUIBILE',
      etichetta,
      esito: 'NON_SUPERATA',
      atteso: euro(base),
      trovato: euro(totaleOffertoEnte),
      scostamento: delta,
      dettaglio: `Il riparto distribuisce ${euro(
        totaleOffertoEnte
      )} (offerte dell’ente) a fronte di una base distribuibile di ${euro(
        base
      )}: ${delta > 0 ? 'si distribuisce' : 'resta non distribuito'} ${euro(
        Math.abs(delta)
      )}. Qui ${percheBase}.`,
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
 * Le verifiche del riparto, dalla proposta e dagli scenari già calcolati.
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

  // Lo stesso totale, sulle sole righe dell'ente: è il perimetro della base,
  // perché la cassa è il realizzo del suo credito e non quello della proposta.
  const righeEnte = righe.filter((r) => r.rilevantePerEnte);
  const totaleDovutoEnte =
    righeEnte.length > 0
      ? arrotonda(
          righeEnte.reduce((a, r) => a + (valido(r.importoDovuto) ? r.importoDovuto : 0), 0)
        )
      : null;
  const totaleOffertoEnte =
    righeEnte.length > 0
      ? arrotonda(
          righeEnte.reduce(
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
  const { verifica: baseVerifica, base } = verificaBase(
    totaleOffertoEnte,
    totaleDovutoEnte,
    cassa,
    righe.length === 0,
    classiRiparto.filter((c) => c.risorse !== null && c.offertoEnte === null)
  );

  // Ognuna dice una cosa diversa: la capienza è un vincolo per classe, il rango
  // è l'ordine delle percentuali, la base è il vincolo sul totale.
  const verificheDiMerito: VerificaRiparto[] = [
    verificaCapienzaClassi(classiRiparto),
    verificaRango(classiRiparto),
    baseVerifica,
  ];
  const verifiche = [...verificheDiMerito, verificaTolleranza(verificheDiMerito)];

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
      ? `Il riparto quadra: tutte e ${verifiche.length} le verifiche sono superate, con la tolleranza dichiarata di ${TOLLERANZA_RIPARTO_EURO} €.`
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
    totaleOffertoEnte,
    totaleDovutoEnte,
    baseDistribuibile: base,
    classi: classiRiparto,
  };
}

/**
 * La tabella delle verifiche in Markdown, per il DOCX. Sta qui e non nel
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
