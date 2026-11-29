import type { ServicioCatalogo } from '../catalogo/servicios'
import type { FixoConfig } from '../config/fixo.config'
import { buscarChoque } from '../reglas/choques'
import { distanciaMetros } from '../util/geo'
import { diferencias } from '../util/diferencias'
import { hoyEnGuatemala, sumarHoras, turnoVigente } from '../util/tiempo'
import type { Accion, NuevaSolicitud, TipoAccion } from './esquemas'
import {
  ESTADOS_CANCELABLES,
  type Actor,
  type Comprobante,
  type Estado,
  type EventoBitacora,
  type Proveedor,
  type Solicitud,
  type TipoActor,
} from './tipos'
import {
  confianzaLlegada,
  verificacionVacia,
  type FotoServicio,
  type RegistroUbicacion,
} from './verificacion'

export type CodigoError =
  | 'SIN_PERMISO'
  | 'ESTADO_INVALIDO'
  | 'SIN_COTIZACION_VIGENTE'
  | 'VERSION_NO_VIGENTE'
  | 'PAGO_PENDIENTE'
  | 'COMPROBANTE_EN_CURSO'
  | 'SIN_COMPROBANTE_EN_REVISION'
  | 'PROVEEDOR_INVALIDO'
  | 'PROVEEDOR_FUERA_DE_ZONA'
  | 'CHOQUE_DE_HORARIO'
  | 'YA_EVALUADA'
  | 'CODIGO_INCORRECTO'
  | 'FOTOS_INSUFICIENTES'
  | 'DURACION_MINIMA'
  | 'EFECTIVO_OBLIGATORIO'
  | 'VENTANA_CERRADA'
  | 'DISPUTA_ABIERTA'

export interface ErrorRegla {
  codigo: CodigoError
  mensaje: string
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: ErrorRegla }

export type EventoNuevo = Omit<EventoBitacora, 'id'>

export interface Contexto {
  actor: Actor
  ahora: string
  config: FixoConfig
  solicitudes: readonly Solicitud[]
  proveedores: readonly Proveedor[]
  servicios: readonly ServicioCatalogo[]
  /** Coordenadas del hogar para calcular distancia de llegada. */
  hogarCoordenadas?: { lat: number; lng: number } | null
}

const fallo = (codigo: CodigoError, mensaje: string): { ok: false; error: ErrorRegla } => ({
  ok: false,
  error: { codigo, mensaje },
})

const INTERNOS: TipoActor[] = ['agente', 'admin']

export const ROLES_POR_ACCION: Record<TipoAccion, readonly TipoActor[]> = {
  cotizar: INTERNOS,
  aceptar_cotizacion: ['cliente', ...INTERNOS],
  subir_comprobante: ['cliente', ...INTERNOS],
  verificar_comprobante: INTERNOS,
  rechazar_comprobante: INTERNOS,
  asignar: INTERNOS,
  registrar_llegada: ['proveedor', ...INTERNOS],
  subir_foto: ['proveedor', ...INTERNOS],
  registrar_salida: ['proveedor', ...INTERNOS],
  confirmar_servicio: ['cliente'],
  abrir_disputa: ['cliente'],
  vencer_ventana: ['sistema'],
  resolver_disputa: INTERNOS,
  registrar_llamada: INTERNOS,
  cancelar: ['cliente', ...INTERNOS],
  evaluar: ['cliente'],
}

export function cotizacionVigente(s: Solicitud) {
  return s.cotizaciones.find((c) => c.vigente) ?? null
}

export function comprobanteActual(s: Solicitud): Comprobante | null {
  return s.comprobantes.at(-1) ?? null
}

export function pagoVerificado(s: Solicitud): boolean {
  return comprobanteActual(s)?.estado === 'verificado'
}

function proveedorAsignado(actor: Actor, s: Solicitud): boolean {
  return actor.tipo === 'proveedor' && s.proveedorId === actor.id
}

function minutosServicioBase(s: Solicitud, servicios: readonly ServicioCatalogo[]): number {
  for (const item of s.items) {
    const sv = servicios.find((x) => x.id === item.servicioId && x.tipo === 'base')
    if (sv) return sv.minutosMinimos
  }
  return 180
}

function contarFotos(fotos: FotoServicio[], momento: 'antes' | 'despues') {
  return fotos.filter((f) => f.momento === momento).length
}

