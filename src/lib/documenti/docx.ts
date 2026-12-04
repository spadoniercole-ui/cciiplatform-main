// IL DOCX (0.257.20).
//
// Un DOCX è un archivio ZIP con dentro qualche parte XML: il documento, gli
// stili, i metadati. Non serve un word processor per scriverlo, e non serve
// una libreria: le parti sono poche e il contenuto lo detta il modello
// (`modello.ts`), che qui non si risolve — arriva già risolto, con i suoi
// buchi dichiarati.
//
// PERCHÉ UN DOCX. Il PDF è la copia che si consegna, il DOCX è il file che il
// professionista apre, corregge e firma: senza, ogni ritocco si fa ricopiando
// dal PDF. Il formato è quello che Word apre senza avvisi: A4, margini di 2
// cm, Times New Roman 11, tabelle con bordi.
//
// L'output è deterministico (vedi `zip.ts`): stesso modello, stessi byte.

import type { Allineamento, BloccoDocumento, ModelloDocumento } from './modello';
import { creaZip } from './zip';

/** A4 (11906 twip) meno i margini di 2 cm per lato (1134 twip): la larghezza delle tabelle. */
const LARGHEZZA_UTILE = 9638;
const CARATTERE = 'Times New Roman';

export interface OpzioniDocx {
  /** Nei metadati: chi ha prodotto il file. */
  autore?: string;
  /** Se data, finisce nei metadati e nella data delle voci ZIP; altrimenti resta fissa. */
  creatoIl?: Date;
  applicazione?: string;
}

// In un XML 1.0 i caratteri di controllo non sono ammessi, tranne tabulazione,
// a capo e ritorno a capo: si tolgono gli altri prima dell'escape, o Word
// rifiuta il file.
function senzaControlli(testo: string): string {
  let pulito = '';
  for (const carattere of testo) {
    const codice = carattere.codePointAt(0) ?? 0;
    if (codice === 9 || codice === 10 || codice === 13 || codice >= 32) pulito += carattere;
  }
  return pulito;
}

function escXml(testo: string): string {
  return senzaControlli(testo)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Un testo può avere più righe: nel DOCX sono interruzioni dentro lo stesso paragrafo. */
function run(testo: string, proprieta = ''): string {
  const rpr = proprieta ? `<w:rPr>${proprieta}</w:rPr>` : '';
  return testo
    .split('\n')
    .map((riga) => `<w:r>${rpr}<w:t xml:space="preserve">${escXml(riga)}</w:t></w:r>`)
    .join('<w:r><w:br/></w:r>');
}

function paragrafo(contenuto: string, proprieta = ''): string {
  const ppr = proprieta ? `<w:pPr>${proprieta}</w:pPr>` : '';
  return `<w:p>${ppr}${contenuto}</w:p>`;
}

const ALLINEAMENTO: Record<Allineamento, string> = {
  sinistra: 'left',
  centro: 'center',
  destra: 'right',
};

function testoDelBlocco(blocco: BloccoDocumento): string {
  switch (blocco.tipo) {
    case 'titolo':
    case 'sottotitolo':
    case 'paragrafo':
      return `<w:pStyle w:val="${
        blocco.tipo === 'titolo'
          ? 'Titolo'
          : blocco.tipo === 'sottotitolo'
            ? 'Sottotitolo'
            : 'Normale'
      }"/>${
        blocco.tipo === 'paragrafo' && blocco.allineamento
          ? `<w:jc w:val="${ALLINEAMENTO[blocco.allineamento]}"/>`
          : ''
      }`;
    case 'elenco':
    case 'tabella':
    case 'salto':
      return '';
  }
}

function cella(testo: string, larghezza: number, intestazione: boolean): string {
  const sfondo = intestazione ? '<w:shd w:val="clear" w:color="auto" w:fill="E7E6E6"/>' : '';
  const stile = intestazione
    ? '<w:pStyle w:val="CellaIntestazione"/>'
    : '<w:pStyle w:val="Cella"/>';
  return `<w:tc><w:tcPr><w:tcW w:w="${larghezza}" w:type="dxa"/>${sfondo}</w:tcPr>${paragrafo(
    run(testo, intestazione ? '<w:b/>' : ''),
    stile
  )}</w:tc>`;
}

function tabella(blocco: Extract<BloccoDocumento, { tipo: 'tabella' }>): string {
  const colonne = blocco.intestazioni.length;
  const larghezza = Math.floor(LARGHEZZA_UTILE / colonne);
  const griglia = Array.from({ length: colonne }, () => `<w:gridCol w:w="${larghezza}"/>`).join('');
  const bordi =
    '<w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map((lato) => `<w:${lato} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`)
      .join('') +
    '</w:tblBorders>';

  const intestazione =
    `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>` +
    blocco.intestazioni.map((testo) => cella(testo, larghezza, true)).join('') +
    '</w:tr>';
  const righe = blocco.righe
    .map(
      (riga) =>
        `<w:tr><w:trPr><w:cantSplit/></w:trPr>` +
        riga.map((testo) => cella(testo, larghezza, false)).join('') +
        '</w:tr>'
    )
    .join('');

  const nota = blocco.nota ? paragrafo(run(blocco.nota), '<w:pStyle w:val="Nota"/>') : '';

  // Dopo una tabella Word vuole un paragrafo: senza, la tabella si attacca a
  // quella successiva e l'ultima riga resta senza spazio.
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${bordi}` +
    `<w:tblLayout w:type="fixed"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" ` +
    `w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>` +
    `<w:tblGrid>${griglia}</w:tblGrid>${intestazione}${righe}</w:tbl>` +
    '<w:p/>' +
    nota
  );
}

