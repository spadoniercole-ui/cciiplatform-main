'use client';

// Prima aveva 3 schede: Localizzazione e Stampa, Percorso di Backup,
// Dati e Manutenzione. Le prime due leggevano da public.parametri_sistema
// — una tabella che nessuna interfaccia ha mai scritto (stessa causa
// radice già trovata e ripulita per "Soglie Normative CCII" tempo fa:
// quella scheda era sfuggita alla stessa pulizia). Mostravano sempre
// "nessun dato caricato" o "impossibile trovare il parametro" — non un
// bug intermittente, un residuo morto fin dall'inizio. Restano solo le
// due funzioni reali: Dump e Azzeramento.

import React, { useCallback, useEffect, useState } from 'react';
import { inviaFrammentoBackupAction } from '@/app/actions/frammentiBackup';
import { toast } from 'sonner';
import { azzeraDatabaseCompletoAction } from '@/app/actions/azzeraDatabase';
import type { EsitoBackupInPagina } from '@/lib/backup/formato';
import { anteprimaBackup } from '@/lib/backup/leggi';
import { GIORNI_CONSERVAZIONE, MAX_COPIE, PREFISSO_COPIA } from '@/lib/backup/riferimenti';
import type { VoceRegistro } from '@/lib/backup/registro';
import {
  elencoRipristiniAction,
  provaRipristinoAction,
  ripristinaDaCopiaAction,
  ripristinaDatabaseAction,
  type RisultatoRipristino,
} from '@/app/actions/ripristinaDatabase';
import {
  ripristinaSpazioAction,
  type RisultatoRipristinoSpazio,
} from '@/app/actions/ripristinaSpazio';

/**
 * Fa scaricare un file già in memoria.
 *
 * La revoca dell'indirizzo temporaneo è differita di proposito: farla subito
 * dopo il click è una corsa con l'avvio del salvataggio, e su un file grande
 * — il backup di un database vero — il browser può restare senza niente.
 */
