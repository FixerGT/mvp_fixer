import type { ServicioCatalogo } from '../catalogo/servicios'
import type { Credito } from '../pagos/creditos'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import type { ReputacionBase } from '../personal/reputacion'
import type { Disponibilidad } from '../personal/disponibilidad'
import type { DatosSugerencia } from './asignacion-sugerida'
import { esCalificacionBaja, revisarEtiquetas } from '../calificacion/calificacion'
import { crearPropina, puedeDarPropina, revisarPropina } from '../pagos/propina'
import { planAplicarCredito } from '../pagos/creditos'
import {
  enlaceDePagoValido,
  estaPagado,
  estadoTrasReembolso,
  pagoNuevo,
  reembolsable,
  totalPagado,
} from '../pagos/pago'
import { ventanaGarantiaHasta, vencimientoRespuestaRepaso } from '../garantia/plazos'
import { buscarChoque } from '../reglas/choques'
import { distanciaMetros } from '../util/geo'
import { diferencias } from '../util/diferencias'
import { formatoQ } from '../util/dinero'
import { paquete, tarifaDelDia, type PaqueteId } from '../catalogo/tarifario'
import { hoyEnGuatemala, inicioTurnoIso as inicioTurno, sumarHoras, turnoVigente } from '../util/tiempo'
import type { Accion, NuevaSolicitud, TipoAccion } from './esquemas'
import { inicioServicio, registroCancelacion, vistaCancelacion } from './cancelacion'
import { revisarEnCamino } from './en-camino'
import { estadoIntentos, generarCodigosLlegada, revisarPresencial, sinSecretos } from './llegada'
import { asignacionTrasCambio, esCambioTardio, puedeReprogramar, revisarNuevaFecha } from './reprogramacion'
import {
  modoDe,
  nuevoOfrecimiento,
  respuestaOfrecimiento,
  siguienteCandidata,
} from './modos'
import { estadoOferta, nuevaOferta, nuevaPublicacion, ofertasVivas, revisarNuevaOferta } from './ofertas'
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
  type MetodoLlegada,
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
  | 'LLEGADA_BLOQUEADA'
  | 'FUERA_DE_FECHA'
  | 'METODO_NO_PERMITIDO'
  | 'QR_AJENO'
  | 'HOGAR_SIN_VERIFICAR'
  | 'PUBLICACION_CERRADA'
  | 'LIMITE_OFERTAS'
  | 'PRECIO_FUERA_DE_RANGO'
  | 'OFERTA_INVALIDA'
  | 'OFRECIMIENTO_VENCIDO'
  | 'SIN_CANDIDATAS'
  | 'LIMITE_FAVORITAS'
  | 'FUERA_DE_PLAZO'
  | 'LIMITE_REPROGRAMACIONES'
  | 'FECHA_INVALIDA'
  | 'YA_TIENE_PROPINA'
  | 'PROPINA_INVALIDA'
  | 'ETIQUETA_INVALIDA'
  | 'PAGO_NO_PENDIENTE'
  | 'ENLACE_INVALIDO'
  | 'CREDITO_INVALIDO'
  | 'REEMBOLSO_INVALIDO'
  | 'ESPERA_INSUFICIENTE'
  | 'CONTACTO_INSUFICIENTE'
  | 'COMPENSACION_NO_APLICA'
  | 'TOPE_DANOS'
  | 'COTIZACION_ACEPTADA'

export interface ErrorRegla {
  codigo: CodigoError
  mensaje: string
  /**
   * Algunos rechazos igual deben quedar guardados (p. ej. un código incorrecto suma un intento).
   * Si viene, el repositorio guarda esta solicitud y este evento, y devuelve el error.
   */
  persistir?: { solicitud: Solicitud; evento: EventoNuevo }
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
  /**
   * ¿La casa de la solicitud está verificada? Lo pone el repositorio a partir del `Hogar`.
   * Si falta, se toma como no verificada (con `exigirHogarVerificado` no se asigna).
   */
  hogarVerificado?: boolean
  /** Genera el código y el token del QR al asignar. Se inyecta en pruebas. */
  generarCodigosLlegada?: () => { codigo: string; qrToken: string }
  /** Calificaciones previas por persona (semilla o historial). Ordenan a quién ofrecer primero. */
  reputaciones?: Readonly<Record<string, ReputacionBase>>
  /** Disponibilidad del personal: a quién se ofrece en «Fixer elige» (`sugerirPersonas`). */
  disponibilidades?: Readonly<Record<string, Disponibilidad>>
  /** Créditos del cliente (saldo a favor), para `aplicar_credito`. */
  creditos?: readonly Credito[]
}

/** Datos de fuera de la solicitud que algunas reglas necesitan para responder `puede()`. */
export interface ExtraPuede {
  /** Si se omite, `puede('asignar')` no revisa la casa (lo revisa siempre `aplicar`). */
  hogarVerificado?: boolean
  /** Si viene, las reglas con plazo (p. ej. cambiar la fecha) lo revisan. `aplicar` siempre lo pasa. */
  ahora?: string
}

const fallo = (
  codigo: CodigoError,
  mensaje: string,
  persistir?: ErrorRegla['persistir'],
): { ok: false; error: ErrorRegla } => ({
  ok: false,
  error: persistir ? { codigo, mensaje, persistir } : { codigo, mensaje },
})

const INTERNOS: TipoActor[] = ['agente', 'admin']

export const ROLES_POR_ACCION: Record<TipoAccion, readonly TipoActor[]> = {
  cotizar: INTERNOS,
  aceptar_cotizacion: ['cliente', ...INTERNOS],
  subir_comprobante: ['cliente', ...INTERNOS],
  verificar_comprobante: INTERNOS,
  rechazar_comprobante: INTERNOS,
  // `sistema`: asigna sola a la persona que el cliente eligió entre las ofertas.
  asignar: [...INTERNOS, 'sistema'],
  marcar_en_camino: ['proveedor'],
  // El equipo no confirma en persona: no conoce el QR ni el código. Usa la llegada a mano.
  registrar_llegada: ['proveedor'],
  registrar_llegada_manual: INTERNOS,
  subir_foto: ['proveedor', ...INTERNOS],
  registrar_salida: ['proveedor', ...INTERNOS],
  confirmar_servicio: ['cliente'],
  abrir_disputa: ['cliente'],
  vencer_ventana: ['sistema'],
  resolver_disputa: INTERNOS,
  registrar_llamada: INTERNOS,
  cancelar: ['cliente', ...INTERNOS],
  evaluar: ['cliente'],
  ofrecer_servicio: [...INTERNOS, 'sistema'],
  aceptar_servicio: ['proveedor'],
  rechazar_servicio: ['proveedor'],
  vencer_ofrecimiento: ['sistema'],
  pedir_cambio_persona: ['cliente'],
  ofertar: ['proveedor'],
  retirar_oferta: ['proveedor'],
  elegir_oferta: ['cliente', ...INTERNOS],
  cerrar_publicacion: ['sistema'],
  pasar_a_rapido: ['cliente', ...INTERNOS],
  reprogramar: ['cliente', ...INTERNOS],
  dar_propina: ['cliente'],
  registrar_enlace_pago: [...INTERNOS, 'sistema'],
  registrar_pago: [...INTERNOS, 'sistema'],
  registrar_reembolso: INTERNOS,
  aplicar_credito: ['cliente', ...INTERNOS],
  registrar_intento_contacto: ['proveedor', ...INTERNOS],
  reportar_sin_acceso: ['proveedor'],
  confirmar_sin_acceso: INTERNOS,
  avisar_retraso: ['proveedor'],
  elegir_compensacion: ['cliente'],
  solicitar_repaso: ['cliente'],
  reportar_dano: ['cliente'],
  reportar_perdida: ['cliente'],
  programar_repaso: INTERNOS,
  rechazar_repaso: INTERNOS,
  reportar_riesgo: ['proveedor'],
  retirarse_por_seguridad: ['proveedor'],
  recotizar: INTERNOS,
}

