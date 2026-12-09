// LA CHECKLIST DOCUMENTALE DEL REDIGENTE (0.258.11).
//
// Sul percorso ente le richieste di documenti esistono già
// (`src/lib/posizionePratica/richieste.ts`): nascono dalle lacune e riguardano
// ente → azienda. Qui è l'altra cosa: la lista dei documenti che chi redige la
// proposta deve farsi dare dal debitore, divisa in 7 sezioni, con ciò che ogni
// documento serve a chiudere.
//
// ATTENZIONE — LE VOCI SONO UNA BOZZA. I 29 titoli, i codici e le frasi «a cosa
// serve» sono scritti per dare al committente qualcosa di concreto da
// correggere. I riferimenti normativi NON sono inventati: il campo
// `riferimento` resta `null` finché non arrivano dal dossier o dal committente,
// come chiede il piano. Riempirlo è l'unica modifica da fare qui per chiudere
// il punto.
//
// Logica pura: nessun accesso al database, nessuna chiamata al modello.

export type CodiceSezione =
  | 'ANAGRAFICA'
  | 'CONTABILE'
  | 'INDEBITAMENTO'
  | 'PATRIMONIO'
  | 'CONTENZIOSO'
  | 'PERSONALE_FISCO'
  | 'PROPOSTA';

export interface SezioneCatalogo {
  codice: CodiceSezione;
  titolo: string;
  descrizione: string;
}

export const SEZIONI: SezioneCatalogo[] = [
  {
    codice: 'ANAGRAFICA',
    titolo: 'Anagrafica e soci',
    descrizione: 'Chi è il debitore, chi lo rappresenta e chi ne ha il controllo.',
  },
  {
    codice: 'CONTABILE',
    titolo: 'Situazione contabile',
    descrizione: 'I numeri da cui partono indici, piano e test pratico.',
  },
  {
    codice: 'INDEBITAMENTO',
    titolo: 'Indebitamento',
    descrizione: 'Ogni creditore, ogni importo: la base della quadratura.',
  },
  {
    codice: 'PATRIMONIO',
    titolo: 'Patrimonio e garanzie',
    descrizione: 'Che cosa può essere aggredito e che cosa è già impegnato.',
  },
  {
    codice: 'CONTENZIOSO',
    titolo: 'Contenzioso e protesti',
    descrizione: 'Cause, decreti, esecuzioni e protesti che cambiano il quadro.',
  },
  {
    codice: 'PERSONALE_FISCO',
    titolo: 'Personale e fisco',
    descrizione: 'Debiti verso erario, contributi e lavoratori.',
  },
  {
    codice: 'PROPOSTA',
    titolo: 'Proposta e piano',
    descrizione: 'Gli atti che il professionista produce, non quelli che riceve.',
  },
];

/** Da dove il documento può arrivare: caricato, dall’ente o dal professionista. */
export type Canale = 'CARICAMENTO' | 'ENTE' | 'PROFESSIONISTA';

export interface VoceCatalogo {
  codice: string;
  sezione: CodiceSezione;
  titolo: string;
  /** A che cosa serve: la frase che finisce nella richiesta al debitore. */
  cosaServe: string;
  obbligatoria: boolean;
  canali: Canale[];
  /**
   * Il riferimento normativo. `null` finché non arriva dal dossier o dal
   * committente: il piano vieta di inventarlo.
   */
  riferimento: string | null;
}

