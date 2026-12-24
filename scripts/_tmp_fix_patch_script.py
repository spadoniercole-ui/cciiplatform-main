import pathlib
import sys

p = pathlib.Path('scripts/_tmp_patch_checklist_report.py')
testo = p.read_text(encoding='utf-8')

vecchio = r'''        checklist:
          checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
            ? {
                etichetta: checklistProdottiRis.stato.sintesi.etichetta,
                risposte: checklistProdottiRis.stato.sintesi.risposte,
                totale: checklistProdottiRis.stato.sintesi.totale,
                positive: checklistProdottiRis.stato.sintesi.positive,
                negative: checklistProdottiRis.stato.sintesi.negative,
                mancanti: checklistProdottiRis.stato.sintesi.mancanti,
              }
            : null,'''

nuovo = r'''    checklist:
      checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
        ? {
            etichetta: checklistProdottiRis.stato.sintesi.etichetta,
            risposte: checklistProdottiRis.stato.sintesi.risposte,
            totale: checklistProdottiRis.stato.sintesi.totale,
            positive: checklistProdottiRis.stato.sintesi.positive,
            negative: checklistProdottiRis.stato.sintesi.negative,
            mancanti: checklistProdottiRis.stato.sintesi.mancanti,
          }
        : null,'''

vecchio2 = r'''        checklist:
          checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
            ? {
                etichetta: checklistProdottiRis.stato.sintesi.etichetta,
                risposte: checklistProdottiRis.stato.sintesi.risposte,
                totale: checklistProdottiRis.stato.sintesi.totale,
                positive: checklistProdottiRis.stato.sintesi.positive,
                negative: checklistProdottiRis.stato.sintesi.negative,
                mancanti: checklistProdottiRis.stato.sintesi.mancanti,
                percentualeNegative: checklistProdottiRis.stato.sintesi.percentualeNegative,
                direttriceCritica: direttriceCriticaChecklist
                  ? {
                      titolo: direttriceCriticaChecklist.titolo,
                      negative: direttriceCriticaChecklist.negative,
                      chiuse:
                        direttriceCriticaChecklist.positive + direttriceCriticaChecklist.negative,
                      percentualeNegative: direttriceCriticaChecklist.percentualeNegative,
                    }
                  : null,
              }
            : null,'''

nuovo2 = r'''    checklist:
      checklistProdottiRis?.success && checklistProdottiRis.stato.sintesi.totale > 0
        ? {
            etichetta: checklistProdottiRis.stato.sintesi.etichetta,
            risposte: checklistProdottiRis.stato.sintesi.risposte,
            totale: checklistProdottiRis.stato.sintesi.totale,
            positive: checklistProdottiRis.stato.sintesi.positive,
            negative: checklistProdottiRis.stato.sintesi.negative,
            mancanti: checklistProdottiRis.stato.sintesi.mancanti,
            percentualeNegative: checklistProdottiRis.stato.sintesi.percentualeNegative,
            direttriceCritica: direttriceCriticaChecklist
              ? {
                  titolo: direttriceCriticaChecklist.titolo,
                  negative: direttriceCriticaChecklist.negative,
                  chiuse:
                    direttriceCriticaChecklist.positive + direttriceCriticaChecklist.negative,
                  percentualeNegative: direttriceCriticaChecklist.percentualeNegative,
                }
              : null,
          }
        : null,'''

coppie = [(vecchio, nuovo), (vecchio2, nuovo2)]
for v, n in coppie:
    c = testo.count(v)
    if c != 1:
        print('ERRORE fix: blocco trovato', c, 'volte:', repr(v[:80]))
        sys.exit(1)
    testo = testo.replace(v, n, 1)

p.write_text(testo, encoding='utf-8')
print('fix script ok')
