import type { ErrorRepo } from '@fixer/data'
import { REGLAS_ACCESO, type Actor } from '@fixer/domain'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { cors } from 'hono/cors'
import { routePath } from 'hono/route'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import * as acceso from './servicios/acceso'
import { falla, SIN_SESION, type Dependencias, type Resultado } from './servicios/base'
import * as catalogo from './servicios/catalogo'
import * as hogares from './servicios/hogares'
import * as solicitudes from './servicios/solicitudes'

/**
 * API de Fixer (Hono). Rutas versionadas en `/v1`. Cada respuesta tiene la forma de
 * `ResultadoRepo`: `{ ok: true, valor }` o `{ ok: false, error }`, con el mismo `ErrorRepo`
 * del contrato y un estado HTTP acorde.
 *
 * Quién actúa sale SIEMPRE de la cookie de sesión, nunca del cuerpo de la petición.
 */

type Entorno = { Variables: { quien: acceso.Quien | null } }

const ESTADO_HTTP: Partial<Record<ErrorRepo['codigo'], number>> = {
  DATOS_INVALIDOS: 400,
  SIN_SESION: 401,
  SIN_PERMISO: 403,
  SIN_CUENTA: 403,
  NO_ENCONTRADA: 404,
  ALTA_VENCIDA: 410,
  DEMASIADOS_CODIGOS: 429,
  INTENTOS_AGOTADOS: 429,
  NO_IMPLEMENTADO: 501,
  ERROR_SERVIDOR: 500,
}

/** Nombre de la cookie. Con `Secure`, el prefijo `__Host-` impide que otro subdominio la pise. */
export function nombreCookie(segura: boolean) {
  return segura ? '__Host-fixer_sesion' : 'fixer_sesion'
}

