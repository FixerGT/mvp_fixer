export interface FotoProcesada {
  dataUrl: string
  miniatura: string
  tipoMime: 'image/jpeg' | 'image/webp'
  tomadaEn: string
}

const MAX_ENVIO_PX = 1280
const MINIATURA_PX = 320
const MAX_MINIATURA_KB = 60
const MAX_DIF_MINUTOS = 10

function dibujarEnCanvas(img: HTMLImageElement, ancho: number): string {
  const escala = ancho / img.width
  const h = Math.round(img.height * escala)
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo preparar la imagen.')
  ctx.drawImage(img, 0, 0, ancho, h)
  return canvas.toDataURL('image/jpeg', 0.85)
}

async function reducirWebp(dataUrl: string, px: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      try {
        const escala = px / img.width
        const h = Math.round(img.height * escala)
        const canvas = document.createElement('canvas')
        canvas.width = px
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('No se pudo preparar la miniatura.'))
        ctx.drawImage(img, 0, 0, px, h)
        let q = 0.8
        let url = canvas.toDataURL('image/webp', q)
        while (url.length > MAX_MINIATURA_KB * 1024 && q > 0.2) {
          q -= 0.1
          url = canvas.toDataURL('image/webp', q)
        }
        resolve(url)
      } catch (e) {
        reject(e)
      }
    }
    img.onerror = () => reject(new Error('No se pudo leer la foto.'))
    img.src = dataUrl
  })
}

/**
 * `data:image/jpeg;base64,...` → Blob. null si no es un data URL en base64.
 * La foto completa (JPEG) se sube al guardarla; en la cola offline solo queda la miniatura.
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

/** Procesa un archivo de cámara o galería: JPEG para guardar y miniatura WebP para mostrar. */
export async function procesarFotoServicio(file: File, ahora: string): Promise<FotoProcesada> {
  const tomada = new Date(file.lastModified)
  const limite = MAX_DIF_MINUTOS * 60_000
  if (Math.abs(tomada.getTime() - new Date(ahora).getTime()) > limite) {
    throw new Error('Toma la foto en este momento')
  }
  const original = await fileToDataUrl(file)
  const img = await cargarImagen(original)
  const dataUrl = dibujarEnCanvas(img, Math.min(MAX_ENVIO_PX, img.width))
  const miniatura = await reducirWebp(dataUrl, MINIATURA_PX)
  return {
    dataUrl,
    miniatura,
    // La tarjeta muestra la miniatura WebP. El JPEG (`dataUrl`) se sube aparte, si cabe.
    tipoMime: 'image/webp',
    tomadaEn: new Date(file.lastModified).toISOString(),
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('No se pudo leer la foto.'))
    reader.readAsDataURL(file)
  })
}

function cargarImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo leer la foto.'))
    img.src = src
  })
}