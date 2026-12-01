import { hogarDePrueba } from '@fixer/data/contrato'
import { METODOS_NO_IMPLEMENTADOS } from '@fixer/data'
import type { Actor, TipoCuenta } from '@fixer/domain'
import { sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apiDePrueba, URL_API, type ApiDePrueba } from './api-de-prueba'

const CODIGO = '123456'
let ahora = '2026-11-28T15:00:00.000Z'
let api: ApiDePrueba

beforeEach(async () => {
  ahora = '2026-11-28T15:00:00.000Z'
  api = await apiDePrueba({ reloj: () => ahora, codigo: CODIGO })
})
afterEach(async () => {
  await api.cerrar()
})

/** El actor que se manda en los argumentos no cuenta: la API usa el de la cookie. */
const FALSO_ADMIN: Actor = { tipo: 'admin', id: 'u-andrea', nombre: 'Andrea Ramírez' }

async function entrar(tipo: TipoCuenta, telefono: string) {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo, telefono })
  const v = await n.repo.verificarCodigo({ tipo, telefono, codigo: CODIGO })
  if (!v.ok || v.valor.resultado !== 'sesion') throw new Error('no entró')
  return n
}

async function cliente(telefono: string, nombre: string) {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo: 'cliente', telefono })
  const v = await n.repo.verificarCodigo({ tipo: 'cliente', telefono, codigo: CODIGO })
  if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
  const alta = await n.repo.crearCuentaCliente({
    permisoAlta: v.valor.permisoAlta,
    nombre,
    primerHogar: hogarDePrueba(),
  })
  if (!alta.ok) throw new Error(alta.error.codigo)
  const [hogar] = await n.repo.listarHogares(alta.valor.cliente.id)
  const actor: Actor = { tipo: 'cliente', id: alta.valor.cliente.id, nombre }
  return { ...n, actor, hogar: hogar! }
}

async function conSolicitud() {
  const ana = await cliente('55551234', 'Ana Morales')
  const s = await ana.repo.crearSolicitud(
    {
      idempotencyKey: '0b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d',
      hogarId: ana.hogar.id,
      items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
      fecha: '2026-11-30',
      turno: 'manana',
      metodoPago: 'transferencia',
      aceptaPrivacidad: true,
    },
    ana.actor,
  )
  if (!s.ok) throw new Error(s.error.codigo)
  return { ana, solicitud: s.valor }
}