const METODOS_QUE_CAMBIAN = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function crearApp(deps: Dependencias) {
  const { config } = deps
  const cookieSegura = config.entorno !== 'desarrollo'
  const COOKIE = nombreCookie(cookieSegura)
  const app = new Hono<Entorno>()

  // ---------- registro mínimo: método, ruta sin parámetros, estado y duración ----------
  app.use('*', async (c, next) => {
    const inicio = performance.now()
    await next()
    deps.registro(
      JSON.stringify({
        metodo: c.req.method,
        // El patrón (`/v1/solicitudes/:id`), nunca la ruta real: no deja ids ni tokens.
        ruta: routePath(c, -1),
        estado: c.res.status,
        ms: Math.round(performance.now() - inicio),
      }),
    )
  })

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      crossOriginResourcePolicy: 'same-site',
      referrerPolicy: 'no-referrer',
      strictTransportSecurity: cookieSegura ? 'max-age=31536000; includeSubDomains' : false,
    }),
  )
  app.use(
    '*',
    cors({
      origin: (origen) => (config.origenes.includes(origen) ? origen : null),
      credentials: true,
      allowMethods: ['GET', 'POST', 'PUT', 'OPTIONS'],
      allowHeaders: ['Content-Type'],
      maxAge: 600,
    }),
  )
  // Nada de la API se guarda en cachés intermedias: puede tener datos personales.
  app.use('*', async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
  })
  app.use(
    '*',
    bodyLimit({
      maxSize: 512 * 1024,
      onError: (c) => c.json(falla('DATOS_INVALIDOS', 'La petición es demasiado grande.'), 413),
    }),
  )
  // Contra CSRF, además de SameSite=Lax: lo que cambia datos llega en JSON y desde un origen permitido.
  app.use('*', async (c, next) => {
    if (METODOS_QUE_CAMBIAN.has(c.req.method)) {
      const origen = c.req.header('Origin')
      if (origen && !config.origenes.includes(origen))
        return c.json(falla('SIN_PERMISO', 'Origen no permitido.'), 403)
      if (!c.req.header('Content-Type')?.toLowerCase().startsWith('application/json')) {
        return c.json(falla('DATOS_INVALIDOS', 'Envía los datos en JSON.'), 415)
      }
    }
    await next()
  })
  app.use('/v1/*', async (c, next) => {
    c.set('quien', await acceso.quienEs(deps, getCookie(c, COOKIE)))
    await next()
  })

  // ---------- utilidades ----------

  const responder = <T>(c: Context<Entorno>, r: Resultado<T>) =>
    r.ok ? c.json(r, 200) : c.json(r, (ESTADO_HTTP[r.error.codigo] ?? 422) as 400)
  const valor = <T>(c: Context<Entorno>, v: T) => c.json({ ok: true, valor: v })
  const cuerpo = async (c: Context<Entorno>): Promise<unknown> =>
    c.req.json().catch(() => undefined)

  /** El actor de la sesión (cookie), o null si no hay sesión vigente. */
  function actorDe(c: Context<Entorno>): Actor | null {
    return c.get('quien')?.actor ?? null
  }
  const sinSesion = (c: Context<Entorno>) => c.json(SIN_SESION, 401)

  function ponerCookie(c: Context<Entorno>, nueva: acceso.SesionNueva) {
    setCookie(c, COOKIE, nueva.token, {
      httpOnly: true,
      secure: cookieSegura,
      sameSite: 'Lax',
      path: '/',
      maxAge: REGLAS_ACCESO.diasSesion * 24 * 60 * 60,
    })
  }

  // ---------- salud ----------

  app.get('/v1/salud', (c) => valor(c, { estado: 'ok', base: deps.conexion.tipo }))

  // ---------- acceso ----------

  app.post('/v1/acceso/codigo', async (c) =>
    responder(c, await acceso.solicitarCodigo(deps, await cuerpo(c))),
  )

  app.post('/v1/acceso/verificar', async (c) => {
    const r = await acceso.verificarCodigo(deps, await cuerpo(c))
    if (!r.ok) return responder(c, r)
    if (r.valor.nueva) ponerCookie(c, r.valor.nueva)
    return valor(c, r.valor.acceso)
  })

  app.post('/v1/acceso/alta', async (c) => {
    const entrada = (await cuerpo(c)) as Parameters<typeof acceso.crearCuentaCliente>[1]
    const r = await acceso.crearCuentaCliente(deps, entrada ?? ({} as typeof entrada))
    if (!r.ok) return responder(c, r)
    ponerCookie(c, r.valor.nueva)
    return valor(c, { cliente: r.valor.cliente, sesion: r.valor.nueva.sesion })
  })

  app.post('/v1/acceso/salir', async (c) => {
    await acceso.cerrarSesion(deps, getCookie(c, COOKIE))
    deleteCookie(c, COOKIE, { path: '/', secure: cookieSegura })
    return valor(c, null)
  })

  app.get('/v1/acceso/sesion', (c) => {
    const quien = c.get('quien')
    if (!quien) return sinSesion(c)
    return valor(c, { sesion: quien.sesion, cuenta: quien.cuenta })
  })

  // ---------- catálogo ----------

  app.get('/v1/servicios', async (c) => valor(c, await catalogo.listarServicios(deps)))
  app.put('/v1/servicios/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entrada = await cuerpo(c)
    if (!mismoId(entrada, c.req.param('id'))) return responder(c, idDistinto)
    return responder(c, await catalogo.guardarServicio(deps, actor, entrada))
  })

  app.get('/v1/proveedores', async (c) =>
    valor(c, await catalogo.listarProveedores(deps, actorDe(c))),
  )
  app.put('/v1/proveedores/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entrada = await cuerpo(c)
    if (!mismoId(entrada, c.req.param('id'))) return responder(c, idDistinto)
    return responder(c, await catalogo.guardarProveedor(deps, actor, entrada))
  })
  app.get('/v1/proveedores/:id/servicios', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const q = rangoSchema.safeParse(c.req.query())
    if (!q.success) return responder(c, falla('DATOS_INVALIDOS', 'Revisa las fechas.'))
    return valor(
      c,
      await solicitudes.listarServiciosDeProveedor(deps, actor, c.req.param('id'), q.data),
    )
  })
  app.get('/v1/proveedores/:id/servicios/:solicitudId', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(
      c,
      await solicitudes.obtenerServicioParaProveedor(
        deps,
        actor,
        c.req.param('solicitudId'),
        c.req.param('id'),
      ),
    )
  })

  app.get('/v1/usuarios', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await catalogo.listarUsuarios(deps, actor))
  })
  app.put('/v1/usuarios/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entrada = await cuerpo(c)
    if (!mismoId(entrada, c.req.param('id'))) return responder(c, idDistinto)
    return responder(c, await catalogo.guardarUsuario(deps, actor, entrada))
  })

  app.get('/v1/bitacora', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entidadId = c.req.query('entidadId')
    return valor(c, await catalogo.listarBitacora(deps, actor, entidadId ? { entidadId } : {}))
  })

  // ---------- clientes y casas ----------

  app.get('/v1/clientes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await hogares.buscarClientes(deps, actor, c.req.query('texto')))
  })
  app.get('/v1/clientes/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await hogares.obtenerCliente(deps, actor, c.req.param('id')))
  })
  app.get('/v1/clientes/:id/hogares', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await hogares.listarHogares(deps, actor, c.req.param('id')))
  })
  app.get('/v1/clientes/:id/solicitudes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await solicitudes.listarSolicitudesDeCliente(deps, actor, c.req.param('id')))
  })

  app.put('/v1/hogares/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entrada = await cuerpo(c)
    if (!mismoId(entrada, c.req.param('id'))) return responder(c, idDistinto)
    return responder(c, await hogares.guardarHogar(deps, actor, entrada))
  })
  app.post('/v1/hogares/:id/archivar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await hogares.archivarHogar(deps, actor, c.req.param('id')))
  })
  app.get('/v1/hogares/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(
      c,
      await hogares.obtenerHogarPara(
        deps,
        actor,
        c.req.param('id'),
        c.req.query('solicitudId') ?? null,
      ),
    )
  })
  app.get('/v1/hogares/:id/verificacion', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await hogares.verificacionHogar(deps, actor, c.req.param('id')))
  })
  app.post('/v1/hogares/:id/verificacion', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(
      c,
      await hogares.verificarHogar(deps, actor, c.req.param('id'), await cuerpo(c)),
    )
  })

  // ---------- solicitudes ----------

  app.post('/v1/solicitudes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await solicitudes.crearSolicitud(deps, actor, await cuerpo(c)))
  })
  app.get('/v1/solicitudes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const estados = c.req.query('estados')?.split(',').filter(Boolean) as never[] | undefined
    return valor(
      c,
      await solicitudes.listarSolicitudes(deps, actor, { estados, texto: c.req.query('texto') }),
    )
  })
  app.get('/v1/solicitudes/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await solicitudes.obtenerSolicitud(deps, actor, c.req.param('id')))
  })
  app.post('/v1/solicitudes/:id/acciones', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await solicitudes.ejecutar(deps, actor, c.req.param('id'), await cuerpo(c)))
  })
  app.get('/v1/solicitudes/:id/codigos-llegada', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await solicitudes.codigosDeLlegada(deps, actor, c.req.param('id')))
  })

  // Enlace de seguimiento: sin sesión, solo con el token.
  app.get('/v1/seguimiento/:token', async (c) =>
    valor(c, await solicitudes.obtenerPorToken(deps, c.req.param('token'))),
  )

  // ---------- errores ----------

  app.notFound((c) => c.json(falla('NO_ENCONTRADA', 'Esa ruta no existe.'), 404))
  app.onError((e, c) => {
    // Sin el mensaje ni la pila: pueden traer datos de la petición.
    deps.registro(JSON.stringify({ error: e.name, ruta: routePath(c, -1) }))
    return c.json(falla('ERROR_SERVIDOR', 'Algo falló de nuestro lado. Intenta de nuevo.'), 500)
  })

  return app
}

const rangoSchema = z.object({
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

const idDistinto = falla('DATOS_INVALIDOS', 'El id no coincide con la ruta.')

function mismoId(entrada: unknown, id: string): boolean {
  return typeof entrada === 'object' && entrada !== null && (entrada as { id?: unknown }).id === id
}

export type AppFixer = ReturnType<typeof crearApp>