function codigoLlegadaNuevo(): string {
  return String(Math.floor(1000 + Math.random() * 9000))
}

function ubicacionCompleta(
  ubicacion: { lat: number; lng: number; precisionM: number; distanciaM?: number | null } | null | undefined,
  hogarCoordenadas: { lat: number; lng: number } | null | undefined,
): RegistroUbicacion | null {
  if (!ubicacion) return null
  const distanciaM =
    ubicacion.distanciaM ??
    (hogarCoordenadas != null
      ? distanciaMetros(ubicacion.lat, ubicacion.lng, hogarCoordenadas.lat, hogarCoordenadas.lng)
      : null)
  return {
    lat: ubicacion.lat,
    lng: ubicacion.lng,
    precisionM: ubicacion.precisionM,
    distanciaM,
  }
}

function puedeDisputa(s: Solicitud, ahora: string): boolean {
  if (s.estado === 'en_curso') return true
  if (s.estado === 'finalizada' && s.verificacion.ventanaHasta) {
    return ahora <= s.verificacion.ventanaHasta
  }
  return false
}

export function puede(
  s: Solicitud,
  tipo: TipoAccion,
  actor: TipoActor,
  config: FixoConfig,
): Resultado<true> {
  if (!ROLES_POR_ACCION[tipo].includes(actor)) {
    return fallo('SIN_PERMISO', 'No tienes permiso para esta acción.')
  }
  const en = (...estados: Estado[]) => estados.includes(s.estado)
  const ok = { ok: true as const, valor: true as const }
  const actual = comprobanteActual(s)

  switch (tipo) {
    case 'cotizar':
      if (!en('solicitada', 'cotizada', 'confirmada'))
        return fallo('ESTADO_INVALIDO', 'Ya no se puede cambiar la cotización.')
      if (pagoVerificado(s))
        return fallo('ESTADO_INVALIDO', 'El pago ya fue verificado con la cotización actual.')
      return ok
    case 'aceptar_cotizacion':
      if (!en('cotizada')) return fallo('ESTADO_INVALIDO', 'No hay una cotización por aceptar.')
      if (!cotizacionVigente(s)) return fallo('SIN_COTIZACION_VIGENTE', 'No hay cotización vigente.')
      return ok
    case 'subir_comprobante':
      if (!en('confirmada', 'asignada', 'en_curso', 'finalizada'))
        return fallo('ESTADO_INVALIDO', 'Primero acepta la cotización.')
      if (actual && actual.estado !== 'rechazado')
        return fallo('COMPROBANTE_EN_CURSO', 'Ya hay un comprobante en revisión o verificado.')
      return ok
    case 'verificar_comprobante':
    case 'rechazar_comprobante':
      if (actual?.estado !== 'en_revision')
        return fallo('SIN_COMPROBANTE_EN_REVISION', 'No hay comprobante por revisar.')
      return ok
    case 'asignar':
      if (!en('confirmada', 'asignada'))
        return fallo('ESTADO_INVALIDO', 'Solo se asigna una solicitud confirmada.')
      if (config.momentoPago === 'antes_de_asignar' && !pagoVerificado(s))
        return fallo('PAGO_PENDIENTE', 'Falta verificar el comprobante de pago.')
      return ok
    case 'registrar_llegada':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se registra llegada en servicio asignado.')
      return ok
    case 'subir_foto':
      if (!en('en_curso')) return fallo('ESTADO_INVALIDO', 'Las fotos del trabajo son durante el servicio.')
      return ok
    case 'registrar_salida':
      if (!en('en_curso')) return fallo('ESTADO_INVALIDO', 'Solo se registra salida durante el servicio.')
      return ok
    case 'confirmar_servicio':
      if (!en('finalizada')) return fallo('ESTADO_INVALIDO', 'Aún no puedes confirmar este servicio.')
      if (
        config.requisitosCierre.includes('pago_verificado') &&
        s.metodoPago !== 'efectivo' &&
        !pagoVerificado(s)
      ) {
        return fallo('PAGO_PENDIENTE', 'Falta verificar el comprobante de pago.')
      }
      return ok
    case 'abrir_disputa':
      if (!en('en_curso', 'finalizada')) return fallo('ESTADO_INVALIDO', 'No se puede abrir un reclamo ahora.')
      return ok
    case 'vencer_ventana':
      if (!en('finalizada')) return fallo('ESTADO_INVALIDO', 'La ventana no aplica en este estado.')
      return ok
    case 'resolver_disputa':
      if (!en('en_disputa')) return fallo('ESTADO_INVALIDO', 'No hay un reclamo abierto.')
      return ok
    case 'registrar_llamada':
      return ok
    case 'cancelar':
      return ESTADOS_CANCELABLES.includes(s.estado)
        ? ok
        : fallo('ESTADO_INVALIDO', 'Ya no se puede cancelar: el servicio está en curso o terminó.')
    case 'evaluar':
      if (!en('cerrada')) return fallo('ESTADO_INVALIDO', 'Podrás evaluar cuando cierre el servicio.')
      if (s.evaluacion) return fallo('YA_EVALUADA', 'Ya evaluaste este servicio.')
      return ok
  }
}

