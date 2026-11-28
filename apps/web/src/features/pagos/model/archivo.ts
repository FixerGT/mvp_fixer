/** 184000 → "180 KB"; 1572864 → "1.5 MB". */
export function formatoTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

const TIPOS: Record<string, string> = {
  'image/jpeg': 'Foto JPG',
  'image/png': 'Imagen PNG',
  'image/webp': 'Imagen WEBP',
  'application/pdf': 'PDF',
}

export function etiquetaTipo(mime: string): string {
  return TIPOS[mime] ?? mime
}

/** Archivo de ejemplo cuando el equipo registra un comprobante que llegó por WhatsApp. */
export const ARCHIVO_DE_EJEMPLO = {
  nombre: 'comprobante-whatsapp.jpg',
  tipoMime: 'image/jpeg',
  tamanoBytes: 152_000,
} as const
