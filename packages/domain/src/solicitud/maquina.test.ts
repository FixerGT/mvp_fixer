import { describe, expect, it } from 'vitest'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { nuevaSolicitudSchema, type Accion } from './esquemas'
import { accionesDisponibles, aplicar, crearSolicitud, type Contexto } from './maquina'
import type { Actor, Proveedor, Solicitud } from './tipos'
import { contenidoQrLlegada, leerQrLlegada, sinSecretos } from './llegada'
import { telefonoParcial, vistaParaPersonal } from './vistas'

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }
const rosa: Actor = { tipo: 'personal', id: 'p1', nombre: 'Rosa' }
const marta: Actor = { tipo: 'personal', id: 'p2', nombre: 'Marta' }
const CODIGOS = { qrToken: 'a'.repeat(32), pin: '4821' }
const AHORA = '2026-11-28T15:00:00.000Z'

const proveedores: Proveedor[] = [
  { id: 'p1', nombre: 'Rosa', telefono: '55550001', municipios: ['mixco', 'guatemala'], activo: true },
  { id: 'p2', nombre: 'Marta', telefono: '55550002', municipios: ['villa-nueva'], activo: true },
  { id: 'p3', nombre: 'Inés', telefono: '55550003', municipios: ['mixco'], activo: false },
]

function nueva(over: Partial<Solicitud> = {}): Solicitud {
  const datos = nuevaSolicitudSchema.parse({
    idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
    servicioId: 'limpieza-basica',
    municipioId: 'mixco',
    zona: 7,
    direccion: '5a avenida 10-20',
    inmueble: { tipo: 'casa', habitaciones: 3, banos: 2, niveles: 2, mascotas: false },
    // Mismo día que AHORA en Guatemala, para poder registrar la llegada.
    fecha: '2026-11-28',
    turno: 'manana',
    cliente: { nombre: 'Ana Morales', telefono: '5555 1234' },
    aceptaPrivacidad: true,
  })
  const { solicitud } = crearSolicitud(
    datos,
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    { actor: cliente, ahora: AHORA },
  )
  return { ...solicitud, ...over }
}

function ctx(actor: Actor, extra: Partial<Contexto> = {}): Contexto {
  return {
    actor,
    ahora: AHORA,
    config: FIXO_CONFIG,
    solicitudes: [],
    proveedores,
    generarCodigosLlegada: () => CODIGOS,
    ...extra,
  }
}

/** Aplica una secuencia de acciones y falla el test si alguna es rechazada. */
function correr(s: Solicitud, pasos: Array<[Actor, Accion]>, extra: Partial<Contexto> = {}) {
  let actual = s
  for (const [actor, accion] of pasos) {
    const r = aplicar(actual, accion, ctx(actor, extra))
    if (!r.ok) throw new Error(`${accion.tipo}: ${r.error.codigo}`)
    actual = r.valor.solicitud
  }
  return actual
}

const archivo = { nombre: 'boleta.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 120_000 }
const hastaConfirmada: Array<[Actor, Accion]> = [
  [agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'Casa de 3 habitaciones' }],
  [cliente, { tipo: 'aceptar_cotizacion', version: 1 }],
]
const verificarDireccion: [Actor, Accion] = [
  agente,
  { tipo: 'verificar_direccion', metodo: 'llamada', nota: 'Confirmó portón negro' },
]
const hastaPagada: Array<[Actor, Accion]> = [
  ...hastaConfirmada,
  [cliente, { tipo: 'subir_comprobante', archivo }],
  [agente, { tipo: 'verificar_comprobante' }],
  verificarDireccion,
]
const hastaAsignada: Array<[Actor, Accion]> = [...hastaPagada, [agente, { tipo: 'asignar', proveedorId: 'p1' }]]
const hastaEnCurso: Array<[Actor, Accion]> = [
  ...hastaAsignada,
  [rosa, { tipo: 'registrar_llegada', metodo: 'qr', codigo: CODIGOS.qrToken }],
]
const hastaFinalizada: Array<[Actor, Accion]> = [...hastaEnCurso, [rosa, { tipo: 'finalizar' }]]

describe('nuevaSolicitudSchema', () => {
  it('normaliza el teléfono y exige aceptar privacidad', () => {
    const s = nueva()
    expect(s.cliente.telefono).toBe('55551234')
    const r = nuevaSolicitudSchema.safeParse({ aceptaPrivacidad: false })
    expect(r.success).toBe(false)
  })
})

