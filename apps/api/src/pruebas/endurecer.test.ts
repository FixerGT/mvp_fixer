import { hogarDePrueba } from '@fixer/data/contrato'
import { afterEach, describe, expect, it } from 'vitest'
import { leerConfig } from '../config'
import { apiDePrueba, ORIGEN_WEB, URL_API, type ApiDePrueba } from './api-de-prueba'

const CODIGO = '123456'
const AHORA = '2026-11-28T15:00:00.000Z'
let api: ApiDePrueba

afterEach(async () => {
  // Cada prueba abre su propia API; se cierra una sola vez.
  const abierta = api as ApiDePrueba | undefined
  api = undefined as unknown as ApiDePrueba
  await abierta?.cerrar()
})

async function clienteNuevo(telefono = '55551234') {
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo: 'cliente', telefono })
  const v = await n.repo.verificarCodigo({ tipo: 'cliente', telefono, codigo: CODIGO })
  if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
  const alta = await n.repo.crearCuentaCliente({
    permisoAlta: v.valor.permisoAlta,
    nombre: 'Ana Morales',
    primerHogar: hogarDePrueba(),
  })
  if (!alta.ok) throw new Error(alta.error.codigo)
  return { ...n, id: alta.valor.cliente.id }
}

/** Lee del flujo SSE hasta encontrar `event: <nombre>` (o falla a los 2 s). */
async function esperarEvento(lector: ReadableStreamDefaultReader<Uint8Array>, nombre: string) {
  const dec = new TextDecoder()
  let texto = ''
  const limite = Date.now() + 2000
  while (Date.now() < limite) {
    const { value, done } = await lector.read()
    if (done) break
    texto += dec.decode(value)
    if (texto.includes(`event: ${nombre}`)) return texto
  }
  throw new Error(`sin evento ${nombre}: ${texto}`)
}

describe('eventos en vivo (SSE)', () => {
  it('sin sesión no hay conexión; con sesión llegan solo los cambios propios', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    expect((await api.app.request(`${URL_API}/v1/eventos`)).status).toBe(401)

    const ana = await clienteNuevo()
    const res = await ana.fetch(`${URL_API}/v1/eventos`)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toMatch(/text\/event-stream/)
    const lector = res.body!.getReader()
    expect(await esperarEvento(lector, 'listo')).toContain('retry: 5000')

    // Un cambio de otro cliente no llega; uno suyo, sí (sin datos: solo el tipo).
    api.deps.difusor.publicar({ tipo: 'solicitud', clienteId: 'otro-cliente' })
    api.deps.difusor.publicar({ tipo: 'chat', clienteId: ana.id })
    const recibido = await esperarEvento(lector, 'cambio')
    expect(recibido).toContain('data: {"tipo":"chat"}')
    expect(recibido).not.toContain('"solicitud"')
    await lector.cancel()
  })
})