export function accionesDisponibles(
  s: Solicitud,
  actor: TipoActor,
  config: FixoConfig,
): TipoAccion[] {
  return (Object.keys(ROLES_POR_ACCION) as TipoAccion[]).filter(
    (t) => puede(s, t, actor, config).ok,
  )
}

export function aplicar(
  s: Solicitud,
  accion: Accion,
  ctx: Contexto,
): Resultado<{ solicitud: Solicitud; evento: EventoNuevo }> {
  const permiso = puede(s, accion.tipo, ctx.actor.tipo, ctx.config)
  if (!permiso.ok) return permiso

  const n: Solicitud = structuredClone(s)
  const { ahora, actor, config } = ctx
  let nuevoEstado: Estado = s.estado
  let accionBitacora: string = accion.tipo

  switch (accion.tipo) {
    case 'cotizar': {
      const version = (s.cotizaciones.at(-1)?.version ?? 0) + 1
      n.cotizaciones = n.cotizaciones.map((c) => ({ ...c, vigente: false }))
      n.cotizaciones.push({
        version,
        montoCentavos: accion.montoCentavos,
        detalle: accion.detalle,
        creadaPor: actor,
        creadaEn: ahora,
        vigente: true,
        aceptadaEn: null,
      })
      nuevoEstado = 'cotizada'
      break
    }
    case 'aceptar_cotizacion': {
      const vigente = n.cotizaciones.find((c) => c.vigente)
      if (!vigente || vigente.version !== accion.version)
        return fallo('VERSION_NO_VIGENTE', 'La cotización cambió. Revisa la versión vigente.')
      vigente.aceptadaEn = ahora
      nuevoEstado = 'confirmada'
      break
    }
    case 'subir_comprobante':
      n.comprobantes.push({
        nombreArchivo: accion.archivo.nombre,
        tipoMime: accion.archivo.tipoMime,
        tamanoBytes: accion.archivo.tamanoBytes,
        subidoEn: ahora,
        estado: 'en_revision',
        motivoRechazo: null,
        revisadoPor: null,
        revisadoEn: null,
      })
      break
    case 'verificar_comprobante':
    case 'rechazar_comprobante': {
      const c = n.comprobantes.at(-1)!
      c.estado = accion.tipo === 'verificar_comprobante' ? 'verificado' : 'rechazado'
      c.motivoRechazo = accion.tipo === 'rechazar_comprobante' ? accion.motivo : null
      c.revisadoPor = actor
      c.revisadoEn = ahora
      break
    }
    case 'asignar': {
      const p = ctx.proveedores.find((x) => x.id === accion.proveedorId)
      if (!p || !p.activo) return fallo('PROVEEDOR_INVALIDO', 'Ese proveedor no está disponible.')
      if (!p.municipios.includes(s.hogarSnapshot.municipioId))
        return fallo('PROVEEDOR_FUERA_DE_ZONA', `${p.nombre} no atiende ese municipio.`)
      const choque = buscarChoque(p.id, s.fecha, s.turno, ctx.solicitudes, s.id)
      if (choque)
        return fallo(
          'CHOQUE_DE_HORARIO',
          `${p.nombre} ya tiene el servicio ${choque.codigo} en esa fecha y turno.`,
        )
      n.proveedorId = p.id
      n.verificacion = { ...n.verificacion, codigoLlegada: codigoLlegadaNuevo() }
      nuevoEstado = 'asignada'
      break
    }
    case 'registrar_llegada': {
      if (actor.tipo === 'proveedor' && !proveedorAsignado(actor, s)) {
        return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      }
      if (!turnoVigente(s.fecha, s.turno, ahora) && actor.tipo === 'proveedor') {
        return fallo('ESTADO_INVALIDO', 'La llegada solo se marca el día del servicio dentro del turno.')
      }

      let codigoRegistro: 'correcto' | 'sin_codigo' = accion.codigo ?? 'sin_codigo'
      if (accion.codigoIngresado != null) {
        if (accion.codigoIngresado !== n.verificacion.codigoLlegada) {
          return fallo('CODIGO_INCORRECTO', 'El código no coincide.')
        }
        codigoRegistro = 'correcto'
      }

      const ubicacion = ubicacionCompleta(accion.ubicacion, ctx.hogarCoordenadas)
      const confianza = confianzaLlegada(
        ubicacion?.distanciaM ?? null,
        codigoRegistro,
        ubicacion?.precisionM ?? null,
        true,
      )

      n.verificacion = {
        ...n.verificacion,
        llegada: {
          en: accion.en,
          recibidaEn: ahora,
          ubicacion,
          fotoFachada: accion.foto,
          codigo: codigoRegistro,
          confianza,
        },
        fotos: [...n.verificacion.fotos, accion.foto],
      }
      nuevoEstado = 'en_curso'
      accionBitacora = 'llegada'
      break
    }
    case 'subir_foto': {
      if (!proveedorAsignado(actor, s)) return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      if (n.verificacion.fotos.length >= 12) {
        return fallo('ESTADO_INVALIDO', 'Ya alcanzaste el máximo de fotos.')
      }
      n.verificacion.fotos.push({ ...accion.foto, momento: accion.momento })
      accionBitacora = 'foto'
      break
    }
    case 'registrar_salida': {
      if (!proveedorAsignado(actor, s)) return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      const antes = contarFotos(n.verificacion.fotos, 'antes')
      const despues = contarFotos(n.verificacion.fotos, 'despues')
      if (antes < 3 || despues < 3) {
        return fallo('FOTOS_INSUFICIENTES', 'Necesitamos al menos 3 fotos antes y 3 después.')
      }
      if (!n.verificacion.llegada) {
        return fallo('ESTADO_INVALIDO', 'Primero marca la llegada.')
      }
      const minutos = minutosServicioBase(s, ctx.servicios)
      const duracionMin = (new Date(accion.en).getTime() - new Date(n.verificacion.llegada.en).getTime()) / 60_000
      if (duracionMin < minutos) {
        return fallo('DURACION_MINIMA', `El servicio debe durar al menos ${minutos} minutos.`)
      }
      if (s.metodoPago === 'efectivo' && accion.cobroEfectivoCentavos == null) {
        return fallo('EFECTIVO_OBLIGATORIO', 'Indica cuánto cobraste en efectivo.')
      }
      const ubicacion = ubicacionCompleta(accion.ubicacion, ctx.hogarCoordenadas)
      n.verificacion = {
        ...n.verificacion,
        salida: {
          en: accion.en,
          recibidaEn: ahora,
          ubicacion,
          cobroEfectivoCentavos: accion.cobroEfectivoCentavos ?? null,
        },
        ventanaHasta: sumarHoras(accion.en, config.horasConfirmacion),
      }
      nuevoEstado = 'finalizada'
      accionBitacora = 'salida'
      break
    }
    case 'confirmar_servicio': {
      const cobrado = n.verificacion.salida?.cobroEfectivoCentavos ?? null
      if (
        s.metodoPago === 'efectivo' &&
        cobrado != null &&
        accion.efectivoDeclaradoCentavos != null &&
        accion.efectivoDeclaradoCentavos !== cobrado
      ) {
        n.disputa = {
          abiertaPor: actor,
          en: ahora,
          motivo: 'cobro',
          detalle: 'El monto declarado no coincide con lo cobrado.',
          resolucion: null,
        }
        nuevoEstado = 'en_disputa'
        accionBitacora = 'disputa_abierta'
        break
      }
      n.verificacion.confirmacion = {
        por: 'cliente',
        en: ahora,
        efectivoDeclaradoCentavos: accion.efectivoDeclaradoCentavos ?? null,
      }
      nuevoEstado = 'cerrada'
      accionBitacora = 'confirmacion'
      break
    }
    case 'abrir_disputa': {
      if (!puedeDisputa(s, ahora)) return fallo('VENTANA_CERRADA', 'Ya pasó el tiempo para abrir un reclamo.')
      n.disputa = {
        abiertaPor: actor,
        en: ahora,
        motivo: accion.motivo,
        detalle: accion.detalle,
        resolucion: null,
      }
      nuevoEstado = 'en_disputa'
      accionBitacora = 'disputa_abierta'
      break
    }
    case 'vencer_ventana': {
      if (!s.verificacion.ventanaHasta || ahora <= s.verificacion.ventanaHasta) {
        return fallo('ESTADO_INVALIDO', 'La ventana de confirmación sigue abierta.')
      }
      n.verificacion.confirmacion = {
        por: 'automatica',
        en: ahora,
        efectivoDeclaradoCentavos: null,
      }
      nuevoEstado = 'cerrada'
      accionBitacora = 'ventana_vencida'
      break
    }
    case 'resolver_disputa': {
      n.disputa = n.disputa
        ? {
            ...n.disputa,
            resolucion: {
              resultado: accion.resultado,
              nota: accion.nota,
              por: actor,
              en: ahora,
            },
          }
        : null
      nuevoEstado = 'cerrada'
      accionBitacora = 'disputa_resuelta'
      break
    }
    case 'registrar_llamada':
      n.llamadaCierre = {
        resultado: accion.resultado,
        nota: accion.nota,
        registradaPor: actor,
        registradaEn: ahora,
      }
      break
    case 'cancelar':
      n.cancelacion = { motivo: accion.motivo, por: actor, en: ahora, desdeEstado: s.estado }
      nuevoEstado = 'cancelada'
      break
    case 'evaluar':
      n.evaluacion = { estrellas: accion.estrellas, comentario: accion.comentario, creadaEn: ahora }
      break
  }

  if (nuevoEstado !== s.estado) {
    n.estado = nuevoEstado
    n.historial.push({ estado: nuevoEstado, en: ahora, por: actor })
  }
  n.actualizadaEn = ahora

  let despuesEvento: Record<string, unknown> | null = null
  if (accion.tipo === 'subir_foto' || accion.tipo === 'registrar_llegada') {
    const ultima = n.verificacion.fotos.at(-1)
    despuesEvento = ultima ? { id: ultima.id, momento: ultima.momento } : null
  }

  const { antes, despues } = diferencias(s, n, ['actualizadaEn', 'historial'])
  return {
    ok: true,
    valor: {
      solicitud: n,
      evento: {
        en: ahora,
        actor,
        accion: accionBitacora,
        entidad: 'solicitud',
        entidadId: s.id,
        antes,
        despues: despuesEvento ?? despues,
      },
    },
  }
}

