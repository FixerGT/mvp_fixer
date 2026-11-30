import { describe, expect, it } from 'vitest'
import { FIXO_CONFIG, type FixoConfig } from '../config/fixo.config'
import { crearSolicitud } from '../solicitud/maquina'
import type { Actor, Estado, Solicitud } from '../solicitud/tipos'
import { sumarHoras } from '../util/tiempo'
import {
  accesoChat,
  contarNoLeidos,
  excedeFrecuencia,
  marcarLeidos,
  mensajesVencidos,
  mensajesVisibles,
  prepararMensaje,
  rolChat,
  sincronizarChat,
  situacionChat,
} from './reglas'
import type { Mensaje } from './tipos'

const ASIGNADA_EN = '2026-11-28T16:00:00.000Z'
const AHORA = '2026-11-29T18:00:00.000Z'
const SALIDA = '2026-11-30T18:30:00.000Z'

const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Gabriela López' }
const otroCliente: Actor = { tipo: 'cliente', id: 'c2', nombre: 'Otra' }
const rosa: Actor = { tipo: 'proveedor', id: 'p-rosa', nombre: 'Rosa Méndez' }
const marta: Actor = { tipo: 'proveedor', id: 'p-marta', nombre: 'Marta Coyoy' }
const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const sistema: Actor = { tipo: 'sistema', id: 'sistema', nombre: 'Sistema' }

