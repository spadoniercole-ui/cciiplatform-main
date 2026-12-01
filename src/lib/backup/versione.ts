// src/lib/backup/versione.ts
//
// LA VERSIONE DEL BACKUP CONTRO QUELLA INSTALLATA (0.257.0).
//
// Fino a ieri il confronto non esisteva, e il caso pericoloso passava in
// silenzio: un backup generato prima di una consegna che ha aggiunto tabelle o
// colonne viene ripristinato, e da quel momento le funzioni nuove cercano
// strutture che nel database non ci sono. Non è un errore rumoroso — è una
// pagina che si apre vuota, o un salvataggio che fallisce su una colonna
// assente, giorni dopo.
//
// Qui il confronto è PURO: due stringhe di versione entrano, un elenco di
// avvisi esce. Gli avvisi non bloccano il ripristino — a volte è proprio il
// ritorno a una versione precedente che si vuole fare — ma dicono che cosa
// aspettarsi prima di premere il pulsante che cancella.

/** Un avviso mostrato prima del ripristino. */
export interface AvvisoVersione {
  livello: 'informazione' | 'attenzione';
  testo: string;
}

/**
 * Confronta due versioni del tipo `0.256.72`.
 *
 * Non è semver: la piattaforma numera `maggiore.minore.correzione` con numeri
 * liberi di crescere (0.256.72 → 0.257.0). Si confrontano i tre numeri, dal
 * primo all'ultimo, e ciò che non è un numero vale 0. Restituisce -1, 0, 1.
 */
export function confrontaVersioni(a: string, b: string): number {
  const parti = (v: string): number[] => {
    const pulita = (v || '').trim().replace(/^v/i, '');
    return pulita
      .split('.')
      .slice(0, 3)
      .map((p) => {
        const n = Number.parseInt(p.replace(/[^0-9].*$/, ''), 10);
        return Number.isFinite(n) ? n : 0;
      });
  };
  const x = parti(a);
  const y = parti(b);
  for (let i = 0; i < 3; i++) {
    const u = x[i] ?? 0;
    const v = y[i] ?? 0;
    if (u !== v) return u < v ? -1 : 1;
  }
  return 0;
}

/**
 * Che cosa dire a chi sta per ripristinare, guardando la versione scritta
 * nell'intestazione del file.
 *
 * `tabelleNelFile` serve solo a dare un numero concreto nell'avviso: il
 * confronto vero è fra versioni, perché è l'unica cosa che dice se il codice
 * installato conosce le strutture che il file porta con sé.
 */
export function avvisiVersione(
  versioneBackup: string | null,
  versioneInstallata: string,
  tabelleNelFile: number | null
): AvvisoVersione[] {
  const avvisi: AvvisoVersione[] = [];

  if (!versioneBackup) {
    avvisi.push({
      livello: 'attenzione',
      testo:
        'Il file non dichiara la versione con cui è stato generato: non si può sapere se il codice installato conosce tutte le strutture che contiene. Il ripristino resta possibile; se qualcosa poi non funziona, il file è il primo sospetto.',
    });
    return avvisi;
  }

  const confronto = confrontaVersioni(versioneBackup, versioneInstallata);

  if (confronto < 0) {
    avvisi.push({
      livello: 'attenzione',
      testo:
        `Il backup viene dalla versione ${versioneBackup}, più vecchia di quella installata (${versioneInstallata}).` +
        (tabelleNelFile !== null ? ` Contiene ${tabelleNelFile} tabelle.` : '') +
        ' Ripristinandolo, le tabelle e le colonne aggiunte dopo quella versione non ci saranno: le funzioni che le usano risponderanno con un errore finché il database non viene aggiornato. È il ripristino voluto se si sta tornando indietro di proposito.',
    });
  } else if (confronto > 0) {
    avvisi.push({
      livello: 'attenzione',
      testo: `Il backup viene dalla versione ${versioneBackup}, più recente di quella installata (${versioneInstallata}). Il codice attuale potrebbe non conoscere tutte le strutture del file: dopo il ripristino, aggiornare la piattaforma alla versione del backup.`,
    });
  } else {
    avvisi.push({
      livello: 'informazione',
      testo: `Il backup è della stessa versione installata (${versioneInstallata}): le strutture attese dal codice sono quelle del file.`,
    });
  }

  return avvisi;
}
