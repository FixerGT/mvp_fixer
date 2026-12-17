import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import { FIXO_CONFIG } from '../config/fixo.config'
import { nuevoCredito } from '../pagos/creditos'
import { pagoNuevo, type Pago } from '../pagos/pago'
import { calcularCancelacion, creditoDeCancelacion, enRetracto } from './cancelacion'
import { aplicar, crearSolicitud, puede, type Contexto } from './maquina'
import { buscarChoque } from '../reglas/choques'
import { puedeReprogramar } from './reprogramacion'
import { participaEnSolicitud } from './participantes'
import type { Accion } from './esquemas'
import type { Actor, Proveedor, Solicitud } from './tipos'

/*
 * Reglas de la base de conocimiento: pago con tarjeta por enlace, cancelación (sus 5 reglas y el
 * retracto), nadie da acceso, compensación por tardanza, garantía y daños.
 * Servicio: lunes 14 dic 2026, turno de la mañana (8:00 GT = 14:00Z). Hoy, sábado 5 dic.
 */
const FECHA = '2026-12-14'
const INICIO = '2026-12-14T14:00:00.000Z'
const CONTRATADA = '2026-12-05T16:00:00.000Z'

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }
const rosaActor: Actor = { tipo: 'proveedor', id: 'p1', nombre: 'Rosa Méndez' }

const rosa: Proveedor = {
  id: 'p1', nombre: 'Rosa Méndez', telefono: '55550001', municipios: ['guatemala'], activo: true, foto: null, identidadVerificadaEn: null, reclamosPerdidos: 0,
}
const lucia: Proveedor = { ...rosa, id: 'p2', nombre: 'Lucía Pérez' }

const ctx = (actor: Actor, ahora: string, extra: Partial<Contexto> = {}): Contexto => ({
  actor, ahora, config: FIXO_CONFIG, solicitudes: [], proveedores: [rosa, lucia], servicios: SERVICIOS_INICIALES, hogarVerificado: true, ...extra,
})

