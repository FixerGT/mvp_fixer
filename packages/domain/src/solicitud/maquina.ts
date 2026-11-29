import type { FixoConfig } from '../config/fixo.config'
import { buscarChoque } from '../reglas/choques'
import { diferencias } from '../util/diferencias'
import { hoyEnGuatemala } from '../util/tiempo'
import { generarCodigosLlegada, sinSecretos } from './llegada'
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
  type VerificacionDireccion,
} from './tipos'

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
  | 'FALTA_LLAMADA_CIERRE'
  | 'YA_EVALUADA'
  | 'DIRECCION_SIN_VERIFICAR'
  | 'CODIGO_INCORRECTO'
  | 'LLEGADA_BLOQUEADA'
  | 'FUERA_DE_FECHA'
  | 'METODO_NO_PERMITIDO'

export interface ErrorRegla {
  codigo: CodigoError
  mensaje: string
  /**
   * Algunos rechazos igual deben quedar guardados (p. ej. un PIN incorrecto suma un intento).
   * Si viene, el repositorio guarda esta solicitud y este evento, y devuelve el error.
   */
  persistir?: { solicitud: Solicitud; evento: EventoNuevo }
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: ErrorRegla }

export type EventoNuevo = Omit<EventoBitacora, 'id'>

export interface Contexto {
  actor: Actor
  /** Momento de la acción, ISO UTC. Se inyecta para que el resultado sea determinista. */
  ahora: string
  config: FixoConfig
  /** Otras solicitudes, para detectar choques de horario al asignar. */
  solicitudes: readonly Solicitud[]
  proveedores: readonly Proveedor[]
  /** Genera el QR y el PIN de llegada al asignar. Se inyecta en pruebas. */
  generarCodigosLlegada?: () => { qrToken: string; pin: string }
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

/** Quién puede hacer cada acción. */
export const ROLES_POR_ACCION: Record<TipoAccion, readonly TipoActor[]> = {
  cotizar: INTERNOS,
  // El equipo también puede registrarlo cuando el cliente responde por WhatsApp.
  aceptar_cotizacion: ['cliente', ...INTERNOS],
  subir_comprobante: ['cliente', ...INTERNOS],
  verificar_comprobante: INTERNOS,
  rechazar_comprobante: INTERNOS,
  verificar_direccion: INTERNOS,
  asignar: INTERNOS,
  registrar_llegada: ['personal'],
  registrar_llegada_manual: INTERNOS,
  finalizar: ['personal', ...INTERNOS],
  registrar_llamada: INTERNOS,
  cerrar: INTERNOS,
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

export function llamadaValida(s: Solicitud): boolean {
  return s.llamadaCierre !== null && s.llamadaCierre.resultado !== 'no_contesta'
}

/**
 * ¿Se puede intentar esta acción ahora? Revisa rol, estado y precondiciones
 * que no dependen de los datos de la acción. Sirve para mostrar u ocultar botones.
 */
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
    case 'verificar_direccion':
      if (!en('solicitada', 'cotizada', 'confirmada', 'asignada'))
        return fallo('ESTADO_INVALIDO', 'Ya no hace falta verificar la dirección.')
      if (s.direccionVerificada)
        return fallo('ESTADO_INVALIDO', 'La dirección ya está verificada.')
      return ok
    case 'asignar':
      if (!en('confirmada', 'asignada'))
        return fallo('ESTADO_INVALIDO', 'Solo se asigna una solicitud confirmada.')
      if (config.momentoPago === 'antes_de_asignar' && !pagoVerificado(s))
        return fallo('PAGO_PENDIENTE', 'Falta verificar el comprobante de pago.')
      if (config.exigirDireccionVerificada && !s.direccionVerificada)
        return fallo('DIRECCION_SIN_VERIFICAR', 'Falta verificar la dirección del cliente.')
      return ok
    case 'registrar_llegada':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Este servicio no está por empezar.')
      if (s.llegada?.bloqueada)
        return fallo('LLEGADA_BLOQUEADA', 'El código se bloqueó por intentos fallidos. Llama a Fixer.')
      return ok
    case 'registrar_llegada_manual':
      if (!en('asignada')) return fallo('ESTADO_INVALIDO', 'Este servicio no está por empezar.')
      if (!config.llegada.permitirManual)
        return fallo('METODO_NO_PERMITIDO', 'La llegada solo se confirma con el código del cliente.')
      return ok
    case 'finalizar':
      return en('en_curso') ? ok : fallo('ESTADO_INVALIDO', 'El servicio no está en curso.')
    case 'registrar_llamada':
      return en('finalizada')
        ? ok
        : fallo('ESTADO_INVALIDO', 'La llamada de cierre se hace al finalizar el servicio.')
    case 'cerrar':
      if (!en('finalizada')) return fallo('ESTADO_INVALIDO', 'El servicio aún no ha finalizado.')
      if (config.requisitosCierre.includes('llamada_cierre') && !llamadaValida(s))
        return fallo('FALTA_LLAMADA_CIERRE', 'Registra la llamada de cierre con el cliente.')
      if (config.requisitosCierre.includes('pago_verificado') && !pagoVerificado(s))
        return fallo('PAGO_PENDIENTE', 'Falta verificar el comprobante de pago.')
      return ok
    case 'cancelar':
      return ESTADOS_CANCELABLES.includes(s.estado)
        ? ok
        : fallo('ESTADO_INVALIDO', 'Ya no se puede cancelar: el servicio está en curso o terminó.')
    case 'evaluar':
      if (!en('finalizada', 'cerrada'))
        return fallo('ESTADO_INVALIDO', 'Podrás evaluar cuando termine el servicio.')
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

/**
 * Aplica una acción a una solicitud. Función pura: no modifica la entrada.
 * Devuelve la solicitud nueva y el evento de bitácora, o un error de regla de negocio.
 * Todo o nada: si una regla falla, no cambia nada.
 */
export function aplicar(
  s: Solicitud,
  accion: Accion,
  ctx: Contexto,
): Resultado<{ solicitud: Solicitud; evento: EventoNuevo }> {
  const permiso = puede(s, accion.tipo, ctx.actor.tipo, ctx.config)
  if (!permiso.ok) return permiso
  // El personal solo actúa sobre sus servicios; el cliente con cuenta, solo sobre los suyos.
  if (ctx.actor.tipo === 'personal' && s.proveedorId !== ctx.actor.id)
    return fallo('SIN_PERMISO', 'Este servicio no está asignado a ti.')
  if (ctx.actor.tipo === 'cliente' && s.clienteId && s.clienteId !== ctx.actor.id)
    return fallo('SIN_PERMISO', 'No tienes permiso para esta acción.')

  const n: Solicitud = structuredClone(s)
  const { ahora, actor } = ctx
  let nuevoEstado: Estado = s.estado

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
      if (!p.municipios.includes(s.municipioId))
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
      n.llegada = {
        ...codigos,
        intentosFallidos: 0,
        bloqueada: false,
        metodo: null,
        registradaEn: null,
        registradaPor: null,
        motivoManual: null,
      }
      nuevoEstado = 'asignada'
      break
    }
    case 'verificar_direccion':
      n.direccionVerificada = { metodo: accion.metodo, nota: accion.nota, por: actor, en: ahora }
      break
    case 'registrar_llegada': {
      const llegada = n.llegada
      if (!llegada) return fallo('ESTADO_INVALIDO', 'Este servicio no tiene código de llegada.')
      if (!ctx.config.llegada.metodos.includes(accion.metodo))
        return fallo('METODO_NO_PERMITIDO', 'Ese método de llegada no está habilitado.')
      if (s.fecha !== hoyEnGuatemala(new Date(ahora)))
        return fallo('FUERA_DE_FECHA', 'El código solo sirve el día del servicio.')
      const esperado = accion.metodo === 'qr' ? llegada.qrToken : llegada.pin
      if (accion.codigo.trim() !== esperado) {
        llegada.intentosFallidos += 1
        llegada.bloqueada = llegada.intentosFallidos >= ctx.config.llegada.intentosMaximos
        n.actualizadaEn = ahora
        const restantes = ctx.config.llegada.intentosMaximos - llegada.intentosFallidos
        return fallo(
          llegada.bloqueada ? 'LLEGADA_BLOQUEADA' : 'CODIGO_INCORRECTO',
          llegada.bloqueada
            ? 'Demasiados intentos. El código se bloqueó y avisamos al equipo de Fixer.'
            : 'El código no coincide. Te quedan ' + restantes + ' intentos.',
          { solicitud: n, evento: eventoDe(s, n, 'llegada_codigo_incorrecto', ctx) },
        )
      }
      llegada.metodo = accion.metodo
      llegada.registradaEn = ahora
      llegada.registradaPor = actor
      nuevoEstado = 'en_curso'
      break
    }
    case 'registrar_llegada_manual': {
      const base = n.llegada ?? {
        ...(ctx.generarCodigosLlegada ?? generarCodigosLlegada)(),
        intentosFallidos: 0,
        bloqueada: false,
      }
      n.llegada = {
        ...base,
        metodo: 'manual',
        registradaEn: ahora,
        registradaPor: actor,
        motivoManual: accion.motivo,
      }
      nuevoEstado = 'en_curso'
      break
    }
    case 'finalizar':
      n.finalizadaPor = actor
      nuevoEstado = 'finalizada'
      break
    case 'registrar_llamada':
      n.llamadaCierre = {
        resultado: accion.resultado,
        nota: accion.nota,
        registradaPor: actor,
        registradaEn: ahora,
      }
      break
    case 'cerrar':
      nuevoEstado = 'cerrada'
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

  return { ok: true, valor: { solicitud: n, evento: eventoDe(s, n, accion.tipo, ctx) } }
}

/** Evento de bitácora con solo lo que cambió. Nunca incluye el QR ni el PIN de llegada. */
function eventoDe(antes: Solicitud, despues: Solicitud, accion: string, ctx: Contexto): EventoNuevo {
  const d = diferencias(sinSecretos(antes), sinSecretos(despues), ['actualizadaEn', 'historial'])
  return {
    en: ctx.ahora,
    actor: ctx.actor,
    accion,
    entidad: 'solicitud',
    entidadId: antes.id,
    antes: d.antes,
    despues: d.despues,
  }
}

/** Crea una solicitud nueva a partir de datos ya validados con `nuevaSolicitudSchema`. */
export function crearSolicitud(
  datos: NuevaSolicitud,
  ids: { id: string; codigo: string; token: string },
  ctx: { actor: Actor; ahora: string },
  opciones: { direccionVerificada?: VerificacionDireccion | null } = {},
): { solicitud: Solicitud; evento: EventoNuevo } {
  const solicitud: Solicitud = {
    ...ids,
    creadaEn: ctx.ahora,
    actualizadaEn: ctx.ahora,
    estado: 'solicitada',
    servicioId: datos.servicioId,
    municipioId: datos.municipioId,
    zona: datos.zona,
    direccion: datos.direccion,
    referencias: datos.referencias,
    inmueble: datos.inmueble,
    fecha: datos.fecha,
    turno: datos.turno,
    cliente: datos.cliente,
    clienteId: datos.clienteId,
    direccionId: datos.direccionId,
    direccionVerificada: opciones.direccionVerificada ?? null,
    privacidadAceptadaEn: ctx.ahora,
    proveedorId: null,
    llegada: null,
    finalizadaPor: null,
    cotizaciones: [],
    comprobantes: [],
    llamadaCierre: null,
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