function base(): Solicitud {
  return crearSolicitud(
    {
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      hogarId: 'h1',
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    { id: 's1', codigo: 'FX-0001', token: 'tok' },
    {
      actor: cliente,
      ahora: '2026-11-28T15:00:00.000Z',
      clienteId: 'c1',
      hogarSnapshot: {
        tipo: 'casa',
        habitaciones: 2,
        banos: 1,
        niveles: 1,
        mascotas: false,
        municipioId: 'guatemala',
        zona: 10,
      },
    },
  ).solicitud
}

/** Solicitud asignada a Rosa; se le pueden sumar estados posteriores. */
function asignada(over: Partial<Solicitud> = {}, pasos: Array<[Estado, string]> = []): Solicitud {
  const s = base()
  const historial = [
    ...s.historial,
    { estado: 'asignada' as Estado, en: ASIGNADA_EN, por: agente },
    ...pasos.map(([estado, en]) => ({ estado, en, por: agente })),
  ]
  return {
    ...s,
    estado: pasos.at(-1)?.[0] ?? 'asignada',
    proveedorId: 'p-rosa',
    historial,
    ...over,
  }
}

function finalizada(over: Partial<Solicitud> = {}): Solicitud {
  const s = asignada({}, [
    ['en_curso', '2026-11-30T15:00:00.000Z'],
    ['finalizada', SALIDA],
  ])
  return {
    ...s,
    verificacion: {
      ...s.verificacion,
      salida: { en: SALIDA, recibidaEn: SALIDA, ubicacion: null, cobroEfectivoCentavos: null },
      ventanaHasta: sumarHoras(SALIDA, 24),
    },
    ...over,
  }
}

function enviar(s: Solicitud, actor: Actor, texto: string, mensajes: Mensaje[] = [], ahora = AHORA, id = 'm1') {
  return prepararMensaje(texto, {
    solicitud: s,
    actor,
    nombreAutor: actor.nombre,
    ahora,
    config: FIXO_CONFIG,
    mensajes,
    id,
  })
}

function mensaje(over: Partial<Mensaje> = {}): Mensaje {
  return {
    id: 'm',
    solicitudId: 's1',
    proveedorId: 'p-rosa',
    autor: { rol: 'cliente', id: 'c1', nombre: 'Gabriela' },
    texto: 'Hola',
    ocultado: false,
    enviadoEn: AHORA,
    leidoPor: [{ rol: 'cliente', id: 'c1', en: AHORA }],
    ...over,
  }
}

describe('rolChat', () => {
  it('cliente, personal y equipo; el sistema no participa', () => {
    expect(rolChat('cliente')).toBe('cliente')
    expect(rolChat('proveedor')).toBe('personal')
    expect(rolChat('agente')).toBe('equipo')
    expect(rolChat('admin')).toBe('equipo')
    expect(rolChat('sistema')).toBeNull()
  })
})

describe('situacionChat: cuándo se abre y se cierra', () => {
  it('sin asignar mientras no hay persona', () => {
    expect(situacionChat(base(), AHORA, FIXO_CONFIG)).toEqual({
      estado: 'sin_asignar',
      abiertoEn: null,
      cierraEn: null,
    })
  })

  it('se abre al asignar', () => {
    const r = situacionChat(asignada(), AHORA, FIXO_CONFIG)
    expect(r.estado).toBe('abierto')
    expect(r.abiertoEn).toBe(ASIGNADA_EN)
    expect(r.cierraEn).toBeNull()
  })

  it('sigue abierto 24 h después de la salida y luego se cierra', () => {
    const s = finalizada()
    const cierre = sumarHoras(SALIDA, 24)
    expect(situacionChat(s, cierre, FIXO_CONFIG)).toMatchObject({ estado: 'abierto', cierraEn: cierre })
    expect(situacionChat(s, sumarHoras(SALIDA, 24.01), FIXO_CONFIG).estado).toBe('cerrado')
  })

  it('las horas se configuran', () => {
    const config: FixoConfig = { ...FIXO_CONFIG, chat: { ...FIXO_CONFIG.chat, horasTrasServicio: 2 } }
    expect(situacionChat(finalizada(), sumarHoras(SALIDA, 3), config).estado).toBe('cerrado')
  })

  it('se cierra al cancelar', () => {
    const s = asignada(
      { cancelacion: { motivo: 'x', por: cliente, en: AHORA, desdeEstado: 'asignada' } },
      [['cancelada', AHORA]],
    )
    expect(situacionChat(s, AHORA, FIXO_CONFIG)).toMatchObject({ estado: 'cerrado', cierraEn: AHORA })
  })

  it('una solicitud cancelada antes de asignar nunca abrió chat', () => {
    const s: Solicitud = { ...base(), estado: 'cancelada' }
    expect(situacionChat(s, AHORA, FIXO_CONFIG)).toMatchObject({ estado: 'cerrado', abiertoEn: null })
  })

  it('con un reclamo abierto sigue abierto para mediar (configurable)', () => {
    const s = finalizada({
      estado: 'en_disputa',
      disputa: { abiertaPor: cliente, en: SALIDA, motivo: 'incompleto', detalle: 'x', resolucion: null },
    })
    const tarde = sumarHoras(SALIDA, 72)
    expect(situacionChat(s, tarde, FIXO_CONFIG).estado).toBe('abierto')
    const config: FixoConfig = { ...FIXO_CONFIG, chat: { ...FIXO_CONFIG.chat, abiertoDuranteReclamo: false } }
    expect(situacionChat(s, tarde, config).estado).toBe('cerrado')
  })

  it('si el reclamo se resuelve después del plazo, se cierra al resolverlo', () => {
    const resuelto = sumarHoras(SALIDA, 48)
    const s = finalizada({
      estado: 'cerrada',
      disputa: {
        abiertaPor: cliente,
        en: SALIDA,
        motivo: 'incompleto',
        detalle: 'x',
        resolucion: { resultado: 'parcial', nota: 'nota', por: agente, en: resuelto },
      },
    })
    expect(situacionChat(s, resuelto, FIXO_CONFIG)).toMatchObject({ estado: 'abierto', cierraEn: resuelto })
    expect(situacionChat(s, sumarHoras(resuelto, 1), FIXO_CONFIG).estado).toBe('cerrado')
  })
})

describe('accesoChat: quién entra', () => {
  it('el cliente dueño, la persona asignada y el equipo', () => {
    const s = asignada()
    expect(accesoChat(s, cliente, AHORA, FIXO_CONFIG)).toMatchObject({ ok: true, valor: { rol: 'cliente', puedeEscribir: true } })
    expect(accesoChat(s, rosa, AHORA, FIXO_CONFIG)).toMatchObject({ ok: true, valor: { rol: 'personal' } })
    expect(accesoChat(s, agente, AHORA, FIXO_CONFIG)).toMatchObject({ ok: true, valor: { rol: 'equipo' } })
  })

  it('otro cliente, otra persona del personal y el sistema no', () => {
    const s = asignada()
    for (const a of [otroCliente, marta, sistema]) {
      expect(accesoChat(s, a, AHORA, FIXO_CONFIG)).toMatchObject({ ok: false, error: { codigo: 'SIN_PERMISO' } })
    }
  })

  it('si se reasigna, la persona anterior pierde el acceso', () => {
    const s = asignada({ proveedorId: 'p-marta' })
    expect(accesoChat(s, rosa, AHORA, FIXO_CONFIG).ok).toBe(false)
    expect(accesoChat(s, marta, AHORA, FIXO_CONFIG).ok).toBe(true)
  })

  it('cerrado: se lee pero no se escribe', () => {
    const r = accesoChat(finalizada(), cliente, sumarHoras(SALIDA, 30), FIXO_CONFIG)
    expect(r).toMatchObject({ ok: true, valor: { puedeEscribir: false, situacion: { estado: 'cerrado' } } })
  })

  it('el cliente entra a una solicitud sin asignar, pero no puede escribir', () => {
    expect(accesoChat(base(), cliente, AHORA, FIXO_CONFIG)).toMatchObject({
      ok: true,
      valor: { puedeEscribir: false, situacion: { estado: 'sin_asignar' } },
    })
    expect(accesoChat(base(), rosa, AHORA, FIXO_CONFIG).ok).toBe(false)
  })
})

describe('prepararMensaje', () => {
  it('guarda el nombre de pila y oculta contactos', () => {
    const r = enviar(asignada(), cliente, '  Hola Rosa, mi cel es 5555 1234  ')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.ocultado).toBe(true)
    expect(r.valor.mensaje).toMatchObject({
      solicitudId: 's1',
      proveedorId: 'p-rosa',
      autor: { rol: 'cliente', id: 'c1', nombre: 'Gabriela' },
      texto: 'Hola Rosa, mi cel es •••',
      ocultado: true,
      enviadoEn: AHORA,
      leidoPor: [{ rol: 'cliente', id: 'c1', en: AHORA }],
    })
    expect(JSON.stringify(r.valor)).not.toContain('5555')
  })

  it('el equipo escribe como «Equipo Fixer»', () => {
    const r = enviar(asignada(), agente, 'Hola, somos el equipo')
    expect(r.ok && r.valor.mensaje.autor).toEqual({ rol: 'equipo', id: 'u-lucia', nombre: 'Equipo Fixer' })
  })

  it('el personal aparece con su nombre de pila', () => {
    const r = enviar(asignada(), rosa, 'Voy en camino')
    expect(r.ok && r.valor.mensaje.autor.nombre).toBe('Rosa')
  })

  it('texto de 1 a 1000 caracteres', () => {
    expect(enviar(asignada(), cliente, '   ')).toMatchObject({ ok: false, error: { codigo: 'MENSAJE_VACIO' } })
    expect(enviar(asignada(), cliente, 'a').ok).toBe(true)
    expect(enviar(asignada(), cliente, 'a'.repeat(1000)).ok).toBe(true)
    expect(enviar(asignada(), cliente, 'a'.repeat(1001))).toMatchObject({ ok: false, error: { codigo: 'MENSAJE_LARGO' } })
  })

  it('no se escribe sin asignar ni con el chat cerrado', () => {
    expect(enviar(base(), cliente, 'hola')).toMatchObject({ ok: false, error: { codigo: 'CHAT_SIN_ASIGNAR' } })
    expect(enviar(finalizada(), cliente, 'hola', [], sumarHoras(SALIDA, 25))).toMatchObject({
      ok: false,
      error: { codigo: 'CHAT_CERRADO' },
    })
  })

  it('la persona anterior no puede escribir tras la reasignación', () => {
    expect(enviar(asignada({ proveedorId: 'p-marta' }), rosa, 'hola')).toMatchObject({
      ok: false,
      error: { codigo: 'SIN_PERMISO' },
    })
  })
})

