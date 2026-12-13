import { aprobarLosSietePuntos } from './verificar-prueba'
import { describe, expect, it } from 'vitest'
import { MockRepository } from './mock-repository'
import { almacenEnMemoria, crearSemilla } from '../index'
import type { Actor } from '@fixer/domain'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Usamos un reloj fijo para que la semillaFecha sea siempre la misma
const AHORA_FIJA = '2026-11-28T18:00:00.000Z'

function repositorio() {
  return new MockRepository({
    almacen: almacenEnMemoria(),
    semilla: () => crearSemilla(),
    reloj: () => AHORA_FIJA,
  })
}

const cliente: Actor = { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' }
const admin: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea' }
const agente: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía' }

async function crearEjemplo(r: ReturnType<typeof repositorio>, nombre = 'Juana Pérez', key = crypto.randomUUID()) {
  const res = await r.crearPostulacion({
    idempotencyKey: key,
    nombre,
    telefono: '55110011',
    municipioId: 'mixco',
    experiencia: 'Más de 5 años',
    disponibilidad: ['Mañana 8:00–12:00'],
    sobreTi: 'Texto de prueba.',
    aceptaPrivacidad: true,
  })
  if (!res.ok) throw new Error('no postulación')
  return res.valor
}

// ---------------------------------------------------------------------------
// crearPostulacion
// ---------------------------------------------------------------------------

describe('crearPostulacion', () => {
  it('crea una postulación válida y devuelve la referencia', async () => {
    const r = repositorio()
    const result = await r.crearPostulacion({
      idempotencyKey: '7f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      nombre: 'Juana Pérez',
      telefono: '55110011',
      municipioId: 'mixco',
      experiencia: 'Más de 5 años',
      disponibilidad: ['Mañana 8:00–12:00'],
      sobreTi: 'Texto de prueba sobre mí.',
      aceptaPrivacidad: true,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.valor.etapa).toBe('nueva')
    expect(result.valor.referencia).toMatch(/^PO-\d{6}-[A-Z]{4}$/)
    expect(result.valor.nombre).toBe('Juana Pérez')
    expect(result.valor.telefono).toBe('55110011')
  })

  it('es idempotente con la misma idempotencyKey', async () => {
    const r = repositorio()
    const primera = await r.crearPostulacion({
      idempotencyKey: '8f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      nombre: 'Ana Ramos',
      telefono: '55220022',
      municipioId: 'guatemala',
      experiencia: '1 a 3 años',
      disponibilidad: ['Tarde 13:00–17:00'],
      sobreTi: 'Primera postulación.',
      aceptaPrivacidad: true,
    })
    const segunda = await r.crearPostulacion({
      idempotencyKey: '8f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      nombre: 'Ana Ramos',
      telefono: '55220022',
      municipioId: 'guatemala',
      experiencia: '1 a 3 años',
      disponibilidad: ['Tarde 13:00–17:00'],
      sobreTi: 'Primera postulación.',
      aceptaPrivacidad: true,
    })
    expect(primera.ok).toBe(true)
    expect(segunda.ok).toBe(true)
    if (!primera.ok || !segunda.ok) return
    expect(primera.valor.id).toBe(segunda.valor.id)
    expect(primera.valor.referencia).toBe(segunda.valor.referencia)
  })

  it('rechaza datos inválidos (teléfono corto)', async () => {
    const r = repositorio()
    const result = await r.crearPostulacion({
      idempotencyKey: '9f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      nombre: 'x',
      telefono: '123',
      municipioId: 'mixco',
      experiencia: 'Más de 5 años',
      disponibilidad: ['Mañana 8:00–12:00'],
      sobreTi: 'Texto.',
      aceptaPrivacidad: true,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.codigo).toBe('DATOS_INVALIDOS')
    }
  })

  it('agrega la postulación a la bitácora', async () => {
    const r = repositorio()
    await r.crearPostulacion({
      idempotencyKey: 'af1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
      nombre: 'Lucía Cruz',
      telefono: '56330033',
      municipioId: 'villa-nueva',
      experiencia: '3 a 5 años',
      disponibilidad: ['Mañana 8:00–12:00'],
      sobreTi: 'Experiencia en limpieza.',
      aceptaPrivacidad: true,
    })
    const bitacora = await r.bitacora()
    const evento = bitacora.find((ev) => ev.entidad === 'postulacion' && ev.accion === 'crear')
    expect(evento).toBeTruthy()
  })
})

// ---------------------------------------------------------------------------
// listarPostulaciones
// ---------------------------------------------------------------------------

describe('listarPostulaciones', () => {
  it('la semilla por defecto no trae postulaciones', async () => {
    const r = repositorio()
    const lista = await r.listarPostulaciones()
    expect(lista).toHaveLength(0)
  })

  it('filtra por etapa', async () => {
    const r = repositorio()
    const lista = await r.listarPostulaciones({ etapas: ['nueva'] })
    expect(lista.every((p) => p.etapa === 'nueva')).toBe(true)
  })

  it('filtra por texto (nombre)', async () => {
    const r = repositorio()
    await crearEjemplo(r, 'Francisca López')
    const lista = await r.listarPostulaciones({ texto: 'Francisca' })
    expect(lista.every((p) => p.nombre.toLowerCase().includes('francisca'))).toBe(true)
  })

  it('devuelve la más reciente primero', async () => {
    const r = repositorio()
    const lista = await r.listarPostulaciones()
    for (let i = 1; i < lista.length; i++) {
      const prev = lista[i - 1]
      const curr = lista[i]
      expect(prev && curr && prev.creadaEn >= curr.creadaEn).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------
// moverPostulacion
// ---------------------------------------------------------------------------

describe('moverPostulacion', () => {
  it('mueve de nueva a en_revision', async () => {
    const r = repositorio()
    const p = await crearEjemplo(r)
    const result = await r.moverPostulacion(p.id, 'en_revision', agente)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.valor.etapa).toBe('en_revision')
  })

  it('bloquea movimiento a cliente', async () => {
    const r = repositorio()
    const p = await crearEjemplo(r)
    const result = await r.moverPostulacion(p.id, 'en_revision', cliente)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.codigo).toBe('SIN_PERMISO')
  })

  it('exige motivo al rechazar', async () => {
    const r = repositorio()
    const result = await r.moverPostulacion('po-01', 'rechazada', admin)
    expect(result.ok).toBe(false)
  })

  it('crea proveedor al aprobar y llena proveedorId', async () => {
    const r = repositorio()
    const p = await crearEjemplo(r, 'Petrona Xicará Tzoc')
    await r.moverPostulacion(p.id, 'en_revision', agente)
    await r.moverPostulacion(p.id, 'entrevista', agente)
    await aprobarLosSietePuntos(r, p.id, admin)
    const result = await r.moverPostulacion(p.id, 'aprobada', admin)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.valor.proveedorId).not.toBeNull()
    const proveedores = await r.listarProveedores()
    const nuevo = proveedores.find((x) => x.id === result.valor.proveedorId)
    expect(nuevo?.nombre).toBe('Petrona Xicará Tzoc')
  })

  it('mueve con nota opcional', async () => {
    const r = repositorio()
    const p = await crearEjemplo(r)
    const result = await r.moverPostulacion(p.id, 'en_revision', agente, {
      nota: 'Perfil con buenas referencias.',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.valor.notas.some((n) => n.texto === 'Perfil con buenas referencias.')).toBe(true)
  })

  it('devuelve error para postulación no encontrada', async () => {
    const r = repositorio()
    const result = await r.moverPostulacion('no-existe', 'en_revision', admin)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.codigo).toBe('NO_ENCONTRADA')
  })
})

// ---------------------------------------------------------------------------
// agregarNotaPostulacion
// ---------------------------------------------------------------------------

describe('agregarNotaPostulacion', () => {
  it('agrega nota a una postulación existente', async () => {
    const r = repositorio()
    const p = await crearEjemplo(r)
    const result = await r.agregarNotaPostulacion(p.id, 'Tiene buena actitud.', agente)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const nota = result.valor.notas.find((n) => n.texto === 'Tiene buena actitud.')
    expect(nota).toBeTruthy()
    expect(nota?.por.nombre).toBe('Lucía')
  })

  it('bloquea cliente de agregar notas', async () => {
    const r = repositorio()
    const result = await r.agregarNotaPostulacion('po-01', 'Texto.', cliente)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.codigo).toBe('SIN_PERMISO')
  })

  it('rechaza nota vacía', async () => {
    const r = repositorio()
    const result = await r.agregarNotaPostulacion('po-01', '   ', admin)
    expect(result.ok).toBe(false)
  })
})
