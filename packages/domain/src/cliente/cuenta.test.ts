import { describe, expect, it } from 'vitest'
import { SERVICIOS_INICIALES } from '../catalogo/servicios'
import type { Cliente } from '../hogar/tipos'
import { puedeGuardarHogar } from '../hogar/permisos'
import {
  crearSolicitudPorTelefono,
  esPedidaPorTelefono,
  nuevaSolicitudPorEquipoConCatalogo,
} from '../solicitud/por-telefono'
import type { Actor } from '../solicitud/tipos'
import {
  completarCuenta,
  crearClientePorEquipo,
  esNombreCompleto,
  pendientesAlEntrar,
  puedeActuarPorCliente,
} from './cuenta'

const AHORA = '2026-11-28T16:00:00.000Z'
const lucia: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const andrea: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea Ramírez' }
const rosa: Actor = { tipo: 'proveedor', id: 'p1', nombre: 'Rosa Méndez' }

function porLucia(input: { nombre: string; telefono: string }, clientes: Cliente[] = []) {
  return crearClientePorEquipo(input, { actor: lucia, ahora: AHORA, id: 'c-nuevo', clientes })
}

function abiertaPorEquipo(nombre = 'Carmen'): Cliente {
  const r = porLucia({ nombre, telefono: '5555 9876' })
  if (!r.ok) throw new Error(r.error.mensaje)
  return r.valor.cliente
}

describe('cuenta abierta por el equipo', () => {
  it('agentes y admin pueden; cliente, proveedor y sistema no', () => {
    expect(puedeActuarPorCliente(lucia)).toBe(true)
    expect(puedeActuarPorCliente(andrea)).toBe(true)
    expect(puedeActuarPorCliente({ tipo: 'cliente' })).toBe(false)
    expect(puedeActuarPorCliente(rosa)).toBe(false)
    expect(puedeActuarPorCliente({ tipo: 'sistema' })).toBe(false)
    const r = crearClientePorEquipo(
      { nombre: 'Carmen López', telefono: '55559876' },
      { actor: rosa, ahora: AHORA, id: 'x', clientes: [] },
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.codigo).toBe('SIN_PERMISO')
  })

  it('guarda nombre y teléfono normalizado, con la privacidad pendiente y quién la abrió', () => {
    const r = porLucia({ nombre: '  Carmen López ', telefono: '+502 5555-9876' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.cliente).toMatchObject({
      id: 'c-nuevo',
      nombre: 'Carmen López',
      telefono: '55559876',
      privacidadAceptadaEn: null,
      altaPorEquipo: { canal: 'telefono', por: lucia, en: AHORA },
    })
  })

  it('deja en la bitácora que la abrió el equipo por llamada, sin el teléfono', () => {
    const r = porLucia({ nombre: 'Carmen López', telefono: '55559876' })
    if (!r.ok) throw new Error()
    expect(r.valor.evento).toMatchObject({
      actor: lucia,
      accion: 'crear_por_llamada',
      entidad: 'cliente',
      entidadId: 'c-nuevo',
      antes: null,
      despues: { nombre: 'Carmen López', origen: 'llamada' },
    })
    expect(JSON.stringify(r.valor.evento)).not.toContain('55559876')
  })

  it('valida nombre y teléfono', () => {
    const r = porLucia({ nombre: 'C', telefono: '123' })
    expect(r.ok).toBe(false)
    if (r.ok || r.error.codigo !== 'DATOS_INVALIDOS') throw new Error()
    expect(Object.keys(r.error.campos).sort()).toEqual(['nombre', 'telefono'])
  })

  it('no duplica un teléfono que ya tiene cuenta', () => {
    const existente: Cliente = { id: 'c1', nombre: 'Ana', telefono: '55559876', correo: null }
    const r = porLucia({ nombre: 'Otra persona', telefono: '5555 9876' }, [existente])
    expect(r.ok).toBe(false)
    if (r.ok || r.error.codigo !== 'DATOS_INVALIDOS') throw new Error()
    expect(r.error.campos.telefono).toMatch(/ya tiene cuenta/)
  })
})

describe('privacidad pendiente al entrar', () => {
  it('nombre completo: nombre y apellido', () => {
    expect(esNombreCompleto('Carmen López')).toBe(true)
    expect(esNombreCompleto('Carmen')).toBe(false)
    expect(esNombreCompleto('Carmen L')).toBe(false)
  })

  it('solo las cuentas abiertas por el equipo tienen algo pendiente', () => {
    expect(pendientesAlEntrar({ nombre: 'Ana', privacidadAceptadaEn: undefined })).toEqual([])
    expect(pendientesAlEntrar({ nombre: 'Ana', privacidadAceptadaEn: AHORA })).toEqual([])
    expect(pendientesAlEntrar(abiertaPorEquipo('Carmen López'))).toEqual(['privacidad'])
    expect(pendientesAlEntrar(abiertaPorEquipo('Carmen'))).toEqual(['nombre', 'privacidad'])
  })

  it('el cliente acepta y completa su nombre; después no se vuelve a pedir', () => {
    const c = abiertaPorEquipo('Carmen')
    const yo: Actor = { tipo: 'cliente', id: c.id, nombre: c.nombre }
    const r = completarCuenta(c, { nombre: 'Carmen López', aceptaPrivacidad: true }, { actor: yo, ahora: AHORA })
    if (!r.ok) throw new Error(r.error.mensaje)
    expect(r.valor.cliente).toMatchObject({ nombre: 'Carmen López', privacidadAceptadaEn: AHORA })
    expect(pendientesAlEntrar(r.valor.cliente)).toEqual([])
    expect(r.valor.evento).toMatchObject({
      accion: 'aceptar_privacidad',
      entidad: 'cliente',
      actor: { tipo: 'cliente', id: c.id },
      antes: { privacidad: 'pendiente', nombre: 'Carmen' },
      despues: { privacidad: 'aceptada', nombre: 'Carmen López' },
    })
    const otra = completarCuenta(r.valor.cliente, { nombre: 'Otro Nombre', aceptaPrivacidad: true }, { actor: yo, ahora: AHORA })
    expect(otra).toEqual({ ok: true, valor: { cliente: r.valor.cliente, evento: null } })
  })

  it('el equipo no acepta la privacidad por el cliente, ni otro cliente', () => {
    const c = abiertaPorEquipo('Carmen López')
    const input = { nombre: 'Carmen López', aceptaPrivacidad: true as const }
    for (const actor of [lucia, andrea, { tipo: 'cliente' as const, id: 'otro', nombre: 'Otro' }]) {
      const r = completarCuenta(c, input, { actor, ahora: AHORA })
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error.codigo).toBe('SIN_PERMISO')
    }
  })

  it('sin aceptar o sin apellido no se completa', () => {
    const c = abiertaPorEquipo('Carmen')
    const yo: Actor = { tipo: 'cliente', id: c.id, nombre: c.nombre }
    const r = completarCuenta(
      c,
      { nombre: 'Carmen', aceptaPrivacidad: false as unknown as true },
      { actor: yo, ahora: AHORA },
    )
    if (r.ok || r.error.codigo !== 'DATOS_INVALIDOS') throw new Error()
    expect(Object.keys(r.error.campos).sort()).toEqual(['aceptaPrivacidad', 'nombre'])
  })
})

