/**
 * Quita de las fotos lo que no hace falta y puede delatar a alguien: EXIF (con la ubicación GPS,
 * el modelo del teléfono y la hora), XMP, IPTC, comentarios y textos. No vuelve a comprimir: solo
 * saca esos bloques y deja la imagen igual. Si el archivo no tiene la forma esperada, lo devuelve
 * tal cual (el tipo ya se revisó antes).
 *
 * Los documentos (PDF, Word) no se tocan.
 */

export function sinMetadatos(tipoMime: string, b: Uint8Array): Uint8Array {
  try {
    if (tipoMime === 'image/jpeg') return jpegSinMetadatos(b)
    if (tipoMime === 'image/png') return pngSinMetadatos(b)
    if (tipoMime === 'image/webp') return webpSinMetadatos(b)
  } catch {
    /* forma inesperada: se deja como está */
  }
  return b
}

function unir(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((n, p) => n + p.length, 0)
  const out = new Uint8Array(total)
  let i = 0
  for (const p of partes) {
    out.set(p, i)
    i += p.length
  }
  return out
}

// ---------- JPEG: se quitan APP1 (EXIF/XMP), APP13 (IPTC) y COM ----------

const JPEG_QUITAR = new Set([0xe1, 0xed, 0xfe])

export function jpegSinMetadatos(b: Uint8Array): Uint8Array {
  if (b[0] !== 0xff || b[1] !== 0xd8) return b
  const partes: Uint8Array[] = [b.subarray(0, 2)]
  let i = 2
  while (i + 1 < b.length) {
    if (b[i] !== 0xff) return b
    while (b[i + 1] === 0xff) i++
    const marca = b[i + 1]!
    // Desde el inicio de la imagen (SOS) hasta el final va todo tal cual.
    if (marca === 0xda || marca === 0xd9) {
      partes.push(b.subarray(i))
      return unir(partes)
    }
    if ((marca >= 0xd0 && marca <= 0xd7) || marca === 0x01) {
      partes.push(b.subarray(i, i + 2))
      i += 2
      continue
    }
    const largo = (b[i + 2]! << 8) | b[i + 3]!
    if (largo < 2 || i + 2 + largo > b.length) return b
    if (!JPEG_QUITAR.has(marca)) partes.push(b.subarray(i, i + 2 + largo))
    i += 2 + largo
  }
  return unir(partes)
}

// ---------- PNG: se quitan eXIf, tEXt, iTXt, zTXt y tIME ----------

const PNG_QUITAR = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'])

export function pngSinMetadatos(b: Uint8Array): Uint8Array {
  const partes: Uint8Array[] = [b.subarray(0, 8)]
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let i = 8
  while (i + 12 <= b.length) {
    const largo = v.getUint32(i)
    const tipo = String.fromCharCode(b[i + 4]!, b[i + 5]!, b[i + 6]!, b[i + 7]!)
    const fin = i + 12 + largo
    if (fin > b.length) return b
    if (!PNG_QUITAR.has(tipo)) partes.push(b.subarray(i, fin))
    i = fin
    if (tipo === 'IEND') break
  }
  return unir(partes)
}

// ---------- WEBP: se quitan EXIF y XMP, y se apagan sus banderas en VP8X ----------

const WEBP_QUITAR = new Set(['EXIF', 'XMP '])

export function webpSinMetadatos(b: Uint8Array): Uint8Array {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const partes: Uint8Array[] = []
  let i = 12
  while (i + 8 <= b.length) {
    const tipo = String.fromCharCode(b[i]!, b[i + 1]!, b[i + 2]!, b[i + 3]!)
    const largo = v.getUint32(i + 4, true)
    const fin = i + 8 + largo + (largo % 2)
    if (i + 8 + largo > b.length) return b
    if (!WEBP_QUITAR.has(tipo)) {
      const trozo = b.slice(i, Math.min(fin, b.length))
      if (tipo === 'VP8X' && trozo.length > 8) trozo[8] = trozo[8]! & ~(0x08 | 0x04)
      partes.push(trozo)
    }
    i = fin
  }
  const cuerpo = unir(partes)
  const cabecera = new Uint8Array(12)
  cabecera.set(b.subarray(0, 4), 0)
  new DataView(cabecera.buffer).setUint32(4, cuerpo.length + 4, true)
  cabecera.set(b.subarray(8, 12), 8)
  return unir([cabecera, cuerpo])
}