describe('flujo completo', () => {
  it('recorre solicitada → cerrada y deja historial', () => {
    const fin = correr(nueva(), [
      ...hastaFinalizada,
      [agente, { tipo: 'registrar_llamada', resultado: 'conforme', nota: 'Todo bien' }],
      [agente, { tipo: 'cerrar' }],
      [cliente, { tipo: 'evaluar', estrellas: 5, comentario: 'Excelente' }],
    ])
    expect(fin.estado).toBe('cerrada')
    expect(fin.historial.map((h) => h.estado)).toEqual([
      'solicitada',
      'cotizada',
      'confirmada',
      'asignada',
      'en_curso',
      'finalizada',
      'cerrada',
    ])
    expect(fin.evaluacion?.estrellas).toBe(5)
  })

  it('no modifica la solicitud original (función pura)', () => {
    const s = nueva()
    const copia = structuredClone(s)
    correr(s, hastaConfirmada)
    expect(s).toEqual(copia)
  })

  it('genera un evento de bitácora con antes y después', () => {
    const r = aplicar(nueva(), hastaConfirmada[0]![1], ctx(agente))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.evento.actor).toEqual(agente)
    expect(r.valor.evento.antes).toMatchObject({ estado: 'solicitada' })
    expect(r.valor.evento.despues).toMatchObject({ estado: 'cotizada' })
  })
})

describe('transiciones inválidas', () => {
  it('no se registra llegada sin asignar', () => {
    const r = aplicar(nueva(), { tipo: 'registrar_llegada', metodo: 'pin', codigo: '0000' }, ctx(rosa))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('ESTADO_INVALIDO')
  })

  it('el cliente no puede cotizar', () => {
    const r = aplicar(nueva(), { tipo: 'cotizar', montoCentavos: 1, detalle: 'xxx' }, ctx(cliente))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('SIN_PERMISO')
  })

  it('no se asigna sin pago verificado cuando se paga antes', () => {
    const s = correr(nueva(), [...hastaConfirmada, verificarDireccion])
    const r = aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('PAGO_PENDIENTE')
  })

  it('si el pago es antes de cerrar, sí se asigna sin pago', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, momentoPago: 'antes_de_cerrar' }
    const s = correr(nueva(), [...hastaConfirmada, verificarDireccion], { config })
    const r = aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente, { config }))
    expect(r.ok).toBe(true)
  })
})

describe('cancelación', () => {
  it('se puede cancelar antes de en curso', () => {
    const s = correr(nueva(), hastaAsignada)
    const r = aplicar(s, { tipo: 'cancelar', motivo: 'El cliente viaja' }, ctx(cliente))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.valor.solicitud.cancelacion?.desdeEstado).toBe('asignada')
  })

  it('no se puede cancelar en curso', () => {
    const s = correr(nueva(), hastaEnCurso)
    const r = aplicar(s, { tipo: 'cancelar', motivo: 'Ya no' }, ctx(cliente))
    expect(r.ok).toBe(false)
  })
})

describe('cotizaciones con versiones', () => {
  it('una nueva versión reemplaza a la vigente', () => {
    const s = correr(nueva(), [
      [agente, { tipo: 'cotizar', montoCentavos: 30000, detalle: 'v1' }],
      [agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'v2' }],
    ])
    expect(s.cotizaciones).toHaveLength(2)
    expect(s.cotizaciones.filter((c) => c.vigente).map((c) => c.version)).toEqual([2])
  })

  it('aceptar una versión vieja falla', () => {
    const s = correr(nueva(), [
      [agente, { tipo: 'cotizar', montoCentavos: 30000, detalle: 'v1' }],
      [agente, { tipo: 'cotizar', montoCentavos: 35000, detalle: 'v2' }],
    ])
    const r = aplicar(s, { tipo: 'aceptar_cotizacion', version: 1 }, ctx(cliente))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('VERSION_NO_VIGENTE')
  })

  it('recotizar una confirmada la regresa a cotizada', () => {
    const s = correr(nueva(), [...hastaConfirmada, [agente, { tipo: 'cotizar', montoCentavos: 40000, detalle: 'Ajuste' }]])
    expect(s.estado).toBe('cotizada')
  })
})