describe('límite por IP', () => {
  it('después del máximo por hora responde 429, sin importar el teléfono', async () => {
    api = await apiDePrueba({
      reloj: () => AHORA,
      codigo: CODIGO,
      config: { confiarProxy: true, limiteIp: { accesoPorHora: 2, publicoPorHora: 1 } },
    })
    const pedir = (ip: string, telefono: string) =>
      api.app.request(`${URL_API}/v1/acceso/codigo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `10.0.0.1, ${ip}` },
        body: JSON.stringify({ tipo: 'cliente', telefono }),
      })
    expect((await pedir('203.0.113.7', '55551111')).status).toBe(200)
    expect((await pedir('203.0.113.7', '55552222')).status).toBe(200)
    const tercero = await pedir('203.0.113.7', '55553333')
    expect(tercero.status).toBe(429)
    expect(((await tercero.json()) as { error: { codigo: string } }).error.codigo).toBe(
      'DEMASIADAS_PETICIONES',
    )
    expect((await pedir('198.51.100.4', '55553333')).status).toBe(200)
    // La IP no queda guardada en claro.
    const filas = await api.deps.conexion.db.query.limites.findMany()
    expect(JSON.stringify(filas)).not.toContain('203.0.113.7')
  })
})

describe('reloj de pruebas y rutas de pruebas', () => {
  const pedirCodigo = (a: ApiDePrueba, hora?: string) =>
    a.app.request(`${URL_API}/v1/acceso/codigo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: ORIGEN_WEB,
        ...(hora ? { 'X-Fixer-Reloj': hora } : {}),
      },
      body: JSON.stringify({ tipo: 'cliente', telefono: '55551234' }),
    })

  it('sin modo de pruebas, la cabecera de hora se ignora y no hay rutas de pruebas', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const r = (await (await pedirCodigo(api, '2030-01-01T00:00:00.000Z')).json()) as {
      valor: { expiraEn: string }
    }
    expect(r.valor.expiraEn).toBe('2026-11-28T15:10:00.000Z')
    const reiniciar = await api.app.request(`${URL_API}/v1/pruebas/reiniciar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(reiniciar.status).toBe(404)
  })

  it('en modo de pruebas usa la hora de la petición y puede volver a la semilla', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO, config: { modoPruebas: true } })
    const r = (await (await pedirCodigo(api, '2026-12-01T10:00:00.000Z')).json()) as {
      valor: { expiraEn: string }
    }
    expect(r.valor.expiraEn).toBe('2026-12-01T10:10:00.000Z')
    await clienteNuevo('55559999')
    const antes = (await (await api.app.request(`${URL_API}/v1/pruebas/estado`)).json()) as {
      valor: { bitacora: unknown[] }
    }
    expect(antes.valor.bitacora.length).toBeGreaterThan(0)
    const reiniciar = await api.app.request(`${URL_API}/v1/pruebas/reiniciar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    expect(reiniciar.status).toBe(200)
    const despues = (await (await api.app.request(`${URL_API}/v1/pruebas/estado`)).json()) as {
      valor: { bitacora: unknown[]; solicitudes: unknown[] }
    }
    expect(despues.valor).toMatchObject({ bitacora: [], solicitudes: [] })
    expect((await api.navegador().repo.listarServicios()).length).toBeGreaterThan(0)
  })

  it('el modo de pruebas no se puede encender fuera de desarrollo', () => {
    expect(() =>
      leerConfig({
        FIXER_ENTORNO: 'produccion',
        FIXER_PEPPER: 'x'.repeat(40),
        FIXER_ORIGENES: 'https://fixer.gt',
        FIXER_MODO_PRUEBAS: '1',
      }),
    ).toThrow(/solo se permite/)
  })
})

describe('salud y avisos', () => {
  it('la salud revisa la base de datos', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const bien = await api.app.request(`${URL_API}/v1/salud`)
    expect(bien.status).toBe(200)
    expect(await bien.json()).toEqual({
      ok: true,
      valor: { estado: 'ok', base: 'pglite', archivos: 'memoria' },
    })
    await api.deps.conexion.cerrar()
    expect((await api.app.request(`${URL_API}/v1/salud`)).status).toBe(503)
    api = await apiDePrueba()
  })

  it('la bandeja de avisos es solo del equipo', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const ana = await clienteNuevo()
    expect(await ana.repo.listarBandejaAvisos()).toEqual([])
    const lucia = api.navegador()
    await lucia.repo.solicitarCodigo({ tipo: 'equipo', telefono: '55550202' })
    await lucia.repo.verificarCodigo({ tipo: 'equipo', telefono: '55550202', codigo: CODIGO })
    const avisos = await lucia.repo.listarBandejaAvisos()
    expect(avisos.map((a) => a.tipo)).toEqual(['codigo_acceso', 'codigo_acceso'])
    expect(avisos[0]?.destino.telefono).toBe('••••••02')
  })
})

describe('salud del trabajador', () => {
  it('503 si nunca corrió o lleva más de 5 minutos; 200 si está al día', async () => {
    let ahora = '2026-11-28T15:00:00.000Z'
    const api = await apiDePrueba({ reloj: () => ahora })
    const n = api.navegador()
    expect((await n.fetch(`${URL_API}/v1/salud/trabajador`)).status).toBe(503)
    const { correrCiclo } = await import('../trabajador/ciclo')
    const { enviadorNulo } = await import('../trabajador/cola')
    await correrCiclo(api.deps, enviadorNulo)
    expect((await n.fetch(`${URL_API}/v1/salud/trabajador`)).status).toBe(200)
    ahora = '2026-11-28T15:06:00.000Z'
    expect((await n.fetch(`${URL_API}/v1/salud/trabajador`)).status).toBe(503)
    await api.cerrar()
  })
})
