import { createHmac } from 'node:crypto'
import { hogarDePrueba } from '@fixer/data/contrato'
import type { Postulacion } from '@fixer/domain'
import { sql } from 'drizzle-orm'
import { afterEach, describe, expect, it } from 'vitest'
import { leerConfig } from '../config'
import { enviadorConsola } from '../acceso/enviador'
import { clientes, codigosAcceso, permisosAlta, postulaciones, sesiones } from '../db/esquema'
import { apiDePrueba, ORIGEN_WEB, URL_API, type ApiDePrueba } from './api-de-prueba'

const AHORA = '2026-11-28T15:00:00.000Z'
const CODIGO = '482913'
let api: ApiDePrueba | undefined

afterEach(async () => {
  await api?.cerrar()
  api = undefined
})

const json = (cuerpo: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
})

async function entrarComoRosa(a: ApiDePrueba) {
  const n = a.navegador()
  await n.fetch(`${URL_API}/v1/acceso/codigo`, json({ tipo: 'proveedor', telefono: '55550101' }))
  const res = await n.fetch(
    `${URL_API}/v1/acceso/verificar`,
    json({ tipo: 'proveedor', telefono: '55550101', codigo: CODIGO }),
  )
  return { n, res }
}

describe('acceso en el servidor', () => {
  it('el código se guarda solo como HMAC con el pepper, nunca en claro', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const n = api!.navegador()
    const r = await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '5555-1234' })
    expect(r.ok).toBe(true)
    const filas = await api!.deps.conexion.db.select().from(codigosAcceso)
    expect(filas).toHaveLength(1)
    const esperado = createHmac('sha256', api!.deps.config.pepper)
      .update(`cliente:55551234:${CODIGO}`)
      .digest('hex')
    expect(filas[0]!.codigoHash).toBe(esperado)
    const todo = JSON.stringify(
      await api!.deps.conexion.db.execute(sql`select * from codigos_acceso`),
    )
    expect(todo).not.toContain(CODIGO)
    // Salió por el enviador, no en la respuesta.
    expect(api!.enviados).toEqual([{ telefono: '55551234', codigo: CODIGO }])
    expect(r.ok && r.valor.codigoDemo).toBeFalsy()
  })

  it('la sesión va en una cookie httpOnly, SameSite=Lax, de 30 días; en la base solo su hash', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const { n, res } = await entrarComoRosa(api!)
    expect(res.status).toBe(200)
    const cookie = res.headers.getSetCookie().join('\n')
    expect(cookie).toMatch(/^fixer_sesion=[A-Za-z0-9_-]{43};/)
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/SameSite=Lax/)
    expect(cookie).toMatch(/Path=\//)
    expect(cookie).toMatch(/Max-Age=2592000/)
    expect(cookie).not.toMatch(/Secure/) // solo en desarrollo
    const token = n.cookies.get('fixer_sesion')!
    const cuerpo = await res.text()
    expect(cuerpo).not.toContain(token)
    const [s] = await api!.deps.conexion.db.select().from(sesiones)
    expect(s!.tokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(s!.tokenHash).not.toBe(token)
    expect(JSON.stringify(await api!.deps.conexion.db.select().from(sesiones))).not.toContain(token)

    const sesion = await n.repo.sesionActual()
    expect(sesion?.cuenta).toEqual({ id: 'p-rosa', nombre: 'Rosa Méndez' })
    expect(sesion?.sesion.expiraEn).toBe('2026-12-28T15:00:00.000Z')
  })

  it('fuera de desarrollo la cookie es Secure y con prefijo __Host-', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO, config: { entorno: 'piloto' } })
    const { res } = await entrarComoRosa(api!)
    const cookie = res.headers.getSetCookie().join('\n')
    expect(cookie).toMatch(/^__Host-fixer_sesion=/)
    expect(cookie).toMatch(/Secure/)
    expect(res.headers.get('Strict-Transport-Security')).toMatch(/max-age=/)
  })

  it('cerrar sesión borra la cookie y la sesión deja de servir aunque alguien guardara el token', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const { n } = await entrarComoRosa(api!)
    const token = n.cookies.get('fixer_sesion')!
    await n.repo.cerrarSesion()
    expect(n.cookies.has('fixer_sesion')).toBe(false)
    expect(await api!.deps.conexion.db.select().from(sesiones)).toHaveLength(0)
    const robada = await api!.app.request(`${URL_API}/v1/acceso/sesion`, {
      headers: { Cookie: `fixer_sesion=${token}` },
    })
    expect(robada.status).toBe(401)
  })

  it('la sesión vence a los 30 días', async () => {
    let ahora = AHORA
    api = await apiDePrueba({ reloj: () => ahora, codigo: CODIGO })
    const { n } = await entrarComoRosa(api!)
    ahora = '2026-12-28T15:00:00.001Z'
    expect(await n.repo.sesionActual()).toBeNull()
  })

  it('una persona del personal desactivada pierde la sesión en el momento', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const { n } = await entrarComoRosa(api!)
    await api!.deps.conexion.db.execute(
      sql`update proveedores set activo = false where id = 'p-rosa'`,
    )
    expect(await n.repo.sesionActual()).toBeNull()
  })

  it('el permiso de alta se guarda como hash', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const n = api!.navegador()
    await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })
    const v = await n.repo.verificarCodigo({
      tipo: 'cliente',
      telefono: '55551234',
      codigo: CODIGO,
    })
    if (!v.ok || v.valor.resultado !== 'alta') throw new Error('se esperaba alta')
    const [p] = await api!.deps.conexion.db.select().from(permisosAlta)
    expect(p!.tokenHash).not.toBe(v.valor.permisoAlta)
    expect(JSON.stringify(p)).not.toContain(v.valor.permisoAlta)
    const alta = await n.repo.crearCuentaCliente({
      permisoAlta: v.valor.permisoAlta,
      nombre: 'Ana Morales',
      primerHogar: hogarDePrueba(),
    })
    expect(alta.ok && alta.valor.sesion.token).toBeFalsy()
    expect(n.cookies.has('fixer_sesion')).toBe(true)
  })

  it('la espera entre códigos de la misma entrada aguanta peticiones en paralelo', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const n = api!.navegador()
    const rs = await Promise.all(
      Array.from({ length: 6 }, () =>
        n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' }),
      ),
    )
    expect(rs.filter((r) => r.ok).length).toBeGreaterThanOrEqual(1)
    expect(rs.filter((r) => !r.ok && r.error.codigo === 'DEMASIADOS_CODIGOS').length).toBeGreaterThanOrEqual(1)
    const res = await n.fetch(
      `${URL_API}/v1/acceso/codigo`,
      json({ tipo: 'cliente', telefono: '55551234' }),
    )
    expect(res.status).toBe(429)
  })

  it('código en pantalla: solo con la variable, solo a teléfonos de prueba y nunca en producción', async () => {
    api = await apiDePrueba({
      reloj: () => AHORA,
      codigo: CODIGO,
      config: { codigoEnPantalla: true, telefonosPrueba: ['55550101', '5556*'] },
    })
    const n = api!.navegador()
    const prueba = await n.repo.solicitarCodigo({ tipo: 'proveedor', telefono: '55550101' })
    const prefijo = await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55561234' })
    const real = await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })
    expect(prueba.ok && prueba.valor.codigoDemo).toBe(CODIGO)
    expect(prefijo.ok && prefijo.valor.codigoDemo).toBe(CODIGO)
    expect(real.ok && 'codigoDemo' in real.valor).toBe(false)

    const prod = leerConfig({
      FIXER_ENTORNO: 'produccion',
      FIXER_PEPPER: 'x'.repeat(40),
      FIXER_ORIGENES: 'https://fixer.gt',
      FIXER_ADMIN_TELEFONO: '55550999',
      FIXER_CODIGO_EN_PANTALLA: '1',
      FIXER_TELEFONOS_PRUEBA: '55550101',
    })
    expect(prod.codigoEnPantalla).toBe(false)
  })

  it('fuera de desarrollo no arranca sin FIXER_PEPPER ni FIXER_ORIGENES', () => {
    expect(() => leerConfig({ FIXER_ENTORNO: 'piloto' })).toThrow(/FIXER_PEPPER/)
    expect(() => leerConfig({ FIXER_ENTORNO: 'piloto', FIXER_PEPPER: 'corto' })).toThrow(
      /FIXER_PEPPER/,
    )
    expect(() => leerConfig({ FIXER_ENTORNO: 'piloto', FIXER_PEPPER: 'x'.repeat(40) })).toThrow(
      /FIXER_ORIGENES/,
    )
    expect(leerConfig({}).entorno).toBe('desarrollo')
  })

  it('la consola de desarrollo imprime el código solo en desarrollo', async () => {
    const lineas: string[] = []
    await enviadorConsola('desarrollo', (l) => lineas.push(l)).enviar({
      tipo: 'cliente',
      telefono: '55551234',
      codigo: CODIGO,
      expiraEn: AHORA,
      correo: null,
    })
    await enviadorConsola('piloto', (l) => lineas.push(l)).enviar({
      tipo: 'cliente',
      telefono: '55551234',
      codigo: CODIGO,
      expiraEn: AHORA,
      correo: null,
    })
    await enviadorConsola('produccion', (l) => lineas.push(l)).enviar({
      tipo: 'cliente',
      telefono: '55551234',
      codigo: CODIGO,
      expiraEn: AHORA,
      correo: null,
    })
    expect(lineas[0]).toContain(CODIGO)
    expect(lineas[0]).not.toContain('55551234')
    expect(lineas.slice(1).join('\n')).not.toContain(CODIGO)
    expect(lineas.join('\n')).not.toContain('55551234')
  })

  it('pasa el correo de la cuenta al enviador y no lo exige para entrar', async () => {
    const vistos: (string | null)[] = []
    api = await apiDePrueba({
      reloj: () => AHORA,
      codigo: CODIGO,
      deps: {
        enviador: {
          async enviar({ correo }) {
            vistos.push(correo)
          },
        },
      },
    })
    await api.deps.conexion.db.insert(clientes).values({
      id: 'c-correo',
      nombre: 'Ana',
      telefono: '55551234',
      correo: 'ana@ejemplo.test',
      privacidadPendiente: false,
      creadoEn: AHORA,
    })
    const postulacion: Postulacion = {
      id: 'po-correo',
      referencia: 'PO-CORREO',
      creadaEn: AHORA,
      actualizadaEn: AHORA,
      etapa: 'nueva',
      nombre: 'Ana',
      telefono: '55557777',
      correo: 'postula@ejemplo.test',
      municipioId: 'guatemala',
      experiencia: '1 año',
      disponibilidad: [],
      sobreTi: 'Hola',
      cv: null,
      privacidadAceptadaEn: AHORA,
      notas: [],
      historial: [],
      motivoRechazo: null,
      proveedorId: null,
    }
    await api.deps.conexion.db.insert(postulaciones).values({
      id: postulacion.id,
      referencia: postulacion.referencia,
      etapa: postulacion.etapa,
      telefono: postulacion.telefono,
      creadaEn: AHORA,
      actualizadaEn: AHORA,
      datos: postulacion,
    })
    const n = api.navegador()
    const conCorreo = await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })
    const sinCuenta = await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55559876' })
    const postula = await n.repo.solicitarCodigo({ tipo: 'postulante', telefono: '55557777' })
    expect(conCorreo.ok).toBe(true)
    expect(sinCuenta.ok).toBe(true)
    expect(postula.ok).toBe(true)
    expect(vistos).toEqual(['ana@ejemplo.test', null, 'postula@ejemplo.test'])
  })

  it('si el correo falla y el código no va en pantalla, avisa sin mostrar el código', async () => {
    api = await apiDePrueba({
      reloj: () => AHORA,
      codigo: CODIGO,
      deps: {
        enviador: {
          async enviar() {
            throw new Error(`fallo interno ${CODIGO}`)
          },
        },
      },
    })
    const n = api.navegador()
    const r = await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55551234' })
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).not.toContain(CODIGO)
    if (!r.ok) expect(r.error.mensaje).toMatch(/correo/)
  })

  it('CORS: solo los orígenes permitidos, con credenciales', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const pre = await api!.app.request(`${URL_API}/v1/acceso/codigo`, {
      method: 'OPTIONS',
      headers: {
        Origin: ORIGEN_WEB,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    })
    expect(pre.headers.get('Access-Control-Allow-Origin')).toBe(ORIGEN_WEB)
    expect(pre.headers.get('Access-Control-Allow-Credentials')).toBe('true')
    const ajeno = await api!.app.request(`${URL_API}/v1/servicios`, {
      headers: { Origin: 'https://otro.example' },
    })
    expect(ajeno.headers.get('Access-Control-Allow-Origin')).toBeNull()
    const post = await api!.app.request(`${URL_API}/v1/acceso/codigo`, {
      ...json({ tipo: 'cliente', telefono: '55551234' }),
      headers: { 'Content-Type': 'application/json', Origin: 'https://otro.example' },
    })
    expect(post.status).toBe(403)
    const form = await api!.app.request(`${URL_API}/v1/acceso/codigo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'tipo=cliente&telefono=55551234',
    })
    expect(form.status).toBe(415)
  })

  it('cabeceras de seguridad y sin caché en todas las respuestas', async () => {
    api = await apiDePrueba({ reloj: () => AHORA, codigo: CODIGO })
    const res = await api!.app.request(`${URL_API}/v1/servicios`)
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
    expect(res.headers.get('Content-Security-Policy')).toContain("default-src 'none'")
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer')
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })
})