describe('comprobante', () => {
  it('rechazar exige motivo y permite volver a subir', () => {
    const s = correr(nueva(), [
      ...hastaConfirmada,
      [cliente, { tipo: 'subir_comprobante', archivo }],
      [agente, { tipo: 'rechazar_comprobante', motivo: 'No se lee el monto' }],
      [cliente, { tipo: 'subir_comprobante', archivo }],
    ])
    expect(s.comprobantes.map((c) => c.estado)).toEqual(['rechazado', 'en_revision'])
    expect(s.comprobantes[0]!.motivoRechazo).toBe('No se lee el monto')
  })

  it('no se sube otro mientras uno está en revisión', () => {
    const s = correr(nueva(), [...hastaConfirmada, [cliente, { tipo: 'subir_comprobante', archivo }]])
    const r = aplicar(s, { tipo: 'subir_comprobante', archivo }, ctx(cliente))
    expect(r.ok).toBe(false)
  })
})

describe('asignación sin choques', () => {
  it('bloquea al proveedor ocupado en la misma fecha y turno', () => {
    const otra = nueva({ id: 's2', codigo: 'FX-0002', proveedorId: 'p1', estado: 'asignada' })
    const s = correr(nueva(), hastaPagada)
    const r = aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente, { solicitudes: [otra] }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('CHOQUE_DE_HORARIO')
  })

  it('no choca en otro turno ni con una cancelada', () => {
    const tarde = nueva({ id: 's2', proveedorId: 'p1', estado: 'asignada', turno: 'tarde' })
    const cancelada = nueva({ id: 's3', proveedorId: 'p1', estado: 'cancelada' })
    const s = correr(nueva(), hastaPagada)
    const r = aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente, { solicitudes: [tarde, cancelada] }))
    expect(r.ok).toBe(true)
  })

  it('rechaza proveedor inactivo o fuera de su municipio', () => {
    const s = correr(nueva(), hastaPagada)
    const inactivo = aplicar(s, { tipo: 'asignar', proveedorId: 'p3' }, ctx(agente))
    const lejos = aplicar(s, { tipo: 'asignar', proveedorId: 'p2' }, ctx(agente))
    expect(!inactivo.ok && inactivo.error.codigo).toBe('PROVEEDOR_INVALIDO')
    expect(!lejos.ok && lejos.error.codigo).toBe('PROVEEDOR_FUERA_DE_ZONA')
  })
})

describe('cierre', () => {
  it('no se cierra sin llamada de cierre', () => {
    const s = correr(nueva(), hastaFinalizada)
    const r = aplicar(s, { tipo: 'cerrar' }, ctx(agente))
    expect(!r.ok && r.error.codigo).toBe('FALTA_LLAMADA_CIERRE')
  })

  it('una llamada sin contestar no cuenta', () => {
    const s = correr(nueva(), [
      ...hastaFinalizada,
      [agente, { tipo: 'registrar_llamada', resultado: 'no_contesta', nota: '' }],
    ])
    expect(aplicar(s, { tipo: 'cerrar' }, ctx(agente)).ok).toBe(false)
  })
})

describe('evaluación', () => {
  it('solo una vez', () => {
    const s = correr(nueva(), [...hastaFinalizada, [cliente, { tipo: 'evaluar', estrellas: 4, comentario: '' }]])
    const r = aplicar(s, { tipo: 'evaluar', estrellas: 5, comentario: '' }, ctx(cliente))
    expect(!r.ok && r.error.codigo).toBe('YA_EVALUADA')
  })
})

describe('accionesDisponibles', () => {
  it('muestra al cliente solo lo que puede hacer', () => {
    const s = correr(nueva(), [hastaConfirmada[0]!])
    expect(accionesDisponibles(s, 'cliente', FIXO_CONFIG)).toEqual(['aceptar_cotizacion', 'cancelar'])
  })
})

describe('verificación de dirección', () => {
  it('no se asigna sin dirección verificada', () => {
    const s = correr(nueva(), [
      ...hastaConfirmada,
      [cliente, { tipo: 'subir_comprobante', archivo }],
      [agente, { tipo: 'verificar_comprobante' }],
    ])
    const r = aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente))
    expect(!r.ok && r.error.codigo).toBe('DIRECCION_SIN_VERIFICAR')
  })

  it('se puede desactivar por configuración', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, exigirDireccionVerificada: false }
    const s = correr(nueva(), [
      ...hastaConfirmada,
      [cliente, { tipo: 'subir_comprobante', archivo }],
      [agente, { tipo: 'verificar_comprobante' }],
    ])
    expect(aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente, { config })).ok).toBe(true)
  })

  it('guarda quién, cómo y cuándo; no se verifica dos veces', () => {
    const s = correr(nueva(), [verificarDireccion])
    expect(s.direccionVerificada).toMatchObject({ metodo: 'llamada', por: agente, en: AHORA })
    expect(aplicar(s, verificarDireccion[1], ctx(agente)).ok).toBe(false)
  })

  it('el cliente no verifica su propia dirección', () => {
    const r = aplicar(nueva(), verificarDireccion[1], ctx(cliente))
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
  })
})

