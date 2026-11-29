import { encode } from 'uqr'

/** Módulos de margen blanco alrededor del QR: los lectores lo necesitan para encontrarlo. */
const MARGEN = 4

/**
 * Dibujo del QR como un solo trazo SVG: un cuadro de 1×1 por cada módulo oscuro.
 * Se construye solo con números, así que se puede poner en un <path> sin riesgo.
 * Corrección de errores media (M): aguanta una pantalla con reflejos o algo rayada.
 */
export function trazoQr(contenido: string): { lado: number; d: string } {
  const qr = encode(contenido, { ecc: 'M', border: 0 })
  const partes: string[] = []
  qr.data.forEach((fila, y) => {
    fila.forEach((oscuro, x) => {
      if (oscuro) partes.push(`M${x + MARGEN} ${y + MARGEN}h1v1h-1z`)
    })
  })
  return { lado: qr.size + MARGEN * 2, d: partes.join('') }
}