export function cotizacionVigente(s: Solicitud) {
  return s.cotizaciones.find((c) => c.vigente) ?? null
}

export function comprobanteActual(s: Solicitud): Comprobante | null {
  return s.comprobantes.at(-1) ?? null
}

/** ¿Está pagada la reserva? Con tarjeta por enlace, o con el comprobante verificado (solicitudes anteriores). */
export function pagoVerificado(s: Solicitud): boolean {
  return estaPagado(s.pago) || comprobanteActual(s)?.estado === 'verificado'
}

function proveedorAsignado(actor: Actor, s: Solicitud): boolean {
  return actor.tipo === 'proveedor' && (s.proveedorId === actor.id || s.segundaPersonaId === actor.id)
}

function minutosServicioBase(s: Solicitud, servicios: readonly ServicioCatalogo[]): number {
  for (const item of s.items) {
    const sv = servicios.find((x) => x.id === item.servicioId && x.tipo === 'base')
    // «Esencial rápido»: dos personas terminan en la mitad del tiempo (4 h, mismo precio).
    if (sv) return s.segundaPersonaId ? Math.ceil(sv.minutosMinimos / 2) : sv.minutosMinimos
  }
  return 180
}

function contarFotos(fotos: FotoServicio[], momento: 'antes' | 'despues') {
  return fotos.filter((f) => f.momento === momento).length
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

/**
 * Revisa el QR o el código que presenta quien llega. Si no coincide, suma un intento y,
 * al llegar al máximo, bloquea la confirmación en persona. Esos rechazos se guardan
 * (`persistir`) con un evento que nunca lleva lo que se escribió ni el código real.
 */
function revisarConfirmacionPresencial(
  s: Solicitud,
  presencial: { metodo: 'qr' | 'codigo'; valor: string },
  ctx: Contexto,
): Resultado<true> {
  const { config, ahora, actor } = ctx
  if (!config.llegada.metodos.includes(presencial.metodo)) {
    return fallo('METODO_NO_PERMITIDO', 'Esa forma de confirmar la llegada no está habilitada.')
  }
  const { fallidos, bloqueada } = estadoIntentos(s.verificacion)
  if (bloqueada) {
    return fallo(
      'LLEGADA_BLOQUEADA',
      'La confirmación con código está bloqueada por intentos fallidos. Marca la llegada sin código o llama a Fixer.',
    )
  }
  const revision = revisarPresencial(s, presencial.metodo, presencial.valor)
  if (revision === 'correcto') return { ok: true, valor: true }
  if (revision === 'ajeno') {
    // Un QR de otro servicio o que no es de Fixer no gasta intentos.
    return fallo('QR_AJENO', 'Ese QR no es el de este servicio. Pide al cliente el QR de Fixer de hoy.')
  }

  const intentos = fallidos + 1
  const max = config.llegada.intentosMaximos
  const ahoraBloqueada = intentos >= max
  const n: Solicitud = structuredClone(s)
  n.verificacion.intentosFallidos = intentos
  n.verificacion.bloqueada = ahoraBloqueada
  n.actualizadaEn = ahora
  const evento: EventoNuevo = {
    en: ahora,
    actor,
    accion: ahoraBloqueada ? 'llegada_bloqueada' : 'llegada_codigo_incorrecto',
    entidad: 'solicitud',
    entidadId: s.id,
    antes: { intentosFallidos: fallidos, bloqueada: false },
    despues: { intentosFallidos: intentos, bloqueada: ahoraBloqueada, metodo: presencial.metodo },
  }
  const restantes = max - intentos
  return fallo(
    ahoraBloqueada ? 'LLEGADA_BLOQUEADA' : 'CODIGO_INCORRECTO',
    ahoraBloqueada
      ? 'Demasiados intentos. Se bloqueó la confirmación con código y avisamos al equipo de Fixer.'
      : `El código no coincide. ${restantes === 1 ? 'Te queda 1 intento.' : `Te quedan ${restantes} intentos.`}`,
    { solicitud: n, evento },
  )
}

/** Lo que falta para asignar (u ofrecer): pago verificado según la configuración y casa verificada. */
/** El paquete de la tarifa al que corresponde un servicio del catálogo, si lo hay. */
function paqueteDeItem(servicioId: string) {
  try {
    return paquete(servicioId as PaqueteId)
  } catch {
    return null
  }
}

const FECHA_PASADA = 'La fecha de este servicio ya pasó. Cancela la reserva y pide una nueva.'

/** El día del servicio ya terminó (hora de Guatemala): no se cobra ni se asigna una reserva vencida. */
function fechaYaPaso(s: Solicitud, extra: ExtraPuede): boolean {
  return Boolean(extra.ahora) && s.fecha < hoyEnGuatemala(new Date(extra.ahora!))
}

function listaParaAsignar(s: Solicitud, config: FixoConfig, extra: ExtraPuede): Resultado<true> {
  if (fechaYaPaso(s, extra)) return fallo('ESTADO_INVALIDO', FECHA_PASADA)
  if (config.momentoPago === 'antes_de_asignar' && !pagoVerificado(s))
    return fallo('PAGO_PENDIENTE', 'Falta el pago de la reserva.')
  if (config.exigirHogarVerificado && extra.hogarVerificado === false)
    return fallo(
      'HOGAR_SIN_VERIFICAR',
      'Primero verifica la casa del cliente (llamada, foto por WhatsApp o servicio anterior).',
    )
  return { ok: true, valor: true }
}

/**
 * Deja a la persona asignada: revisa zona y horario, genera códigos de llegada nuevos y limpia
 * lo que dependía de la persona anterior. Devuelve el error si no se puede.
 */
function asignarPersona(n: Solicitud, s: Solicitud, proveedorId: string, ctx: Contexto): ErrorRegla | null {
  const p = ctx.proveedores.find((x) => x.id === proveedorId)
  if (!p || !p.activo) return { codigo: 'PROVEEDOR_INVALIDO', mensaje: 'Ese proveedor no está disponible.' }
  if (!p.municipios.includes(s.hogarSnapshot.municipioId))
    return { codigo: 'PROVEEDOR_FUERA_DE_ZONA', mensaje: `${p.nombre} no atiende ese municipio.` }
  const choque = buscarChoque(p.id, s.fecha, s.turno, ctx.solicitudes, s.id)
  if (choque)
    return {
      codigo: 'CHOQUE_DE_HORARIO',
      mensaje: `${p.nombre} ya tiene el servicio ${choque.codigo} en esa fecha y turno.`,
    }
  n.proveedorId = p.id
  // Códigos nuevos en cada asignación: si se reasigna, los anteriores dejan de servir.
  const codigos = (ctx.generarCodigosLlegada ?? generarCodigosLlegada)()
  n.verificacion = {
    ...n.verificacion,
    codigoLlegada: codigos.codigo,
    qrToken: codigos.qrToken,
    intentosFallidos: 0,
    bloqueada: false,
  }
  // Si se reasigna, el "en camino" de la persona anterior ya no aplica.
  if (n.enCamino) n.enCamino = null
  // Ya hay persona: se cierra cualquier ofrecimiento pendiente y el cambio pedido queda atendido.
  if (n.ofrecimiento) n.ofrecimiento = null
  if (n.cambioPersona) n.cambioPersona = null
  return null
}

function datosCandidatas(ctx: Contexto): DatosSugerencia {
  return {
    proveedores: ctx.proveedores,
    solicitudes: ctx.solicitudes,
    reputaciones: ctx.reputaciones,
    disponibilidades: ctx.disponibilidades,
  }
}

/**
 * Cierra el ofrecimiento actual (rechazo o sin respuesta) y lo ofrece a la siguiente persona.
 * Si no queda nadie o se llegó al máximo, vuelve al equipo.
 */
function ofrecerASiguiente(
  n: Solicitud,
  resultado: 'rechazado' | 'vencido',
  motivo: string | null,
  ctx: Contexto,
): void {
  const actual = n.ofrecimiento!
  n.ofrecimientos = [...(n.ofrecimientos ?? []), respuestaOfrecimiento(actual, resultado, ctx.ahora, motivo)]
  n.ofrecimiento = null
  const siguiente = siguienteCandidata(n, datosCandidatas(ctx), ctx.config)
  if (siguiente) n.ofrecimiento = nuevoOfrecimiento(n, siguiente, ctx.ahora, ctx.config)
}

export function puede(
  s: Solicitud,
  tipo: TipoAccion,
  actor: TipoActor,
  config: FixoConfig,
  extra: ExtraPuede = {},
): Resultado<true> {
  if (!ROLES_POR_ACCION[tipo].includes(actor)) {
    return fallo('SIN_PERMISO', 'No tienes permiso para esta acción.')
  }
  const en = (...estados: Estado[]) => estados.includes(s.estado)
  const ok = { ok: true as const, valor: true as const }
  const actual = comprobanteActual(s)

  switch (tipo) {
    case 'cotizar':
      if (modoDe(s) === 'ofertas')
        return fallo('ESTADO_INVALIDO', 'Aquí el precio sale de las ofertas. Pásala a «Fixer elige» para cotizar.')
      if (!en('solicitada', 'cotizada', 'confirmada'))
        return fallo('ESTADO_INVALIDO', 'Ya no se puede cambiar la cotización.')
      if (pagoVerificado(s))
        return fallo('ESTADO_INVALIDO', 'La reserva ya está pagada con la cotización actual.')
      if (cotizacionVigente(s)?.aceptadaEn)
        return fallo('COTIZACION_ACEPTADA', 'El cliente ya aceptó este precio. Para cambiarlo usa «Cambiar el precio», con motivo.')
      return ok
    case 'recotizar':
      if (!en('confirmada')) return fallo('ESTADO_INVALIDO', 'Solo se cambia el precio de una reserva confirmada.')
      if (pagoVerificado(s)) return fallo('ESTADO_INVALIDO', 'La reserva ya está pagada: el precio no se cambia.')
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
      return listaParaAsignar(s, config, extra)
    case 'ofrecer_servicio':
      if (modoDe(s) !== 'rapido')
        return fallo('ESTADO_INVALIDO', 'En este pedido la persona sale de las ofertas del cliente.')
      if (!en('confirmada')) return fallo('ESTADO_INVALIDO', 'Se ofrece cuando la solicitud está confirmada.')
      if (s.ofrecimiento)
        return fallo('ESTADO_INVALIDO', 'Ya se ofreció a alguien. Espera su respuesta o asigna directo.')
      return listaParaAsignar(s, config, extra)
    case 'aceptar_servicio':
    case 'rechazar_servicio':
    case 'vencer_ofrecimiento':
      if (!en('confirmada') || !s.ofrecimiento)
        return fallo('ESTADO_INVALIDO', 'Este servicio ya no está ofrecido.')
      return ok
    case 'pedir_cambio_persona':
      if (!config.modos.rapido.permitirCambioPersona)
        return fallo('ESTADO_INVALIDO', 'Para cambiar de persona, escríbele a nuestro equipo.')
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se pide un cambio cuando ya hay alguien asignado.')
      if (s.enCamino) return fallo('ESTADO_INVALIDO', 'Ya va en camino. Escríbele a nuestro equipo.')
      if (s.cambioPersona) return fallo('ESTADO_INVALIDO', 'Ya pediste un cambio. Te avisamos cuando lo hagamos.')
      return ok
    case 'ofertar':
    case 'retirar_oferta':
    case 'cerrar_publicacion':
      if (modoDe(s) !== 'ofertas' || !en('solicitada') || !s.publicacion || s.publicacion.resultado != null)
        return fallo('PUBLICACION_CERRADA', 'Este trabajo ya no recibe ofertas.')
      return ok
    case 'pasar_a_rapido':
      // También cuando se cerró sin ofertas: así interviene el equipo.
      if (
        modoDe(s) !== 'ofertas' ||
        !en('solicitada') ||
        !s.publicacion ||
        (s.publicacion.resultado != null && s.publicacion.resultado !== 'sin_ofertas')
      )
        return fallo('ESTADO_INVALIDO', 'Esta solicitud ya no está recibiendo ofertas.')
      if (!config.modos.disponibles.includes('rapido'))
        return fallo('ESTADO_INVALIDO', '«Fixer elige» no está disponible por ahora.')
      return ok
    case 'elegir_oferta':
      if (modoDe(s) !== 'ofertas' || !en('solicitada') || !s.publicacion || s.publicacion.resultado != null)
        return fallo('PUBLICACION_CERRADA', 'Ya no se puede elegir una oferta.')
      if (!s.publicacion.ofertas.some((o) => o.estado === 'vigente'))
        return fallo('OFERTA_INVALIDA', 'Todavía no hay ofertas para elegir.')
      return ok
    case 'marcar_en_camino':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se sale hacia la casa en un servicio asignado.')
      if (s.enCamino) return fallo('ESTADO_INVALIDO', 'Ya avisaste que vas en camino.')
      return ok
    case 'registrar_llegada':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se registra llegada en servicio asignado.')
      return ok
    case 'registrar_llegada_manual':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se registra llegada en servicio asignado.')
      if (!config.llegada.permitirManual)
        return fallo('METODO_NO_PERMITIDO', 'La llegada solo se confirma en el lugar.')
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
    case 'registrar_enlace_pago':
      if (!en('confirmada')) return fallo('ESTADO_INVALIDO', 'El enlace de pago se crea cuando el cliente acepta el precio.')
      if (fechaYaPaso(s, extra)) return fallo('ESTADO_INVALIDO', FECHA_PASADA)
      if (pagoVerificado(s)) return fallo('PAGO_NO_PENDIENTE', 'Esta reserva ya está pagada.')
      return ok
    case 'registrar_pago':
      if (!en('confirmada')) return fallo('ESTADO_INVALIDO', 'Solo se registra el pago de una reserva por confirmar.')
      if (fechaYaPaso(s, extra)) return fallo('ESTADO_INVALIDO', FECHA_PASADA)
      if (pagoVerificado(s)) return fallo('PAGO_NO_PENDIENTE', 'Esta reserva ya está pagada.')
      return ok
    case 'registrar_reembolso':
      if (reembolsable(s.pago) <= 0) return fallo('REEMBOLSO_INVALIDO', 'No hay nada que reembolsar en esta reserva.')
      return ok
    case 'aplicar_credito':
      if (!en('confirmada')) return fallo('ESTADO_INVALIDO', 'El crédito se usa al pagar la reserva.')
      if (fechaYaPaso(s, extra)) return fallo('ESTADO_INVALIDO', FECHA_PASADA)
      if (pagoVerificado(s)) return fallo('PAGO_NO_PENDIENTE', 'Esta reserva ya está pagada.')
      if ((s.pago?.creditoAplicadoCentavos ?? 0) > 0)
        return fallo('CREDITO_INVALIDO', 'Ya usaste tu saldo a favor en esta reserva.')
      if (s.pago?.enlace) return fallo('CREDITO_INVALIDO', 'Ya hay un enlace de pago. Pide al equipo uno nuevo para usar tu saldo.')
      return ok
    case 'registrar_intento_contacto':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se registran intentos en un servicio asignado.')
      return ok
    case 'reportar_sin_acceso': {
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se reporta en un servicio asignado.')
      if (s.sinAcceso) return fallo('ESTADO_INVALIDO', 'Ya reportaste que no hubo acceso.')
      const sa = config.politicas.sinAcceso
      if (extra.ahora && extra.ahora < sumarHoras(inicioServicio(s), sa.minutosEspera / 60))
        return fallo('ESPERA_INSUFICIENTE', `Espera ${sa.minutosEspera} minutos desde el inicio del turno antes de reportarlo.`)
      if ((s.contactos ?? []).length < sa.intentosContacto)
        return fallo('CONTACTO_INSUFICIENTE', `Antes intenta contactar al cliente ${sa.intentosContacto} veces (llamada o chat) y regístralo.`)
      return ok
    }
    case 'confirmar_sin_acceso':
      if (!en('asignada') || !s.sinAcceso || s.sinAcceso.confirmadoEn)
        return fallo('ESTADO_INVALIDO', 'No hay un reporte de falta de acceso por confirmar.')
      return ok
    case 'avisar_retraso':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Solo se avisa un retraso antes de llegar.')
      if (s.retraso) return fallo('ESTADO_INVALIDO', 'Ya avisaste de tu retraso.')
      return ok
    case 'elegir_compensacion':
      if (!s.compensacion || s.compensacion.opcion)
        return fallo('COMPENSACION_NO_APLICA', 'No hay una compensación por elegir.')
      return ok
    case 'solicitar_repaso':
    case 'reportar_dano': {
      if (!en('finalizada', 'cerrada')) return fallo('ESTADO_INVALIDO', 'Esto se pide cuando el servicio ya terminó.')
      const salida = s.verificacion.salida
      if (!salida) return fallo('ESTADO_INVALIDO', 'Todavía no hay una salida registrada.')
      if (s.disputa && !s.disputa.resolucion) return fallo('DISPUTA_ABIERTA', 'Ya hay un reclamo abierto en este servicio.')
      if (extra.ahora && extra.ahora > ventanaGarantiaHasta(salida.en, config.politicas.garantia.horasVentana))
        return fallo('VENTANA_CERRADA', `Pasaron más de ${config.politicas.garantia.horasVentana} horas desde el servicio. Escríbenos a atencion@fixer.gt.`)
      return ok
    }
    case 'reportar_perdida':
      if (!en('finalizada', 'cerrada')) return fallo('ESTADO_INVALIDO', 'Esto se reporta cuando el servicio ya terminó.')
      if (s.disputa && !s.disputa.resolucion) return fallo('DISPUTA_ABIERTA', 'Ya hay un reclamo abierto en este servicio.')
      return ok
    case 'programar_repaso':
    case 'rechazar_repaso':
      if (!en('en_disputa') || s.disputa?.tipo !== 'repaso' || s.disputa.resolucion)
        return fallo('ESTADO_INVALIDO', 'No hay un repaso por resolver.')
      return ok
    case 'reportar_riesgo':
    case 'retirarse_por_seguridad':
      if (!en('asignada', 'en_curso')) return fallo('ESTADO_INVALIDO', 'Solo se reporta durante un servicio asignado o en curso.')
      return ok
    case 'evaluar':
      if (!en('cerrada')) return fallo('ESTADO_INVALIDO', 'Podrás evaluar cuando cierre el servicio.')
      if (s.evaluacion) return fallo('YA_EVALUADA', 'Ya evaluaste este servicio.')
      return ok
    case 'reprogramar':
      return puedeReprogramar(s, actor, config, extra.ahora)
    case 'dar_propina':
      return puedeDarPropina(s)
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
  const permiso = puede(s, accion.tipo, ctx.actor.tipo, ctx.config, {
    hogarVerificado: ctx.hogarVerificado === true,
    ahora: ctx.ahora,
  })
  if (!permiso.ok) return permiso

  const n: Solicitud = structuredClone(s)
  const { ahora, actor, config } = ctx
  let nuevoEstado: Estado = s.estado
  let accionBitacora: string = accion.tipo
  let despuesEvento: Record<string, unknown> | null = null
  /** Datos que se suman al «después» de la bitácora (los avisos los leen), sin quitar el cambio. */
  let extraEvento: Record<string, unknown> | null = null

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
        origen: 'equipo',
      })
      if (!estaPagado(n.pago)) n.pago = null
      nuevoEstado = 'cotizada'
      break
    }
    case 'recotizar': {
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
        origen: 'equipo',
      })
      n.pago = null
      nuevoEstado = 'cotizada'
      accionBitacora = 'precio_cambiado'
      extraEvento = { motivo: accion.motivo, montoAnteriorCentavos: s.cotizaciones.find((c) => c.vigente)?.montoCentavos ?? null }
      break
    }
    case 'aceptar_cotizacion': {
      const vigente = n.cotizaciones.find((c) => c.vigente)
      if (!vigente || vigente.version !== accion.version)
        return fallo('VERSION_NO_VIGENTE', 'La cotización cambió. Revisa la versión vigente.')
      vigente.aceptadaEn = ahora
      if (!estaPagado(n.pago)) n.pago = pagoNuevo(vigente.montoCentavos)
      nuevoEstado = 'confirmada'
      break
    }
    case 'subir_comprobante':
      n.comprobantes.push({
        nombreArchivo: accion.archivo.nombre,
        tipoMime: accion.archivo.tipoMime,
        tamanoBytes: accion.archivo.tamanoBytes,
        ...(accion.archivo.archivoId ? { archivoId: accion.archivo.archivoId } : {}),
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
      const dos = (s.personasRequeridas ?? 1) === 2
      if (dos && !accion.segundaPersonaId)
        return fallo('PROVEEDOR_INVALIDO', 'Este servicio es con 2 personas: elige también a la segunda.')
      if (dos && accion.segundaPersonaId === accion.proveedorId)
        return fallo('PROVEEDOR_INVALIDO', 'Elige a dos personas distintas.')
      if (dos) {
        const segunda = asignarPersona(structuredClone(s), s, accion.segundaPersonaId!, ctx)
        if (segunda) return fallo(segunda.codigo, segunda.mensaje)
      }
      const error = asignarPersona(n, s, accion.proveedorId, ctx)
      if (error) return fallo(error.codigo, error.mensaje)
      n.segundaPersonaId = dos ? accion.segundaPersonaId! : null
      nuevoEstado = 'asignada'
      break
    }
    case 'ofrecer_servicio': {
      const elegida = accion.proveedorId ?? siguienteCandidata(s, datosCandidatas(ctx), config)
      if (!elegida)
        return fallo('SIN_CANDIDATAS', 'No hay nadie disponible en esa zona y turno. Asigna a mano.')
      // Antes de ofrecer, la persona debe poder ir (zona y horario), igual que al asignar.
      const prueba = asignarPersona(structuredClone(s), s, elegida, ctx)
      if (prueba) return fallo(prueba.codigo, prueba.mensaje)
      n.ofrecimiento = nuevoOfrecimiento(s, elegida, ahora, config)
      accionBitacora = 'servicio_ofrecido'
      break
    }
    case 'aceptar_servicio': {
      const o = s.ofrecimiento!
      if (actor.id !== o.proveedorId) return fallo('SIN_PERMISO', 'Este servicio no se te ofreció a ti.')
      if (ahora > o.venceEn) return fallo('OFRECIMIENTO_VENCIDO', 'Se venció el tiempo para responder.')
      const error = asignarPersona(n, s, o.proveedorId, ctx)
      if (error) return fallo(error.codigo, error.mensaje)
      n.ofrecimientos = [...(s.ofrecimientos ?? []), respuestaOfrecimiento(o, 'aceptado', ahora, null)]
      nuevoEstado = 'asignada'
      accionBitacora = 'servicio_aceptado'
      break
    }
    case 'rechazar_servicio': {
      if (actor.id !== s.ofrecimiento!.proveedorId)
        return fallo('SIN_PERMISO', 'Este servicio no se te ofreció a ti.')
      ofrecerASiguiente(n, 'rechazado', accion.motivo || null, ctx)
      accionBitacora = 'servicio_rechazado'
      break
    }
    case 'vencer_ofrecimiento': {
      if (ahora <= s.ofrecimiento!.venceEn)
        return fallo('ESTADO_INVALIDO', 'La persona todavía puede responder.')
      ofrecerASiguiente(n, 'vencido', null, ctx)
      accionBitacora = 'ofrecimiento_vencido'
      break
    }
    case 'pedir_cambio_persona':
      if (actor.id !== s.clienteId) return fallo('SIN_PERMISO', 'Esta solicitud no es tuya.')
      n.cambioPersona = { motivo: accion.motivo, en: ahora, anteriorId: s.proveedorId! }
      break
    case 'ofertar': {
      const p = ctx.proveedores.find((x) => x.id === actor.id)
      const error = revisarNuevaOferta(s, p, accion.montoCentavos, ahora, config, ctx.solicitudes)
      if (error) return fallo(error.codigo, error.mensaje)
      n.publicacion!.ofertas.push(
        nuevaOferta(s, actor.id, accion.montoCentavos, accion.comentario, ahora, config),
      )
      break
    }
    case 'retirar_oferta': {
      const o = n.publicacion!.ofertas.find((x) => x.id === accion.ofertaId)
      if (!o || o.proveedorId !== actor.id) return fallo('OFERTA_INVALIDA', 'No encontramos tu oferta.')
      if (o.estado !== 'vigente') return fallo('OFERTA_INVALIDA', 'Esa oferta ya no está vigente.')
      o.estado = 'retirada'
      o.cerradaEn = ahora
      break
    }
    case 'elegir_oferta': {
      if (actor.tipo === 'cliente' && actor.id !== s.clienteId)
        return fallo('SIN_PERMISO', 'Esta solicitud no es tuya.')
      const pub = n.publicacion!
      const o = pub.ofertas.find((x) => x.id === accion.ofertaId)
      if (!o || estadoOferta(o, ahora) !== 'vigente')
        return fallo('OFERTA_INVALIDA', 'Esa oferta ya no está disponible. Elige otra.')
      const p = ctx.proveedores.find((x) => x.id === o.proveedorId)
      if (!p?.activo) return fallo('PROVEEDOR_INVALIDO', 'Esa persona ya no está disponible. Elige otra.')
      if (buscarChoque(p.id, s.fecha, s.turno, ctx.solicitudes, s.id))
        return fallo('CHOQUE_DE_HORARIO', 'Esa persona ya tomó otro servicio a esa hora. Elige otra.')
      for (const x of pub.ofertas) {
        if (x.id === o.id) {
          x.estado = 'elegida'
          x.cerradaEn = ahora
        } else if (x.estado === 'vigente') {
          x.estado = 'descartada'
          x.cerradaEn = ahora
        }
      }
      pub.elegidaId = o.id
      pub.resultado = 'elegida'
      pub.cerradaEn = ahora
      n.personaPreferidaId = p.id
      // El precio es el de la oferta: queda como cotización aceptada y sigue el pago de siempre.
      const version = (s.cotizaciones.at(-1)?.version ?? 0) + 1
      n.cotizaciones = n.cotizaciones.map((c) => ({ ...c, vigente: false }))
      n.cotizaciones.push({
        version,
        montoCentavos: o.montoCentavos,
        detalle: o.comentario ? `Oferta de ${p.nombre}: ${o.comentario}` : `Oferta de ${p.nombre}`,
        creadaPor: { tipo: 'proveedor', id: p.id, nombre: p.nombre },
        creadaEn: o.creadaEn,
        vigente: true,
        aceptadaEn: ahora,
        origen: 'oferta',
      })
      n.pago = pagoNuevo(o.montoCentavos)
      nuevoEstado = 'confirmada'
      accionBitacora = 'oferta_elegida'
      break
    }
    case 'cerrar_publicacion': {
      const pub = n.publicacion!
      if (ahora <= pub.abiertaHasta || ofertasVivas(pub, ahora).length > 0)
        return fallo('ESTADO_INVALIDO', 'El trabajo todavía recibe ofertas.')
      pub.cerradaEn = ahora
      if (config.modos.ofertas.siNadieOferta === 'pasar_a_rapido' && config.modos.disponibles.includes('rapido')) {
        pub.resultado = 'paso_a_rapido'
        n.modo = 'rapido'
      } else {
        pub.resultado = 'sin_ofertas'
      }
      accionBitacora = 'publicacion_cerrada'
      break
    }
    case 'pasar_a_rapido': {
      const pub = n.publicacion!
      for (const x of pub.ofertas) {
        if (x.estado === 'vigente') {
          x.estado = 'descartada'
          x.cerradaEn = ahora
        }
      }
      pub.resultado = 'paso_a_rapido'
      pub.cerradaEn = ahora
      n.modo = 'rapido'
      break
    }
    case 'marcar_en_camino': {
      const r = revisarEnCamino(s, actor, ahora)
      if (!r.ok) return r
      n.enCamino = { desde: ahora }
      accionBitacora = 'salio_hacia_casa'
      break
    }
    case 'registrar_llegada': {
      if (!proveedorAsignado(actor, s)) {
        return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      }
      if (s.fecha !== hoyEnGuatemala(new Date(ahora))) {
        return fallo('FUERA_DE_FECHA', 'La llegada y el código solo sirven el día del servicio.')
      }
      if (!turnoVigente(s.fecha, s.turno, ahora)) {
        return fallo('ESTADO_INVALIDO', 'La llegada solo se marca el día del servicio dentro del turno.')
      }

      let codigoRegistro: 'correcto' | 'sin_codigo' = 'sin_codigo'
      let metodo: MetodoLlegada = 'sin_codigo'
      if (accion.presencial) {
        const r = revisarConfirmacionPresencial(s, accion.presencial, ctx)
        if (!r.ok) return r
        codigoRegistro = 'correcto'
        metodo = accion.presencial.metodo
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
          en: ahora,
          recibidaEn: ahora,
          ubicacion,
          fotoFachada: accion.foto,
          codigo: codigoRegistro,
          confianza,
          metodo,
          manual: null,
        },
        fotos: [...n.verificacion.fotos, accion.foto],
      }
      if (n.enCamino) n.enCamino = null
      // Más de 30 minutos tarde y sin haber avisado: el cliente elige reembolso total o 10 % de descuento.
      {
        const tarde = (Date.parse(ahora) - Date.parse(inicioServicio(s))) / 60_000
        const pol = config.politicas.compensacion
        if (tarde > pol.minutosTardanza && !s.retraso && !n.compensacion) {
          n.compensacion = { minutosTarde: Math.round(tarde), detectadaEn: ahora, opcion: null, montoCentavos: 0, elegidaEn: null }
          extraEvento = { minutosTarde: Math.round(tarde) }
        }
      }
      nuevoEstado = 'en_curso'
      accionBitacora = 'llegada'
      break
    }
    case 'registrar_llegada_manual': {
      if (s.fecha !== hoyEnGuatemala(new Date(ahora))) {
        return fallo('FUERA_DE_FECHA', 'La llegada a mano solo se registra el día del servicio.')
      }
      n.verificacion = {
        ...n.verificacion,
        llegada: {
          en: ahora,
          recibidaEn: ahora,
          ubicacion: null,
          fotoFachada: null,
          codigo: 'sin_codigo',
          // El equipo la confirmó con el cliente (p. ej. por llamada): no es «baja», pero tampoco en persona.
          confianza: 'media',
          metodo: 'manual',
          manual: { motivo: accion.motivo, por: actor },
        },
      }
      if (n.enCamino) n.enCamino = null
      nuevoEstado = 'en_curso'
      accionBitacora = 'llegada_manual'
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
      const duracionMin = (new Date(ahora).getTime() - new Date(n.verificacion.llegada.en).getTime()) / 60_000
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
          en: ahora,
          recibidaEn: ahora,
          ubicacion,
          cobroEfectivoCentavos: accion.cobroEfectivoCentavos ?? null,
        },
        ventanaHasta: sumarHoras(ahora, config.horasConfirmacion),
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
      const tope = config.politicas.garantia.topeDanosCentavos
      if ((accion.montoCubiertoCentavos ?? 0) > tope)
        return fallo('TOPE_DANOS', `Fixer cubre hasta ${formatoQ(tope)} por servicio.`)
      n.disputa = n.disputa
        ? {
            ...n.disputa,
            resolucion: {
              resultado: accion.resultado,
              nota: accion.nota,
              por: actor,
              en: ahora,
              ...(accion.forma ? { forma: accion.forma } : {}),
              ...(accion.montoCubiertoCentavos != null ? { montoCubiertoCentavos: accion.montoCubiertoCentavos } : {}),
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
    case 'cancelar': {
      // Lo que cuesta cancelar ahora (`cancelacion.ts`): lo mismo que vio el cliente antes de confirmar.
      const interno = INTERNOS.includes(actor.tipo)
      if (accion.fuerzaMayor && !interno) return fallo('SIN_PERMISO', 'La fuerza mayor la registra nuestro equipo.')
      const registro = registroCancelacion(s, actor.tipo, ahora, config, {
        motivo: accion.fuerzaMayor ? 'fuerza_mayor' : 'cliente',
        destino: accion.destino,
      })
      n.cancelacion = { motivo: accion.motivo, por: actor, en: ahora, desdeEstado: s.estado, ...registro }
      if (n.enCamino) n.enCamino = null
      nuevoEstado = 'cancelada'
      break
    }
    case 'evaluar': {
      const etiquetas = revisarEtiquetas(accion.etiquetas, config)
      if (!etiquetas.ok) return etiquetas
      n.evaluacion = {
        estrellas: accion.estrellas,
        comentario: accion.comentario,
        creadaEn: ahora,
        etiquetas: etiquetas.valor,
      }
      // Calificación baja: el equipo llama al cliente (llamada de cierre).
      extraEvento = {
        estrellas: accion.estrellas,
        avisarEquipo: esCalificacionBaja(accion.estrellas, config),
      }
      break
    }
    case 'reprogramar': {
      const interno = INTERNOS.includes(actor.tipo)
      const pedido = accion.motivoTipo ?? 'cliente'
      if (pedido !== 'cliente' && !interno)
        return fallo('SIN_PERMISO', 'Solo nuestro equipo registra un cambio por fuerza mayor.')
      const motivoTipo = interno && pedido === 'cliente' ? 'equipo' : pedido
      const fecha = revisarNuevaFecha(s, accion.fecha, accion.turno, ahora, config, actor.tipo, motivoTipo)
      if (!fecha.ok) return fecha
      // El turno tiene que existir para el paquete (Cocina y baños no tiene jornada, por ejemplo).
      const base = s.items[0] ? paqueteDeItem(s.items[0].servicioId) : null
      if (base && !base.modalidades.some((m) => m.turnos.includes(accion.turno)))
        return fallo('FECHA_INVALIDA', 'Ese turno no está disponible para tu limpieza. Elige otro.')
      // Domingo cuesta distinto: cambiar entre domingo y otro día cambiaría el precio ya acordado.
      if (tarifaDelDia(s.fecha) !== tarifaDelDia(accion.fecha) && cotizacionVigente(s)?.origen === 'tarifario')
        return fallo(
          'FECHA_INVALIDA',
          'El domingo tiene otra tarifa. Para pasar a o desde un domingo, escríbenos y te ayudamos a reprogramar.',
        )
      // Si había persona asignada, se revisa si sigue libre en la nueva fecha.
      const asignacion = asignacionTrasCambio(s, accion.fecha, accion.turno, ctx.proveedores, ctx.solicitudes)
      n.fecha = accion.fecha
      n.turno = accion.turno
      if (asignacion === 'se_libera') {
        n.proveedorId = null
        n.verificacion = { ...n.verificacion, codigoLlegada: '', qrToken: '', intentosFallidos: 0, bloqueada: false }
        nuevoEstado = 'confirmada'
      }
      const registro = {
        de: { fecha: s.fecha, turno: s.turno },
        a: { fecha: accion.fecha, turno: accion.turno },
        por: actor,
        en: ahora,
        motivo: accion.motivo,
        asignacion,
        proveedorAnteriorId: s.proveedorId,
        sinAnticipacion: !interno && esCambioTardio(s, ahora, config),
        motivoTipo,
      }
      n.reprogramaciones = [...(s.reprogramaciones ?? []), registro]
      extraEvento = { de: registro.de, a: registro.a, asignacion, proveedorAnteriorId: s.proveedorId }
      break
    }
    case 'dar_propina': {
      const r = revisarPropina(accion.montoCentavos, accion.metodo, config)
      if (!r.ok) return r
      n.propina = crearPropina(s, accion.montoCentavos, accion.metodo, ahora, config)
      extraEvento = { propinaDada: { montoCentavos: accion.montoCentavos, metodo: accion.metodo } }
      break
    }
    case 'registrar_enlace_pago': {
      if (!enlaceDePagoValido(accion.url))
        return fallo('ENLACE_INVALIDO', 'El enlace de pago debe ser https y de un sitio real.')
      const precio = cotizacionVigente(s)?.montoCentavos ?? 0
      const pago = n.pago ?? pagoNuevo(precio)
      n.pago = {
        ...pago,
        estado: 'enlace_enviado',
        enlace: {
          url: accion.url,
          proveedor: accion.proveedor,
          referencia: accion.referencia,
          creadoEn: ahora,
          venceEn: accion.venceEn ?? null,
        },
      }
      accionBitacora = 'enlace_de_pago'
      // La bitácora guarda que hay enlace, no la dirección completa.
      despuesEvento = { pago: { estado: 'enlace_enviado', proveedor: accion.proveedor, referencia: accion.referencia } }
      break
    }
    case 'registrar_pago': {
      const precio = cotizacionVigente(s)?.montoCentavos ?? 0
      const pago = n.pago ?? pagoNuevo(precio)
      n.pago = { ...pago, estado: 'pagado', pagadoEn: ahora, referenciaPasarela: accion.referencia }
      accionBitacora = 'pago_recibido'
      despuesEvento = { pago: { estado: 'pagado', referencia: accion.referencia, montoCentavos: n.pago.montoCentavos, creditoAplicadoCentavos: n.pago.creditoAplicadoCentavos } }
      break
    }
    case 'registrar_reembolso': {
      const pago = n.pago!
      if (accion.montoCentavos > reembolsable(pago))
        return fallo('REEMBOLSO_INVALIDO', `Solo se puede reembolsar hasta ${formatoQ(reembolsable(pago))}.`)
      // Una reserva cancelada devuelve lo que la política calculó (el cargo se retiene). Solo
      // administración puede devolver más, y queda en la bitácora.
      const calculado = s.cancelacion?.cargo?.reembolsoCentavos
      if (s.estado === 'cancelada' && calculado != null && actor.tipo !== 'admin') {
        const yaDevuelto = pago.reembolsos.reduce((t, x) => t + x.montoCentavos, 0)
        if (yaDevuelto + accion.montoCentavos > calculado)
          return fallo('REEMBOLSO_INVALIDO', `Esta cancelación devuelve ${formatoQ(Math.max(0, calculado - yaDevuelto))} según la política. Para devolver más, pide a administración.`)
      }
      pago.reembolsos = [
        ...pago.reembolsos,
        { montoCentavos: accion.montoCentavos, motivo: accion.motivo, en: ahora, referencia: accion.referencia, destino: accion.destino },
      ]
      pago.estado = estadoTrasReembolso(pago)
      accionBitacora = 'reembolso'
      despuesEvento = { reembolso: { montoCentavos: accion.montoCentavos, destino: accion.destino, referencia: accion.referencia } }
      break
    }
    case 'aplicar_credito': {
      if (actor.tipo === 'cliente' && actor.id !== s.clienteId) return fallo('SIN_PERMISO', 'Esta solicitud no es tuya.')
      const total = cotizacionVigente(s)?.montoCentavos ?? 0
      const pedido = accion.montoCentavos ?? total
      const plan = planAplicarCredito(ctx.creditos ?? [], s.clienteId, Math.min(pedido, total), ahora)
      if (plan.aplicadoCentavos <= 0) return fallo('CREDITO_INVALIDO', 'No tienes saldo a favor disponible.')
      const pago = n.pago ?? pagoNuevo(total)
      const cubreTodo = plan.aplicadoCentavos >= total
      n.pago = {
        ...pago,
        creditoAplicadoCentavos: plan.aplicadoCentavos,
        montoCentavos: total - plan.aplicadoCentavos,
        ...(cubreTodo ? { estado: 'pagado' as const, pagadoEn: ahora, referenciaPasarela: 'credito', enlace: null } : {}),
      }
      accionBitacora = 'credito_aplicado'
      despuesEvento = { creditoAplicado: { centavos: plan.aplicadoCentavos, usos: plan.usos, pagoCompleto: cubreTodo } }
      break
    }
    case 'registrar_intento_contacto': {
      if (actor.tipo === 'proveedor' && !proveedorAsignado(actor, s)) return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      n.contactos = [...(s.contactos ?? []), { en: ahora, medio: accion.medio, nota: accion.nota, por: actor }]
      accionBitacora = 'intento_de_contacto'
      despuesEvento = { medio: accion.medio, intentos: n.contactos.length }
      break
    }
    case 'reportar_sin_acceso': {
      if (!proveedorAsignado(actor, s)) return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      n.sinAcceso = { reportadoEn: ahora, por: actor, nota: accion.nota, confirmadoEn: null, confirmadoPor: null }
      accionBitacora = 'sin_acceso_reportado'
      break
    }
    case 'confirmar_sin_acceso': {
      const registro = registroCancelacion(s, actor.tipo, ahora, config, { motivo: 'sin_acceso' })
      n.sinAcceso = { ...s.sinAcceso!, confirmadoEn: ahora, confirmadoPor: actor }
      n.cancelacion = {
        motivo: 'Nadie dio acceso al llegar',
        por: actor,
        en: ahora,
        desdeEstado: s.estado,
        ...registro,
      }
      if (n.enCamino) n.enCamino = null
      nuevoEstado = 'cancelada'
      accionBitacora = 'sin_acceso_confirmado'
      break
    }
    case 'avisar_retraso': {
      if (!proveedorAsignado(actor, s)) return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      n.retraso = { en: ahora, minutos: accion.minutos, motivo: accion.motivo, por: actor }
      accionBitacora = 'retraso_avisado'
      despuesEvento = { retraso: { minutos: accion.minutos } }
      break
    }
    case 'elegir_compensacion': {
      if (actor.id !== s.clienteId) return fallo('SIN_PERMISO', 'Esta solicitud no es tuya.')
      const precio = cotizacionVigente(s)?.montoCentavos ?? 0
      const monto = accion.opcion === 'reembolso_total' ? precio : Math.round((precio * config.politicas.compensacion.descuentoPorcentaje) / 100)
      n.compensacion = { ...s.compensacion!, opcion: accion.opcion, montoCentavos: monto, elegidaEn: ahora }
      accionBitacora = 'compensacion_elegida'
      despuesEvento = { compensacion: { opcion: accion.opcion, montoCentavos: monto } }
      break
    }
    case 'solicitar_repaso':
    case 'reportar_dano':
    case 'reportar_perdida': {
      if (actor.id !== s.clienteId) return fallo('SIN_PERMISO', 'Esta solicitud no es tuya.')
      const tipo = accion.tipo === 'solicitar_repaso' ? 'repaso' : accion.tipo === 'reportar_dano' ? 'dano' : 'perdida'
      n.disputa = {
        abiertaPor: actor,
        en: ahora,
        motivo: tipo,
        tipo,
        detalle: accion.detalle,
        fotos: 'fotos' in accion ? accion.fotos : [],
        montoEstimadoCentavos: accion.tipo === 'reportar_dano' ? (accion.montoEstimadoCentavos ?? null) : null,
        venceRespuesta: tipo === 'repaso' ? vencimientoRespuestaRepaso(ahora, config.politicas.garantia.horasRespuestaRepaso) : null,
        resolucion: null,
      }
      nuevoEstado = 'en_disputa'
      accionBitacora = tipo === 'repaso' ? 'repaso_pedido' : tipo === 'dano' ? 'dano_reportado' : 'perdida_reportada'
      despuesEvento = { tipo, estado: 'en_disputa', fotos: n.disputa.fotos?.length ?? 0 }
      break
    }
    case 'programar_repaso': {
      const limite = sumarHoras(s.disputa!.en, config.politicas.garantia.horasParaRepasar)
      if (inicioTurno(accion.fecha, accion.turno) > limite)
        return fallo('FECHA_INVALIDA', `El repaso se hace dentro de ${config.politicas.garantia.horasParaRepasar} horas del pedido.`)
      n.disputa = {
        ...s.disputa!,
        resolucion: {
          resultado: 'favor_cliente',
          nota: accion.nota || 'Repaso sin costo programado.',
          por: actor,
          en: ahora,
          forma: 'repaso',
          repaso: { fecha: accion.fecha, turno: accion.turno },
        },
      }
      nuevoEstado = 'cerrada'
      accionBitacora = 'repaso_programado'
      despuesEvento = { repaso: { fecha: accion.fecha, turno: accion.turno } }
      break
    }
    case 'rechazar_repaso': {
      n.disputa = {
        ...s.disputa!,
        resolucion: { resultado: 'favor_proveedor', nota: accion.motivo, por: actor, en: ahora, forma: 'ninguna' },
      }
      nuevoEstado = 'cerrada'
      accionBitacora = 'repaso_rechazado'
      break
    }
    case 'reportar_riesgo': {
      if (!proveedorAsignado(actor, s)) return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      accionBitacora = 'riesgo_reportado'
      despuesEvento = { detalle: accion.detalle.slice(0, 200) }
      break
    }
    case 'retirarse_por_seguridad': {
      if (!proveedorAsignado(actor, s)) return fallo('SIN_PERMISO', 'No eres el proveedor asignado.')
      n.disputa = {
        abiertaPor: actor,
        en: ahora,
        motivo: 'seguridad',
        tipo: 'seguridad',
        detalle: accion.detalle,
        resolucion: null,
      }
      if (n.enCamino) n.enCamino = null
      nuevoEstado = 'en_disputa'
      accionBitacora = 'retiro_por_seguridad'
      break
    }
  }

  if (nuevoEstado !== s.estado) {
    n.estado = nuevoEstado
    n.historial.push({ estado: nuevoEstado, en: ahora, por: actor })
  }
  n.actualizadaEn = ahora

  if (accion.tipo === 'subir_foto' || accion.tipo === 'registrar_llegada') {
    const ultima = n.verificacion.fotos.at(-1)
    despuesEvento = ultima ? { id: ultima.id, momento: ultima.momento } : null
  }
  if (accion.tipo === 'marcar_en_camino') {
    // Solo que salió hacia la casa y a qué hora: nunca su ubicación.
    despuesEvento = { enCamino: { desde: ahora } }
  }
    if (accion.tipo === 'registrar_llegada' || accion.tipo === 'registrar_llegada_manual') {
    const l = n.verificacion.llegada
    despuesEvento = {
      ...despuesEvento,
      estado: n.estado,
      llegada: l
        ? { metodo: l.metodo, confianza: l.confianza, motivo: l.manual?.motivo ?? null }
        : null,
    }
  }

  // La bitácora nunca guarda el código ni el token del QR.
  const { antes, despues } = diferencias(sinSecretos(s), sinSecretos(n), [
    'actualizadaEn',
    'historial',
  ])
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
        despues: despuesEvento ?? (extraEvento ? { ...despues, ...extraEvento } : despues),
      },
    },
  }
}