describe('llegada con QR o PIN', () => {
  it('asignar genera el QR y el PIN', () => {
    const s = correr(nueva(), hastaAsignada)
    expect(s.llegada).toMatchObject({ ...CODIGOS, intentosFallidos: 0, bloqueada: false, registradaEn: null })
    expect(contenidoQrLlegada(s)).toBe(`FIXER:FX-0001:${CODIGOS.qrToken}`)
    expect(leerQrLlegada(contenidoQrLlegada(s)!)).toEqual({ codigo: 'FX-0001', qrToken: CODIGOS.qrToken })
    expect(leerQrLlegada('https://otro.sitio/qr')).toBeNull()
  })

  it('con el QR correcto pasa a en curso y guarda quién llegó', () => {
    const s = correr(nueva(), hastaEnCurso)
    expect(s.estado).toBe('en_curso')
    expect(s.llegada).toMatchObject({ metodo: 'qr', registradaEn: AHORA, registradaPor: rosa })
  })

  it('el PIN funciona como respaldo', () => {
    const s = correr(nueva(), [...hastaAsignada, [rosa, { tipo: 'registrar_llegada', metodo: 'pin', codigo: '4821' }]])
    expect(s.llegada?.metodo).toBe('pin')
  })

  it('un código incorrecto suma un intento y se guarda', () => {
    const s = correr(nueva(), hastaAsignada)
    const r = aplicar(s, { tipo: 'registrar_llegada', metodo: 'pin', codigo: '0000' }, ctx(rosa))
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error.codigo).toBe('CODIGO_INCORRECTO')
    expect(r.error.persistir?.solicitud.llegada?.intentosFallidos).toBe(1)
    expect(r.error.persistir?.solicitud.estado).toBe('asignada')
    expect(r.error.persistir?.evento.accion).toBe('llegada_codigo_incorrecto')
  })

  it('se bloquea al llegar al máximo de intentos', () => {
    let s = correr(nueva(), hastaAsignada)
    let ultimo = ''
    for (let i = 0; i < FIXO_CONFIG.llegada.intentosMaximos; i++) {
      const r = aplicar(s, { tipo: 'registrar_llegada', metodo: 'pin', codigo: '0000' }, ctx(rosa))
      if (r.ok || !r.error.persistir) throw new Error('debía fallar y persistir')
      ultimo = r.error.codigo
      s = r.error.persistir.solicitud
    }
    expect(ultimo).toBe('LLEGADA_BLOQUEADA')
    expect(s.llegada?.bloqueada).toBe(true)
    const r = aplicar(s, { tipo: 'registrar_llegada', metodo: 'pin', codigo: '4821' }, ctx(rosa))
    expect(!r.ok && r.error.codigo).toBe('LLEGADA_BLOQUEADA')
  })

  it('el código solo sirve el día del servicio', () => {
    const s = correr(nueva({ fecha: '2026-12-03' }), hastaAsignada)
    const r = aplicar(s, { tipo: 'registrar_llegada', metodo: 'qr', codigo: CODIGOS.qrToken }, ctx(rosa))
    expect(!r.ok && r.error.codigo).toBe('FUERA_DE_FECHA')
  })

  it('respeta los métodos habilitados', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, llegada: { ...FIXO_CONFIG.llegada, metodos: ['qr'] } }
    const s = correr(nueva(), hastaAsignada)
    const r = aplicar(s, { tipo: 'registrar_llegada', metodo: 'pin', codigo: '4821' }, ctx(rosa, { config }))
    expect(!r.ok && r.error.codigo).toBe('METODO_NO_PERMITIDO')
  })

  it('solo la persona asignada registra su llegada', () => {
    const s = correr(nueva(), hastaAsignada)
    const r = aplicar(s, { tipo: 'registrar_llegada', metodo: 'qr', codigo: CODIGOS.qrToken }, ctx(marta))
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
  })

  it('el equipo no puede registrar la llegada con el código', () => {
    const s = correr(nueva(), hastaAsignada)
    const r = aplicar(s, { tipo: 'registrar_llegada', metodo: 'qr', codigo: CODIGOS.qrToken }, ctx(agente))
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
  })

  it('reasignar cambia los códigos', () => {
    const s = correr(nueva(), hastaAsignada)
    const nuevos = { qrToken: 'b'.repeat(32), pin: '1111' }
    const r = aplicar(s, { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente, { generarCodigosLlegada: () => nuevos }))
    expect(r.ok && r.valor.solicitud.llegada?.pin).toBe('1111')
  })
})

