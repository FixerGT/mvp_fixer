import type { MunicipioId } from '../catalogo/municipios'
import type { TurnoId } from '../catalogo/turnos'
import type { Favorita } from '../cliente/favoritas'
import type { Cliente, Hogar, TipoInmueble } from '../hogar/tipos'
import { hogarVerificado } from '../hogar/verificacion-hogar'
import type { Frecuencia, EstadoRecurrencia, Recurrencia } from '../solicitud/recurrencia'
import type { Actor, Estado, Evaluacion, Proveedor, Solicitud } from '../solicitud/tipos'
import type { Disputa } from '../solicitud/verificacion'
import type { Centavos } from '../util/dinero'
import { montoCobrado } from './reportes'

/**
 * Ficha del cliente para el equipo: contacto, casas, historial, gasto, calificaciones que dio,
 * reclamos, favoritas y limpiezas fijas.
 *
 * Privacidad: solo lo necesario para atenderlo. Sin la dirección exacta, el pin ni las personas de
 * confianza de cada casa (se ven en la solicitud, y abrirlas queda en la bitácora). La ficha no se
 * escribe en la bitácora ni en registros.
 */
export interface FichaCliente {
  cliente: {
    id: string
    nombre: string
    telefono: string
    correo: string | null
    /** La cuenta la abrió el equipo durante una llamada. */
    porTelefono: boolean
    /** Todavía no acepta el aviso de privacidad (cuenta abierta por el equipo). */
    privacidadPendiente: boolean
  }
  casas: Array<{
    id: string
    alias: string
    tipo: TipoInmueble
    municipioId: MunicipioId
    zona: number | null
    verificada: boolean
  }>
  servicios: Array<{
    id: string
    codigo: string
    fecha: string
    turno: TurnoId
    estado: Estado
    casa: string
    /** Precio acordado, o null si todavía no hay. */
    montoCentavos: Centavos | null
    personal: string | null
    estrellas: Evaluacion['estrellas'] | null
  }>
  resumen: {
    servicios: number
    terminados: number
    cancelados: number
    /** Lo pagado por servicios no cancelados (`montoCobrado`), más propinas. */
    gastoTotalCentavos: Centavos
    /** Promedio de las estrellas que dio, con un decimal. */
    promedioDado: number | null
  }
  calificaciones: Array<{
    solicitudId: string
    codigo: string
    estrellas: Evaluacion['estrellas']
    comentario: string
    etiquetas: string[]
    en: string
    personal: string | null
  }>
  reclamos: Array<{
    solicitudId: string
    codigo: string
    motivo: Disputa['motivo']
    en: string
    abierto: boolean
    resultado: NonNullable<Disputa['resolucion']>['resultado'] | null
  }>
  favoritas: Array<{ proveedorId: string; nombre: string; desde: string }>
  limpiezasFijas: Array<{
    id: string
    casa: string
    frecuencia: Frecuencia
    turno: TurnoId
    proximaFecha: string
    estado: EstadoRecurrencia
  }>
}

export const ETIQUETA_MOTIVO_RECLAMO: Record<Disputa['motivo'], string> = {
  no_llego: 'No llegó',
  incompleto: 'Trabajo incompleto',
  dano: 'Daño',
  cobro: 'Cobro',
  otro: 'Otro',
  repaso: 'Repaso',
  perdida: 'Objeto perdido',
  seguridad: 'Retiro por seguridad',
}

export const ETIQUETA_RESULTADO_RECLAMO: Record<NonNullable<Disputa['resolucion']>['resultado'], string> = {
  favor_cliente: 'A favor del cliente',
  favor_proveedor: 'A favor del personal',
  parcial: 'Parcial',
}

/** Solo nuestro equipo (agente o admin) abre la ficha de un cliente. */
export function puedeVerFichaCliente(actor: Pick<Actor, 'tipo'>): boolean {
  return actor.tipo === 'agente' || actor.tipo === 'admin'
}

