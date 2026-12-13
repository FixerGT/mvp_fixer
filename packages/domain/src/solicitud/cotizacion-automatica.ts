import { cotizar, ivaIncluido, TARIFARIO_VIGENTE, type ModalidadId, type PaqueteId, type Tarifario, type MotivoSinCotizacion } from '../catalogo/tarifario'
import { pagoNuevo } from '../pagos/pago'
import type { Cotizacion, Solicitud } from './tipos'

/**
 * Precio automático al crear la solicitud (BC): el cliente ve el total y al enviar lo acepta.
 * Si se puede cotizar y no hace falta revisión, la solicitud nace confirmada con sus líneas y su
 * pago pendiente. Si hace falta revisión (dos niveles, excede el turno), queda «solicitada» para
 * que el equipo confirme el precio. Si no se puede (zona, fecha), se rechaza con el motivo.
 */

export const MENSAJE_SIN_COTIZACION: Record<MotivoSinCotizacion, string> = {
  fuera_de_zona: 'Aún no llegamos a tu zona. Déjanos tu número y te avisamos.',
  paquete_no_disponible_dos_niveles: 'Para casas de dos niveles solo ofrecemos Esencial.',
  paquete_no_alcanza: 'Ese paquete no alcanza para tu casa. Elige uno más completo.',
  turno_no_disponible: 'Ese turno no está disponible para este paquete.',
  modalidad_no_disponible: 'Esa modalidad no está disponible.',
  fecha_mal_formada: 'La fecha no es válida.',
  fecha_pasada: 'Elige una fecha desde mañana.',
  mismo_dia: 'Elige una fecha desde mañana.',
  fecha_muy_lejana: 'Elige una fecha dentro de los próximos 60 días.',
  domingo_sin_anticipacion: 'Los domingos necesitamos 48 horas de aviso.',
}

export type ResultadoCotizacionAlCrear =
  | { ok: true; solicitud: Solicitud; requiereRevision: boolean }
  | { ok: false; motivo: MotivoSinCotizacion; mensaje: string }

const PAQUETES = ['cocina-banos', 'express', 'esencial'] as const

export function cotizarAlCrear(
  s: Solicitud,
  extras: { patio?: boolean; modalidad?: ModalidadId },
  ahora: string,
  t: Tarifario = TARIFARIO_VIGENTE,
): ResultadoCotizacionAlCrear {
  const item = s.items[0]
  const paquete = PAQUETES.find((p) => p === item?.servicioId)
  // Un servicio que no es paquete del tarifario (otros oficios) sigue con precio manual.
  if (!paquete) return { ok: true, solicitud: s, requiereRevision: true }
  const h = s.hogarSnapshot
  const r = cotizar(
    {
      paquete: paquete as PaqueteId,
      cuartos: h.habitaciones,
      banos: h.banos,
      patio: extras.patio === true,
      mascotas: h.mascotas,
      dosNiveles: h.niveles >= 2,
      municipioId: h.municipioId,
      zona: h.zona ?? null,
      fecha: s.fecha,
      turno: s.turno,
      modalidad: extras.modalidad,
      ahora,
    },
    t,
  )
  if (!r.ok) return { ok: false, motivo: r.motivo, mensaje: MENSAJE_SIN_COTIZACION[r.motivo] ?? 'No pudimos calcular el precio.' }
  const personasRequeridas = r.modalidad.personas === 2 ? 2 : 1
  if (r.requiereRevision) return { ok: true, solicitud: { ...s, personasRequeridas }, requiereRevision: true }
  const cotizacion: Cotizacion = {
    version: 1,
    montoCentavos: r.totalCentavos,
    detalle: r.lineas.map((l) => l.concepto).join(' + '),
    origen: 'tarifario',
    tarifarioId: r.tarifarioId,
    lineas: r.lineas,
    creadaPor: { tipo: 'sistema', id: 'sistema', nombre: 'Fixer' },
    creadaEn: ahora,
    vigente: true,
    aceptadaEn: ahora,
  }
  return {
    ok: true,
    requiereRevision: false,
    solicitud: {
      ...s,
      personasRequeridas,
      estado: 'confirmada',
      cotizaciones: [cotizacion],
      pago: pagoNuevo(r.totalCentavos),
      historial: [...s.historial, { estado: 'confirmada', en: ahora, por: cotizacion.creadaPor }],
    },
  }
}

export { ivaIncluido }