function corpo(modello: ModelloDocumento): string {
  return modello.blocchi
    .map((blocco) => {
      switch (blocco.tipo) {
        case 'titolo':
        case 'sottotitolo':
        case 'paragrafo':
          return paragrafo(run(blocco.testo), testoDelBlocco(blocco));
        case 'elenco':
          return blocco.voci
            .map((voce) => paragrafo(run(`• ${voce}`), '<w:pStyle w:val="Elenco"/>'))
            .join('');
        case 'tabella':
          return tabella(blocco);
        case 'salto':
          return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      }
    })
    .join('');
}

const SEZIONE =
  '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
  '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" ' +
  'w:footer="709" w:gutter="0"/><w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>';

const INTESTAZIONE_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function documentoXml(modello: ModelloDocumento): string {
  return (
    INTESTAZIONE_XML +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<w:body>${corpo(modello)}${SEZIONE}</w:body></w:document>`
  );
}

function stiliXml(): string {
  const font = `<w:rFonts w:ascii="${CARATTERE}" w:hAnsi="${CARATTERE}" w:cs="${CARATTERE}"/>`;
  return (
    INTESTAZIONE_XML +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    font +
    '<w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="it-IT" w:eastAsia="it-IT"/>' +
    '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>' +
    '<w:spacing w:after="120" w:line="276" w:lineRule="auto"/><w:jc w:val="both"/>' +
    '</w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normale">' +
    '<w:name w:val="Normale"/><w:qFormat/></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Titolo"><w:name w:val="Titolo"/>' +
    '<w:basedOn w:val="Normale"/><w:next w:val="Normale"/><w:qFormat/>' +
    '<w:pPr><w:spacing w:before="0" w:after="240"/><w:jc w:val="center"/>' +
    '<w:outlineLvl w:val="0"/></w:pPr>' +
    '<w:rPr><w:b/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Sottotitolo"><w:name w:val="Sottotitolo"/>' +
    '<w:basedOn w:val="Normale"/><w:next w:val="Normale"/><w:qFormat/>' +
    '<w:pPr><w:spacing w:after="240"/><w:jc w:val="center"/></w:pPr>' +
    '<w:rPr><w:i/><w:sz w:val="24"/><w:szCs w:val="24"/><w:color w:val="404040"/></w:rPr>' +
    '</w:style>' +
    '<w:style w:type="paragraph" w:styleId="Elenco"><w:name w:val="Elenco"/>' +
    '<w:basedOn w:val="Normale"/><w:pPr>' +
    '<w:spacing w:after="60"/><w:ind w:left="567" w:hanging="283"/><w:jc w:val="left"/>' +
    '</w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Cella"><w:name w:val="Cella"/>' +
    '<w:basedOn w:val="Normale"/><w:pPr><w:spacing w:after="0" w:line="240" ' +
    'w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>' +
    '<w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="CellaIntestazione">' +
    '<w:name w:val="Cella intestazione"/><w:basedOn w:val="Cella"/><w:qFormat/>' +
    '<w:rPr><w:b/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Nota"><w:name w:val="Nota"/>' +
    '<w:basedOn w:val="Normale"/><w:pPr><w:spacing w:before="60" w:after="120"/>' +
    '<w:jc w:val="left"/></w:pPr>' +
    '<w:rPr><w:sz w:val="18"/><w:szCs w:val="18"/><w:color w:val="555555"/></w:rPr>' +
    '</w:style></w:styles>'
  );
}

const TIPI_CONTENUTO =
  INTESTAZIONE_XML +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-' +
  'officedocument.wordprocessingml.document.main+xml"/>' +
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-' +
  'officedocument.wordprocessingml.styles+xml"/>' +
  '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-' +
  'package.core-properties+xml"/>' +
  '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-' +
  'officedocument.extended-properties+xml"/></Types>';

const RELAZIONI_PACCHETTO =
  INTESTAZIONE_XML +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/' +
  'relationships/officeDocument" Target="word/document.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/' +
  'metadata/core-properties" Target="docProps/core.xml"/>' +
  '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/' +
  'relationships/extended-properties" Target="docProps/app.xml"/></Relationships>';

const RELAZIONI_DOCUMENTO =
  INTESTAZIONE_XML +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/' +
  'relationships/styles" Target="styles.xml"/></Relationships>';

function metadatiXml(modello: ModelloDocumento, opzioni: OpzioniDocx): string {
  const autore = opzioni.autore ?? 'CCIIplatform';
  const date = opzioni.creatoIl
    ? `<dcterms:created xsi:type="dcterms:W3CDTF">${opzioni.creatoIl
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z')}</dcterms:created>` +
      `<dcterms:modified xsi:type="dcterms:W3CDTF">${opzioni.creatoIl
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z')}</dcterms:modified>`
    : '';
  return (
    INTESTAZIONE_XML +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/' +
    'core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${escXml(modello.titolo)}</dc:title>` +
    `<dc:creator>${escXml(autore)}</dc:creator>` +
    `<cp:lastModifiedBy>${escXml(autore)}</cp:lastModifiedBy>${date}` +
    '</cp:coreProperties>'
  );
}

function applicazioneXml(opzioni: OpzioniDocx): string {
  return (
    INTESTAZIONE_XML +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
    `<Application>${escXml(opzioni.applicazione ?? 'CCIIplatform')}</Application>` +
    '</Properties>'
  );
}

/**
 * Genera il DOCX dal modello già risolto. `mancanti` è affare di chi chiama:
 * qui i buchi sono già `[chiave]` nel testo e restano visibili nel file.
 */
export function generaDocx(modello: ModelloDocumento, opzioni: OpzioniDocx = {}): Buffer {
  return creaZip(
    [
      { nome: '[Content_Types].xml', contenuto: TIPI_CONTENUTO },
      { nome: '_rels/.rels', contenuto: RELAZIONI_PACCHETTO },
      { nome: 'word/document.xml', contenuto: documentoXml(modello) },
      { nome: 'word/_rels/document.xml.rels', contenuto: RELAZIONI_DOCUMENTO },
      { nome: 'word/styles.xml', contenuto: stiliXml() },
      { nome: 'docProps/core.xml', contenuto: metadatiXml(modello, opzioni) },
      { nome: 'docProps/app.xml', contenuto: applicazioneXml(opzioni) },
    ],
    opzioni.creatoIl
  );
}
