import type { ErrorRepo } from '@fixer/data'
import { REGLAS_ACCESO, type Actor, type Solicitud } from '@fixer/domain'
import { eq, sql } from 'drizzle-orm'
import { trabajos } from './db/esquema'
import { Hono, type Context, type Next } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { cors } from 'hono/cors'
import { routePath } from 'hono/route'
import { secureHeaders } from 'hono/secure-headers'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { firmaVigente } from './archivos/almacen'
import { firmaCalendarioVigente } from './calendario/firma'
import { leToca } from './eventos/difusor'
import { montarRutasBc } from './rutas/bc'
import { montarRutasWhatsapp } from './rutas/whatsapp'
import { conHoraDePrueba, horaValida } from './reloj'
import * as acceso from './servicios/acceso'
import * as archivos from './servicios/archivos'
import * as avisos from './servicios/avisos'
import { falla, SIN_SESION, type Dependencias, type Resultado } from './servicios/base'
import * as catalogo from './servicios/catalogo'
import * as cuenta from './servicios/cuenta'
import * as privacidad from './servicios/privacidad'
import * as totp from './servicios/totp'
import * as autoservicio from './servicios/autoservicio'
import * as chat from './servicios/chat'
import * as enCamino from './servicios/en-camino'
import * as hogares from './servicios/hogares'
import { dentroDelLimite, type TipoLimite } from './servicios/limites'
import * as modos from './servicios/modos'
import * as operacion from './servicios/operacion'
import * as pedidoRapido from './servicios/pedido-rapido'
import * as personal from './servicios/personal'
import * as porEquipo from './servicios/por-equipo'
import * as postulaciones from './servicios/postulaciones'
import * as pruebas from './servicios/pruebas'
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
  DEMASIADAS_PETICIONES: 429,
  NO_IMPLEMENTADO: 501,
  ERROR_SERVIDOR: 500,
}

/** Rutas que un admin sin segundo paso todavía puede usar: activarlo, ver su sesión y salir. */
const PASOS_SIN_SEGUNDO_PASO = ['/v1/cuenta/totp', '/v1/acceso/'] as const

/** Nombre de la cookie. Con `Secure`, el prefijo `__Host-` impide que otro subdominio la pise. */
export function nombreCookie(segura: boolean) {
  return segura ? '__Host-fixer_sesion' : 'fixer_sesion'
}

const METODOS_QUE_CAMBIAN = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** Lo que un formulario de otro sitio puede mandar sin permiso del navegador (CSRF). */
const TIPOS_DE_FORMULARIO = [
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
]

const RUTA_ARCHIVOS = '/v1/archivos'

/** Tope de una subida: el mayor de las reglas (5 MB) con margen. */
const MAX_SUBIDA = 6 * 1024 * 1024