export interface DatosFicha {
  cliente: Cliente
  hogares: readonly Hogar[]
  /** Todas las solicitudes que se conozcan (se filtran por cliente aquí). */
  solicitudes: readonly Solicitud[]
  proveedores: readonly Proveedor[]
  favoritas: readonly Favorita[]
  recurrencias: readonly Recurrencia[]
}

const TERMINADOS: readonly Estado[] = ['finalizada', 'cerrada']

export function fichaCliente(d: DatosFicha): FichaCliente {
  const c = d.cliente
  const nombreDe = (id: string | null | undefined) => d.proveedores.find((p) => p.id === id)?.nombre ?? null
  const casas = d.hogares.filter((h) => h.clienteId === c.id)
  const aliasDe = (id: string) => casas.find((h) => h.id === id)?.alias ?? 'Casa'
  const suyas = d.solicitudes
    .filter((s) => s.clienteId === c.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadaEn.localeCompare(a.creadaEn))

  const calificaciones = suyas
    .filter((s): s is Solicitud & { evaluacion: Evaluacion } => s.evaluacion != null)
    .map((s) => ({
      solicitudId: s.id,
      codigo: s.codigo,
      estrellas: s.evaluacion.estrellas,
      comentario: s.evaluacion.comentario,
      etiquetas: s.evaluacion.etiquetas ?? [],
      en: s.evaluacion.creadaEn,
      personal: nombreDe(s.proveedorId),
    }))
  const promedioDado = calificaciones.length
    ? Math.round((calificaciones.reduce((t, x) => t + x.estrellas, 0) / calificaciones.length) * 10) / 10
    : null

  return {
    cliente: {
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
      correo: c.correo,
      porTelefono: c.altaPorEquipo != null,
      privacidadPendiente: c.privacidadAceptadaEn === null,
    },
    casas: casas
      .filter((h) => !h.archivada)
      .map((h) => ({
        id: h.id,
        alias: h.alias,
        tipo: h.tipo,
        municipioId: h.ubicacion.municipioId,
        zona: h.ubicacion.zona,
        verificada: hogarVerificado(h),
      })),
    servicios: suyas.map((s) => ({
      id: s.id,
      codigo: s.codigo,
      fecha: s.fecha,
      turno: s.turno,
      estado: s.estado,
      casa: aliasDe(s.hogarId),
      montoCentavos: s.cotizaciones.find((x) => x.vigente)?.montoCentavos ?? null,
      personal: nombreDe(s.proveedorId),
      estrellas: s.evaluacion?.estrellas ?? null,
    })),
    resumen: {
      servicios: suyas.length,
      terminados: suyas.filter((s) => TERMINADOS.includes(s.estado)).length,
      cancelados: suyas.filter((s) => s.estado === 'cancelada').length,
      gastoTotalCentavos: suyas.reduce((t, s) => t + montoCobrado(s) + (s.propina?.montoCentavos ?? 0), 0),
      promedioDado,
    },
    calificaciones,
    reclamos: suyas
      .filter((s): s is Solicitud & { disputa: Disputa } => s.disputa != null)
      .map((s) => ({
        solicitudId: s.id,
        codigo: s.codigo,
        motivo: s.disputa.motivo,
        en: s.disputa.en,
        abierto: s.disputa.resolucion == null,
        resultado: s.disputa.resolucion?.resultado ?? null,
      })),
    favoritas: d.favoritas.map((f) => ({
      proveedorId: f.proveedorId,
      nombre: nombreDe(f.proveedorId) ?? 'Persona del personal',
      desde: f.desde,
    })),
    limpiezasFijas: d.recurrencias
      .filter((r) => r.clienteId === c.id && r.estado !== 'cancelada')
      .map((r) => ({
        id: r.id,
        casa: aliasDe(r.hogarId),
        frecuencia: r.frecuencia,
        turno: r.turno,
        proximaFecha: r.proximaFecha,
        estado: r.estado,
      })),
  }
}