export const CATALOGO: VoceCatalogo[] = [
  // 1. Anagrafica e soci (4)
  {
    codice: 'ANA_VISURA',
    sezione: 'ANAGRAFICA',
    titolo: 'Visura camerale aggiornata',
    cosaServe: 'Dice forma giuridica, sede, attività, amministratori e poteri di firma.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'ANA_ATTO_STATUTO',
    sezione: 'ANAGRAFICA',
    titolo: 'Atto costitutivo e statuto vigente',
    cosaServe: 'Dice chi può decidere la proposta: assemblea, soci, organo amministrativo.',
    obbligatoria: true,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'ANA_POTERI_FIRMA',
    sezione: 'ANAGRAFICA',
    titolo: 'Procura o verbale dei poteri di firma',
    cosaServe: 'Dimostra che chi firma la proposta ha il potere di farlo.',
    obbligatoria: true,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'ANA_SOCI',
    sezione: 'ANAGRAFICA',
    titolo: 'Elenco soci e titolari effettivi',
    cosaServe: 'Serve per la composizione del nucleo e per il controllo dei conflitti.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },

  // 2. Situazione contabile (4)
  {
    codice: 'CONT_ULTIMO_BILANCIO',
    sezione: 'CONTABILE',
    titolo: 'Ultimo bilancio depositato con nota integrativa',
    cosaServe: 'È la base di indici, test pratico e piano di rientro.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'CONT_BILANCI_PRECEDENTI',
    sezione: 'CONTABILE',
    titolo: 'Bilanci dei due esercizi precedenti',
    cosaServe: 'Senza due esercizi non si calcolano le variazioni né il confronto con il settore.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'CONT_SITUAZIONE_AGGIORNATA',
    sezione: 'CONTABILE',
    titolo: 'Situazione contabile aggiornata (bilancino)',
    cosaServe: 'Porta i numeri a una data recente: il piano parte da qui, non dal bilancio.',
    obbligatoria: true,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'CONT_CESPITI',
    sezione: 'CONTABILE',
    titolo: 'Libro cespiti e registro dei beni ammortizzabili',
    cosaServe: 'Dice quanto valgono ancora i beni e quanti ammortamenti restano.',
    obbligatoria: false,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },

  // 3. Indebitamento (5)
  {
    codice: 'DEB_CENTRALE_RISCHI',
    sezione: 'INDEBITAMENTO',
    titolo: 'Centrale dei rischi (Banca d’Italia) o CRIF',
    cosaServe: 'Mostra il debito bancario reale, anche quello che i mastrini non riportano.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'DEB_ESTRATTI_CONTO',
    sezione: 'INDEBITAMENTO',
    titolo: 'Estratti conto bancari degli ultimi 12 mesi',
    cosaServe:
      'Fanno vedere come sono stati pagati i debiti e se ci sono addebiti non contabilizzati.',
    obbligatoria: true,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'DEB_QUADRATURA_CREDITORI',
    sezione: 'INDEBITAMENTO',
    titolo: 'Estratto conto di ciascun creditore (quadratura)',
    cosaServe: 'Confronta il debito dichiarato con quello che il creditore vanta.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'DEB_DELEGHE_F24',
    sezione: 'INDEBITAMENTO',
    titolo: 'Elenco deleghe F24 con le date di versamento',
    cosaServe: 'Dice quali rate sono state pagate e quali no: è la prova dei flussi.',
    obbligatoria: true,
    canali: ['ENTE'],
    riferimento: null,
  },
  {
    codice: 'DEB_RATEIZZAZIONI',
    sezione: 'INDEBITAMENTO',
    titolo: 'Piani di rateizzazione in corso e attestazione dei pagamenti',
    cosaServe: 'Un piano già in corso cambia la capienza e il confronto con la liquidazione.',
    obbligatoria: false,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },

  // 4. Patrimonio e garanzie (4)
  {
    codice: 'PAT_VISURE_IMMOBILI',
    sezione: 'PATRIMONIO',
    titolo: 'Visure catastali e ipotecarie degli immobili',
    cosaServe: 'Dice che cosa è di proprietà e quanto è già ipotecato.',
    obbligatoria: true,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'PAT_GARANZIE',
    sezione: 'PATRIMONIO',
    titolo: 'Elenco delle garanzie prestate e ricevute',
    cosaServe: 'Fideiussioni e pegni cambiano il perimetro del debito e dei beni.',
    obbligatoria: true,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'PAT_LEASING',
    sezione: 'PATRIMONIO',
    titolo: 'Contratti di leasing e canoni residui',
    cosaServe: 'Il bene non è ancora del debitore, ma il canone pesa sui flussi.',
    obbligatoria: false,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'PAT_BENI_REGISTRATI',
    sezione: 'PATRIMONIO',
    titolo: 'Registro dei beni mobili registrati (automezzi)',
    cosaServe: 'Dice quali beni possono essere venduti e quali sono già vincolati.',
    obbligatoria: false,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },

  // 5. Contenzioso e protesti (4)
  {
    codice: 'CON_PROTESTI',
    sezione: 'CONTENZIOSO',
    titolo: 'Certificato dei protesti',
    cosaServe: 'È un requisito di accesso e un indicatore di tensione finanziaria.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'CON_CAUSE',
    sezione: 'CONTENZIOSO',
    titolo: 'Elenco delle cause civili in corso',
    cosaServe: 'Un esito sfavorevole può far crescere il debito dopo la proposta.',
    obbligatoria: false,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'CON_DECRETI_PRECETTI',
    sezione: 'CONTENZIOSO',
    titolo: 'Decreti ingiuntivi, precetti e pignoramenti ricevuti',
    cosaServe: 'Dice quali creditori sono già in azione e con quali importi.',
    obbligatoria: false,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'CON_ESECUZIONI',
    sezione: 'CONTENZIOSO',
    titolo: 'Procedure esecutive e concorsuali a carico',
    cosaServe: 'Una procedura aperta cambia la competenza e i tempi della proposta.',
    obbligatoria: false,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },

  // 6. Personale e fisco (4)
  {
    codice: 'FIS_CARTELLE',
    sezione: 'PERSONALE_FISCO',
    titolo: 'Situazione debitoria verso l’Agenzia delle Entrate e cartelle',
    cosaServe: 'È il debito erariale, spesso il più grande e il meno quadrato.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'FIS_DURC',
    sezione: 'PERSONALE_FISCO',
    titolo: 'DURC aggiornato',
    cosaServe: 'Dice se i contributi sono regolari e se l’azienda può ancora lavorare.',
    obbligatoria: true,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },
  {
    codice: 'FIS_PERSONALE',
    sezione: 'PERSONALE_FISCO',
    titolo: 'Libro unico del lavoro, elenco dipendenti e TFR',
    cosaServe: 'Il costo del personale e il TFR pesano sui flussi del piano.',
    obbligatoria: true,
    canali: ['CARICAMENTO'],
    riferimento: null,
  },
  {
    codice: 'FIS_DENUNCE',
    sezione: 'PERSONALE_FISCO',
    titolo: 'Denunce contributive degli ultimi 12 mesi',
    cosaServe: 'Mostra i periodi senza denuncia, che la piattaforma segnala come lacuna.',
    obbligatoria: false,
    canali: ['CARICAMENTO', 'ENTE'],
    riferimento: null,
  },

  // 7. Proposta e piano (4)
  {
    codice: 'PRO_PROPOSTA',
    sezione: 'PROPOSTA',
    titolo: 'Proposta di piano e bozza di accordo',
    cosaServe: 'È l’atto da depositare: dice importi, rate e classi.',
    obbligatoria: true,
    canali: ['PROFESSIONISTA'],
    riferimento: null,
  },
  {
    codice: 'PRO_RELAZIONE',
    sezione: 'PROPOSTA',
    titolo: 'Relazione del professionista',
    cosaServe: 'Attesta la fattibilità del piano e la convenienza rispetto alla liquidazione.',
    obbligatoria: true,
    canali: ['PROFESSIONISTA'],
    riferimento: null,
  },
  {
    codice: 'PRO_ASSEVERAZIONE',
    sezione: 'PROPOSTA',
    titolo: 'Asseverazione del professionista',
    cosaServe: 'Accompagna la proposta: senza, il deposito non è completo.',
    obbligatoria: true,
    canali: ['PROFESSIONISTA'],
    riferimento: null,
  },
  {
    codice: 'PRO_PIANO_SVILUPPO',
    sezione: 'PROPOSTA',
    titolo: 'Piano di sviluppo dell’azienda',
    cosaServe: 'Spiega con quali ricavi le rate promesse reggeranno.',
    obbligatoria: false,
    canali: ['PROFESSIONISTA', 'CARICAMENTO'],
    riferimento: null,
  },
];

/** Le voci di una sezione, nell'ordine del catalogo. */
export function vociDellaSezione(sezione: CodiceSezione): VoceCatalogo[] {
  return CATALOGO.filter((v) => v.sezione === sezione);
}

/** Il catalogo diviso nelle 7 sezioni: la forma che serve alla pagina. */
export function catalogoPerSezioni(): { sezione: SezioneCatalogo; voci: VoceCatalogo[] }[] {
  return SEZIONI.map((sezione) => ({ sezione, voci: vociDellaSezione(sezione.codice) }));
}

export function voceDaCodice(codice: string): VoceCatalogo | null {
  return CATALOGO.find((v) => v.codice === codice) ?? null;
}

export function codiceValido(codice: string): boolean {
  return voceDaCodice(codice) !== null;
}
