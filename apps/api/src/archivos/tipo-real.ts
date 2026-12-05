/**
 * Tipo real de un archivo por sus primeros bytes (no por el nombre ni por lo que diga el
 * navegador). Solo reconoce los formatos que Fixer acepta; lo demás es null.
 */

const empieza = (b: Uint8Array, firma: readonly number[], desde = 0) =>
  b.length >= desde + firma.length && firma.every((x, i) => b[desde + i] === x)

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0))

const DOCX_MARCA = ascii('word/')

function contiene(b: Uint8Array, aguja: readonly number[], limite = 64 * 1024): boolean {
  const fin = Math.min(b.length, limite) - aguja.length
  for (let i = 0; i <= fin; i++) {
    let j = 0
    while (j < aguja.length && b[i + j] === aguja[j]) j++
    if (j === aguja.length) return true
  }
  return false
}

export function tipoReal(b: Uint8Array): string | null {
  if (empieza(b, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (empieza(b, ascii('RIFF')) && empieza(b, ascii('WEBP'), 8)) return 'image/webp'
  if (empieza(b, ascii('%PDF-'))) return 'application/pdf'
  if (empieza(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'application/msword'
  // DOCX es un ZIP con la carpeta `word/` adentro.
  if (empieza(b, [0x50, 0x4b, 0x03, 0x04]) && contiene(b, DOCX_MARCA)) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }
  return null
}

export const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
}