function scaricaBlob(blob: Blob, nomeFile: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeFile;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Una copia di sicurezza come la restituisce `/api/backup-sicurezza/copie`. */
type CopiaSicurezzaInPagina = {
  riferimento: string;
  nomeFile: string;
  istante: string;
  byte: number;
  scadeIl: string;
};

/**
 * Una copia CONSERVATA sul server (0.257.9). Stessa forma di quella di
 * sicurezza, ma la vita è opposta: non scade dopo un giorno e il download non
 * la consuma.
 */
type CopiaArchivioInPagina = NonNullable<EsitoBackupInPagina['archivio']>;

/** Byte in una forma leggibile: un backup è di MB, non di 10485760 byte. */
function byteLeggibili(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 KB';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024)).toLocaleString('it-IT')} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/**
 * Data e ora di una copia, senza dipendere dal fuso di chi guarda.
 *
 * La pagina viene disegnata anche sul server, e un orario «locale» diverso fra
 * i due lati è un errore di idratazione. Qui conta soprattutto QUANDO una
 * copia è stata depositata rispetto alle altre.
 */
function istanteLeggibile(iso: string): string {
  return `${iso.slice(0, 16).replace('T', ' ')} UTC`;
}

export function ModuloParametri() {
  const [dumpInCorso, setDumpInCorso] = useState(false);
  // Esito del dump scritto IN PAGINA e non in un toast: nel progetto non è
  // montato alcun <Toaster />, quindi i toast non si vedono mai. Senza questa
  // riga un dump rifiutato (sessione scaduta, errore del database) non
  // direbbe nulla e il pulsante sembrerebbe non fare niente.
  const [esitoDump, setEsitoDump] = useState<{ testo: string; errore?: boolean } | null>(null);
  const [backupInCorso, setBackupInCorso] = useState(false);
  const [passphraseBackup, setPassphraseBackup] = useState('');
  const [passphraseConferma, setPassphraseConferma] = useState('');
  const [esitoBackup, setEsitoBackup] = useState<EsitoBackupInPagina | null>(null);
  // La copia che resta sul server (0.257.9). Accesa di default: senza,
  // l'unica copia di un database completo vive sul PC di chi ha premuto il
  // pulsante, e perdendo quel PC non resta niente da cui ripartire.
  const [conservaBackup, setConservaBackup] = useState(true);
  // L'elenco delle copie conservate, letto dalla rotta omonima.
  const [archivioCopie, setArchivioCopie] = useState<CopiaArchivioInPagina[] | null>(null);
  const [archivioInCorso, setArchivioInCorso] = useState(false);
  const [erroreArchivio, setErroreArchivio] = useState<string | null>(null);
  const [archivioTotaleByte, setArchivioTotaleByte] = useState(0);
  const [copiaArchivioInCorso, setCopiaArchivioInCorso] = useState<string | null>(null);
  // Ripristino. `provaOk` è la guardia: il pulsante definitivo resta spento
  // finché il file non ha superato l'esecuzione su un database temporaneo.
  const [fileRipristino, setFileRipristino] = useState<{
    nome: string;
    contenuto: string;
    file: File;
    grande: boolean;
  } | null>(null);
  const [caricamentoInCorso, setCaricamentoInCorso] = useState(false);
  const [avanzamento, setAvanzamento] = useState<{ fatti: number; totale: number } | null>(null);
  const [passphraseRipristino, setPassphraseRipristino] = useState('');
  const [provaOk, setProvaOk] = useState(false);
  const [provaInCorso, setProvaInCorso] = useState(false);
  const [ripristinoInCorso, setRipristinoInCorso] = useState(false);
  const [confermaRipristino, setConfermaRipristino] = useState('');
  const [esitoRipristino, setEsitoRipristino] = useState<RisultatoRipristino | null>(null);
  // Stato salvato prima del ripristino: non arriva più dentro la risposta
  // della Server Action, si scarica dalla rotta. Il riferimento resta qui
  // finché la pagina è aperta, così un download interrotto si può ripetere.
  const [backupSicurezza, setBackupSicurezza] = useState<{
    nomeFile: string;
    riferimento: string;
    byte: number;
  } | null>(null);
  const [backupSicurezzaInCorso, setBackupSicurezzaInCorso] = useState(false);
  const [erroreBackupSicurezza, setErroreBackupSicurezza] = useState<string | null>(null);
  // Copie di sicurezza rimaste nello storage (0.256.72). Non sostituiscono il
  // download automatico che segue un ripristino: lo coprono quando quel
  // download non può avvenire, perché la risposta si è persa e con lei il
  // riferimento alla copia.
  const [copieSicurezza, setCopieSicurezza] = useState<CopiaSicurezzaInPagina[] | null>(null);
  const [copieInCorso, setCopieInCorso] = useState(false);
  const [erroreCopie, setErroreCopie] = useState<string | null>(null);
  // Riferimento della copia su cui si sta lavorando: una per volta, perché lo
  // storage si tocca un file alla volta.
  const [copiaInCorso, setCopiaInCorso] = useState<string | null>(null);
  const [copieTotaleByte, setCopieTotaleByte] = useState(0);
  // Ripristino DIRETTO da una copia (0.257.0): la copia è la sorgente, non
  // un file da scaricare e ricaricare, e non viene consumata.
  const [copiaDaRipristinare, setCopiaDaRipristinare] = useState<CopiaSicurezzaInPagina | null>(
    null
  );
  const [confermaCopia, setConfermaCopia] = useState('');
  const [copiaRipristinoInCorso, setCopiaRipristinoInCorso] = useState(false);
  // Ripristino di UN solo spazio (0.257.0). Lo schema arriva dal file, non
  // dal browser: la lista la produce la prova, che ha già letto il backup.
  const [spazioScelto, setSpazioScelto] = useState('');
  const [confermaSpazio, setConfermaSpazio] = useState('');
  const [spazioInCorso, setSpazioInCorso] = useState(false);
  const [esitoSpazio, setEsitoSpazio] = useState<RisultatoRipristinoSpazio | null>(null);
  // Sorgente del ripristino di UNO spazio (0.257.8): il file appena caricato,
  // oppure una copia già depositata dallo storage. Il server conosce lo stesso
  // riferimento `copia:` in entrambi i casi — cambia solo da dove arriva il
  // testo, e la copia non viene consumata.
  const [sorgenteSpazio, setSorgenteSpazio] = useState<'file' | 'copia'>('file');
  const [copiaPerSpazio, setCopiaPerSpazio] = useState('');
  const [provaCopiaSpazioInCorso, setProvaCopiaSpazioInCorso] = useState(false);
  const [esitoProvaCopiaSpazio, setEsitoProvaCopiaSpazio] = useState<RisultatoRipristino | null>(
    null
  );
  // Registro dei ripristini: sopravvive al COMMIT e alle risposte perse.
  const [registro, setRegistro] = useState<VoceRegistro[] | null>(null);
  const [erroreRegistro, setErroreRegistro] = useState<string | null>(null);
  const [azzeramentoInCorso, setAzzeramentoInCorso] = useState(false);
  const [confermaAzzeramento, setConfermaAzzeramento] = useState('');

  const FRASE_CONFERMA = 'AZZERA TUTTO';
  const FRASE_RIPRISTINO = 'RIPRISTINA E SOVRASCRIVI';
  const FRASE_COPIA = 'RIPRISTINA QUESTA COPIA';
  const FRASE_SPAZIO = 'RIPRISTINA LO SPAZIO';

  /**
   * Che cosa dire quando la richiesta non ha ricevuto risposta.
   *
   * Una Server Action senza risposta lascia due possibilità opposte: la
   * richiesta non è mai arrivata, oppure è arrivata, ha fatto il lavoro e si è
   * persa la risposta. In quel momento né «intatto» né «non integro» sono
   * affermazioni vere, e il testo grezzo dell'eccezione («Failed to fetch») non
   * dice a chi opera se il database è ancora quello di prima. Lo stato è
   * «ignoto», e il messaggio dice ciò che il codice garantisce — la
   * transazione unica non lascia stati intermedi — e dove guardare.
   */
  const MESSAGGIO_ESITO_IGNOTO =
    "La transazione unica non lascia stati intermedi: il database è quello di prima oppure quello del file, ma la conferma non è arrivata. Non ripetere l'operazione: controlla il registro dei ripristini e l'elenco delle copie di sicurezza qui sotto — una copia creata adesso vuol dire che il ripristino ha lavorato.";

  // Il dump arriva da una ROTTA in streaming, non dal valore di una Server
  // Action (0.256.65). Vale lo stesso motivo del backup qui sotto: il dump
  // cresce con i dati e supera i 4,5 MB che la piattaforma di hosting concede
  // ai corpi di risposta; oltre quella soglia la risposta viene scartata
  // senza lasciare traccia nei log, e a schermo resta soltanto «An unexpected
  // response was received from the server».
  const handleScaricaDump = async () => {
    setDumpInCorso(true);
    setEsitoDump(null);
    try {
      const risposta = await fetch('/api/dump-dati', { method: 'POST' });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        setEsitoDump({
          testo: dati?.error ?? `Dump non riuscito (risposta ${risposta.status}).`,
          errore: true,
        });
        return;
      }

      // I conteggi viaggiano in un'intestazione: il corpo è il file.
      let dati: { tabelle?: number; righe?: number; nomeFile?: string } = {};
      const grezzo = risposta.headers.get('x-dump-esito');
      if (grezzo) {
        try {
          dati = JSON.parse(decodeURIComponent(grezzo));
        } catch {
          dati = {};
        }
      }
      const nomeDaIntestazione = /filename="([^"]+)"/.exec(
        risposta.headers.get('content-disposition') ?? ''
      )?.[1];
      const nomeFile =
        dati.nomeFile ??
        nomeDaIntestazione ??
        `ccii-dump-dati-${new Date().toISOString().slice(0, 10)}.sql`;

      // `blob()` legge il flusso senza costruire una stringa unica del dump.
      const blob = await risposta.blob();
      scaricaBlob(blob, nomeFile);
      setEsitoDump({
        testo: `Dump scaricato: ${dati.tabelle ?? '?'} tabelle, ${(dati.righe ?? 0).toLocaleString(
          'it-IT'
        )} righe — ${nomeFile} (${Math.round(blob.size / 1024).toLocaleString('it-IT')} KB).`,
      });
    } catch (error) {
      console.error(error);
      setEsitoDump({ testo: 'Errore durante la generazione del dump.', errore: true });
    } finally {
      setDumpInCorso(false);
    }
  };

  // Il backup arriva da una ROTTA in streaming, non dal valore di una Server
  // Action (0.256.64). La piattaforma di hosting rifiuta i corpi di risposta
  // oltre i 4,5 MB: la action faceva tutto il lavoro, la risposta veniva
  // scartata senza traccia nei log, e a schermo restava soltanto «An
  // unexpected response was received from the server». Le risposte in
  // streaming non hanno quel tetto.
  const handleBackup = async () => {
    if (passphraseBackup !== passphraseConferma) return;
    setBackupInCorso(true);
    setEsitoBackup(null);
    try {
      const risposta = await fetch('/api/backup-database', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passphrase: passphraseBackup || undefined,
          conserva: conservaBackup,
        }),
      });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        setEsitoBackup({
          success: false,
          error: dati?.error ?? `Backup non riuscito (risposta ${risposta.status}).`,
        });
        return;
      }

      // I conteggi e l'esito del controllo d'integrità viaggiano in
      // un'intestazione: il corpo è il file, e non va letto due volte.
      let dati: Partial<EsitoBackupInPagina> = {};
      const grezzo = risposta.headers.get('x-backup-esito');
      if (grezzo) {
        try {
          dati = JSON.parse(decodeURIComponent(grezzo)) as Partial<EsitoBackupInPagina>;
        } catch {
          dati = {};
        }
      }
      const nomeDaIntestazione = /filename="([^"]+)"/.exec(
        risposta.headers.get('content-disposition') ?? ''
      )?.[1];
      const contenuto = await risposta.text();
      const cifrato = dati.cifrato ?? false;
      const nomeFile = dati.nomeFile ?? nomeDaIntestazione ?? 'ccii-backup.sql';
      // Scaricamento sul PC di chi sta operando: e' l'unico "locale" che
      // esista nell'edizione cloud, dove il filesystem del server e'
      // effimero. Nel portable il file viene ANCHE scritto su disco, e il
      // percorso torna in `percorsoLocale`.
      // Il file cifrato viene salvato come TESTO base64, non come byte
      // grezzi.
      //
      // Prima veniva decodificato con atob() e scritto in binario; al
      // ripristino il file veniva riletto con f.text(), cioè decodificato
      // come UTF-8. I due passaggi non sono l'inverso l'uno dell'altro:
      // ogni byte non valido in UTF-8 diventa un carattere di
      // sostituzione, e il contenuto torna indietro irrecuperabile —
      // misurato: metà dei byte perduti. Il server riceveva rumore e non
      // riconosceva più il file come un backup.
      //
      // Tenendolo in base64 il giro si chiude: quel che si scarica è
      // esattamente quel che si ricarica.
      const blob = new Blob([contenuto], {
        type: cifrato ? 'text/plain' : 'application/sql',
      });
      scaricaBlob(blob, nomeFile);
      setEsitoBackup({
        success: true,
        cifrato,
        nomeFile,
        schemi: dati.schemi,
        tabelle: dati.tabelle,
        righe: dati.righe,
        byte: dati.byte ?? blob.size,
        integrita: dati.integrita,
        percorsoLocale: dati.percorsoLocale ?? undefined,
        // La copia conservata: `null` se non era richiesta, assente con
        // `archivioErrore` se il deposito è stato chiesto e non è riuscito.
        archivio: dati.archivio ?? null,
        archivioErrore: dati.archivioErrore,
      });
      setPassphraseBackup('');
      setPassphraseConferma('');
    } catch (e) {
      setEsitoBackup({ success: false, error: String(e) });
    } finally {
      setBackupInCorso(false);
    }
  };

  /**
   * Scarica una copia di sicurezza dalla rotta in streaming (0.256.66).
   *
   * Il file non torna dentro la risposta della Server Action: è lo stato
   * INTERO del database com'era un istante prima, quindi più grande del backup
   * che ha sostituito e sempre oltre i 4,5 MB che l'hosting concede ai corpi
   * di risposta. Il ripristino lo deposita in uno storage privato, e da lì
   * scende in streaming; la copia viene eliminata appena il download è
   * completato.
   *
   * Il riferimento viaggia nel corpo della richiesta e non nella query string:
   * vale come lasciapassare monouso, e un indirizzo finisce nei log.
   *
   * Restituisce il messaggio d'errore, oppure null se il file è arrivato: i due
   * chiamanti (il download automatico del ripristino e quello dell'elenco)
   * mostrano l'errore in punti diversi della pagina, ma il download è lo stesso.
   */
  const scaricaCopiaDiSicurezza = async (b: {
    nomeFile: string;
    riferimento: string;
  }): Promise<string | null> => {
    try {
      const risposta = await fetch('/api/backup-sicurezza', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rif: b.riferimento }),
      });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        return dati?.error ?? `Scaricamento non riuscito (risposta ${risposta.status}).`;
      }
      scaricaBlob(await risposta.blob(), b.nomeFile);
      return null;
    } catch (e) {
      return String(e);
    }
  };

  const scaricaBackupSicurezza = async (b: { nomeFile: string; riferimento: string }) => {
    setBackupSicurezzaInCorso(true);
    setErroreBackupSicurezza(null);
    const errore = await scaricaCopiaDiSicurezza(b);
    if (errore) setErroreBackupSicurezza(errore);
    setBackupSicurezzaInCorso(false);
  };

  /**
   * L'elenco delle copie di sicurezza presenti nello storage (0.256.72).
   *
   * Perché serve: il riferimento a una copia nasce nella risposta del
   * ripristino e vive nella pagina che l'ha eseguito. Se quella risposta si
   * perde — pagina chiusa, funzione spenta dal tetto di durata, browser
   * riavviato — il file resta nello storage con dentro hash delle password,
   * segreti TOTP e sessioni, e nessuno può più nominarlo. L'elenco lo rende di
   * nuovo raggiungibile, e permette di toglierlo quando non serve.
   */
  const caricaCopie = useCallback(async () => {
    setCopieInCorso(true);
    setErroreCopie(null);
    try {
      const risposta = await fetch('/api/backup-sicurezza/copie', { cache: 'no-store' });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        setErroreCopie(dati?.error ?? `Elenco non disponibile (risposta ${risposta.status}).`);
        return;
      }
      const dati = (await risposta.json()) as {
        copie?: CopiaSicurezzaInPagina[];
        totaleByte?: number;
      };
      setCopieSicurezza(dati.copie ?? []);
      setCopieTotaleByte(dati.totaleByte ?? 0);
    } catch (e) {
      setErroreCopie(`Elenco non disponibile: ${String(e)}`);
    } finally {
      setCopieInCorso(false);
    }
  }, []);

  // Il registro dei ripristini (0.257.0). Si legge all'apertura: è la risposta
  // a «il database era già così ieri?», e non dipende dall'aver visto la
  // risposta di un ripristino.
  const caricaRegistro = useCallback(async () => {
    setErroreRegistro(null);
    try {
      const r = await elencoRipristiniAction();
      if (r.success) setRegistro(r.voci ?? []);
      else setErroreRegistro(r.error ?? 'Registro non disponibile.');
    } catch (e) {
      setErroreRegistro(`Registro non disponibile: ${String(e)}`);
    }
  }, []);

  /**
   * L'elenco delle copie CONSERVATE sul server (0.257.9). Si legge come quello
   * delle copie di sicurezza: senza, una copia depositata giorni fa sarebbe
   * raggiungibile soltanto dal riferimento ricevuto allora — che dopo un
   * riavvio del browser non esiste più.
   */
  const caricaArchivio = useCallback(async () => {
    setArchivioInCorso(true);
    setErroreArchivio(null);
    try {
      const risposta = await fetch('/api/backup-archivio/copie', { cache: 'no-store' });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        setErroreArchivio(dati?.error ?? `Elenco non disponibile (risposta ${risposta.status}).`);
        return;
      }
      const dati = (await risposta.json()) as {
        copie?: CopiaArchivioInPagina[];
        totaleByte?: number;
      };
      setArchivioCopie(dati.copie ?? []);
      setArchivioTotaleByte(dati.totaleByte ?? 0);
    } catch (e) {
      setErroreArchivio(`Elenco non disponibile: ${String(e)}`);
    } finally {
      setArchivioInCorso(false);
    }
  }, []);

  // L'elenco si legge all'apertura del pannello: chi arriva qui dopo aver
  // perso la risposta del ripristino non deve sapere che esiste un pulsante.
  useEffect(() => {
    void caricaCopie();
    void caricaRegistro();
    void caricaArchivio();
  }, [caricaCopie, caricaRegistro, caricaArchivio]);

  // Il deposito avviene DENTRO la rotta del backup: quando l'esito arriva con
  // un riferimento, l'elenco qui sotto è già vecchio di una riga.
  useEffect(() => {
    if (esitoBackup?.archivio) void caricaArchivio();
  }, [esitoBackup, caricaArchivio]);

  /**
   * Scarica una copia dell'elenco. Come per il download che segue un
   * ripristino, la rotta elimina la copia appena il flusso è completo: il file
   * che arriva sul PC resta l'unica copia.
   */
  const scaricaCopia = async (c: CopiaSicurezzaInPagina) => {
    setCopiaInCorso(c.riferimento);
    setErroreCopie(null);
    const errore = await scaricaCopiaDiSicurezza(c);
    if (errore) setErroreCopie(errore);
    setCopiaInCorso(null);
    // Dopo la consegna la copia non c'è più: si rilegge l'elenco, invece di
    // lasciare a schermo una riga che punta a un file eliminato.
    await caricaCopie();
  };

  /**
   * Elimina una copia senza scaricarla: quella di un ripristino che si è
   * rivelato buono, o una che si vuole togliere senza aspettare la scadenza.
   */
  const eliminaCopia = async (c: CopiaSicurezzaInPagina) => {
    if (
      !window.confirm(
        `Eliminare la copia ${c.nomeFile}? Contiene lo stato del database prima di un ripristino: senza, quel ripristino non ha più una via di ritorno.`
      )
    ) {
      return;
    }
    setCopiaInCorso(c.riferimento);
    setErroreCopie(null);
    if (copiaDaRipristinare?.riferimento === c.riferimento) {
      setCopiaDaRipristinare(null);
      setConfermaCopia('');
    }
    // Anche il ripristino di uno spazio non deve restare agganciato a una
    // copia che non c'è più: la prova che l'ha letta non vale più nulla.
    if (copiaPerSpazio === c.riferimento) {
      setCopiaPerSpazio('');
      setEsitoProvaCopiaSpazio(null);
      setSpazioScelto('');
      setConfermaSpazio('');
    }
    try {
      const risposta = await fetch('/api/backup-sicurezza/copie', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rif: c.riferimento }),
      });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        setErroreCopie(dati?.error ?? `Eliminazione non riuscita (risposta ${risposta.status}).`);
        return;
      }
      await caricaCopie();
    } catch (e) {
      setErroreCopie(`Eliminazione non riuscita: ${String(e)}`);
    } finally {
      setCopiaInCorso(null);
    }
  };

  /**
   * Scarica una copia conservata. A differenza di `scaricaCopia`, la rotta NON
   * elimina il file: questa copia deve sopravvivere alla perdita del PC, e si
   * può riscaricare quante volte serve.
   */
  const scaricaCopiaArchivio = async (c: CopiaArchivioInPagina) => {
    setCopiaArchivioInCorso(c.riferimento);
    setErroreArchivio(null);
    try {
      const risposta = await fetch('/api/backup-archivio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rif: c.riferimento }),
      });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        setErroreArchivio(dati?.error ?? `Download non riuscito (risposta ${risposta.status}).`);
        return;
      }
      const nome =
        /filename="([^"]+)"/.exec(risposta.headers.get('content-disposition') ?? '')?.[1] ??
        c.nomeFile;
      scaricaBlob(await risposta.blob(), nome);
    } catch (e) {
      setErroreArchivio(`Download non riuscito: ${String(e)}`);
    } finally {
      setCopiaArchivioInCorso(null);
    }
  };

  /** Elimina una copia conservata senza scaricarla. */
  const eliminaCopiaArchivio = async (c: CopiaArchivioInPagina) => {
    if (
      !window.confirm(
        `Eliminare la copia conservata ${c.nomeFile}? È una copia completa del database tenuta sul server: senza, resta solo quella scaricata sul PC.`
      )
    ) {
      return;
    }
    setCopiaArchivioInCorso(c.riferimento);
    setErroreArchivio(null);
    // Una copia scelta per il ripristino e poi eliminata non deve restare
    // selezionata: la conferma punterebbe a un file che non c'è più.
    if (copiaDaRipristinare?.riferimento === c.riferimento) {
      setCopiaDaRipristinare(null);
      setConfermaCopia('');
    }
    try {
      const risposta = await fetch('/api/backup-archivio/copie', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rif: c.riferimento }),
      });
      if (!risposta.ok) {
        const dati = (await risposta.json().catch(() => null)) as { error?: string } | null;
        setErroreArchivio(
          dati?.error ?? `Eliminazione non riuscita (risposta ${risposta.status}).`
        );
        return;
      }
      await caricaArchivio();
    } catch (e) {
      setErroreArchivio(`Eliminazione non riuscita: ${String(e)}`);
    } finally {
      setCopiaArchivioInCorso(null);
    }
  };

  // Il file viaggia come argomento di una Server Action, che ha un tetto di
  // dimensione (bodySizeLimit, 25MB). Oltre quella soglia la chiamata viene
  // rifiutata dall'infrastruttura PRIMA di arrivare al codice, e il browser
  // mostra un errore generico che non dice nulla della causa. Meglio
  // fermarsi qui e spiegarlo.
  // Vercel impone un limite FISSO di circa 4,5 MB al corpo delle richieste
  // verso le funzioni serverless. Non è il `bodySizeLimit` di Next (25 MB):
  // quello è un limite applicativo, questo è dell'infrastruttura, e agisce
  // PRIMA che la richiesta raggiunga il codice. Un file più grande viene
  // rifiutato dalla piattaforma, la funzione non viene nemmeno invocata, e
  // nei log del server non compare nulla: il browser mostra soltanto
  // "An unexpected response was received from the server".
  //
  // Fermarsi qui, con un messaggio comprensibile, è meglio che mandare una
  // richiesta destinata a essere respinta senza spiegazioni.
  // Oltre questa dimensione il contenuto non viaggia dentro una Server
  // Action — Vercel respinge il corpo delle richieste sopra i ~4,5 MB, prima
  // ancora di invocare la funzione — e si passa al caricamento diretto sullo
  // storage. Il valore è prudenziale: al contenuto si somma la codifica del
  // protocollo delle Server Action.
  const LIMITE_INVIO_DIRETTO = 250_000;
  // Dimensione di ogni frammento. Ben sotto il limite della piattaforma
  // (~4,5 MB) perché al contenuto si somma la codifica del protocollo.
  const DIMENSIONE_FRAMMENTO = 250_000;

  const handleFileRipristino = async (f: File | null) => {
    setProvaOk(false);
    setEsitoRipristino(null);
    setConfermaRipristino('');
    // Gli spazi del file precedente non valgono per questo: la lista arriva
    // dalla verifica del file appena scelto (0.257.0).
    setSpazioScelto('');
    setConfermaSpazio('');
    setEsitoSpazio(null);
    if (!f) {
      setFileRipristino(null);
      return;
    }
    // Scegliere un file è un'intenzione esplicita: se si stava guardando la
    // strada della copia, il riquadro dello spazio torna sul file appena
    // scelto invece di restare sulla sorgente che non si sta usando.
    setSorgenteSpazio('file');

    // Lettura tollerante ai file prodotti dalle versioni 0.109.34-0.109.38,
    // che salvavano i backup cifrati in BINARIO anziché in base64. Si legge
    // sempre l'array di byte e si decide dal CONTENUTO, non dal nome.
    const byte = new Uint8Array(await f.arrayBuffer());

    // Il criterio è "sono byte UTF-8 validi?", NON "sono caratteri ASCII".
    // La prima versione controllava che ogni byte fosse ASCII stampabile: un
    // backup in chiaro contiene accenti (è, à) nei propri commenti, quindi
    // veniva scambiato per binario, ricodificato in base64, e il server lo
    // dichiarava cifrato chiedendo una passphrase inesistente.
    // `fatal: true` fa fallire la decodifica sui byte non validi: è
    // esattamente la domanda giusta.
    let testoUtf8: string | null = null;
    try {
      testoUtf8 = new TextDecoder('utf-8', { fatal: true }).decode(byte);
    } catch {
      testoUtf8 = null;
    }

    let contenuto: string;
    if (testoUtf8 !== null) {
      contenuto = testoUtf8;
    } else {
      let binario = '';
      for (let i = 0; i < byte.length; i += 8192) {
        binario += String.fromCharCode(...byte.subarray(i, i + 8192));
      }
      contenuto = btoa(binario);
    }

    // Sopra la soglia il contenuto non può viaggiare dentro una Server
    // Action: la piattaforma respinge la richiesta prima di invocare la
    // funzione. In quel caso il file verrà caricato direttamente sullo
    // storage e al server passerà solo l'indirizzo.
    const grande = contenuto.length > LIMITE_INVIO_DIRETTO;
    setFileRipristino({ nome: f.name, contenuto, file: f, grande });
  };

  /**
   * Restituisce ciò che va passato alle action: il contenuto se sta in una
   * sola richiesta, altrimenti un riferimento ai frammenti caricati.
   *
   * I file grandi non possono attraversare una Server Action — la
   * piattaforma di hosting respinge i corpi sopra i ~4,5 MB prima ancora di
   * invocare la funzione — quindi si spezzano e si inviano a pezzi. Nessun
   * servizio esterno: solo più chiamate normali.
   */
  const riferimentoDelFile = async (): Promise<string> => {
    if (!fileRipristino) throw new Error('Nessun file selezionato.');
    if (!fileRipristino.grande) return fileRipristino.contenuto;

    const contenuto = fileRipristino.contenuto;
    const totale = Math.ceil(contenuto.length / DIMENSIONE_FRAMMENTO);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    setCaricamentoInCorso(true);
    setAvanzamento({ fatti: 0, totale });
    try {
      for (let i = 0; i < totale; i++) {
        const pezzo = contenuto.slice(i * DIMENSIONE_FRAMMENTO, (i + 1) * DIMENSIONE_FRAMMENTO);
        const r = await inviaFrammentoBackupAction(id, i, totale, pezzo);
        if (!r.success) {
          throw new Error(r.error || `Invio del frammento ${i + 1} di ${totale} non riuscito.`);
        }
        setAvanzamento({ fatti: i + 1, totale });
      }
      return `frammenti:${id}`;
    } finally {
      setCaricamentoInCorso(false);
      setAvanzamento(null);
    }
  };

  const handleProva = async () => {
    if (!fileRipristino) return;
    setProvaInCorso(true);
    setEsitoRipristino(null);
    try {
      const r = await provaRipristinoAction(
        await riferimentoDelFile(),
        passphraseRipristino || undefined
      );
      setEsitoRipristino(r);
      setProvaOk(r.success);
    } catch (e) {
      // La prova si annulla sempre con ROLLBACK, anche quando la risposta si
      // perde: qui «intatto» è un fatto, non una supposizione. Manca però la
      // verifica del file, quindi il pulsante definitivo resta spento.
      console.error(e);
      setEsitoRipristino({
        success: false,
        fase: 'prova',
        databaseIntatto: true,
        problemi: [
          'La verifica non ha ricevuto risposta: il database non è stato toccato, perché la prova si annulla comunque, ma il file non risulta verificato. Ripetere la verifica.',
        ],
      });
      setProvaOk(false);
    } finally {
      setProvaInCorso(false);
    }
  };

  const handleRipristina = async () => {
    if (!fileRipristino || !provaOk || confermaRipristino !== FRASE_RIPRISTINO) return;
    setRipristinoInCorso(true);
    // La copia mostrata finora è di un'altra operazione: lasciarla a schermo
    // la farebbe sembrare quella di questo ripristino, e il suo riferimento
    // non c'entra con quel che sta per accadere.
    setBackupSicurezza(null);
    setErroreBackupSicurezza(null);
    try {
      const r = await ripristinaDatabaseAction(
        await riferimentoDelFile(),
        passphraseRipristino || undefined
      );
      setEsitoRipristino(r);
      // Il backup dello stato precedente viene scaricato SUBITO e da solo:
      // è l'unica via di ritorno se il ripristino è andato storto, e in quel
      // momento nessuno ha la lucidità di ricordarsi di premere un pulsante.
      if (r.backupSicurezza) {
        setBackupSicurezza(r.backupSicurezza);
        await scaricaBackupSicurezza(r.backupSicurezza);
      }
      // L'elenco si rilegge subito: se il download automatico non è riuscito,
      // la copia appena creata deve comparire lì sotto, senza doverlo chiedere.
      await caricaCopie();
      await caricaRegistro();
      setConfermaRipristino('');
      setProvaOk(false);
    } catch (e) {
      console.error(e);
      setEsitoRipristino({
        success: false,
        fase: 'esecuzione',
        // La risposta è persa: il ripristino può essere stato eseguito o no.
        databaseIntatto: null,
        problemi: [MESSAGGIO_ESITO_IGNOTO],
      });
    } finally {
      setRipristinoInCorso(false);
    }
  };

  /**
   * Ripristino DIRETTO da una copia di sicurezza (0.257.0).
   *
   * Prima, per tornare alla copia di un ripristino sbagliato, bisognava
   * scaricarla e ricaricarla — e il download la elimina dallo storage, quindi
   * il percorso aveva un solo tentativo. Qui la copia resta al suo posto:
   * consumarla vorrebbe dire consumare la via di ritorno.
   */
  const handleRipristinaDaCopia = async () => {
    if (!copiaDaRipristinare || confermaCopia !== FRASE_COPIA) return;
    setCopiaRipristinoInCorso(true);
    setEsitoRipristino(null);
    setErroreCopie(null);
    setBackupSicurezza(null);
    setErroreBackupSicurezza(null);
    try {
      const r = await ripristinaDaCopiaAction(
        copiaDaRipristinare.riferimento,
        copiaDaRipristinare.nomeFile
      );
      setEsitoRipristino(r);
      if (r.backupSicurezza) {
        setBackupSicurezza(r.backupSicurezza);
        await scaricaBackupSicurezza(r.backupSicurezza);
      }
      setConfermaCopia('');
      setCopiaDaRipristinare(null);
      await caricaCopie();
      // La copia conservata non viene consumata dal ripristino: l'elenco resta
      // quello di prima, ma si rilegge perché la rotazione e l'orologio dello
      // storage possono averlo cambiato nel frattempo.
      await caricaArchivio();
      await caricaRegistro();
    } catch (e) {
      console.error(e);
      setEsitoRipristino({
        success: false,
        fase: 'esecuzione',
        databaseIntatto: null,
        problemi: [MESSAGGIO_ESITO_IGNOTO],
      });
    } finally {
      setCopiaRipristinoInCorso(false);
    }
  };

  /**
   * La prova della COPIA come sorgente di un ripristino di spazio (0.257.8).
   *
   * È la stessa prova del file — esecuzione intera dentro una transazione e
   * ROLLBACK — ma sulla copia: la lista degli spazi che finisce nel menu è
   * quella che il server ha letto DENTRO la copia, non una lista del browser.
   * La copia non si consuma: `copia:` la apre e la lascia al suo posto fino
   * alla scadenza, perché è la via di ritorno di qualcos'altro.
   */
  const handleProvaCopiaSpazio = async () => {
    const copia = copieSicurezza?.find((c) => c.riferimento === copiaPerSpazio);
    if (!copia) return;
    setProvaCopiaSpazioInCorso(true);
    setEsitoProvaCopiaSpazio(null);
    setSpazioScelto('');
    setConfermaSpazio('');
    try {
      const r = await provaRipristinoAction(`${PREFISSO_COPIA}${copia.riferimento}`);
      setEsitoProvaCopiaSpazio(r);
    } catch (e) {
      // Come per il file: la prova si annulla sempre con ROLLBACK, quindi
      // «intatto» è un fatto; manca però la verifica, e il pulsante resta spento.
      console.error(e);
      setEsitoProvaCopiaSpazio({
        success: false,
        fase: 'prova',
        databaseIntatto: true,
        problemi: [
          'La verifica non ha ricevuto risposta: il database non è stato toccato, ma gli spazi contenuti nella copia non sono noti. Ripetere la verifica.',
        ],
      });
    } finally {
      setProvaCopiaSpazioInCorso(false);
    }
  };

  /**
   * Ripristino di UN SOLO spazio (0.257.0), da un file o da una copia (0.257.8).
   *
   * Gli schemi proposti sono quelli che la PROVA ha letto dentro la sorgente:
   * una lista scritta a mano dal browser sarebbe un modo per chiedere al server
   * di ricreare uno schema che non esiste.
   */
  const handleRipristinaSpazio = async () => {
    const daCopia = sorgenteSpazio === 'copia';
    const copia = daCopia
      ? (copieSicurezza?.find((c) => c.riferimento === copiaPerSpazio) ?? null)
      : null;
    if (daCopia && (!copia || !esitoProvaCopiaSpazio?.success)) return;
    if (!daCopia && !fileRipristino) return;
    if (!spazioScelto || confermaSpazio !== FRASE_SPAZIO) return;
    setSpazioInCorso(true);
    setEsitoSpazio(null);
    setBackupSicurezza(null);
    setErroreBackupSicurezza(null);
    try {
      const r = await ripristinaSpazioAction(
        daCopia ? `${PREFISSO_COPIA}${copia?.riferimento ?? ''}` : await riferimentoDelFile(),
        spazioScelto,
        daCopia ? undefined : passphraseRipristino || undefined,
        daCopia ? (copia?.nomeFile ?? undefined) : fileRipristino?.nome
      );
      setEsitoSpazio(r);
      if (r.backupSicurezza) {
        setBackupSicurezza(r.backupSicurezza);
        await scaricaBackupSicurezza(r.backupSicurezza);
      }
      setConfermaSpazio('');
      await caricaCopie();
      await caricaRegistro();
    } catch (e) {
      console.error(e);
      setEsitoSpazio({
        success: false,
        fase: 'esecuzione',
        databaseIntatto: null,
        problemi: [MESSAGGIO_ESITO_IGNOTO],
      });
    } finally {
      setSpazioInCorso(false);
    }
  };

  const handleAzzeraDatabase = async () => {
    if (confermaAzzeramento !== FRASE_CONFERMA) return;
    setAzzeramentoInCorso(true);
    try {
      const risultato = await azzeraDatabaseCompletoAction();
      if (risultato.success) {
        toast.success(
          `Database azzerato: ${risultato.schemiEliminati} spazi eliminati, ${risultato.tabelleSvuotate} tabelle svuotate.`,
          { duration: 5000 }
        );
        setConfermaAzzeramento('');
      } else {
        toast.error(risultato.error || 'Impossibile azzerare il database.');
      }
    } catch (error) {
      console.error(error);
      toast.error("Errore durante l'azzeramento.");
    } finally {
      setAzzeramentoInCorso(false);
    }
  };

  // Anteprima dell'intestazione, calcolata sul contenuto già in memoria: legge
  // le prime e le ultime righe, non tutto il file. Un file cifrato non si
  // apre senza passphrase, e l'anteprima lo dice invece di inventare.
  const anteprima = fileRipristino ? anteprimaBackup(fileRipristino.contenuto) : null;

  /**
   * La copia di sicurezza dell'operazione appena conclusa, con l'esito del
   * download automatico.
   *
   * Sta in una funzione perché serve in DUE riquadri: il ripristino completo e
   * il ripristino di un solo spazio producono entrambi una copia. Prima stava
   * solo nel primo, e un download fallito dopo un ripristino di spazio non si
   * vedeva da nessuna parte: la copia restava sul server senza che nessuno lo
   * sapesse.
   */
  /**
   * Gli spazi che la SORGENTE scelta ha dentro, come li ha letti la prova.
   *
   * Non è una lista del browser: se la prova non è stata fatta, l'elenco è
   * vuoto e il ripristino dello spazio non si può abilitare.
   *
   * PERCHÉ NON BASTA `esitoRipristino` (0.257.9). Quello stato è CONDIVISO: ci
   * finisce anche l'esito di un ripristino completo o di uno da copia, che
   * portano con sé gli spazi del LORO file. La lista del ripristino di spazio
   * comparirebbe così senza che il file caricato sia stato verificato — con un
   * menu che propone spazi che quel file non contiene, e un pulsante che poi
   * non fa nulla. La verifica del file lascia `provaOk` a true e un esito in
   * fase `prova`: solo in quel caso la lista è quella del file in mano.
   */
  const schemiSpazio =
    sorgenteSpazio === 'copia'
      ? (esitoProvaCopiaSpazio?.schemiTenant ?? [])
      : provaOk && esitoRipristino?.fase === 'prova'
        ? (esitoRipristino.schemiTenant ?? [])
        : [];

  const riquadroCopiaSicurezza = () => {
    if (!backupSicurezza) return null;
    if (!erroreBackupSicurezza) {
      return (
        <p className="text-gray-700">
          Stato precedente salvato: {backupSicurezza.nomeFile} (
          {Math.round(backupSicurezza.byte / 1024).toLocaleString('it-IT')} KB).
        </p>
      );
    }
    return (
      <div className="space-y-1">
        <p className="font-bold text-red-700">
          Il backup dello stato precedente NON è stato scaricato: {erroreBackupSicurezza}
        </p>
        <p>
          La copia è ancora sul server: riprova adesso, oppure scaricala più sotto dall&apos;elenco
          delle copie presenti.
        </p>
        <button
          onClick={() => void scaricaBackupSicurezza(backupSicurezza)}
          disabled={backupSicurezzaInCorso}
          className="px-3 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white font-mono text-[10px] font-bold uppercase rounded-lg"
        >
          {backupSicurezzaInCorso ? 'Download in corso...' : 'Riprova il download'}
        </button>
      </div>
    );
  };

  /**
   * Da quale elenco è stata scelta la copia da ripristinare (0.257.10).
   *
   * La conferma si mostra accanto all'elenco da cui si è scelto: quello delle
   * copie di sicurezza o quello delle copie conservate. Anche il testo sullo
   * storage deve dire la cosa giusta — rotazione dell'archivio, oppure
   * scadenza delle ventiquattro ore — perché sono due vite diverse.
   */
  const copiaSceltaEArchivio = copiaDaRipristinare
    ? (archivioCopie?.some((c) => c.riferimento === copiaDaRipristinare.riferimento) ?? false)
    : false;

  /**
   * La conferma del ripristino da una copia depositata.
   *
   * Una sola per le due cartelle: la frase (`RIPRISTINA QUESTA COPIA`), il
   * backup dello stato precedente e la prova eseguita dentro l'azione sono gli
   * stessi. Cambia solo dove compare e che cosa dice della durata.
   */
  const riquadroConfermaCopia = (c: CopiaSicurezzaInPagina) => (
    <div className="space-y-2 border border-amber-200 bg-amber-50 rounded-xl p-3">
      <p className="text-[11px] font-mono text-amber-900">
        Stai per ripristinare il database dalla copia {c.nomeFile}. Prima viene salvata una nuova
        copia dello stato attuale, e questa copia NON viene consumata:{' '}
        {copiaSceltaEArchivio
          ? `resta nello storage fino alla rotazione dell’archivio (${GIORNI_CONSERVAZIONE} giorni) o finché non la elimini.`
          : 'resta al suo posto fino alla scadenza o finché non la elimini.'}
      </p>
      <input
        type="text"
        value={confermaCopia}
        onChange={(e) => setConfermaCopia(e.target.value)}
        placeholder={`Scrivi "${FRASE_COPIA}" per abilitare`}
        className="w-full px-3 py-2 border border-amber-300 rounded-xl font-mono text-xs text-gray-900 bg-white"
      />
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => void handleRipristinaDaCopia()}
          disabled={confermaCopia !== FRASE_COPIA || copiaRipristinoInCorso}
          className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl"
        >
          {copiaRipristinoInCorso ? 'Ripristino in corso...' : 'Ripristina dalla copia'}
        </button>
        <button
          onClick={() => {
            setCopiaDaRipristinare(null);
            setConfermaCopia('');
          }}
          disabled={copiaRipristinoInCorso}
          className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-mono text-[10px] font-bold uppercase rounded-lg"
        >
          Annulla
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
          <svg
            className="h-6 w-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
        </div>
        <div>
          <h2 className="text-sm font-black text-gray-900 uppercase font-mono tracking-tight">
            Dati e Manutenzione
          </h2>
          <p className="text-[11px] text-gray-400 font-mono">
            Dump portabile, backup, ripristino ed azzeramento del database.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-6">
        <div className="space-y-3">
          <span className="text-xs font-mono font-bold text-gray-400 uppercase block">
            Dump Dati Portabile
          </span>
          <p className="text-xs font-mono text-gray-500">
            Esporta tutti i dati (non lo schema) di ogni spazio in un file .sql scaricabile —
            pensato per una futura migrazione, non come backup di sicurezza: per quello c&apos;è il
            backup completo qui sotto, che porta con sé schema, vincoli, indici e sequenze.
          </p>
          <button
            onClick={handleScaricaDump}
            disabled={dumpInCorso}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl transition-all"
          >
            {dumpInCorso ? 'Generazione in corso...' : 'Scarica dump dati'}
          </button>
          {esitoDump && (
            <p
              className={`text-[11px] font-mono ${esitoDump.errore ? 'text-red-700' : 'text-gray-600'}`}
            >
              {esitoDump.testo}
            </p>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-gray-100">
          <span className="text-xs font-mono font-bold text-gray-400 uppercase block">
            Backup Completo del Database
          </span>
          <p className="text-xs font-mono text-gray-500">
            Backup vero: schema, dati, vincoli, indici e valori correnti delle sequenze —
            sufficiente a ricostruire il database da zero senza il codice applicativo. Diverso dal
            dump qui sopra, che contiene i soli dati.
          </p>
          <p className="text-xs font-mono text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
            Il file contiene le credenziali: hash delle password, segreti TOTP, hash dei PIN e
            sessioni. È una copia dell&apos;autenticazione a tre fattori. Va custodito come si
            custodisce una password — o cifrato qui sotto.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-mono font-bold text-gray-400 uppercase block mb-1">
                Passphrase di cifratura
              </label>
              <input
                type="password"
                value={passphraseBackup}
                onChange={(e) => setPassphraseBackup(e.target.value)}
                placeholder="vuota = file in chiaro"
                className="w-full px-3 py-2 border border-gray-200 rounded-xl font-mono text-xs text-gray-900 bg-white"
              />
            </div>
            <div>
              <label className="text-[10px] font-mono font-bold text-gray-400 uppercase block mb-1">
                Ripeti la passphrase
              </label>
              <input
                type="password"
                value={passphraseConferma}
                onChange={(e) => setPassphraseConferma(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl font-mono text-xs text-gray-900 bg-white"
              />
            </div>
          </div>
          {passphraseBackup !== passphraseConferma && (
            <p className="text-[11px] font-mono text-red-600">Le due passphrase non coincidono.</p>
          )}
          {passphraseBackup.length > 0 && (
            <p className="text-[11px] font-mono text-gray-500">
              AES-256-GCM. Senza questa passphrase il backup è irrecuperabile: non esiste alcun modo
              di rileggerlo, nemmeno da parte nostra.
            </p>
          )}

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={conservaBackup}
              onChange={(e) => setConservaBackup(e.target.checked)}
              className="mt-0.5 accent-gray-900"
            />
            <span className="text-[11px] font-mono text-gray-700">
              <span className="font-bold">Conserva una copia anche sul server</span>, cifrata con la
              chiave del server: resta se questo PC si perde. Rotazione a {MAX_COPIE} copie e{' '}
              {GIORNI_CONSERVAZIONE} giorni. Il download qui sopra non cambia.
            </span>
          </label>

          <button
            onClick={handleBackup}
            disabled={backupInCorso || passphraseBackup !== passphraseConferma}
            className="px-4 py-2.5 bg-gray-900 hover:bg-gray-800 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl transition-all"
          >
            {backupInCorso ? 'Generazione in corso...' : 'Genera e scarica backup'}
          </button>

          {esitoBackup && esitoBackup.success && (
            <div className="text-[11px] font-mono space-y-1 border border-gray-200 rounded-xl p-3">
              <p className="text-gray-700">
                {esitoBackup.schemi} schemi · {esitoBackup.tabelle} tabelle ·{' '}
                {esitoBackup.righe?.toLocaleString('it-IT')} righe ·{' '}
                {Math.round((esitoBackup.byte ?? 0) / 1024).toLocaleString('it-IT')} KB
                {esitoBackup.cifrato ? ' · cifrato' : ' · in chiaro'}
              </p>
              {esitoBackup.integrita?.integro ? (
                <p className="text-emerald-700">
                  Controllo d&apos;integrità superato: ogni tabella del catalogo è presente e con
                  tutte le sue righe.
                </p>
              ) : (
                <div className="text-red-700 space-y-1">
                  <p className="font-bold">
                    Controllo d&apos;integrità NON superato — non considerare valido questo file.
                  </p>
                  {esitoBackup.integrita?.tabelleMancanti.map((t) => (
                    <p key={t}>Tabella assente: {t}</p>
                  ))}
                  {esitoBackup.integrita?.righeIncoerenti.map((r) => (
                    <p key={r.tabella}>
                      {r.tabella}: attese {r.attese} righe, scritte {r.scritte}
                    </p>
                  ))}
                </div>
              )}
              {esitoBackup.percorsoLocale && (
                <p className="text-gray-500">
                  Scritto anche su disco: {esitoBackup.percorsoLocale}
                </p>
              )}
              {esitoBackup.archivio && (
                <p className="text-emerald-700">
                  Conservata sul server, cifrata: {esitoBackup.archivio.nomeFile} — resta fino al{' '}
                  {istanteLeggibile(esitoBackup.archivio.scadeIl)}, salvo rotazione anticipata.
                </p>
              )}
              {esitoBackup.archivioErrore && (
                <p className="text-red-700">
                  Copia NON conservata sul server: {esitoBackup.archivioErrore}
                </p>
              )}
            </div>
          )}
          {esitoBackup && !esitoBackup.success && (
            <p className="text-[11px] font-mono text-red-700">{esitoBackup.error}</p>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-gray-100">
          <span className="text-xs font-mono font-bold text-gray-400 uppercase block">
            Copie Conservate sul Server
          </span>
          <p className="text-xs font-mono text-gray-500">
            I backup tenuti nello storage privato del server, cifrati con la chiave del server: sono
            la copia che resta se il PC di chi scarica si perde. Il download non le consuma. Restano
            le {MAX_COPIE} più recenti e nulla più vecchio di {GIORNI_CONSERVAZIONE} giorni.
          </p>

          {archivioInCorso && archivioCopie === null && (
            <p className="text-[11px] font-mono text-gray-500">Lettura dell&apos;elenco...</p>
          )}
          {erroreArchivio && <p className="text-[11px] font-mono text-red-700">{erroreArchivio}</p>}

          {archivioCopie && archivioCopie.length === 0 && (
            <p className="text-[11px] font-mono text-gray-500">
              Nessuna copia conservata. La prossima generazione, con la casella qui sopra accesa, ne
              lascia una anche qui.
            </p>
          )}

          {archivioCopie && archivioCopie.length > 0 && (
            <>
              <p className="text-[11px] font-mono text-gray-700">
                {archivioCopie.length}{' '}
                {archivioCopie.length === 1 ? 'copia conservata' : 'copie conservate'},{' '}
                {byteLeggibili(archivioTotaleByte)} in tutto.
              </p>
              <ul className="space-y-2">
                {archivioCopie.map((c) => (
                  <li
                    key={c.riferimento}
                    className="flex flex-wrap items-center justify-between gap-2 border border-gray-200 rounded-xl px-3 py-2"
                  >
                    <span className="font-mono text-[11px] text-gray-800 break-all">
                      {c.nomeFile}
                      <span className="text-gray-400">
                        {' '}
                        — {istanteLeggibile(c.istante)} · {byteLeggibili(c.byte)} · resta fino al{' '}
                        {istanteLeggibile(c.scadeIl)}
                      </span>
                    </span>
                    <span className="flex flex-wrap gap-2">
                      <button
                        onClick={() => void scaricaCopiaArchivio(c)}
                        disabled={copiaArchivioInCorso !== null}
                        className="px-3 py-2 bg-gray-700 hover:bg-gray-800 disabled:bg-gray-300 text-white font-mono text-[10px] font-bold uppercase rounded-lg"
                      >
                        {copiaArchivioInCorso === c.riferimento ? 'Download...' : 'Scarica'}
                      </button>
                      <button
                        onClick={() => {
                          setCopiaDaRipristinare(c);
                          setConfermaCopia('');
                          setEsitoRipristino(null);
                        }}
                        disabled={copiaArchivioInCorso !== null || copiaRipristinoInCorso}
                        className="px-3 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-gray-300 text-white font-mono text-[10px] font-bold uppercase rounded-lg"
                      >
                        Ripristina
                      </button>
                      <button
                        onClick={() => void eliminaCopiaArchivio(c)}
                        disabled={copiaArchivioInCorso !== null}
                        className="px-3 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white font-mono text-[10px] font-bold uppercase rounded-lg"
                      >
                        Elimina
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <button
            onClick={() => void caricaArchivio()}
            disabled={archivioInCorso}
            className="px-3 py-2 bg-white hover:bg-gray-50 disabled:bg-gray-100 border border-gray-300 text-gray-700 font-mono text-[10px] font-bold uppercase rounded-lg"
          >
            {archivioInCorso ? 'Aggiornamento...' : 'Aggiorna elenco'}
          </button>

          {copiaDaRipristinare &&
            copiaSceltaEArchivio &&
            riquadroConfermaCopia(copiaDaRipristinare)}
        </div>

        <div className="space-y-3 pt-4 border-t border-gray-100">
          <span className="text-xs font-mono font-bold text-gray-400 uppercase block">
            Ripristino da Backup
          </span>
          <p className="text-xs font-mono text-gray-500">
            Ricostruisce l&apos;intero database dal file di backup. Il contenuto attuale viene
            cancellato e sostituito.
          </p>
          <p className="text-xs font-mono text-gray-500 bg-gray-50 border border-gray-200 rounded-lg p-3">
            L&apos;ordine dei passi è pensato per rendere reversibile un errore: il file viene prima
            validato ed{' '}
            <span className="font-bold">
              eseguito dentro una transazione che viene poi annullata
            </span>
            ; se non funziona lì, ci si ferma senza aver toccato nulla. Solo dopo viene salvato lo
            stato corrente — scaricato automaticamente — e infine si sostituisce.
          </p>
          <p className="text-[11px] font-mono text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
            Da fare in una finestra di manutenzione. Chi sta lavorando perde la sessione e il
            collegamento al database per tutta la durata: il pannello dice quanti utenti sono
            collegati prima di confermare. Un secondo ripristino simultaneo viene rifiutato, invece
            di cancellare il database mentre il primo lo sta riscrivendo.
          </p>

          <div>
            <label className="text-[10px] font-mono font-bold text-gray-400 uppercase block mb-1">
              File di backup (.sql o .sql.enc)
            </label>
            <input
              type="file"
              accept=".sql,.enc,.txt"
              onChange={(e) => void handleFileRipristino(e.target.files?.[0] ?? null)}
              className="w-full text-xs font-mono text-gray-900 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-gray-900 file:text-white file:font-bold file:uppercase file:text-[10px]"
            />
          </div>

          {anteprima && (
            <div className="text-[11px] font-mono border border-gray-200 rounded-xl p-3 space-y-1">
              {anteprima.cifrato ? (
                <p className="text-gray-600">
                  File cifrato: l&apos;intestazione non è leggibile senza la passphrase. Versione e
                  conteggi arrivano dalla verifica (passo 1), che il file lo apre davvero.
                </p>
              ) : !anteprima.riconosciuto ? (
                <p className="text-red-700">
                  Il file non ha l&apos;intestazione di un backup di CCIIPlatform: la verifica dirà
                  se è utilizzabile, e un ripristino da un altro file non è previsto.
                </p>
              ) : (
                <>
                  <p className="text-gray-800">
                    Backup della versione {anteprima.versioneApp ?? '?'} · generato il{' '}
                    {anteprima.generatoIl?.slice(0, 10) ?? '?'} · {anteprima.schemi ?? '?'} schemi ·{' '}
                    {anteprima.tabelle ?? '?'} tabelle ·{' '}
                    {anteprima.righe?.toLocaleString('it-IT') ?? '?'} righe.
                  </p>
                  <p className={anteprima.sembraCompleto ? 'text-emerald-700' : 'text-red-700'}>
                    {anteprima.sembraCompleto
                      ? 'Il file termina con COMMIT: non sembra troncato.'
                      : 'Il file NON termina con COMMIT: è troncato, ed è il guasto peggiore perché ha l’aria di essere a posto.'}
                  </p>
                </>
              )}
            </div>
          )}

          <div>
            <label className="text-[10px] font-mono font-bold text-gray-400 uppercase block mb-1">
              Passphrase (solo se il file è cifrato)
            </label>
            <input
              type="password"
              value={passphraseRipristino}
              onChange={(e) => {
                setPassphraseRipristino(e.target.value);
                setProvaOk(false);
              }}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl font-mono text-xs text-gray-900 bg-white"
            />
          </div>

          <button
            onClick={() => void handleProva()}
            disabled={!fileRipristino || provaInCorso || caricamentoInCorso}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl transition-all"
          >
            {provaInCorso ? 'Verifica in corso...' : '1. Verifica il file'}
          </button>

          {fileRipristino?.grande && !provaInCorso && (
            <p className="text-[11px] font-mono text-gray-500">
              File di {(fileRipristino.file.size / (1024 * 1024)).toFixed(1)} MB: verrà inviato in
              più parti, perché sopra i ~4,5 MB il server non può riceverlo in una richiesta sola.
              Le parti vengono eliminate subito dopo l&apos;elaborazione.
            </p>
          )}

          {caricamentoInCorso && (
            <p className="text-[11px] font-mono text-gray-500">
              Caricamento del file
              {avanzamento ? `: ${avanzamento.fatti} di ${avanzamento.totale} parti` : ''}...
            </p>
          )}

          {provaInCorso && !caricamentoInCorso && (
            <p className="text-[11px] font-mono text-gray-500">
              La verifica esegue l&apos;intero ripristino dentro una transazione che verrà poi
              annullata: su un database di dimensioni reali può richiedere qualche decina di
              secondi. Non chiudere la pagina.
            </p>
          )}

          {esitoRipristino && (
            <div
              className={`text-[11px] font-mono space-y-1 border rounded-xl p-3 ${
                esitoRipristino.success
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {esitoRipristino.intestazione && (
                <p>
                  Backup della versione {esitoRipristino.intestazione.versioneApp ?? '?'}, generato
                  il {esitoRipristino.intestazione.generatoIl?.slice(0, 10) ?? '?'} —{' '}
                  {esitoRipristino.intestazione.tabelle ?? '?'} tabelle,{' '}
                  {esitoRipristino.intestazione.righe?.toLocaleString('it-IT') ?? '?'} righe.
                </p>
              )}
              {esitoRipristino.avvisi?.map((a, i) => (
                <p
                  key={i}
                  className={
                    a.livello === 'attenzione' ? 'text-amber-800 font-bold' : 'text-gray-700'
                  }
                >
                  {a.testo}
                </p>
              ))}
              {(esitoRipristino.sessioniAttive ?? 0) > 0 && (
                <p className="text-amber-800">
                  In questo momento ci sono {esitoRipristino.sessioniAttive} altri utenti collegati:
                  dopo il ripristino le loro sessioni non esisteranno più e dovranno rientrare. Se è
                  possibile, avvisarli prima di confermare.
                </p>
              )}
              {esitoRipristino.fase === 'prova' && esitoRipristino.success && (
                <p className="font-bold">
                  Il file è valido ed è stato eseguito con successo su un database di prova. Il
                  database reale non è stato toccato.
                </p>
              )}
              {esitoRipristino.fase === 'completato' && (
                <p className="font-bold">
                  Ripristino completato: {esitoRipristino.tabelleRipristinate} tabelle.{' '}
                  {/* Il server rimette la riga della sessione corrente nella tabella
                      `sessioni` appena ripristinata: di norma si continua a lavorare
                      senza rientrare. Se l'inserimento non è riuscito lo dice, invece
                      di lasciare la pagina a fallire alla prima azione. */}
                  {esitoRipristino.sessioneValida
                    ? 'La sessione corrente è stata rimessa nel database: si continua a lavorare.'
                    : 'La sessione corrente non è stata ripristinata — occorre rientrare.'}
                </p>
              )}
              {esitoRipristino.problemi?.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {riquadroCopiaSicurezza()}
              {esitoRipristino.databaseIntatto === null && !esitoRipristino.success && (
                <p className="font-bold">
                  Esito ignoto: non sappiamo se il ripristino è stato eseguito.
                </p>
              )}
              {esitoRipristino.databaseIntatto === false && !esitoRipristino.success && (
                <p className="font-bold">
                  Il database NON è integro. Conservare la copia dello stato precedente qui accanto:
                  è la via di ritorno.
                </p>
              )}
            </div>
          )}

          {provaOk && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-mono text-red-600 font-bold">
                Confermando, il contenuto attuale del database viene cancellato.
              </p>
              <input
                type="text"
                value={confermaRipristino}
                onChange={(e) => setConfermaRipristino(e.target.value)}
                placeholder={`Scrivi "${FRASE_RIPRISTINO}" per abilitare`}
                className="w-full px-3 py-2 border border-red-200 rounded-xl font-mono text-xs text-gray-900 bg-white"
              />
              <button
                onClick={() => void handleRipristina()}
                disabled={confermaRipristino !== FRASE_RIPRISTINO || ripristinoInCorso}
                className="px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl transition-all"
              >
                {ripristinoInCorso ? 'Ripristino in corso...' : '2. Ripristina ora'}
              </button>
            </div>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-gray-100">
          <span className="text-xs font-mono font-bold text-gray-400 uppercase block">
            Ripristino di un Solo Spazio
          </span>
          <p className="text-xs font-mono text-gray-500">
            Riporta indietro i dati di UN ente senza toccare gli altri: lo schema dello spazio
            scelto viene eliminato e ricreato dal file caricato o dalla copia di sicurezza scelta.
            Utenti, licenze, sessioni e gli altri spazi restano quelli di adesso. L&apos;anagrafica
            dello spazio in piattaforma (descrizione, tipo, flag demo) non viene riportata indietro.
          </p>
          {/* Da dove arriva il testo (0.257.8). Il server accetta lo stesso
              riferimento `copia:` del ripristino completo: qui si sceglie se
              il testo è il file appena caricato o una copia già depositata.
              In entrambi i casi comanda la PROVA: la lista degli spazi la
              legge il server dentro la sorgente. */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setSorgenteSpazio('file');
                setSpazioScelto('');
                setConfermaSpazio('');
              }}
              className={`px-3 py-2 font-mono text-[10px] font-bold uppercase rounded-lg ${
                sorgenteSpazio === 'file'
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
            >
              Da un file caricato
            </button>
            <button
              onClick={() => {
                setSorgenteSpazio('copia');
                setSpazioScelto('');
                setConfermaSpazio('');
              }}
              className={`px-3 py-2 font-mono text-[10px] font-bold uppercase rounded-lg ${
                sorgenteSpazio === 'copia'
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
            >
              Da una copia di sicurezza
            </button>
          </div>

          {sorgenteSpazio === 'file' ? (
            <p className="text-[11px] font-mono text-gray-500">
              Gli spazi disponibili sono quelli che la verifica ha letto DENTRO il file: prima serve
              «1. Verifica il file» qui sopra.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] font-mono text-gray-500">
                La copia è lo stato del database salvato prima di un ripristino. Non viene
                consumata: si apre, si legge e resta al suo posto fino alla scadenza.
              </p>
              {copieSicurezza === null ? (
                <p className="text-[11px] font-mono text-gray-500">
                  Lettura delle copie in corso...
                </p>
              ) : copieSicurezza.length === 0 ? (
                <p className="text-[11px] font-mono text-gray-500">
                  Nessuna copia presente nello storage: non c&apos;è una copia da cui partire.
                </p>
              ) : (
                <>
                  <select
                    value={copiaPerSpazio}
                    onChange={(e) => {
                      setCopiaPerSpazio(e.target.value);
                      setEsitoProvaCopiaSpazio(null);
                      setSpazioScelto('');
                      setConfermaSpazio('');
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl font-mono text-xs text-gray-900 bg-white"
                  >
                    <option value="">Scegli la copia di sicurezza...</option>
                    {copieSicurezza.map((c) => (
                      <option key={c.riferimento} value={c.riferimento}>
                        {c.nomeFile} — {istanteLeggibile(c.istante)} · {byteLeggibili(c.byte)}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => void handleProvaCopiaSpazio()}
                    disabled={!copiaPerSpazio || provaCopiaSpazioInCorso || spazioInCorso}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl"
                  >
                    {provaCopiaSpazioInCorso ? 'Verifica in corso...' : '1. Verifica la copia'}
                  </button>
                  {provaCopiaSpazioInCorso && (
                    <p className="text-[11px] font-mono text-gray-500">
                      La verifica esegue l&apos;intero ripristino dentro una transazione che verrà
                      poi annullata: su una copia di dimensioni reali può richiedere qualche decina
                      di secondi. Non chiudere la pagina.
                    </p>
                  )}
                  {esitoProvaCopiaSpazio && (
                    <div
                      className={`text-[11px] font-mono space-y-1 border rounded-xl p-3 ${
                        esitoProvaCopiaSpazio.success
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-red-200 bg-red-50 text-red-800'
                      }`}
                    >
                      {esitoProvaCopiaSpazio.success && (
                        <p className="font-bold">
                          La copia è leggibile e contiene{' '}
                          {esitoProvaCopiaSpazio.schemiTenant?.length ?? 0} spazi. Il database non è
                          stato toccato.
                        </p>
                      )}
                      {esitoProvaCopiaSpazio.avvisi?.map((a, i) => (
                        <p
                          key={i}
                          className={
                            a.livello === 'attenzione'
                              ? 'text-amber-800 font-bold'
                              : 'text-gray-700'
                          }
                        >
                          {a.testo}
                        </p>
                      ))}
                      {esitoProvaCopiaSpazio.problemi?.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {schemiSpazio.length === 0 ? (
            <p className="text-[11px] font-mono text-gray-500">
              Nessuno spazio disponibile: eseguire la verifica della sorgente scelta.
            </p>
          ) : (
            <>
              <select
                value={spazioScelto}
                onChange={(e) => {
                  setSpazioScelto(e.target.value);
                  setConfermaSpazio('');
                }}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl font-mono text-xs text-gray-900 bg-white"
              >
                <option value="">Scegli lo spazio da ripristinare...</option>
                {schemiSpazio.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {spazioScelto && (
                <div className="space-y-2">
                  <p className="text-[11px] font-mono text-red-600 font-bold">
                    I dati attuali dello spazio {spazioScelto} vengono cancellati e sostituiti con
                    quelli {sorgenteSpazio === 'copia' ? 'della copia' : 'del file'}.
                  </p>
                  <input
                    type="text"
                    value={confermaSpazio}
                    onChange={(e) => setConfermaSpazio(e.target.value)}
                    placeholder={`Scrivi "${FRASE_SPAZIO}" per abilitare`}
                    className="w-full px-3 py-2 border border-red-200 rounded-xl font-mono text-xs text-gray-900 bg-white"
                  />
                  <button
                    onClick={() => void handleRipristinaSpazio()}
                    disabled={
                      confermaSpazio !== FRASE_SPAZIO ||
                      spazioInCorso ||
                      caricamentoInCorso ||
                      provaCopiaSpazioInCorso ||
                      ripristinoInCorso
                    }
                    className="px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl"
                  >
                    {spazioInCorso ? 'Ripristino in corso...' : 'Ripristina lo spazio'}
                  </button>
                </div>
              )}
            </>
          )}
          {esitoSpazio && (
            <div
              className={`text-[11px] font-mono space-y-1 border rounded-xl p-3 ${
                esitoSpazio.success
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {esitoSpazio.success && (
                <p className="font-bold">
                  Spazio {esitoSpazio.schema} ripristinato: {esitoSpazio.tabelleRipristinate}{' '}
                  tabelle, {esitoSpazio.righeRipristinate?.toLocaleString('it-IT')} righe
                  verificate.
                </p>
              )}
              {/* Gli avvisi di versione valgono anche qui: il file di uno spazio
                  è lo stesso backup completo, e le strutture mancanti sono le
                  stesse. Senza, l'unico posto che li diceva era l'altro
                  riquadro, che dopo un ripristino di spazio resta vuoto. */}
              {esitoSpazio.avvisi?.map((a, i) => (
                <p
                  key={i}
                  className={
                    a.livello === 'attenzione' ? 'text-amber-800 font-bold' : 'text-gray-700'
                  }
                >
                  {a.testo}
                </p>
              ))}
              {(esitoSpazio.righeIncoerenti?.length ?? 0) > 0 && (
                <div className="space-y-0.5">
                  <p className="font-bold">
                    Tabelle con un numero di righe diverso da quello scritto nel file:
                  </p>
                  {esitoSpazio.righeIncoerenti?.slice(0, 10).map((r) => (
                    <p key={r.tabella}>
                      {r.tabella}: {r.lette.toLocaleString('it-IT')} righe invece di{' '}
                      {r.attese.toLocaleString('it-IT')}
                    </p>
                  ))}
                  {(esitoSpazio.righeIncoerenti?.length ?? 0) > 10 && (
                    <p>…e altre {(esitoSpazio.righeIncoerenti?.length ?? 0) - 10}.</p>
                  )}
                </div>
              )}
              {esitoSpazio.databaseIntatto === null && !esitoSpazio.success && (
                <p className="font-bold">
                  Esito ignoto: non sappiamo se il ripristino dello spazio è stato eseguito.
                </p>
              )}
              {esitoSpazio.problemi?.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {riquadroCopiaSicurezza()}
            </div>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-mono font-bold text-gray-400 uppercase block">
              Copie di Sicurezza nello Storage
            </span>
            <button
              onClick={() => void caricaCopie()}
              disabled={copieInCorso}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 disabled:bg-gray-100 disabled:text-gray-400 text-gray-700 font-mono text-[10px] font-bold uppercase rounded-lg"
            >
              {copieInCorso ? 'Lettura...' : 'Aggiorna'}
            </button>
          </div>
          <p className="text-xs font-mono text-gray-500">
            Lo stato del database salvato prima di ogni ripristino. Il riferimento per scaricarlo
            nasce nella risposta del ripristino: se quella risposta si perde — pagina chiusa,
            funzione spenta dal tetto di durata — il file resta qui, e questo elenco è la via per
            raggiungerlo di nuovo.
          </p>
          <p className="text-[11px] font-mono text-gray-500">
            Una copia scaricata viene eliminata appena arriva: il file sul PC resta l&apos;unica
            copia. Contiene hash delle password, segreti TOTP e sessioni.
          </p>
          {copieTotaleByte > 0 && (
            <p className="text-[11px] font-mono text-gray-700">
              {copieSicurezza?.length ?? 0} {copieSicurezza?.length === 1 ? 'copia' : 'copie'} nello
              storage, {byteLeggibili(copieTotaleByte)} in tutto. Ogni copia sparisce da sola dopo
              24 ore se nessuno la scarica.
            </p>
          )}

          {erroreCopie && <p className="text-[11px] font-mono text-red-700">{erroreCopie}</p>}

          {copieSicurezza && copieSicurezza.length === 0 && (
            <p className="text-[11px] font-mono text-gray-500">Nessuna copia presente.</p>
          )}

          {copieSicurezza && copieSicurezza.length > 0 && (
            <ul className="space-y-2">
              {copieSicurezza.map((c) => (
                <li
                  key={c.riferimento}
                  className="flex flex-wrap items-center justify-between gap-2 border border-gray-200 rounded-xl px-3 py-2"
                >
                  <span className="font-mono text-[11px] text-gray-800 break-all">
                    {c.nomeFile}
                    <span className="text-gray-400">
                      {' '}
                      — {istanteLeggibile(c.istante)} · {byteLeggibili(c.byte)} · sparisce il{' '}
                      {istanteLeggibile(c.scadeIl)}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <button
                      onClick={() => void scaricaCopia(c)}
                      disabled={copiaInCorso !== null || copiaRipristinoInCorso}
                      className="px-3 py-2 bg-gray-700 hover:bg-gray-800 disabled:bg-gray-300 text-white font-mono text-[10px] font-bold uppercase rounded-lg"
                    >
                      {copiaInCorso === c.riferimento ? 'Download...' : 'Scarica'}
                    </button>
                    <button
                      onClick={() => {
                        setCopiaDaRipristinare(c);
                        setConfermaCopia('');
                        setEsitoRipristino(null);
                      }}
                      disabled={copiaInCorso !== null || copiaRipristinoInCorso}
                      className="px-3 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-gray-300 text-white font-mono text-[10px] font-bold uppercase rounded-lg"
                    >
                      Ripristina
                    </button>
                    <button
                      onClick={() => void eliminaCopia(c)}
                      disabled={copiaInCorso !== null || copiaRipristinoInCorso}
                      className="px-3 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white font-mono text-[10px] font-bold uppercase rounded-lg"
                    >
                      Elimina
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {copiaDaRipristinare &&
            !copiaSceltaEArchivio &&
            riquadroConfermaCopia(copiaDaRipristinare)}
        </div>

        <div className="space-y-3 pt-4 border-t border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <span className="text-xs font-mono font-bold text-gray-400 uppercase block">
              Registro dei Ripristini
            </span>
            <button
              onClick={() => void caricaRegistro()}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-mono text-[10px] font-bold uppercase rounded-lg"
            >
              Aggiorna
            </button>
          </div>
          <p className="text-xs font-mono text-gray-500">
            Chi ha ripristinato, quando e da quale file. Sopravvive al ripristino: le righe vengono
            rilette PRIMA e riscritte DOPO, come per le sessioni — altrimenti la cancellazione dello
            schema public porterebbe via anche la sua storia.
          </p>
          {erroreRegistro && <p className="text-[11px] font-mono text-red-700">{erroreRegistro}</p>}
          {registro && registro.length === 0 && (
            <p className="text-[11px] font-mono text-gray-500">Nessun ripristino registrato.</p>
          )}
          {registro && registro.length > 0 && (
            <ul className="space-y-1">
              {registro.map((v, i) => (
                <li
                  key={`${v.istante}-${i}`}
                  className="text-[11px] font-mono text-gray-700 border-b border-gray-100 py-1"
                >
                  <span className="text-gray-500">{istanteLeggibile(v.istante)}</span> ·{' '}
                  {v.operazione} · {v.esito} · {v.file ?? 'file non indicato'} ·{' '}
                  {v.versione ?? 'versione ?'} · {v.tabelle ?? '?'} tabelle
                  {v.copia ? ` · copia ${v.copia}` : ''} · {v.operatore ?? '?'}
                  {v.dettaglio && <span className="block text-gray-400">{v.dettaglio}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-red-100">
          <span className="text-xs font-mono font-bold text-red-500 uppercase block">
            Azzeramento Completo del Database
          </span>
          <p className="text-xs font-mono text-gray-500">
            Elimina ogni spazio e svuota <em>tutte</em> le tabelle globali, comprese quelle nate
            dopo questo pannello: chiavi dei servizi esterni, credenziali MFA, tentativi di accesso,
            registro dei ripristini e frammenti di backup rimasti. <strong>Irreversibile.</strong>{' '}
            Pensato per un solo uso, subito prima di consegnare un ambiente pulito su una versione
            definitiva già stabile — fare un dump prima, se serve conservare qualcosa. Dopo
            l&apos;azzeramento le chiavi dei servizi esterni vanno reinserite. Le mappature dei tag
            XBRL si ripopolano da sole subito dopo, nella stessa operazione.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={confermaAzzeramento}
              onChange={(e) => setConfermaAzzeramento(e.target.value)}
              placeholder={`Scrivi "${FRASE_CONFERMA}" per abilitare`}
              className="flex-1 p-2.5 bg-gray-50 border border-red-200 rounded-xl font-mono text-xs text-gray-900 outline-none focus:bg-white focus:border-red-500 transition-all"
            />
            <button
              onClick={handleAzzeraDatabase}
              disabled={confermaAzzeramento !== FRASE_CONFERMA || azzeramentoInCorso}
              className="px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white font-mono text-xs font-bold uppercase rounded-xl transition-all whitespace-nowrap"
            >
              {azzeramentoInCorso ? 'Azzeramento...' : 'Azzera tutto'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ModuloParametri;
