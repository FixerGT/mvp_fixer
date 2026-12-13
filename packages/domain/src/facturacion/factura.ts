import type { Centavos } from '../util/dinero'

/**
 * Factura electrónica (FEL) de un servicio pagado, con el NIT y el nombre del cliente.
 * Por ahora la emite el equipo en el portal de su certificador y aquí registra serie, número y
 * autorización; más adelante un certificador conectado hará lo mismo sin la mano del equipo.
 */

export type EstadoFactura = 'pendiente' | 'emitida' | 'anulada'

export interface Factura {
  id: string
  solicitudId: string
  nit: string
  nombre: string
  montoCentavos: Centavos
  ivaCentavos: Centavos
  estado: EstadoFactura
  serie: string | null
  numero: string | null
  autorizacionUuid: string | null
  emitidaEn: string | null
  /** PDF guardado en el almacén de archivos. */
  pdfArchivoId: string | null
  creadaEn: string
}

export function facturaPendiente(datos: {
  id: string
  solicitudId: string
  nit: string
  nombre: string
  montoCentavos: Centavos
  ivaCentavos: Centavos
  ahora: string
}): Factura {
  return {
    id: datos.id,
    solicitudId: datos.solicitudId,
    nit: datos.nit,
    nombre: datos.nombre,
    montoCentavos: datos.montoCentavos,
    ivaCentavos: datos.ivaCentavos,
    estado: 'pendiente',
    serie: null,
    numero: null,
    autorizacionUuid: null,
    emitidaEn: null,
    pdfArchivoId: null,
    creadaEn: datos.ahora,
  }
}

export type ResultadoEmision = { ok: true; factura: Factura } | { ok: false; mensaje: string }

const UUID_FEL = /^[0-9A-Fa-f]{8}(-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}$/

/** Registra la emisión hecha en el portal del certificador. Una factura emitida no se cambia: se anula. */
export function registrarEmision(
  f: Factura,
  e: { serie: string; numero: string; autorizacionUuid: string; pdfArchivoId?: string | null },
  ahora: string,
): ResultadoEmision {
  if (f.estado !== 'pendiente') return { ok: false, mensaje: 'Esta factura ya fue emitida o anulada.' }
  if (!/^[A-Za-z0-9]{1,20}$/.test(e.serie.trim())) return { ok: false, mensaje: 'Revisa la serie.' }
  if (!/^\d{1,20}$/.test(e.numero.trim())) return { ok: false, mensaje: 'El número lleva solo dígitos.' }
  if (!UUID_FEL.test(e.autorizacionUuid.trim())) return { ok: false, mensaje: 'Revisa el número de autorización.' }
  return {
    ok: true,
    factura: {
      ...f,
      estado: 'emitida',
      serie: e.serie.trim().toUpperCase(),
      numero: e.numero.trim(),
      autorizacionUuid: e.autorizacionUuid.trim().toUpperCase(),
      pdfArchivoId: e.pdfArchivoId ?? null,
      emitidaEn: ahora,
    },
  }
}

export function anularFactura(f: Factura): ResultadoEmision {
  if (f.estado !== 'emitida') return { ok: false, mensaje: 'Solo se anula una factura ya emitida.' }
  return { ok: true, factura: { ...f, estado: 'anulada' } }
}