export function crearSolicitud(
  datos: Omit<NuevaSolicitud, 'aceptaPrivacidad'> & { aceptaPrivacidad?: true },
  ids: { id: string; codigo: string; token: string },
  ctx: {
    actor: Actor
    ahora: string
    clienteId: string
    hogarSnapshot: import('../hogar/tipos').HogarSnapshot
    /** Para los plazos de «Con ofertas». Por defecto, `FIXO_CONFIG`. */
    config?: FixoConfig
    /** Visita de una limpieza fija. */
    recurrenciaId?: string
  },
): { solicitud: Solicitud; evento: EventoNuevo } {
  const config = ctx.config ?? FIXO_CONFIG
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
  // Lo nuevo solo se guarda si viene: las solicitudes de siempre quedan igual que antes.
  if (datos.modo) solicitud.modo = datos.modo
  if (datos.personaPreferidaId) solicitud.personaPreferidaId = datos.personaPreferidaId
  if (datos.notas?.trim()) solicitud.notas = datos.notas.trim()
  if (datos.quienAbre) solicitud.quienAbre = datos.quienAbre
  if (datos.quienAbre === 'confianza' && datos.personaConfianzaId) solicitud.personaConfianzaId = datos.personaConfianzaId
  if (ctx.recurrenciaId) solicitud.recurrenciaId = ctx.recurrenciaId
  if (datos.modo === 'ofertas') {
    solicitud.publicacion = nuevaPublicacion(
      datos.fecha,
      ctx.ahora,
      datos.precioSugeridoCentavos ?? null,
      config,
    )
    // En «Con ofertas» la persona la elige el cliente entre las ofertas.
    delete solicitud.personaPreferidaId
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
      despues: { ...sinSecretos(solicitud), historial: undefined } as Record<string, unknown>,
    },
  }
}