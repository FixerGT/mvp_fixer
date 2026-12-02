/**
 * `data:image/webp;base64,....` → Blob. null si no es un data URL en base64.
 * Sirve para subir la miniatura que arma el teléfono sin pasar por el disco.
 */
export function blobDeDataUrl(dataUrl: string): Blob | null {
  const m = /^data:([\w/+.-]+);base64,([\s\S]*)$/.exec(dataUrl)
  if (!m) return null
  try {
    const binario = atob(m[2]!)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
    return new Blob([bytes], { type: m[1] })
  } catch {
    return null
  }
}