describe('límite de frecuencia', () => {
  const recientes = (n: number, autor = { rol: 'cliente' as const, id: 'c1', nombre: 'Gabriela' }) =>
    Array.from({ length: n }, (_, i) =>
      mensaje({ id: `r${i}`, autor, enviadoEn: new Date(new Date(AHORA).getTime() - i * 1000).toISOString() }),
    )

  it('20 mensajes por minuto por persona', () => {
    expect(excedeFrecuencia(recientes(19), { rol: 'cliente', id: 'c1' }, AHORA, FIXO_CONFIG)).toBe(false)
    expect(excedeFrecuencia(recientes(20), { rol: 'cliente', id: 'c1' }, AHORA, FIXO_CONFIG)).toBe(true)
    expect(enviar(asignada(), cliente, 'otro', recientes(20))).toMatchObject({
      ok: false,
      error: { codigo: 'DEMASIADOS_MENSAJES' },
    })
  })

  it('cuenta solo los del último minuto y solo del mismo autor', () => {
    const viejos = recientes(20).map((m) => ({ ...m, enviadoEn: sumarHoras(AHORA, -0.02) }))
    expect(excedeFrecuencia(viejos, { rol: 'cliente', id: 'c1' }, AHORA, FIXO_CONFIG)).toBe(false)
    expect(excedeFrecuencia(recientes(20), { rol: 'personal', id: 'p-rosa' }, AHORA, FIXO_CONFIG)).toBe(false)
  })
})