/** Cada cuánto se manda un latido por la conexión de eventos (y se revisa la sesión). */
const LATIDO_MS = 25_000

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
      allowHeaders: config.modoPruebas ? ['Content-Type', 'X-Fixer-Reloj'] : ['Content-Type'],
      maxAge: 600,
    }),
  )
  // Nada de la API se guarda en cachés intermedias: puede tener datos personales. (Los archivos
  // con enlace firmado ponen su propia regla: solo el navegador, mientras el enlace sirva.)
  app.use('*', async (c, next) => {
    await next()
    if (c.req.path !== '/v1/archivos/contenido' || c.res.status !== 200)
      c.header('Cache-Control', 'no-store')
  })

  // Solo pruebas de navegador (y solo en desarrollo): la hora de la petición la pone la prueba.
  if (config.modoPruebas) {
    app.use('*', async (c, next) => {
      const hora = horaValida(c.req.header('X-Fixer-Reloj'))
      return hora ? conHoraDePrueba(hora, next) : next()
    })
  }

  const limiteGeneral = bodyLimit({
    maxSize: 512 * 1024,
    onError: (c) => c.json(falla('DATOS_INVALIDOS', 'La petición es demasiado grande.'), 413),
  })
  const limiteSubida = bodyLimit({
    maxSize: MAX_SUBIDA,
    onError: (c) => {
      const mensaje = 'El archivo pesa demasiado.'
      return c.json(falla('DATOS_INVALIDOS', mensaje, { archivo: mensaje }), 413)
    },
  })
  app.use('*', (c, next) =>
    c.req.path === RUTA_ARCHIVOS ? limiteSubida(c, next) : limiteGeneral(c, next),
  )

  // Contra CSRF, además de SameSite=Lax: lo que cambia datos llega desde un origen permitido y en
  // JSON (las subidas, con el tipo del archivo). Ninguno de los dos lo puede mandar un formulario
  // de otro sitio sin que el navegador pregunte antes (CORS).
  app.use('*', async (c, next) => {
    if (METODOS_QUE_CAMBIAN.has(c.req.method)) {
      const origen = c.req.header('Origin')
      if (origen && !config.origenes.includes(origen))
        return c.json(falla('SIN_PERMISO', 'Origen no permitido.'), 403)
      const tipo = c.req.header('Content-Type')?.toLowerCase().split(';')[0]?.trim() ?? ''
      const valido =
        c.req.path === RUTA_ARCHIVOS
          ? tipo !== '' && !TIPOS_DE_FORMULARIO.includes(tipo)
          : tipo === 'application/json'
      if (!valido) return c.json(falla('DATOS_INVALIDOS', 'Envía los datos en JSON.'), 415)
    }
    await next()
  })
  app.use('/v1/*', async (c, next) => {
    const quien = await acceso.quienEs(deps, getCookie(c, COOKIE))
    c.set('quien', quien)
    // El equipo (admin y agentes: ven datos de clientes) entra al panel solo con el segundo paso
    // activo. Mientras no lo tenga,
    // solo puede activarlo, ver su sesión y salir.
    if (
      config.totpAdminObligatorio &&
      (quien?.actor.tipo === 'admin' || quien?.actor.tipo === 'agente') &&
      !PASOS_SIN_SEGUNDO_PASO.some((r) => c.req.path.startsWith(r)) &&
      !(await acceso.tieneSegundoPaso(deps, quien.actor.id))
    ) {
      return c.json(
        falla('SIN_PERMISO', 'Activa tu segundo paso en Mi cuenta para usar el panel.'),
        403,
      )
    }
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

  /** URL pública de la API, para armar los enlaces de archivos. */
  const baseDe = (c: Context<Entorno>) => config.urlPublica ?? new URL(c.req.url).origin

  /** Solicitudes con las fotos como enlaces que vencen. */
  const conFotos = <T extends Solicitud | Solicitud[] | null>(c: Context<Entorno>, v: T) =>
    archivos.conEnlaces(deps, v, baseDe(c))
  const responderSolicitud = async (c: Context<Entorno>, r: Resultado<Solicitud>) =>
    responder(c, r.ok ? { ok: true, valor: await conFotos(c, r.valor) } : r)

  /**
   * La IP de quien llama. Detrás de un proxy de confianza, `X-Real-IP` (Vercel o Nginx
   * con `$remote_addr`). Si solo llega `X-Forwarded-For`, se usa el último valor: el
   * primero lo puede escribir el cliente.
   */
  async function ipDe(c: Context<Entorno>): Promise<string> {
    if (config.confiarProxy) {
      const real = c.req.header('X-Real-IP')?.trim()
      if (real && !real.includes(',')) return real
      const partes = (c.req.header('X-Forwarded-For') ?? '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
      return partes.at(-1) || 'desconocida'
    }
    try {
      const { getConnInfo } = await import('@hono/node-server/conninfo')
      return getConnInfo(c).remote.address ?? 'desconocida'
    } catch {
      return 'desconocida'
    }
  }

  const demasiadas = falla(
    'DEMASIADAS_PETICIONES',
    'Hubo demasiados intentos desde esta conexión. Espera un rato e intenta de nuevo.',
  )
  const limitar =
    (tipo: TipoLimite, soloSinSesion = false) =>
    async (c: Context<Entorno>, next: Next) => {
      if (soloSinSesion && c.get('quien')) return next()
      if (!(await dentroDelLimite(deps, tipo, await ipDe(c)))) return c.json(demasiadas, 429)
      return next()
    }

  function ponerCookie(c: Context<Entorno>, nueva: acceso.SesionNueva) {
    setCookie(c, COOKIE, nueva.token, {
      httpOnly: true,
      secure: cookieSegura,
      sameSite: 'Lax',
      path: '/',
      maxAge: REGLAS_ACCESO.diasSesion * 24 * 60 * 60,
    })
  }

  // ---------- salud: responde si la base contesta ----------

  app.get('/v1/salud', async (c) => {
    try {
      await deps.conexion.db.execute(sql`select 1`)
      return valor(c, { estado: 'ok', base: deps.conexion.tipo, archivos: deps.almacen.tipo })
    } catch {
      return c.json(falla('ERROR_SERVIDOR', 'La base de datos no responde.'), 503)
    }
  })

  // Para el monitor externo: el trabajador (avisos, WhatsApp, tareas) deja de correr sin que la API se entere.
  // Solo dice si está al día; no muestra detalles. 503 si lleva más de 5 minutos sin pasar.
  app.get('/v1/salud/trabajador', async (c) => {
    const [t] = await deps.conexion.db.select({ ultima: trabajos.ultimaCorrida }).from(trabajos).where(eq(trabajos.nombre, 'avisos'))
    const atrasado = !t?.ultima || Date.parse(deps.reloj()) - Date.parse(t.ultima) > 5 * 60_000
    c.header('Cache-Control', 'no-store')
    return atrasado
      ? c.json(falla('ERROR_SERVIDOR', 'El trabajador no ha corrido en los últimos 5 minutos.'), 503)
      : valor(c, { estado: 'ok' })
  })

  // ---------- acceso (límite por teléfono en el dominio, y por IP aquí) ----------

  app.use('/v1/acceso/codigo', limitar('acceso'))
  app.use('/v1/acceso/verificar', limitar('acceso'))
  app.use('/v1/acceso/alta', limitar('acceso'))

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

  // ---------- eventos en vivo (SSE) ----------

  app.get('/v1/eventos', (c) => {
    const quien = c.get('quien')
    if (!quien) return sinSesion(c)
    const token = getCookie(c, COOKIE)
    return streamSSE(c, async (stream) => {
      let abierta = true
      const quitar = deps.difusor.escuchar((cambio) => {
        if (abierta && leToca(quien.actor, cambio))
          void stream.writeSSE({ event: 'cambio', data: JSON.stringify({ tipo: cambio.tipo }) })
      })
      stream.onAbort(() => {
        abierta = false
        quitar()
      })
      // `retry`: si se corta, el navegador vuelve a intentar a los 5 s.
      await stream.writeSSE({ event: 'listo', data: '{}', retry: 5000 })
      const inicio = Date.now()
      const maxMs = config.sseDuracionMaxSeg * 1000
      while (abierta) {
        await stream.sleep(LATIDO_MS)
        if (!abierta) break
        // Si la sesión se cerró o venció, se corta: la reconexión ya no tendrá cookie válida.
        if (!(await acceso.quienEs(deps, token))) break
        if (maxMs && Date.now() - inicio >= maxMs) break
        await stream.writeSSE({ event: 'latido', data: '{}' })
      }
      quitar()
    })
  })

  // ---------- catálogo ----------

  app.get('/v1/servicios', async (c) => valor(c, await catalogo.listarServicios(deps)))
  app.put('/v1/servicios/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entrada = await cuerpo(c)
    if (!mismoId(entrada, c.req.param('id'))) return responder(c, idDistinto)
    const r = await catalogo.guardarServicio(deps, actor, entrada)
    if (r.ok) deps.difusor.publicar({ tipo: 'catalogo', soloEquipo: true })
    return responder(c, r)
  })

  app.get('/v1/proveedores', async (c) =>
    valor(c, await catalogo.listarProveedores(deps, actorDe(c))),
  )
  app.put('/v1/proveedores/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entrada = await cuerpo(c)
    if (!mismoId(entrada, c.req.param('id'))) return responder(c, idDistinto)
    const r = await catalogo.guardarProveedor(deps, actor, entrada)
    if (r.ok) deps.difusor.publicar({ tipo: 'catalogo', soloEquipo: true })
    return responder(c, r)
  })
  app.get('/v1/proveedores/:id/servicios', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const q = rangoSchema.safeParse(c.req.query())
    if (!q.success) return responder(c, falla('DATOS_INVALIDOS', 'Revisa las fechas.'))
    const lista = await solicitudes.listarServiciosDeProveedor(
      deps,
      actor,
      c.req.param('id'),
      q.data,
    )
    return valor(c, await conFotos(c, lista))
  })
  app.get('/v1/proveedores/:id/servicios/:solicitudId', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const s = await solicitudes.obtenerServicioParaProveedor(
      deps,
      actor,
      c.req.param('solicitudId'),
      c.req.param('id'),
    )
    return valor(c, await conFotos(c, s))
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
    // Los eventos del chat que dependen de la hora («se cerró») se registran al leer.
    await solicitudes.alDia(deps)
    return valor(c, await catalogo.listarBitacora(deps, actor, entidadId ? { entidadId } : {}))
  })

  // ---------- la cuenta de quien entró ----------

  app.get('/v1/cuenta', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await cuenta.leerCuenta(deps, actor))
  })
  // Privacidad: llevarse los datos y borrar la cuenta. Solo el titular.
  app.get('/v1/cuenta/exportar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    c.header('Cache-Control', 'no-store')
    c.header('Content-Disposition', 'attachment; filename="mis-datos-fixer.json"')
    return responder(c, await privacidad.exportarCuenta(deps, actor))
  })
  // Segundo paso del equipo (app de autenticación).
  app.get('/v1/cuenta/totp', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    if (actor.tipo !== 'admin' && actor.tipo !== 'agente') return responder(c, falla('SIN_PERMISO', 'Solo el equipo tiene segundo paso.'))
    c.header('Cache-Control', 'no-store')
    return responder(c, await totp.estadoTotp(deps, actor.id))
  })
  app.post('/v1/cuenta/totp/iniciar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    if (actor.tipo !== 'admin' && actor.tipo !== 'agente') return responder(c, falla('SIN_PERMISO', 'Solo el equipo tiene segundo paso.'))
    c.header('Cache-Control', 'no-store')
    return responder(c, await totp.iniciarTotp(deps, actor.id))
  })
  app.post('/v1/cuenta/totp/confirmar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    if (actor.tipo !== 'admin' && actor.tipo !== 'agente') return responder(c, falla('SIN_PERMISO', 'Solo el equipo tiene segundo paso.'))
    return responder(c, await totp.confirmarTotp(deps, actor.id, await cuerpo(c)))
  })
  app.post('/v1/cuenta/borrar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const r = await privacidad.borrarCuenta(deps, actor, await cuerpo(c))
    if (r.ok) deleteCookie(c, COOKIE, { path: '/', secure: cookieSegura })
    return responder(c, r)
  })
  app.put('/v1/cuenta', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const r = await cuenta.guardarCuenta(deps, actor, await cuerpo(c))
    if (r.ok) {
      deps.difusor.publicar(
        actor.tipo === 'cliente'
          ? { tipo: 'catalogo', clienteId: actor.id }
          : actor.tipo === 'proveedor'
            ? { tipo: 'catalogo', proveedorIds: [actor.id] }
            : { tipo: 'catalogo', soloEquipo: true },
      )
    }
    return responder(c, r)
  })

  // ---------- avisos (bandeja de salida) ----------

  app.get('/v1/avisos', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await avisos.listarBandejaAvisos(deps, actor))
  })

  // ---------- clientes y casas ----------

  app.get('/v1/clientes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await hogares.buscarClientes(deps, actor, c.req.query('texto')))
  })
  // El equipo abre la cuenta de un cliente que llamó.
  app.post('/v1/clientes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await porEquipo.crearClientePorEquipo(deps, actor, await cuerpo(c)))
  })
  app.get('/v1/clientes/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await hogares.obtenerCliente(deps, actor, c.req.param('id')))
  })
  // El cliente acepta el aviso de privacidad (y confirma su nombre) al entrar por primera vez.
  app.post('/v1/clientes/:id/completar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(
      c,
      await porEquipo.completarCuentaCliente(deps, actor, c.req.param('id'), await cuerpo(c)),
    )
  })
  app.get('/v1/clientes/:id/hogares', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await hogares.listarHogares(deps, actor, c.req.param('id')))
  })
  app.get('/v1/clientes/:id/solicitudes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const lista = await solicitudes.listarSolicitudesDeCliente(deps, actor, c.req.param('id'))
    return valor(c, await conFotos(c, lista))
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
    const r = await hogares.verificarHogar(deps, actor, c.req.param('id'), await cuerpo(c))
    if (r.ok) deps.difusor.publicar({ tipo: 'solicitud', soloEquipo: true })
    return responder(c, r)
  })

  // ---------- solicitudes ----------

  app.post('/v1/solicitudes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responderSolicitud(c, await solicitudes.crearSolicitud(deps, actor, await cuerpo(c)))
  })
  // El equipo pide a nombre de un cliente que llamó.
  app.post('/v1/solicitudes/por-equipo', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responderSolicitud(
      c,
      await porEquipo.crearSolicitudPorEquipo(deps, actor, await cuerpo(c)),
    )
  })
  app.get('/v1/solicitudes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const estados = c.req.query('estados')?.split(',').filter(Boolean) as never[] | undefined
    const lista = await solicitudes.listarSolicitudes(deps, actor, {
      estados,
      texto: c.req.query('texto'),
    })
    return valor(c, await conFotos(c, lista))
  })
  app.get('/v1/solicitudes/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const s = await solicitudes.obtenerSolicitud(deps, actor, c.req.param('id'))
    return valor(c, await conFotos(c, s))
  })
  app.post('/v1/solicitudes/:id/acciones', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responderSolicitud(
      c,
      await solicitudes.ejecutar(deps, actor, c.req.param('id'), await cuerpo(c)),
    )
  })
  app.get('/v1/solicitudes/:id/codigos-llegada', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await solicitudes.codigosDeLlegada(deps, actor, c.req.param('id')))
  })

  // ---------- chat del servicio ----------

  app.get('/v1/solicitudes/:id/mensajes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await chat.listarMensajes(deps, actor, c.req.param('id')))
  })
  app.post('/v1/solicitudes/:id/mensajes', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const r = await chat.enviarMensaje(deps, actor, c.req.param('id'), await cuerpo(c))
    if (!r.ok) return responder(c, r)
    const { solicitud, ...enviado } = r.valor
    deps.difusor.publicar({
      tipo: 'chat',
      clienteId: solicitud.clienteId,
      proveedorIds: [solicitud.proveedorId],
    })
    return valor(c, enviado)
  })
  app.post('/v1/solicitudes/:id/mensajes/leidos', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const { cambiaron } = await chat.marcarLeidos(deps, actor, c.req.param('id'))
    return valor(c, { cambiaron })
  })
  app.get('/v1/mensajes/no-leidos', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await chat.noLeidos(deps, actor))
  })

  // ---------- «Voy en camino» ----------

  app.post('/v1/solicitudes/:id/posicion', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const r = await enCamino.actualizarPosicion(deps, actor, c.req.param('id'), await cuerpo(c))
    if (!r.ok) return responder(c, r)
    deps.difusor.publicar({
      tipo: 'en_camino',
      clienteId: r.valor.solicitud.clienteId,
      proveedorIds: [r.valor.solicitud.proveedorId],
    })
    return valor(c, r.valor.posicion)
  })
  app.get('/v1/solicitudes/:id/en-camino', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await enCamino.posicionEnCamino(deps, actor, c.req.param('id')))
  })

  // Enlace de seguimiento: sin sesión, solo con el token.
  app.get('/v1/seguimiento/:token', async (c) =>
    valor(c, await solicitudes.obtenerPorToken(deps, c.req.param('token'))),
  )

  // ---------- postulaciones ----------

  app.use('/v1/postulaciones', async (c, next) =>
    c.req.method === 'POST' ? limitar('publico')(c, next) : next(),
  )
  // Público: quien se postula todavía no tiene cuenta.
  app.post('/v1/postulaciones', async (c) => {
    const r = await postulaciones.crearPostulacion(deps, await cuerpo(c))
    if (r.ok) deps.difusor.publicar({ tipo: 'postulacion', soloEquipo: true })
    return responder(c, r)
  })
  app.get('/v1/postulaciones/mias', async (c) => {
    const quien = await acceso.postulanteDe(deps, getCookie(c, COOKIE))
    if (!quien) return sinSesion(c)
    return responder(c, await postulaciones.estadoPropio(deps, quien.telefono))
  })
  app.get('/v1/postulaciones', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const etapas = c.req.query('etapas')?.split(',').filter(Boolean) as never[] | undefined
    return valor(
      c,
      await postulaciones.listarPostulaciones(deps, actor, { etapas, texto: c.req.query('texto') }),
    )
  })
  app.get('/v1/postulaciones/:id', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await postulaciones.obtenerPostulacion(deps, actor, c.req.param('id')))
  })
  app.post('/v1/postulaciones/:id/etapa', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const r = await postulaciones.moverPostulacion(deps, actor, c.req.param('id'), await cuerpo(c))
    if (r.ok) deps.difusor.publicar({ tipo: 'postulacion', soloEquipo: true })
    return responder(c, r)
  })
  app.put('/v1/postulaciones/:id/verificacion/:punto', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const r = await postulaciones.decidirVerificacion(deps, actor, c.req.param('id'), c.req.param('punto'), await cuerpo(c))
    if (r.ok) deps.difusor.publicar({ tipo: 'postulacion', soloEquipo: true })
    return responder(c, r)
  })
  app.post('/v1/postulaciones/:id/notas', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const r = await postulaciones.agregarNota(deps, actor, c.req.param('id'), await cuerpo(c))
    if (r.ok) deps.difusor.publicar({ tipo: 'postulacion', soloEquipo: true })
    return responder(c, r)
  })

  // ---------- archivos ----------

  // Sin sesión solo se sube el CV de una postulación, con límite por IP.
  app.use(RUTA_ARCHIVOS, async (c, next) =>
    c.req.method === 'POST' ? limitar('publico', true)(c, next) : next(),
  )
  app.post(RUTA_ARCHIVOS, async (c) => {
    const datos = new Uint8Array(await c.req.arrayBuffer())
    const r = await archivos.subirArchivo(
      deps,
      actorDe(c),
      {
        proposito: c.req.query('proposito'),
        nombre: c.req.query('nombre'),
        solicitudId: c.req.query('solicitudId') || null,
      },
      datos,
    )
    return responder(c, r)
  })
  app.get('/v1/archivos/contenido', async (c) => {
    const clave = firmaVigente(
      config.archivos.secreto,
      { c: c.req.query('c'), exp: c.req.query('exp'), f: c.req.query('f') },
      deps.ahoraReal(),
    )
    const archivo = clave ? await archivos.contenidoPorClave(deps, clave) : null
    if (!archivo) return c.json(falla('NO_ENCONTRADA', 'El enlace venció o no existe.'), 404)
    const exp = Number(c.req.query('exp'))
    const segundos = Math.max(0, Math.floor(exp - deps.ahoraReal() / 1000))
    const enLinea = archivo.tipoMime.startsWith('image/') || archivo.tipoMime === 'application/pdf'
    const nombre = archivo.nombre.replace(/[^\w.-]/g, '_')
    // La firma ya es el permiso. Se muestra en la web (otro origen) y el navegador puede
    // guardarla mientras el enlace sirva, pero nunca un proxy compartido.
    c.header('Cross-Origin-Resource-Policy', 'cross-origin')
    c.header(
      'Content-Security-Policy',
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    )
    c.header('Cache-Control', `private, max-age=${segundos}`)
    c.header('Content-Disposition', `${enLinea ? 'inline' : 'attachment'}; filename="${nombre}"`)
    c.header('Content-Type', archivo.tipoMime)
    return c.body(archivo.datos as Uint8Array<ArrayBuffer>)
  })
  app.get('/v1/archivos/:id/enlace', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const enlace = await archivos.enlaceArchivo(deps, actor, c.req.param('id'), baseDe(c))
    return enlace
      ? valor(c, enlace)
      : responder(c, falla('NO_ENCONTRADA', 'No encontramos el archivo.'))
  })

  // ---------- «Fixer elige» y «Con ofertas» ----------

  app.get('/v1/trabajos-cerca', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await modos.trabajosCerca(deps, actor))
  })
  app.get('/v1/ofrecimientos', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await modos.ofrecimientos(deps, actor))
  })
  app.post('/v1/solicitudes/:id/ofertas', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await modos.ofertar(deps, actor, c.req.param('id'), await cuerpo(c)))
  })
  app.post('/v1/solicitudes/:id/ofertas/:ofertaId/retirar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(
      c,
      await modos.retirarOferta(deps, actor, c.req.param('id'), c.req.param('ofertaId')),
    )
  })
  app.get('/v1/solicitudes/:id/ofertas', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await modos.ofertas(deps, actor, c.req.param('id')))
  })
  app.post('/v1/solicitudes/:id/ofrecimiento', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(
      c,
      await modos.responderOfrecimiento(deps, actor, c.req.param('id'), await cuerpo(c)),
    )
  })
  app.get('/v1/solicitudes/:id/candidatas', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await modos.candidatas(deps, actor, c.req.param('id')))
  })
  app.get('/v1/personal/perfiles', async (c) => {
    if (!actorDe(c)) return sinSesion(c)
    const ids = (c.req.query('ids') ?? '').split(',').filter(Boolean)
    return valor(c, await modos.perfiles(deps, ids))
  })

  // ---------- pedir en 1 toque ----------

  app.get('/v1/clientes/:id/preferencias-hogar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await pedidoRapido.preferencias(deps, actor, c.req.param('id')))
  })
  app.put('/v1/hogares/:id/preferencia', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(
      c,
      await pedidoRapido.guardarPreferencia(deps, actor, c.req.param('id'), await cuerpo(c)),
    )
  })
  app.get('/v1/clientes/:id/favoritas', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await pedidoRapido.favoritas(deps, actor, c.req.param('id')))
  })
  app.post('/v1/favoritas/:proveedorId', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await pedidoRapido.marcarFavorita(deps, actor, c.req.param('proveedorId')))
  })
  app.post('/v1/favoritas/:proveedorId/quitar', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await pedidoRapido.quitarFavorita(deps, actor, c.req.param('proveedorId')))
  })
  app.post('/v1/recurrencias', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await pedidoRapido.crearRecurrencia(deps, actor, await cuerpo(c)))
  })
  app.get('/v1/clientes/:id/recurrencias', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await pedidoRapido.recurrencias(deps, actor, c.req.param('id')))
  })
  app.post('/v1/recurrencias/:id/cambio', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(
      c,
      await pedidoRapido.cambiarRecurrencia(deps, actor, c.req.param('id'), await cuerpo(c)),
    )
  })

  // ---------- autoservicio: avisos propios y calificación del personal ----------

  app.get('/v1/mis-avisos', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return valor(c, await autoservicio.listarAvisos(deps, actor))
  })
  app.post('/v1/mis-avisos/leidos', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const entrada = (await cuerpo(c)) as { ids?: unknown } | undefined
    const ids = entrada?.ids
    if (ids !== 'todos' && !(Array.isArray(ids) && ids.every((i) => typeof i === 'string')))
      return responder(c, falla('DATOS_INVALIDOS', 'Revisa los avisos.'))
    await autoservicio.marcarAvisosLeidos(deps, actor, ids as string[] | 'todos')
    return valor(c, null)
  })
  app.get('/v1/proveedores/:id/calificacion', async (c) => {
    if (!actorDe(c)) return sinSesion(c)
    return valor(c, await autoservicio.calificacionProveedor(deps, c.req.param('id')))
  })

  // ---------- día a día del personal ----------

  app.get('/v1/proveedores/:id/disponibilidad', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await personal.obtenerDisponibilidad(deps, actor, c.req.param('id')))
  })
  app.put('/v1/proveedores/:id/disponibilidad', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(
      c,
      await personal.guardarDisponibilidad(deps, actor, c.req.param('id'), await cuerpo(c)),
    )
  })
  app.get('/v1/proveedores/:id/ganancias', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await personal.ganancias(deps, actor, c.req.param('id')))
  })
  app.get('/v1/proveedores/:id/calificaciones', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await personal.calificaciones(deps, actor, c.req.param('id')))
  })
  app.get('/v1/proveedores/:id/agenda', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await personal.agenda(deps, actor, c.req.param('id')))
  })
  app.get('/v1/proveedores/:id/calendario', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await personal.calendario(deps, actor, c.req.param('id'), baseDe(c)))
  })
  // Google vuelve a pedir este archivo sin la cookie. La firma dice quién es y vence a los 7 días.
  app.get('/v1/calendario/personal.ics', async (c) => {
    const id = firmaCalendarioVigente(
      deps.config.archivos.secreto,
      { p: c.req.query('p'), exp: c.req.query('exp'), f: c.req.query('f') },
      deps.ahoraReal(),
    )
    if (!id) return c.body(null, 404)
    const r = await personal.textoCalendario(deps, id)
    if (!r.ok) return c.body(null, 404)
    return c.body(r.valor, 200, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'private, max-age=300',
    })
  })

  // ---------- operación del equipo ----------

  app.get('/v1/solicitudes/:id/sugerencias', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await operacion.sugerencias(deps, actor, c.req.param('id')))
  })
  app.get('/v1/despacho/calendario', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const q = rangoSchema.safeParse(c.req.query())
    if (!q.success) return responder(c, falla('DATOS_INVALIDOS', 'Revisa las fechas.'))
    return responder(c, await operacion.calendario(deps, actor, q.data))
  })
  app.get('/v1/clientes/:id/ficha', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await operacion.ficha(deps, actor, c.req.param('id')))
  })
  app.get('/v1/reportes/operacion', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    const q = reporteSchema.safeParse(c.req.query())
    if (!q.success) return responder(c, falla('DATOS_INVALIDOS', 'Revisa las fechas del reporte.'))
    return responder(c, await operacion.reporte(deps, actor, q.data))
  })
  app.post('/v1/solicitudes/:id/reenviar-aviso', async (c) => {
    const actor = actorDe(c)
    if (!actor) return sinSesion(c)
    return responder(c, await operacion.reenviarAviso(deps, actor, c.req.param('id')))
  })

  // ---------- módulos de la BC: tarifario, lista de espera, créditos, quejas, facturas y liquidaciones ----------

  montarRutasBc(app, { deps, actorDe, responder, sinSesion, cuerpo, limitar })
  montarRutasWhatsapp(app, { deps, actorDe, responder, sinSesion, cuerpo, limitar, ponerCookie })

  // ---------- solo pruebas de navegador (FIXER_MODO_PRUEBAS, solo en desarrollo) ----------

  if (config.modoPruebas) {
    app.post('/v1/pruebas/reiniciar', async (c) => {
      const r = await pruebas.reiniciarBase(deps)
      return r.ok ? valor(c, null) : responder(c, r)
    })
    app.get('/v1/pruebas/estado', async (c) => valor(c, await pruebas.estadoCrudo(deps)))
    app.post('/v1/pruebas/coordenadas-casa', async (c) =>
      responder(c, await pruebas.fijarCoordenadasCasa(deps, await cuerpo(c))),
    )
  }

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

const reporteSchema = rangoSchema.extend({ agrupacion: z.enum(['dia', 'semana', 'mes']) })

const idDistinto = falla('DATOS_INVALIDOS', 'El id no coincide con la ruta.')

function mismoId(entrada: unknown, id: string): boolean {
  return typeof entrada === 'object' && entrada !== null && (entrada as { id?: unknown }).id === id
}

export type AppFixer = ReturnType<typeof crearApp>
