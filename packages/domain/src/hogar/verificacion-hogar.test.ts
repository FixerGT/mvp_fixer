import { describe, expect, it } from 'vitest'
import { desplazar } from '../mapa/coordenadas'
import type { Actor } from '../solicitud/tipos'
import { vistaHogar } from './privacidad'
import type { Hogar } from './tipos'
import {
  hogarVerificado,
  verificacionTrasEditar,
  verificarHogar,
  verificarHogarSchema,
} from './verificacion-hogar'

const AHORA = '2026-11-28T15:00:00.000Z'
const agente: Actor = { tipo: 'agente', id: 'a1', nombre: 'Lucía' }
const cliente: Actor = { tipo: 'cliente', id: 'c1', nombre: 'Ana' }

function casa(over: Partial<Hogar> = {}): Hogar {
  return {
    id: 'h1',
    clienteId: 'c1',
    alias: 'Casa',
    tipo: 'casa',
    habitaciones: 2,
    banos: 1,
    niveles: 1,
    mascotas: false,
    ubicacion: { municipioId: 'mixco', zona: 7 },
    privado: {
      direccion: '5a avenida 3-20',
      referencias: 'Portón negro',
      acceso: { tipo: 'directo', instrucciones: '' },
      coordenadas: null,
      personasDeConfianza: [],
    },
    archivada: false,
    creadaEn: AHORA,
    actualizadaEn: AHORA,
    ...over,
  }
}

function verificada(): Hogar {
  const r = verificarHogar(casa(), { metodo: 'llamada', nota: 'Confirmó el portón' }, { actor: agente, ahora: AHORA })
  if (!r.ok) throw new Error(r.error.mensaje)
  return r.valor.hogar
}

describe('verificarHogar', () => {
  it('guarda método, nota, quién y cuándo, y deja evento', () => {
    const r = verificarHogar(casa(), { metodo: 'foto_whatsapp', nota: '' }, { actor: agente, ahora: AHORA })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.hogar.verificacion).toEqual({ metodo: 'foto_whatsapp', nota: '', por: agente, en: AHORA })
    expect(hogarVerificado(r.valor.hogar)).toBe(true)
    expect(r.valor.evento).toMatchObject({ accion: 'verificar_hogar', entidad: 'hogar', entidadId: 'h1' })
    // El evento no lleva la dirección.
    expect(JSON.stringify(r.valor.evento)).not.toContain('5a avenida')
  })

  it('solo el equipo, una sola vez y nunca una casa archivada', () => {
    const porCliente = verificarHogar(casa(), { metodo: 'llamada', nota: '' }, { actor: cliente, ahora: AHORA })
    expect(!porCliente.ok && porCliente.error.codigo).toBe('SIN_PERMISO')
    const otraVez = verificarHogar(verificada(), { metodo: 'llamada', nota: '' }, { actor: agente, ahora: AHORA })
    expect(!otraVez.ok && otraVez.error.codigo).toBe('ESTADO_INVALIDO')
    const archivada = verificarHogar(casa({ archivada: true }), { metodo: 'llamada', nota: '' }, { actor: agente, ahora: AHORA })
    expect(!archivada.ok && archivada.error.codigo).toBe('ESTADO_INVALIDO')
  })

  it('exige un método válido', () => {
    expect(verificarHogarSchema.safeParse({ metodo: 'adivinanza' }).success).toBe(false)
    expect(verificarHogarSchema.parse({ metodo: 'servicio_anterior' })).toEqual({ metodo: 'servicio_anterior', nota: '' })
  })
})

describe('verificacionTrasEditar', () => {
  const v = verificada()

  it('se conserva si el lugar no cambia', () => {
    const nuevo = casa({ alias: 'Casa de mamá', habitaciones: 4 })
    expect(verificacionTrasEditar(v, nuevo)).toEqual(v.verificacion)
    // Espacios y mayúsculas no cuentan como cambio de dirección.
    const mismo = casa({ privado: { ...casa().privado, direccion: '  5A Avenida   3-20 ' } })
    expect(verificacionTrasEditar(v, mismo)).toEqual(v.verificacion)
  })

  it('se pierde si cambia el municipio, la zona o la dirección', () => {
    expect(verificacionTrasEditar(v, casa({ ubicacion: { municipioId: 'guatemala', zona: 7 } }))).toBeNull()
    expect(verificacionTrasEditar(v, casa({ ubicacion: { municipioId: 'mixco', zona: 8 } }))).toBeNull()
    expect(
      verificacionTrasEditar(v, casa({ privado: { ...casa().privado, direccion: '6a avenida 1-10' } })),
    ).toBeNull()
  })

  it('una casa nueva nace sin verificar', () => {
    expect(verificacionTrasEditar(null, casa())).toBeNull()
  })
})

describe('quién ve la verificación', () => {
  it('el dueño y el equipo la ven; el personal no', () => {
    const v = verificada()
    expect(vistaHogar(v, null, { tipo: 'cliente', id: 'c1' }, AHORA).verificacion).toEqual(v.verificacion)
    expect(vistaHogar(v, null, { tipo: 'agente', id: 'a1' }, AHORA).verificacion).toEqual(v.verificacion)
    expect(vistaHogar(v, null, { tipo: 'proveedor', id: 'p1' }, AHORA).verificacion).toBeUndefined()
  })
})

describe('pin del mapa y verificación de la casa', () => {
  const PIN = { lat: 14.63, lng: -90.6 }
  const conPin = (pin: { lat: number; lng: number } | null): Hogar => ({
    ...verificada(),
    privado: { ...casa().privado, coordenadas: pin },
  })

  it('mover el pin más de 100 m cuenta como cambiar el lugar: se pierde la verificación', () => {
    const previo = conPin(PIN)
    expect(verificacionTrasEditar(previo, conPin(desplazar(PIN, 150, 0)))).toBeNull()
  })

  it('ajustar el pin unos metros no la pierde', () => {
    const previo = conPin(PIN)
    expect(verificacionTrasEditar(previo, conPin(desplazar(PIN, 40, 30)))).toEqual(previo.verificacion)
  })

  it('poner el pin por primera vez o quitarlo no cambia el lugar', () => {
    expect(verificacionTrasEditar(conPin(null), conPin(PIN))).not.toBeNull()
    expect(verificacionTrasEditar(conPin(PIN), conPin(null))).not.toBeNull()
  })

  it('el umbral se puede cambiar', () => {
    expect(verificacionTrasEditar(conPin(PIN), conPin(desplazar(PIN, 40, 0)), 30)).toBeNull()
  })
})