describe('permisos por actor', () => {
  it('sin sesión: 401 SIN_SESION en lo que necesita cuenta; el catálogo es público', async () => {
    const res = await api.app.request(`${URL_API}/v1/solicitudes`)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      ok: false,
      error: { codigo: 'SIN_SESION', mensaje: expect.any(String) },
    })
    const anonimo = api.navegador().repo
    expect(await anonimo.listarSolicitudes()).toEqual([])
    const r = await anonimo.ejecutar('x', { tipo: 'cancelar', motivo: 'No puedo' }, FALSO_ADMIN)
    expect(!r.ok && r.error.codigo).toBe('SIN_SESION')
    expect((await anonimo.listarServicios()).length).toBeGreaterThan(0)
  })

  it('el actor del cuerpo no cuenta: un cliente no actúa como admin', async () => {
    const { ana, solicitud } = await conSolicitud()
    const r = await ana.repo.ejecutar(
      solicitud.id,
      { tipo: 'cotizar', montoCentavos: 1, detalle: 'Regalado' },
      FALSO_ADMIN,
    )
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
    const g = await ana.repo.guardarUsuario(
      { id: 'u-yo', nombre: 'Yo Mismo', telefono: '55559999', rol: 'admin', activo: true },
      FALSO_ADMIN,
    )
    expect(!g.ok && g.error.codigo).toBe('SIN_PERMISO')
    expect(await ana.repo.listarSolicitudes()).toEqual([])
    expect(await ana.repo.bitacora()).toEqual([])
    expect(await ana.repo.buscarClientes('')).toEqual([])
    expect(await ana.repo.listarUsuarios()).toEqual([])
  })

  it('otro cliente no ve ni toca la solicitud, la casa ni los datos de Ana', async () => {
    const { ana, solicitud } = await conSolicitud()
    const beto = await cliente('55554321', 'Beto Pérez')
    expect(await beto.repo.obtenerSolicitud(solicitud.id)).toBeNull()
    expect(await beto.repo.listarSolicitudesDeCliente(ana.actor.id)).toEqual([])
    expect(await beto.repo.obtenerCliente(ana.actor.id)).toBeNull()
    expect(await beto.repo.listarHogares(ana.actor.id)).toEqual([])
    expect(
      await beto.repo.obtenerHogarPara(ana.hogar.id, null, { tipo: 'cliente', id: beto.actor.id }),
    ).toBeNull()
    expect(await beto.repo.verificacionHogar(ana.hogar.id)).toBeNull()
    const cancelar = await beto.repo.ejecutar(
      solicitud.id,
      { tipo: 'cancelar', motivo: 'No la quiero' },
      ana.actor,
    )
    expect(!cancelar.ok && cancelar.error.codigo).toBe('NO_ENCONTRADA')
    const archivar = await beto.repo.archivarHogar(ana.hogar.id, ana.actor)
    expect(!archivar.ok && archivar.error.codigo).toBe('SIN_PERMISO')
    const pedir = await beto.repo.crearSolicitud(
      {
        idempotencyKey: '0b9d2a52-3c1e-4f0a-8d7b-6e5f4a3b2c1d',
        hogarId: ana.hogar.id,
        items: [{ servicioId: 'limpieza-basica', cantidad: 1 }],
        fecha: '2026-11-30',
        turno: 'manana',
        metodoPago: 'transferencia',
        aceptaPrivacidad: true,
      },
      beto.actor,
    )
    // Misma clave de idempotencia que Ana, pero en una casa ajena: ni la crea ni devuelve la de Ana.
    expect(!pedir.ok && pedir.error.codigo).toBe('NO_ENCONTRADA')
  })

  it('el personal solo ve servicios asignados a su nombre', async () => {
    const { solicitud } = await conSolicitud()
    const rosa = await entrar('proveedor', '55550101')
    expect(await rosa.repo.obtenerSolicitud(solicitud.id)).toBeNull()
    expect(
      await rosa.repo.listarServiciosDeProveedor('p-marta', {
        desde: '2026-01-01',
        hasta: '2026-12-31',
      }),
    ).toEqual([])
    expect(
      await rosa.repo.obtenerHogarPara(solicitud.hogarId, solicitud.id, {
        tipo: 'proveedor',
        id: 'p-rosa',
      }),
    ).toBeNull()
    expect(await rosa.repo.listarSolicitudes()).toEqual([])
  })

  it('el teléfono del personal solo lo ve el equipo', async () => {
    await conSolicitud()
    const anonimo = api.navegador().repo
    const publico = await anonimo.listarProveedores()
    expect(publico.every((p) => p.telefono === '')).toBe(true)
    const lucia = await entrar('equipo', '55550202')
    expect((await lucia.repo.listarProveedores()).find((p) => p.id === 'p-rosa')?.telefono).toBe(
      '55550101',
    )
  })

  it('el enlace de seguimiento no lleva ubicaciones ni fotos', async () => {
    const { solicitud } = await conSolicitud()
    // Simula una llegada con ubicación y foto guardada.
    await api.deps.conexion.db.execute(sql`
      update solicitudes set datos = jsonb_set(datos, '{verificacion,llegada}',
        '{"en":"x","recibidaEn":"x","ubicacion":{"lat":14.6331,"lng":-90.6062,"precisionM":5,"distanciaM":3},"fotoFachada":{"id":"f","momento":"fachada","tomadaEn":"x","tipoMime":"image/jpeg","miniatura":"data:image/jpeg;base64,AAAA"},"codigo":"correcto","confianza":"alta"}'::jsonb)
      where id = ${solicitud.id}`)
    const anonimo = api.navegador().repo
    const visto = await anonimo.obtenerPorToken(solicitud.token)
    expect(visto?.id).toBe(solicitud.id)
    expect(JSON.stringify(visto)).not.toContain('14.6331')
    expect(JSON.stringify(visto)).not.toContain('base64')
    expect(await anonimo.obtenerPorToken('token-que-no-existe')).toBeNull()
  })

  it('el equipo que abre las casas de un cliente deja rastro en la bitácora', async () => {
    const { ana } = await conSolicitud()
    const lucia = await entrar('equipo', '55550202')
    const casas = await lucia.repo.listarHogares(ana.actor.id)
    expect(casas[0]?.privado.direccion).toBe('5a avenida 10-20, Las Charcas')
    const [ev] = await lucia.repo.bitacora({ entidadId: ana.hogar.id })
    expect(ev?.accion).toBe('vio_direccion')
    expect(ev?.actor).toEqual({ tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' })
  })

  it('nadie pide «vencer_ventana» desde afuera', async () => {
    const { solicitud } = await conSolicitud()
    const lucia = await entrar('equipo', '55550202')
    const r = await lucia.repo.ejecutar(solicitud.id, { tipo: 'vencer_ventana' }, FALSO_ADMIN)
    expect(!r.ok && r.error.codigo).toBe('SIN_PERMISO')
  })
})

