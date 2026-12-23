from pathlib import Path

p = Path('src/components/spazio/ReportVerificaAzienda.tsx')
testo = p.read_text(encoding='utf-8')


def sostituisci(vecchio, nuovo):
    global testo
    if vecchio not in testo:
        raise SystemExit(f'Blocco non trovato: {vecchio[:80]}')
    testo = testo.replace(vecchio, nuovo, 1)


# Nota integrativa: la pagina compare solo se c'è un testo da mostrare.
sostituisci(
    "  const anni = fotografia?.anni ?? [];",
    """  const anni = fotografia?.anni ?? [];
  const notaMostrata =
    nota && ((nota.continuita ?? '').trim().length > 0 || (nota.piani ?? '').trim().length > 0)
      ? nota
      : null;""",
)
sostituisci("{nota && (", "{notaMostrata && (")
sostituisci(
    "titolo={`Nota integrativa — ${nota.anno ?? 'ultimo bilancio'}`}",
    "titolo={`Nota integrativa — ${notaMostrata.anno ?? 'ultimo bilancio'}`}",
)
sostituisci("{nota.continuita && (", "{notaMostrata.continuita?.trim() && (")
sostituisci("{nota.continuita}", "{notaMostrata.continuita}")
sostituisci("{nota.piani && (", "{notaMostrata.piani?.trim() && (")
sostituisci("{nota.piani}", "{notaMostrata.piani}")

# Checklist documentale: si riferisce ai file caricati.
sostituisci(
    "descrizione: 'Le voci del fascicolo con stato e note.',",
    "descrizione: 'I file caricati nel fascicolo, con stato e note.',",
)
sostituisci(
    """              Allegato — Checklist documentale
            </h2>
            {checklist ? (""",
    """              Allegato — Checklist documentale
            </h2>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              La checklist riguarda i file caricati nel fascicolo documentale, non i dati già
              acquisiti: bilanci XBRL, certificazione dei debiti e visura restano validi anche se
              una voce risulta «MANCANTE».
            </p>
            {checklist ? (""",
)
sostituisci(
    "Ricevuti {checklist.ricevute} su {checklist.attese} attesi",
    "File caricati {checklist.ricevute} su {checklist.attese} attesi",
)

p.write_text(testo, encoding='utf-8')
print('Modifiche applicate.')
