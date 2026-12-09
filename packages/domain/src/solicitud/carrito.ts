import type { ServicioCatalogo } from '../catalogo/servicios'
import { ADICIONALES, tarifaDelDia } from '../catalogo/tarifario'
import type { HogarSnapshot } from '../hogar/tipos'
import { estimarServicio } from '../hogar/estimacion'
import type { ItemSolicitud } from './tipos'

export interface LineaCarrito {
  servicioId: string
  nombre: string
  cantidad: number
  tipo: 'base' | 'extra'
  precioDesdeCentavos: number | null
}

export interface ResumenCarrito {
  lineas: LineaCarrito[]
  desdeCentavos: number | null
  minutosEstimados: number
}

function mapaCatalogo(catalogo: readonly ServicioCatalogo[]) {
  return new Map(catalogo.map((s) => [s.id, s]))
}

export function validarItems(
  items: ItemSolicitud[],
  catalogo: readonly ServicioCatalogo[],
): { ok: true } | { ok: false; mensaje: string } {
  const mapa = mapaCatalogo(catalogo)
  const bases = items.filter((i) => mapa.get(i.servicioId)?.tipo === 'base')
  const extras = items.filter((i) => mapa.get(i.servicioId)?.tipo === 'extra')
  if (bases.length !== 1) {
    return { ok: false, mensaje: 'Elige exactamente un servicio base.' }
  }
  if (extras.length > 6) {
    return { ok: false, mensaje: 'Máximo 6 extras.' }
  }
  const ids = new Set<string>()
  for (const item of items) {
    if (!mapa.has(item.servicioId)) {
      return { ok: false, mensaje: 'Hay un servicio que ya no está disponible.' }
    }
    if (ids.has(item.servicioId)) {
      return { ok: false, mensaje: 'No repitas el mismo extra.' }
    }
    ids.add(item.servicioId)
    if (item.cantidad < 1 || item.cantidad > 9) {
      return { ok: false, mensaje: 'Cantidad inválida.' }
    }
  }
  return { ok: true }
}

export function agregarExtra(items: ItemSolicitud[], servicioId: string): ItemSolicitud[] {
  if (items.some((i) => i.servicioId === servicioId)) return items
  return [...items, { servicioId, cantidad: 1 }]
}

export function quitarExtra(items: ItemSolicitud[], servicioId: string): ItemSolicitud[] {
  return items.filter((i) => i.servicioId !== servicioId)
}

export function cambiarBase(items: ItemSolicitud[], servicioId: string): ItemSolicitud[] {
  const extras = items.filter((i) => i.servicioId.startsWith('extra-'))
  return [{ servicioId, cantidad: 1 }, ...extras]
}

export function resumen(
  items: ItemSolicitud[],
  catalogo: readonly ServicioCatalogo[],
  hogarSnapshot: HogarSnapshot,
  /** Fecha del servicio (YYYY-MM-DD); con domingo se usa la tarifa de domingo. */
  fecha?: string,
): ResumenCarrito {
  const mapa = mapaCatalogo(catalogo)
  const lineas: LineaCarrito[] = []
  let minutosEstimados = 0
  let desdeCentavos: number | null = 0

  for (const item of items) {
    const s = mapa.get(item.servicioId)
    if (!s) continue
    lineas.push({
      servicioId: s.id,
      nombre: s.nombre,
      cantidad: item.cantidad,
      tipo: s.tipo,
      precioDesdeCentavos: s.precioDesdeCentavos,
    })
    minutosEstimados += s.minutosMinimos * item.cantidad
    if (s.tipo === 'base') {
      const est = estimarServicio(hogarSnapshot, s, fecha)
      minutosEstimados = Math.max(minutosEstimados, Math.round(est.horas.min * 60))
      if (est.montoDesdeCentavos == null) desdeCentavos = null
      else if (desdeCentavos != null) desdeCentavos += est.montoDesdeCentavos * item.cantidad
    } else if (s.precioDesdeCentavos == null) {
      desdeCentavos = null
    } else if (desdeCentavos != null) {
      const adicional = ADICIONALES.find((a) => `extra-${a.id}` === s.id)
      const precio = adicional && fecha ? adicional.precio[tarifaDelDia(fecha)] : s.precioDesdeCentavos
      desdeCentavos += precio * item.cantidad
    }
  }

  return { lineas, desdeCentavos, minutosEstimados }
}