describe('bitácora inmutable', () => {
  it('la base rechaza editar, borrar o vaciar eventos', async () => {
    await conSolicitud()
    const db = api.deps.conexion.db
    const antes = await db.execute(sql`select count(*)::int as n from bitacora`)
    for (const orden of [
      sql`update bitacora set accion = 'otra'`,
      sql`delete from bitacora`,
      sql`truncate bitacora`,
    ]) {
      const error = await db.execute(orden).then(
        () => null,
        (e: Error & { cause?: Error }) => e.cause?.message ?? e.message,
      )
      expect(error).toMatch(/solo de agregar/)
    }
    expect(await db.execute(sql`select count(*)::int as n from bitacora`)).toEqual(antes)
  })
})

describe('nada sensible donde no corresponde', () => {
  it('el registro solo tiene método, ruta sin parámetros, estado y duración', async () => {
    const { ana, solicitud } = await conSolicitud()
    await ana.repo.obtenerSolicitud(solicitud.id)
    await api.navegador().repo.obtenerPorToken(solicitud.token)
    await api.app.request(`${URL_API}/v1/no-existe/${solicitud.token}`)
    const todo = api.registro.join('\n')
    for (const sensible of [
      '55551234',
      'Ana',
      CODIGO,
      solicitud.id,
      solicitud.token,
      ana.cookies.get('fixer_sesion')!,
      'avenida',
    ]) {
      expect(todo).not.toContain(sensible)
    }
    const lineas = api.registro.map((l) => JSON.parse(l) as Record<string, unknown>)
    for (const l of lineas)
      expect(Object.keys(l).sort()).toEqual(['estado', 'metodo', 'ms', 'ruta'])
    expect(lineas.map((l) => l.ruta)).toContain('/v1/solicitudes/:id')
    expect(lineas.map((l) => l.ruta)).toContain('/v1/seguimiento/:token')
  })

  it('un error interno responde ERROR_SERVIDOR sin detalles', async () => {
    const { ana } = await conSolicitud()
    await api.deps.conexion.cerrar()
    const res = await ana.fetch(`${URL_API}/v1/clientes/${ana.actor.id}`)
    expect(res.status).toBe(500)
    const cuerpo = (await res.json()) as { error: { codigo: string; mensaje: string } }
    expect(cuerpo.error.codigo).toBe('ERROR_SERVIDOR')
    expect(JSON.stringify(cuerpo)).not.toMatch(/pglite|postgres|stack|at /i)
    api = await apiDePrueba() // para que afterEach cierre algo abierto
  })
})

describe('HttpRepository: lo que falta responde NO_IMPLEMENTADO', () => {
  it('cada método pendiente lo dice claro', async () => {
    const repo = api.navegador().repo as unknown as Record<
      string,
      (...a: unknown[]) => Promise<unknown>
    >
    for (const m of METODOS_NO_IMPLEMENTADOS) {
      const r = await repo[m]!('x', 'y', FALSO_ADMIN).then(
        (v) => v,
        (e: { error?: { codigo: string } }) => ({ ok: false, error: e.error }),
      )
      expect((r as { ok: boolean; error: { codigo: string } }).error.codigo, m).toBe(
        'NO_IMPLEMENTADO',
      )
    }
  })
})