function nueva(): Solicitud {
  return crearSolicitud(
    { idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f', hogarId: 'h1', items: [{ servicioId: 'express', cantidad: 1 }], fecha: FECHA, turno: 'manana', metodoPago: 'tarjeta', aceptaPrivacidad: true },
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    { actor: cliente, ahora: CONTRATADA, clienteId: 'c1', hogarSnapshot: { tipo: 'casa', habitaciones: 3, banos: 2, niveles: 1, mascotas: false, municipioId: 'guatemala', zona: 10 } },
  ).solicitud
}

/** Confirmada: precio Q319 aceptado, sin pagar. */
function confirmada(over: Partial<Solicitud> = {}): Solicitud {
  const s = nueva()
  return {
    ...s,
    estado: 'confirmada',
    cotizaciones: [{ version: 1, montoCentavos: 31_900, detalle: 'Express', creadaPor: agente, creadaEn: CONTRATADA, vigente: true, aceptadaEn: CONTRATADA, origen: 'tarifario' }],
    pago: pagoNuevo(31_900),
    ...over,
  }
}

const pagada = (over: Partial<Solicitud> = {}, pago: Partial<Pago> = {}): Solicitud =>
  confirmada({ pago: { ...pagoNuevo(31_900), estado: 'pagado', pagadoEn: CONTRATADA, referenciaPasarela: 'REF-1', ...pago }, ...over })

const asignada = (over: Partial<Solicitud> = {}): Solicitud =>
  pagada({ estado: 'asignada', proveedorId: 'p1', verificacion: { ...nueva().verificacion, codigoLlegada: '1234', qrToken: 'a'.repeat(32) }, ...over })

const aplicarOk = (s: Solicitud, a: Accion, c: Contexto) => {
  const r = aplicar(s, a, c)
  if (!r.ok) throw new Error(`${a.tipo}: ${r.error.codigo} ${r.error.mensaje}`)
  return r.valor
}

describe('pago con tarjeta por enlace', () => {
  it('sin pago no se asigna; con el pago hecho sí', () => {
    const sin = confirmada()
    const r = puede(sin, 'asignar', 'agente', FIXO_CONFIG, { hogarVerificado: true })
    expect(!r.ok && r.error.codigo).toBe('PAGO_PENDIENTE')
    expect(puede(pagada(), 'asignar', 'agente', FIXO_CONFIG, { hogarVerificado: true }).ok).toBe(true)
  })

  it('el equipo pega el enlace, y luego marca el pago con la referencia', () => {
    const a = aplicarOk(confirmada(), { tipo: 'registrar_enlace_pago', url: 'https://pagos.banco.com.gt/p/abc', proveedor: 'manual', referencia: 'ENL-1' }, ctx(agente, CONTRATADA))
    expect(a.solicitud.pago).toMatchObject({ estado: 'enlace_enviado', enlace: { url: 'https://pagos.banco.com.gt/p/abc', proveedor: 'manual' } })
    // La bitácora no guarda la dirección completa del enlace.
    expect(JSON.stringify(a.evento.despues)).not.toContain('pagos.banco.com.gt')
    const b = aplicarOk(a.solicitud, { tipo: 'registrar_pago', referencia: 'TRX-99' }, ctx(agente, '2026-12-06T10:00:00.000Z'))
    expect(b.solicitud.pago).toMatchObject({ estado: 'pagado', pagadoEn: '2026-12-06T10:00:00.000Z', referenciaPasarela: 'TRX-99' })
    expect(aplicar(b.solicitud, { tipo: 'registrar_pago', referencia: 'otra' }, ctx(agente, CONTRATADA)).ok).toBe(false)
  })

  it('rechaza enlaces que no son https y a los clientes y al personal', () => {
    const r = aplicar(confirmada(), { tipo: 'registrar_enlace_pago', url: 'http://x.com/p', proveedor: 'manual', referencia: 'E' }, ctx(agente, CONTRATADA))
    // El esquema Zod ya exige URL; la regla del dominio exige https.
    expect(!r.ok && r.error.codigo).toBe('ENLACE_INVALIDO')
    expect(puede(confirmada(), 'registrar_pago', 'cliente', FIXO_CONFIG).ok).toBe(false)
    expect(puede(confirmada(), 'registrar_pago', 'proveedor', FIXO_CONFIG).ok).toBe(false)
  })

  it('aceptar la cotización crea el pago pendiente por ese monto', () => {
    const s = { ...nueva(), estado: 'cotizada' as const, cotizaciones: [{ version: 1, montoCentavos: 73_600, detalle: 'Dos niveles', creadaPor: agente, creadaEn: CONTRATADA, vigente: true, aceptadaEn: null }] }
    const v = aplicarOk(s, { tipo: 'aceptar_cotizacion', version: 1 }, ctx(cliente, CONTRATADA))
    expect(v.solicitud.estado).toBe('confirmada')
    expect(v.solicitud.pago).toMatchObject({ estado: 'pendiente', montoCentavos: 73_600 })
  })

  it('el precio aceptado no se cambia con «cotizar»; «recotizar» pide motivo, vuelve a cotizada y borra el pago pendiente', () => {
    const c = puede(confirmada(), 'cotizar', 'agente', FIXO_CONFIG)
    expect(!c.ok && c.error.codigo).toBe('COTIZACION_ACEPTADA')
    const v = aplicarOk(confirmada(), { tipo: 'recotizar', montoCentavos: 38_800, detalle: 'Con una hora adicional', motivo: 'Pidió limpiar el patio' }, ctx(agente, CONTRATADA))
    expect(v.solicitud).toMatchObject({ estado: 'cotizada', pago: null })
    expect(v.solicitud.cotizaciones.at(-1)).toMatchObject({ version: 2, vigente: true, aceptadaEn: null })
    expect(v.evento).toMatchObject({ accion: 'precio_cambiado' })
    expect(puede(pagada(), 'recotizar', 'agente', FIXO_CONFIG).ok).toBe(false)
  })

  it('el crédito paga una parte; si cubre todo, queda pagada sin pasar por la tarjeta', () => {
    const creditos = [nuevoCredito({ id: 'k1', clienteId: 'c1', montoCentavos: 10_000, origen: 'cancelacion' }, '2026-12-01T00:00:00.000Z')]
    const parcial = aplicarOk(confirmada(), { tipo: 'aplicar_credito' }, ctx(cliente, CONTRATADA, { creditos }))
    expect(parcial.solicitud.pago).toMatchObject({ estado: 'pendiente', montoCentavos: 21_900, creditoAplicadoCentavos: 10_000 })
    expect(parcial.evento.despues).toMatchObject({ creditoAplicado: { centavos: 10_000, usos: [{ creditoId: 'k1', centavos: 10_000 }], pagoCompleto: false } })

    const grande = [nuevoCredito({ id: 'k2', clienteId: 'c1', montoCentavos: 50_000, origen: 'equipo' }, '2026-12-01T00:00:00.000Z')]
    const todo = aplicarOk(confirmada(), { tipo: 'aplicar_credito' }, ctx(cliente, CONTRATADA, { creditos: grande }))
    expect(todo.solicitud.pago).toMatchObject({ estado: 'pagado', montoCentavos: 0, creditoAplicadoCentavos: 31_900, referenciaPasarela: 'credito' })
  })

  it('un crédito vencido o sin saldo no se aplica', () => {
    const vencido = [nuevoCredito({ id: 'k', clienteId: 'c1', montoCentavos: 10_000, origen: 'sin_acceso', diasVigencia: 30 }, '2026-10-01T00:00:00.000Z')]
    const r = aplicar(confirmada(), { tipo: 'aplicar_credito' }, ctx(cliente, CONTRATADA, { creditos: vencido }))
    expect(!r.ok && r.error.codigo).toBe('CREDITO_INVALIDO')
    expect(aplicar(confirmada(), { tipo: 'aplicar_credito' }, ctx(cliente, CONTRATADA)).ok).toBe(false)
  })

  it('el reembolso no pasa de lo pagado y cambia el estado del pago', () => {
    const p = pagada()
    const parcial = aplicarOk(p, { tipo: 'registrar_reembolso', montoCentavos: 3_190, motivo: 'Compensación', referencia: 'RF-1', destino: 'tarjeta' }, ctx(agente, INICIO))
    expect(parcial.solicitud.pago?.estado).toBe('reembolsado_parcial')
    const demasiado = aplicar(parcial.solicitud, { tipo: 'registrar_reembolso', montoCentavos: 30_000, motivo: 'Exceso', referencia: 'RF-2', destino: 'tarjeta' }, ctx(agente, INICIO))
    expect(!demasiado.ok && demasiado.error.codigo).toBe('REEMBOLSO_INVALIDO')
    const resto = aplicarOk(parcial.solicitud, { tipo: 'registrar_reembolso', montoCentavos: 28_710, motivo: 'Resto', referencia: 'RF-3', destino: 'tarjeta' }, ctx(agente, INICIO))
    expect(resto.solicitud.pago?.estado).toBe('reembolsado')
    expect(puede(confirmada(), 'registrar_reembolso', 'agente', FIXO_CONFIG).ok).toBe(false) // sin pago no hay reembolso
  })
})

describe('cancelación: las reglas de la BC', () => {
  const v = (s: Solicitud, ahora: string, actor: 'cliente' | 'agente' = 'cliente', destino?: 'reembolso' | 'credito') =>
    calcularCancelacion(s, { actor, ahora, destino }, FIXO_CONFIG)

  it('24 h o más: sin cargo; el cliente elige reembolso o crédito', () => {
    const r = v(pagada(), '2026-12-12T10:00:00.000Z')
    expect(r).toMatchObject({ regla: 'sin_cargo', cargoCentavos: 0, devolucionCentavos: 31_900, reembolsoCentavos: 31_900, creditoCentavos: 0, eligeDestino: true })
    const c = v(pagada(), '2026-12-12T10:00:00.000Z', 'cliente', 'credito')
    expect(c).toMatchObject({ reembolsoCentavos: 0, creditoCentavos: 31_900, diasCredito: null })
  })

  it('menos de 24 h con retracto vigente: sin cargo (gana el retracto)', () => {
    // contratada el sábado 5; cancela el domingo 13 a las 20:00 GT → 4 días hábiles después: dentro de 5
    const ahora = '2026-12-14T02:00:00.000Z'
    expect(enRetracto(pagada(), ahora, FIXO_CONFIG)).toBe(true)
    expect(v(pagada(), ahora)).toMatchObject({ regla: 'retracto', cargoCentavos: 0, devolucionCentavos: 31_900, enRetracto: true })
  })

  it('menos de 24 h y fuera del retracto: se retiene el 25 % y se ofrece reprogramar gratis', () => {
    const vieja = pagada({}, { pagadoEn: '2026-11-20T16:00:00.000Z' })
    const s = { ...vieja, cotizaciones: [{ ...vieja.cotizaciones[0]!, aceptadaEn: '2026-11-20T16:00:00.000Z' }] }
    const r = v(s, '2026-12-14T02:00:00.000Z')
    expect(r).toMatchObject({ regla: 'tardia', cargoCentavos: 7_975, devolucionCentavos: 23_925, reprogramarGratis: true, enRetracto: false })
  })

  it('el cambio gratis de última hora se usa una vez; después ya no se ofrece', () => {
    const vieja = pagada({}, { pagadoEn: '2026-11-20T16:00:00.000Z' })
    const s: Solicitud = {
      ...vieja,
      cotizaciones: [{ ...vieja.cotizaciones[0]!, aceptadaEn: '2026-11-20T16:00:00.000Z' }],
      reprogramaciones: [{ de: { fecha: '2026-12-15', turno: 'manana' }, a: { fecha: FECHA, turno: 'manana' }, por: cliente, en: '2026-12-13T20:00:00.000Z', motivo: '', asignacion: 'sin_asignar', proveedorAnteriorId: null, sinAnticipacion: true, motivoTipo: 'cliente' }],
    }
    expect(v(s, '2026-12-14T02:00:00.000Z').reprogramarGratis).toBe(false)
  })

  it('nadie da acceso: 50 % retenido y 50 % crédito por 30 días', () => {
    const r = calcularCancelacion(asignada(), { actor: 'agente', ahora: '2026-12-14T14:30:00.000Z', motivo: 'sin_acceso' }, FIXO_CONFIG)
    expect(r).toMatchObject({ regla: 'sin_acceso', cargoCentavos: 15_950, devolucionCentavos: 15_950, creditoCentavos: 15_950, reembolsoCentavos: 0, diasCredito: 30 })
  })

  it('si cancela Fixer, se devuelve todo', () => {
    expect(v(asignada(), '2026-12-14T10:00:00.000Z', 'agente')).toMatchObject({ regla: 'equipo', cargoCentavos: 0, devolucionCentavos: 31_900, reembolsoCentavos: 31_900 })
  })

  it('fuerza mayor: sin cargo y solo la registra el equipo', () => {
    const cli = aplicar(asignada(), { tipo: 'cancelar', motivo: 'Llovió muchísimo', fuerzaMayor: true }, ctx(cliente, '2026-12-14T10:00:00.000Z'))
    expect(!cli.ok && cli.error.codigo).toBe('SIN_PERMISO')
    const eq = aplicarOk(asignada(), { tipo: 'cancelar', motivo: 'Bloqueos en la zona', fuerzaMayor: true }, ctx(agente, '2026-12-14T10:00:00.000Z'))
    expect(eq.solicitud.cancelacion).toMatchObject({ regla: 'equipo', cargo: { cargoCentavos: 0, devolucionCentavos: 31_900 } })
  })

  it('si pagó parte con crédito, esa parte vuelve como crédito y el resto a la tarjeta', () => {
    const s = pagada({}, { montoCentavos: 21_900, creditoAplicadoCentavos: 10_000 })
    expect(v(s, '2026-12-12T10:00:00.000Z')).toMatchObject({ devolucionCentavos: 31_900, reembolsoCentavos: 21_900, creditoCentavos: 10_000 })
  })

  it('antes de aceptar el precio, nada que devolver', () => {
    const s = { ...nueva(), estado: 'cotizada' as const }
    expect(v(s, '2026-12-12T10:00:00.000Z')).toMatchObject({ regla: 'sin_precio', cargoCentavos: 0, devolucionCentavos: 0 })
  })

  it('aplicar guarda lo mismo que vio el cliente y el repositorio sabe qué crédito crear', () => {
    const a = aplicarOk(pagada(), { tipo: 'cancelar', motivo: 'Cambio de planes', destino: 'credito' }, ctx(cliente, '2026-12-12T10:00:00.000Z'))
    expect(a.solicitud.cancelacion).toMatchObject({ regla: 'sin_cargo', cargo: { devolucionCentavos: 31_900, creditoCentavos: 31_900, reembolsoCentavos: 0 } })
    expect(creditoDeCancelacion(a.solicitud)).toEqual({ montoCentavos: 31_900, origen: 'cancelacion', diasVigencia: null })
  })
})

describe('reprogramar según la BC', () => {
  const accion = (fecha: string): Extract<Accion, { tipo: 'reprogramar' }> => ({ tipo: 'reprogramar', fecha, turno: 'manana', motivo: '' })

  it('con menos de 24 h es gratis una vez y a una fecha dentro de 15 días', () => {
    const s = asignada()
    const noche = '2026-12-13T20:00:00.000Z' // domingo 14:00 GT, 18 h antes
    const lejos = aplicar(s, accion('2026-12-31'), ctx(cliente, noche))
    expect(!lejos.ok && lejos.error.codigo).toBe('FECHA_INVALIDA')
    const bien = aplicarOk(s, accion('2026-12-22'), ctx(cliente, noche))
    expect(bien.solicitud.reprogramaciones?.[0]).toMatchObject({ sinAnticipacion: true })
    // Ya usó el cambio de última hora: si vuelve a ser con menos de 24 h (ahora, del 22 de diciembre), ya no hay otro gratis.
    const otraVez = puedeReprogramar(bien.solicitud, 'cliente', FIXO_CONFIG, '2026-12-21T20:00:00.000Z')
    expect(!otraVez.ok && otraVez.error.codigo).toBe('LIMITE_REPROGRAMACIONES')
  })

  it('el domingo exige 48 h de aviso', () => {
    const r = aplicar(asignada(), accion('2026-12-13'), ctx(cliente, '2026-12-12T00:00:00.000Z'))
    expect(!r.ok && r.error.mensaje).toContain('domingo')
  })

  it('fuerza mayor: la registra el equipo, no cuenta en el límite y no tiene tope de 15 días', () => {
    const s = asignada()
    const noche = '2026-12-13T20:00:00.000Z'
    const cli = aplicar(s, { ...accion('2026-12-22'), motivoTipo: 'fuerza_mayor' }, ctx(cliente, noche))
    expect(!cli.ok && cli.error.codigo).toBe('SIN_PERMISO')
    const eq = aplicarOk(s, { ...accion('2027-01-20'), motivoTipo: 'fuerza_mayor' }, ctx(agente, noche))
    expect(eq.solicitud.reprogramaciones?.[0]).toMatchObject({ motivoTipo: 'fuerza_mayor', sinAnticipacion: false })
    expect(puedeReprogramar(eq.solicitud, 'cliente', FIXO_CONFIG, noche).ok).toBe(true)
  })
})

describe('nadie da acceso y llegadas tarde', () => {
  const contacto = (s: Solicitud, ahora: string) => aplicarOk(s, { tipo: 'registrar_intento_contacto', medio: 'llamada', nota: '' }, ctx(rosaActor, ahora)).solicitud

  it('se reporta tras 20 minutos y 2 intentos de contacto', () => {
    let s = asignada()
    const antes = puede(s, 'reportar_sin_acceso', 'proveedor', FIXO_CONFIG, { ahora: '2026-12-14T14:10:00.000Z' })
    expect(!antes.ok && antes.error.codigo).toBe('ESPERA_INSUFICIENTE')
    const sinIntentos = puede(s, 'reportar_sin_acceso', 'proveedor', FIXO_CONFIG, { ahora: '2026-12-14T14:25:00.000Z' })
    expect(!sinIntentos.ok && sinIntentos.error.codigo).toBe('CONTACTO_INSUFICIENTE')
    s = contacto(s, '2026-12-14T14:05:00.000Z')
    s = contacto(s, '2026-12-14T14:15:00.000Z')
    expect(puede(s, 'reportar_sin_acceso', 'proveedor', FIXO_CONFIG, { ahora: '2026-12-14T14:20:00.000Z' }).ok).toBe(true)
  })

  it('el equipo confirma y la solicitud se cancela con 50 % retenido y crédito de 30 días', () => {
    let s = asignada()
    s = contacto(s, '2026-12-14T14:05:00.000Z')
    s = contacto(s, '2026-12-14T14:15:00.000Z')
    s = aplicarOk(s, { tipo: 'reportar_sin_acceso', nota: 'Nadie abre' }, ctx(rosaActor, '2026-12-14T14:25:00.000Z')).solicitud
    expect(puede(s, 'confirmar_sin_acceso', 'proveedor', FIXO_CONFIG).ok).toBe(false)
    const c = aplicarOk(s, { tipo: 'confirmar_sin_acceso', nota: 'Se llamó al cliente' }, ctx(agente, '2026-12-14T14:40:00.000Z'))
    expect(c.solicitud.estado).toBe('cancelada')
    expect(c.solicitud.cancelacion).toMatchObject({ regla: 'sin_acceso', cargo: { cargoCentavos: 15_950, creditoCentavos: 15_950 }, diasCredito: 30 })
    expect(creditoDeCancelacion(c.solicitud)).toEqual({ montoCentavos: 15_950, origen: 'sin_acceso', diasVigencia: 30 })
  })

  it('un retraso de más de 30 minutos sin aviso da a elegir entre reembolso total o 10 %', () => {
    const llega = (s: Solicitud, en: string) =>
      aplicar(s, {
        tipo: 'registrar_llegada', en, foto: { id: 'f1', momento: 'fachada', tomadaEn: en, tipoMime: 'image/jpeg', miniatura: '' },
      }, ctx(rosaActor, en))
    const base = { ...asignada(), fecha: '2026-12-14' }
    const tarde = llega(base, '2026-12-14T14:45:00.000Z')
    expect(tarde.ok).toBe(true)
    if (!tarde.ok) return
    expect(tarde.valor.solicitud.compensacion).toMatchObject({ minutosTarde: 45, opcion: null })
    const elegida = aplicarOk(tarde.valor.solicitud, { tipo: 'elegir_compensacion', opcion: 'descuento_10' }, ctx(cliente, '2026-12-14T20:00:00.000Z'))
    expect(elegida.solicitud.compensacion).toMatchObject({ opcion: 'descuento_10', montoCentavos: 3_190 })
    const total = aplicarOk(tarde.valor.solicitud, { tipo: 'elegir_compensacion', opcion: 'reembolso_total' }, ctx(cliente, '2026-12-14T20:00:00.000Z'))
    expect(total.solicitud.compensacion?.montoCentavos).toBe(31_900)
    expect(aplicar(elegida.solicitud, { tipo: 'elegir_compensacion', opcion: 'reembolso_total' }, ctx(cliente, '2026-12-14T21:00:00.000Z')).ok).toBe(false)
  })

  it('con aviso de retraso, o a tiempo, no hay compensación', () => {
    const llega = (s: Solicitud, en: string) =>
      aplicarOk(s, { tipo: 'registrar_llegada', en, foto: { id: 'f1', momento: 'fachada', tomadaEn: en, tipoMime: 'image/jpeg', miniatura: '' } }, ctx(rosaActor, en)).solicitud
    expect(llega(asignada(), '2026-12-14T14:30:00.000Z').compensacion ?? null).toBeNull() // exactamente 30 min
    const avisada = aplicarOk(asignada(), { tipo: 'avisar_retraso', minutos: 60, motivo: 'Tráfico en la calzada' }, ctx(rosaActor, '2026-12-14T13:00:00.000Z')).solicitud
    expect(llega(avisada, '2026-12-14T15:10:00.000Z').compensacion ?? null).toBeNull()
  })
})

describe('garantía, daños y riesgo', () => {
  const finalizada = (cerrada = false): Solicitud => {
    const s = asignada()
    return {
      ...s,
      estado: cerrada ? 'cerrada' : 'finalizada',
      verificacion: { ...s.verificacion, salida: { en: '2026-12-14T18:00:00.000Z', recibidaEn: '2026-12-14T18:00:00.000Z', ubicacion: null, cobroEfectivoCentavos: null }, ventanaHasta: '2026-12-16T18:00:00.000Z' },
    }
  }

  it('el repaso se pide dentro de 48 h con fotos; pasa a reclamo con plazo de 4 horas hábiles', () => {
    const r = aplicarOk(finalizada(), { tipo: 'solicitar_repaso', detalle: 'Quedó sucio el baño', fotos: ['a1'] }, ctx(cliente, '2026-12-15T16:00:00.000Z'))
    expect(r.solicitud.estado).toBe('en_disputa')
    expect(r.solicitud.disputa).toMatchObject({ tipo: 'repaso', fotos: ['a1'], venceRespuesta: '2026-12-15T20:00:00.000Z' })
    expect(r.evento).toMatchObject({ accion: 'repaso_pedido' })
  })

  it('después de las 48 h ya no, y también se pide con el servicio cerrado', () => {
    const tarde = puede(finalizada(), 'solicitar_repaso', 'cliente', FIXO_CONFIG, { ahora: '2026-12-16T18:00:01.000Z' })
    expect(!tarde.ok && tarde.error.codigo).toBe('VENTANA_CERRADA')
    expect(puede(finalizada(true), 'solicitar_repaso', 'cliente', FIXO_CONFIG, { ahora: '2026-12-16T10:00:00.000Z' }).ok).toBe(true)
  })

  it('el repaso exige entre 1 y 6 fotos', async () => {
    const { accionSchema } = await import('./esquemas')
    const base = { tipo: 'solicitar_repaso', detalle: 'Quedó sucio el baño' }
    expect(accionSchema.safeParse({ ...base, fotos: [] }).success).toBe(false)
    expect(accionSchema.safeParse({ ...base, fotos: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }).success).toBe(false)
    expect(accionSchema.safeParse({ ...base, fotos: ['a'] }).success).toBe(true)
  })

  it('el equipo programa el repaso dentro de 72 h o lo rechaza con motivo', () => {
    const abierta = aplicarOk(finalizada(), { tipo: 'solicitar_repaso', detalle: 'Quedó sucio el baño', fotos: ['a1'] }, ctx(cliente, '2026-12-15T16:00:00.000Z')).solicitud
    const lejos = aplicar(abierta, { tipo: 'programar_repaso', fecha: '2026-12-22', turno: 'manana', nota: '' }, ctx(agente, '2026-12-15T17:00:00.000Z'))
    expect(!lejos.ok && lejos.error.codigo).toBe('FECHA_INVALIDA')
    const ok = aplicarOk(abierta, { tipo: 'programar_repaso', fecha: '2026-12-17', turno: 'tarde', nota: '' }, ctx(agente, '2026-12-15T17:00:00.000Z'))
    expect(ok.solicitud.disputa?.resolucion).toMatchObject({ forma: 'repaso', repaso: { fecha: '2026-12-17', turno: 'tarde' } })
    expect(ok.solicitud.estado).toBe('cerrada')
    const no = aplicarOk(abierta, { tipo: 'rechazar_repaso', motivo: 'Las fotos muestran otra casa' }, ctx(agente, '2026-12-15T17:00:00.000Z'))
    expect(no.solicitud.disputa?.resolucion).toMatchObject({ resultado: 'favor_proveedor', forma: 'ninguna' })
  })

  it('daños: fotos obligatorias y Fixer cubre hasta Q1,000', () => {
    const r = aplicarOk(finalizada(), { tipo: 'reportar_dano', detalle: 'Se rompió un vaso y un plato', fotos: ['f1', 'f2'], montoEstimadoCentavos: 25_000 }, ctx(cliente, '2026-12-15T16:00:00.000Z'))
    expect(r.solicitud.disputa).toMatchObject({ tipo: 'dano', montoEstimadoCentavos: 25_000 })
    const excede = aplicar(r.solicitud, { tipo: 'resolver_disputa', resultado: 'favor_cliente', nota: 'Se repone el valor', forma: 'pagar', montoCubiertoCentavos: 100_001 }, ctx(agente, '2026-12-16T16:00:00.000Z'))
    expect(!excede.ok && excede.error.codigo).toBe('TOPE_DANOS')
    const justo = aplicarOk(r.solicitud, { tipo: 'resolver_disputa', resultado: 'favor_cliente', nota: 'Se repone el valor', forma: 'pagar', montoCubiertoCentavos: 100_000 }, ctx(agente, '2026-12-16T16:00:00.000Z'))
    expect(justo.solicitud.disputa?.resolucion).toMatchObject({ forma: 'pagar', montoCubiertoCentavos: 100_000 })
  })

  it('pérdida de objetos: sin plazo', () => {
    const r = aplicarOk(finalizada(true), { tipo: 'reportar_perdida', detalle: 'No encuentro un reloj que estaba en la cómoda' }, ctx(cliente, '2026-12-30T16:00:00.000Z'))
    expect(r.solicitud.disputa).toMatchObject({ tipo: 'perdida', motivo: 'perdida' })
  })

  it('no se abre otro reclamo mientras haya uno sin resolver', () => {
    const abierta = aplicarOk(finalizada(), { tipo: 'reportar_perdida', detalle: 'No encuentro un reloj que estaba en la cómoda' }, ctx(cliente, '2026-12-15T16:00:00.000Z')).solicitud
    const r = puede(abierta, 'solicitar_repaso', 'cliente', FIXO_CONFIG)
    expect(!r.ok).toBe(true)
  })

  it('la persona reporta un riesgo sin cambiar el estado, o se retira por seguridad', () => {
    const en_curso: Solicitud = { ...asignada(), estado: 'en_curso' }
    const riesgo = aplicarOk(en_curso, { tipo: 'reportar_riesgo', detalle: 'Hay una escalera sin barandal' }, ctx(rosaActor, '2026-12-14T15:00:00.000Z'))
    expect(riesgo.solicitud.estado).toBe('en_curso')
    expect(riesgo.evento.accion).toBe('riesgo_reportado')
    const retiro = aplicarOk(en_curso, { tipo: 'retirarse_por_seguridad', detalle: 'Un perro agresivo suelto' }, ctx(rosaActor, '2026-12-14T15:10:00.000Z'))
    expect(retiro.solicitud).toMatchObject({ estado: 'en_disputa', disputa: { tipo: 'seguridad' } })
    expect(puede(en_curso, 'reportar_riesgo', 'cliente', FIXO_CONFIG).ok).toBe(false)
  })
})

describe('Esencial rápido: 2 personas', () => {
  const dos = (): Solicitud => pagada({ personasRequeridas: 2 })

  it('se asignan dos personas distintas; con una sola no alcanza', () => {
    const sola = aplicar(dos(), { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente, CONTRATADA))
    expect(!sola.ok && sola.error.codigo).toBe('PROVEEDOR_INVALIDO')
    const igual = aplicar(dos(), { tipo: 'asignar', proveedorId: 'p1', segundaPersonaId: 'p1' }, ctx(agente, CONTRATADA))
    expect(igual.ok).toBe(false)
    const bien = aplicarOk(dos(), { tipo: 'asignar', proveedorId: 'p1', segundaPersonaId: 'p2' }, ctx(agente, CONTRATADA))
    expect(bien.solicitud).toMatchObject({ estado: 'asignada', proveedorId: 'p1', segundaPersonaId: 'p2' })
  })
})

describe('antes de publicar: reprogramar y reembolsar', () => {
  const accion = (fecha: string): Extract<Accion, { tipo: 'reprogramar' }> => ({ tipo: 'reprogramar', fecha, turno: 'manana', motivo: '' })
  it('cambiar entre domingo y otro día no deja el precio viejo', () => {
    const r = aplicar(confirmada({ cotizaciones: [{ version: 1, montoCentavos: 31_900, detalle: 'Express', creadaPor: agente, creadaEn: CONTRATADA, vigente: true, aceptadaEn: CONTRATADA, origen: 'tarifario' }] }), accion('2026-12-20'), ctx(cliente, CONTRATADA))
    expect(!r.ok && r.error.mensaje).toContain('domingo')
  })

  it('el cliente no cambia la fecha con el turno ya empezado', () => {
    const r = aplicar(asignada(), accion('2026-12-22'), ctx(cliente, '2026-12-14T15:00:00.000Z'))
    expect(!r.ok && r.error.mensaje).toContain('turno ya empezó')
  })

  it('el equipo no devuelve más de lo que calculó la política; administración sí', () => {
    const cancelada = pagada({
      estado: 'cancelada',
      cancelacion: { motivo: 'x', por: cliente, en: INICIO, desdeEstado: 'confirmada', cargo: { cargoCentavos: 7_975, paraPersonalCentavos: 0, devolucionCentavos: 23_925, reembolsoCentavos: 23_925, creditoCentavos: 0 } },
    })
    const mucho = aplicar(cancelada, { tipo: 'registrar_reembolso', montoCentavos: 31_900, motivo: 'cancelación', destino: 'tarjeta', referencia: 'R1' }, ctx(agente, INICIO))
    expect(!mucho.ok && mucho.error.codigo).toBe('REEMBOLSO_INVALIDO')
    const justo = aplicar(cancelada, { tipo: 'registrar_reembolso', montoCentavos: 23_925, motivo: 'cancelación', destino: 'tarjeta', referencia: 'R1' }, ctx(agente, INICIO))
    expect(justo.ok).toBe(true)
    const todo = aplicar(cancelada, { tipo: 'registrar_reembolso', montoCentavos: 31_900, motivo: 'cortesía', destino: 'tarjeta', referencia: 'R2' }, ctx({ tipo: 'admin', id: 'ad', nombre: 'Edgar' }, INICIO))
    expect(todo.ok).toBe(true)
  })
})

describe('antes de publicar: lo que no se puede saltar', () => {
  it('el crédito se aplica una sola vez y no después de crear el enlace de pago', () => {
    const creditos = [nuevoCredito({ id: 'k1', clienteId: 'c1', montoCentavos: 10_000, origen: 'cancelacion' }, '2026-12-01T00:00:00.000Z')]
    const una = aplicarOk(confirmada(), { tipo: 'aplicar_credito' }, ctx(cliente, CONTRATADA, { creditos })).solicitud
    const otra = aplicar(una, { tipo: 'aplicar_credito' }, ctx(cliente, CONTRATADA, { creditos }))
    expect(!otra.ok && otra.error.codigo).toBe('CREDITO_INVALIDO')

    const conEnlace = aplicarOk(confirmada(), { tipo: 'registrar_enlace_pago', url: 'https://pagos.banco.com.gt/p/abc', proveedor: 'manual', referencia: 'E1' }, ctx(agente, CONTRATADA)).solicitud
    const tarde = aplicar(conEnlace, { tipo: 'aplicar_credito' }, ctx(cliente, CONTRATADA, { creditos }))
    expect(!tarde.ok && tarde.error.codigo).toBe('CREDITO_INVALIDO')
  })

  it('una reserva cuya fecha ya pasó no se cobra, ni se le pega enlace, ni se asigna', () => {
    const despues = '2026-12-15T16:00:00.000Z' // el servicio era el 14
    for (const accion of [
      { tipo: 'registrar_enlace_pago', url: 'https://pagos.banco.com.gt/p/abc', proveedor: 'manual', referencia: 'E1' },
      { tipo: 'registrar_pago', referencia: 'T1' },
    ] as Accion[]) {
      const r = aplicar(confirmada(), accion, ctx(agente, despues))
      expect(r.ok, accion.tipo).toBe(false)
    }
    const asignar = aplicar(pagada(), { tipo: 'asignar', proveedorId: 'p1' }, ctx(agente, despues))
    expect(asignar.ok).toBe(false)
  })

  it('la hora de llegada y de salida la pone el servidor, no lo que mande el teléfono', () => {
    const llegada = '2026-12-14T14:05:00.000Z'
    const foto = { id: 'f1', momento: 'fachada' as const, tomadaEn: llegada, tipoMime: 'image/jpeg' as const, miniatura: '' }
    // El teléfono dice que llegó a las 08:00, pero el servidor lo recibe a las 09:30 (90 min tarde, sin aviso).
    const tarde = '2026-12-14T15:30:00.000Z'
    const r = aplicarOk(asignada(), { tipo: 'registrar_llegada', en: INICIO, foto }, ctx(rosaActor, tarde))
    expect(r.solicitud.verificacion.llegada?.en).toBe(tarde)
    expect(r.solicitud.compensacion).toBeTruthy()
    // Una hora que ni siquiera es fecha no rompe nada.
    const rara = aplicarOk(asignada(), { tipo: 'registrar_llegada', en: 'x', foto }, ctx(rosaActor, llegada))
    expect(rara.solicitud.verificacion.llegada?.en).toBe(llegada)
  })

  it('la segunda persona del Esencial rápido ve el servicio y cuenta para los choques', () => {
    const dos = asignada({ segundaPersonaId: 'p2' })
    expect(participaEnSolicitud(dos, { tipo: 'proveedor', id: 'p2' })).toBe(true)
    expect(participaEnSolicitud(dos, { tipo: 'proveedor', id: 'p3' })).toBe(false)
    expect(buscarChoque('p2', FECHA, 'manana', [dos])?.id).toBe(dos.id)
  })
})
