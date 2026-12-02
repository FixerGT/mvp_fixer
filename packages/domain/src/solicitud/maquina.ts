import type { ServicioCatalogo } from '../catalogo/servicios'
import type { FixoConfig } from '../config/fixo.config'
import { esCalificacionBaja, revisarEtiquetas } from '../calificacion/calificacion'
import { crearPropina, puedeDarPropina, revisarPropina } from '../pagos/propina'
import { buscarChoque } from '../reglas/choques'
import { distanciaMetros } from '../util/geo'
import { diferencias } from '../util/diferencias'
import { hoyEnGuatemala, sumarHoras, turnoVigente } from '../util/tiempo'
import type { Accion, NuevaSolicitud, TipoAccion } from './esquemas'
import { registroCancelacion } from './cancelacion'
import { revisarEnCamino } from './en-camino'
import { estadoIntentos, generarCodigosLlegada, revisarPresencial, sinSecretos } from './llegada'
import { asignacionTrasCambio, puedeReprogramar, revisarNuevaFecha } from './reprogramacion'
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
  | 'FUERA_DE_PLAZO'
  | 'LIMITE_REPROGRAMACIONES'
  | 'FECHA_INVALIDA'
  | 'YA_TIENE_PROPINA'
  | 'PROPINA_INVALIDA'
  | 'ETIQUETA_INVALIDA'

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
  asignar: INTERNOS,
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
  reprogramar: ['cliente', ...INTERNOS],
  dar_propina: ['cliente'],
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
      if (config.exigirHogarVerificado && extra.hogarVerificado === false)
        return fallo(
          'HOGAR_SIN_VERIFICAR',
          'Primero verifica la casa del cliente (llamada, foto por WhatsApp o servicio anterior).',
        )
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
      nuevoEstado = 'asignada'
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
          en: accion.en,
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
    case 'cancelar': {
      // Lo que cuesta cancelar ahora (`cancelacion.ts`): lo mismo que vio el cliente antes de confirmar.
      const registro = registroCancelacion(s, actor.tipo, ahora, config)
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
      const fecha = revisarNuevaFecha(s, accion.fecha, accion.turno, ahora, config)
      if (!fecha.ok) return fecha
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
      despues: { ...sinSecretos(solicitud), historial: undefined } as Record<string, unknown>,
    },
  }
}