describe('mensajes visibles, leídos y no leídos', () => {
  const conRosa = mensaje({ id: 'a', proveedorId: 'p-rosa', enviadoEn: '2026-11-29T10:00:00.000Z' })
  const conMarta = mensaje({ id: 'b', proveedorId: 'p-marta', enviadoEn: '2026-11-29T11:00:00.000Z' })
  const otraSolicitud = mensaje({ id: 'c', solicitudId: 's2' })

  it('el personal solo ve la conversación de su asignación', () => {
    const todos = [conMarta, conRosa, otraSolicitud]
    expect(mensajesVisibles(todos, { id: 's1' }, 'personal', 'p-marta').map((m) => m.id)).toEqual(['b'])
    expect(mensajesVisibles(todos, { id: 's1' }, 'cliente', 'c1').map((m) => m.id)).toEqual(['a', 'b'])
    expect(mensajesVisibles(todos, { id: 's1' }, 'equipo', 'u-lucia').map((m) => m.id)).toEqual(['a', 'b'])
  })

  it('cuenta los no leídos por solicitud y los marca como leídos', () => {
    const s = asignada()
    const deRosa = mensaje({
      id: 'x',
      autor: { rol: 'personal', id: 'p-rosa', nombre: 'Rosa' },
      leidoPor: [{ rol: 'personal', id: 'p-rosa', en: AHORA }],
    })
    const mensajes = [conRosa, deRosa]
    expect(contarNoLeidos(mensajes, [s], cliente)).toEqual({ total: 1, porSolicitud: { s1: 1 } })
    expect(contarNoLeidos(mensajes, [s], rosa)).toEqual({ total: 1, porSolicitud: { s1: 1 } })
    expect(contarNoLeidos(mensajes, [s], agente).total).toBe(2)
    expect(contarNoLeidos(mensajes, [s], otroCliente).total).toBe(0)
    expect(contarNoLeidos(mensajes, [s], marta).total).toBe(0)

    const r = marcarLeidos(mensajes, s, 'cliente', 'c1', AHORA)
    expect(r.cambiaron).toBe(1)
    expect(contarNoLeidos(r.mensajes, [s], cliente).total).toBe(0)
    expect(marcarLeidos(r.mensajes, s, 'cliente', 'c1', AHORA).cambiaron).toBe(0)
  })

  it('para el equipo basta con que lo lea alguien del equipo', () => {
    const s = asignada()
    const r = marcarLeidos([conRosa], s, 'equipo', 'u-lucia', AHORA)
    expect(contarNoLeidos(r.mensajes, [s], { tipo: 'admin', id: 'u-andrea' }).total).toBe(0)
  })
})