export function crearSolicitud(
  datos: NuevaSolicitud,
  ids: { id: string; codigo: string; token: string },
  ctx: {
    actor: Actor
    ahora: string
    clienteId: string
    hogarSnapshot: import('../hogar/tipos').HogarSnapshot
  },
): { solicitud: Solicitud; evento: EventoNuevo } {
  const solicitud: Solicitud = {
    ...ids,
    creadaEn: ctx.ahora,
    actualizadaEn: ctx.ahora,
    estado: 'solicitada',
    clienteId: ctx.clienteId,
    hogarId: datos.hogarId,
    hogarSnapshot: ctx.hogarSnapshot,
    items: datos.items,
    metodoPago: datos.metodoPago,
    fecha: datos.fecha,
    turno: datos.turno,
    privacidadAceptadaEn: ctx.ahora,
    proveedorId: null,
    cotizaciones: [],
    comprobantes: [],
    llamadaCierre: null,
    verificacion: verificacionVacia(),
    disputa: null,
    evaluacion: null,
    cancelacion: null,
    historial: [{ estado: 'solicitada', en: ctx.ahora, por: ctx.actor }],
  }
  return {
    solicitud,
    evento: {
      en: ctx.ahora,
      actor: ctx.actor,
      accion: 'crear',
      entidad: 'solicitud',
      entidadId: ids.id,
      antes: null,
      despues: { ...solicitud, historial: undefined } as Record<string, unknown>,
    },
  }
}