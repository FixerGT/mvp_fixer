import type { Estado, Inmueble, Solicitud } from './tipos'
import type { TurnoId } from '../catalogo/turnos'
import type { MunicipioId } from '../catalogo/municipios'

/**
 * Lo único que ve el personal de un servicio asignado. Sin teléfono del cliente
 * (el contacto pasa por Fixer), sin montos y sin códigos de llegada.
 * En la fase 2 la API devuelve exactamente esto al personal.
 */
export interface ServicioParaPersonal {
  id: string
  codigo: string
  estado: Estado
  servicioId: string
  fecha: string
  turno: TurnoId
  municipioId: MunicipioId
  zona: number | null
  direccion: string
  referencias: string
  inmueble: Inmueble
  /** Solo el nombre de pila, para saludar. */
  nombreCliente: string
  llegadaRegistradaEn: string | null
  llegadaBloqueada: boolean
}

export function nombreDePila(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? ''
}

export function vistaParaPersonal(s: Solicitud): ServicioParaPersonal {
  return {
    id: s.id,
    codigo: s.codigo,
    estado: s.estado,
    servicioId: s.servicioId,
    fecha: s.fecha,
    turno: s.turno,
    municipioId: s.municipioId,
    zona: s.zona,
    direccion: s.direccion,
    referencias: s.referencias,
    inmueble: s.inmueble,
    nombreCliente: nombreDePila(s.cliente.nombre),
    llegadaRegistradaEn: s.llegada?.registradaEn ?? null,
    llegadaBloqueada: s.llegada?.bloqueada ?? false,
  }
}

/** Oculta parte de un teléfono: "55551234" → "5555 ••34". */
export function telefonoParcial(telefono: string): string {
  const d = telefono.replace(/\D/g, '')
  return d.length === 8 ? `${d.slice(0, 4)} ••${d.slice(6)}` : '••••'
}
