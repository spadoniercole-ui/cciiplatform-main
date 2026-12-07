// IL DOWNLOAD DEL DOCX (0.258.0).
//
// Le azioni server non possono restituire un Buffer: passano il file in base64.
// Qui il browser lo riporta a byte e lo salva. Sta fuori dal file 'use server'
// perché quel file può esportare solo funzioni async.

const TIPO_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Decodifica il base64 e avvia il salvataggio con il nome indicato. */
export function scaricaBase64(base64: string, nomeFile: string): void {
  const binario = atob(base64);
  const byte = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) byte[i] = binario.charCodeAt(i);

  const blob = new Blob([byte], { type: TIPO_DOCX });
  const url = URL.createObjectURL(blob);
  const collegamento = document.createElement('a');
  collegamento.href = url;
  collegamento.download = nomeFile;
  collegamento.click();
}