describe('solicitud pedida por teléfono', () => {
  const datos = {
    idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
    clienteId: 'c-nuevo',
    hogarId: 'h1',
    items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
    fecha: '2026-11-30',
    turno: 'manana' as const,
    metodoPago: 'efectivo' as const,
  }
  const snapshot = {
    tipo: 'casa' as const,
    habitaciones: 2,
    banos: 1,
    niveles: 1,
    mascotas: false,
    municipioId: 'guatemala' as const,
    zona: 10,
  }
  const ids = { id: 's1', codigo: 'FX-0001', token: 'tok' }

  it('usa el mismo catálogo y las mismas reglas de servicios que el cliente', () => {
    expect(nuevaSolicitudPorEquipoConCatalogo(datos, SERVICIOS_INICIALES).ok).toBe(true)
    const sinBase = nuevaSolicitudPorEquipoConCatalogo({ ...datos, items: [] }, SERVICIOS_INICIALES)
    expect(sinBase.ok).toBe(false)
    const sinCliente = nuevaSolicitudPorEquipoConCatalogo({ ...datos, clienteId: '' }, SERVICIOS_INICIALES)
    expect(sinCliente.ok).toBe(false)
  })

  it('queda a nombre del cliente, pedida por teléfono, con el equipo en la bitácora y sin aceptación', () => {
    const r = crearSolicitudPorTelefono(datos, ids, { actor: lucia, ahora: AHORA, hogarSnapshot: snapshot })
    if (!r.ok) throw new Error()
    const { solicitud, evento } = r.valor
    expect(solicitud).toMatchObject({
      clienteId: 'c-nuevo',
      estado: 'solicitada',
      origen: 'telefono',
      privacidadAceptadaEn: null,
    })
    expect(esPedidaPorTelefono(solicitud)).toBe(true)
    expect(solicitud.historial[0]?.por).toEqual(lucia)
    expect(evento).toMatchObject({ actor: lucia, accion: 'crear', entidad: 'solicitud' })
    expect(evento.despues).toMatchObject({ origen: 'telefono' })
  })

  it('el cliente, el personal o el sistema no piden por teléfono', () => {
    for (const actor of [rosa, { tipo: 'cliente' as const, id: 'c-nuevo', nombre: 'Carmen' }]) {
      const r = crearSolicitudPorTelefono(datos, ids, { actor, ahora: AHORA, hogarSnapshot: snapshot })
      expect(r.ok).toBe(false)
    }
  })
})

describe('casas que agrega el equipo', () => {
  const casa = { clienteId: 'c1', privado: { coordenadas: null } } as Parameters<typeof puedeGuardarHogar>[1]
  const conUbicacion = { clienteId: 'c1', privado: { coordenadas: { lat: 14.6, lng: -90.5 } } } as Parameters<
    typeof puedeGuardarHogar
  >[1]

  it('un agente agrega casas nuevas, pero no edita las guardadas', () => {
    expect(puedeGuardarHogar(lucia, casa, null).ok).toBe(true)
    expect(puedeGuardarHogar(lucia, casa, { clienteId: 'c1' }).ok).toBe(false)
    expect(puedeGuardarHogar(andrea, casa, { clienteId: 'c1' }).ok).toBe(true)
  })

  it('el equipo no fija la ubicación de una casa nueva', () => {
    expect(puedeGuardarHogar(lucia, conUbicacion, null).ok).toBe(false)
    expect(puedeGuardarHogar(andrea, conUbicacion, null).ok).toBe(false)
  })

  it('el cliente solo guarda sus casas; el personal no guarda casas', () => {
    expect(puedeGuardarHogar({ tipo: 'cliente', id: 'c1' }, conUbicacion, null).ok).toBe(true)
    expect(puedeGuardarHogar({ tipo: 'cliente', id: 'c2' }, casa, null).ok).toBe(false)
    expect(puedeGuardarHogar({ tipo: 'cliente', id: 'c1' }, casa, { clienteId: 'c2' }).ok).toBe(false)
    expect(puedeGuardarHogar(rosa, casa, null).ok).toBe(false)
  })
})