describe('sincronizarChat: bitácora sin mensajes', () => {
  it('registra «se abrió» al asignar y nada más mientras siga igual', () => {
    const s = asignada()
    const a = sincronizarChat(s, undefined, AHORA, FIXO_CONFIG)
    expect(a.eventos).toHaveLength(1)
    expect(a.eventos[0]).toMatchObject({ accion: 'chat_abierto', en: ASIGNADA_EN, entidadId: 's1', actor: { tipo: 'sistema' } })
    expect(a.registro).toEqual({ estado: 'abierto', proveedorId: 'p-rosa' })
    expect(sincronizarChat(s, a.registro, AHORA, FIXO_CONFIG).eventos).toEqual([])
  })

  it('nada antes de asignar', () => {
    const r = sincronizarChat(base(), undefined, AHORA, FIXO_CONFIG)
    expect(r.eventos).toEqual([])
    expect(r.registro.estado).toBe('sin_asignar')
  })

  it('registra la reasignación', () => {
    const r = sincronizarChat(asignada({ proveedorId: 'p-marta' }), { estado: 'abierto', proveedorId: 'p-rosa' }, AHORA, FIXO_CONFIG)
    expect(r.eventos).toEqual([
      expect.objectContaining({ accion: 'chat_reasignado', antes: { proveedorId: 'p-rosa' }, despues: { proveedorId: 'p-marta' } }),
    ])
  })

  it('registra «se cerró» con la hora del cierre', () => {
    const tarde = sumarHoras(SALIDA, 30)
    const r = sincronizarChat(finalizada(), { estado: 'abierto', proveedorId: 'p-rosa' }, tarde, FIXO_CONFIG)
    expect(r.eventos).toEqual([
      expect.objectContaining({ accion: 'chat_cerrado', en: sumarHoras(SALIDA, 24), despues: { chat: 'cerrado', motivo: 'plazo' } }),
    ])
    expect(sincronizarChat(finalizada(), r.registro, tarde, FIXO_CONFIG).eventos).toEqual([])
  })

  it('si nadie lo vio abierto, registra las dos cosas', () => {
    const r = sincronizarChat(finalizada(), undefined, sumarHoras(SALIDA, 30), FIXO_CONFIG)
    expect(r.eventos.map((e) => e.accion)).toEqual(['chat_abierto', 'chat_cerrado'])
  })

  it('cancelada antes de asignar: ningún evento', () => {
    const r = sincronizarChat({ ...base(), estado: 'cancelada' }, undefined, AHORA, FIXO_CONFIG)
    expect(r.eventos).toEqual([])
  })

  it('los eventos nunca llevan mensajes', () => {
    const r = sincronizarChat(finalizada(), undefined, sumarHoras(SALIDA, 30), FIXO_CONFIG)
    expect(JSON.stringify(r.eventos)).not.toMatch(/texto|mensaje/i)
  })
})

describe('retención de mensajes', () => {
  it('se borran pasados los días configurados desde el cierre', () => {
    const cierre = sumarHoras(SALIDA, 24)
    const s = finalizada()
    expect(mensajesVencidos(s, sumarHoras(cierre, 89 * 24), FIXO_CONFIG)).toBe(false)
    expect(mensajesVencidos(s, sumarHoras(cierre, 90 * 24 + 1), FIXO_CONFIG)).toBe(true)
  })

  it('no mientras el chat siga abierto o haya un reclamo sin resolver', () => {
    expect(mensajesVencidos(asignada(), sumarHoras(AHORA, 24 * 365), FIXO_CONFIG)).toBe(false)
    const s = finalizada({
      estado: 'en_disputa',
      disputa: { abiertaPor: cliente, en: SALIDA, motivo: 'dano', detalle: 'x', resolucion: null },
    })
    const config: FixoConfig = { ...FIXO_CONFIG, chat: { ...FIXO_CONFIG.chat, abiertoDuranteReclamo: false } }
    expect(mensajesVencidos(s, sumarHoras(SALIDA, 24 * 365), config)).toBe(false)
  })
})