describe('llegada manual', () => {
  it('el equipo la registra con motivo', () => {
    const s = correr(nueva(), [
      ...hastaAsignada,
      [agente, { tipo: 'registrar_llegada_manual', motivo: 'Al cliente no le cargaba el teléfono; confirmó por llamada' }],
    ])
    expect(s.estado).toBe('en_curso')
    expect(s.llegada).toMatchObject({ metodo: 'manual', registradaPor: agente })
    expect(s.llegada?.motivoManual).toContain('llamada')
  })

  it('funciona aunque el código esté bloqueado', () => {
    const s = correr(nueva(), hastaAsignada)
    const bloqueada: Solicitud = { ...s, llegada: { ...s.llegada!, bloqueada: true, intentosFallidos: 5 } }
    const r = aplicar(
      bloqueada,
      { tipo: 'registrar_llegada_manual', motivo: 'Confirmado con el cliente por llamada' },
      ctx(agente),
    )
    expect(r.ok).toBe(true)
  })

  it('se puede desactivar', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, llegada: { ...FIXO_CONFIG.llegada, permitirManual: false } }
    const s = correr(nueva(), hastaAsignada)
    const r = aplicar(s, { tipo: 'registrar_llegada_manual', motivo: 'Confirmado por llamada' }, ctx(agente, { config }))
    expect(!r.ok && r.error.codigo).toBe('METODO_NO_PERMITIDO')
  })

  it('el personal no puede marcarla', () => {
    const s = correr(nueva(), hastaAsignada)
    const r = aplicar(s, { tipo: 'registrar_llegada_manual', motivo: 'Ya llegué, créanme' }, ctx(rosa))
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
  })
})

describe('secretos fuera de la bitácora', () => {
  it('ningún evento contiene el QR ni el PIN', () => {
    let s = nueva()
    const eventos: unknown[] = []
    for (const [actor, accion] of hastaFinalizada) {
      const r = aplicar(s, accion, ctx(actor))
      if (!r.ok) throw new Error(accion.tipo)
      eventos.push(r.valor.evento)
      s = r.valor.solicitud
    }
    const texto = JSON.stringify(eventos)
    expect(texto).not.toContain(CODIGOS.qrToken)
    expect(texto).not.toContain(CODIGOS.pin)
  })

  it('sinSecretos enmascara sin tocar el original', () => {
    const s = correr(nueva(), hastaAsignada)
    const visible = sinSecretos(s)
    expect(visible.llegada?.pin).toBe('••••')
    expect(s.llegada?.pin).toBe(CODIGOS.pin)
  })
})

describe('cliente con cuenta y personal', () => {
  it('otro cliente no puede actuar sobre la solicitud', () => {
    const s = correr(nueva({ clienteId: 'c1' }), [hastaConfirmada[0]!])
    const otro: Actor = { tipo: 'cliente', id: 'c2', nombre: 'Intruso' }
    const r = aplicar(s, { tipo: 'aceptar_cotizacion', version: 1 }, ctx(otro))
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
  })

  it('el personal finaliza su servicio y queda registrado', () => {
    const s = correr(nueva(), hastaFinalizada)
    expect(s.finalizadaPor).toEqual(rosa)
  })

  it('la vista del personal no lleva teléfono ni códigos', () => {
    const s = correr(nueva(), hastaAsignada)
    const v = vistaParaPersonal(s)
    const texto = JSON.stringify(v)
    expect(v.nombreCliente).toBe('Ana')
    expect(texto).not.toContain('55551234')
    expect(texto).not.toContain(CODIGOS.pin)
    expect(texto).not.toContain(CODIGOS.qrToken)
    expect(telefonoParcial('55551234')).toBe('5555 ••34')
  })
})
