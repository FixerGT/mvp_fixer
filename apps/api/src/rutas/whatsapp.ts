import { timingSafeEqual } from 'node:crypto'
import type { Actor } from '@fixer/domain'
import type { Context, Hono, Next } from 'hono'
import { firmaValida } from '../whatsapp/firma'
import type { Dependencias, Resultado } from '../servicios/base'

import * as sofiaPanel from '../servicios/sofia-panel'
import * as wa from '../servicios/whatsapp'
import type { SesionNueva } from '../servicios/acceso'

/**
 * Rutas de WhatsApp:
 *  - el webhook de Meta (verificación y mensajes), con firma obligatoria;
 *  - «Entrar con WhatsApp» (pedir el reto y consultarlo);
 *  - la bandeja de conversaciones de Sofía para el equipo.
 */

interface Ayudas<E extends { Variables: object }> {
  deps: Dependencias
  actorDe: (c: Context<E>) => Actor | null
  responder: <T>(c: Context<E>, r: Resultado<T>) => Response
  sinSesion: (c: Context<E>) => Response
  cuerpo: (c: Context<E>) => Promise<unknown>
  limitar: (tipo: 'acceso') => (c: Context<E>, next: Next) => Promise<Response | void>
  ponerCookie: (c: Context<E>, nueva: SesionNueva) => void
}

/** Compara sin filtrar por tiempo cuántos caracteres coinciden. */
function iguales(a: string | null, b: string): boolean {
  if (a === null) return false
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Tope del webhook: 600 por minuto en total (Meta no manda tanto; esto frena a un atacante con la firma rota). */
const MAX_WEBHOOK_POR_MINUTO = 600

export function montarRutasWhatsapp<E extends { Variables: object }>(app: Hono<E>, a: Ayudas<E>) {
  const { deps, actorDe, responder, sinSesion, cuerpo } = a
  const meta = deps.config.whatsapp
  let minuto = 0
  let conteo = 0
  const excedeTope = () => {
    const ahora = Math.floor(deps.ahoraReal() / 60_000)
    if (ahora !== minuto) {
      minuto = ahora
      conteo = 0
    }
    return ++conteo > MAX_WEBHOOK_POR_MINUTO
  }

  // Verificación del webhook: Meta pide el `hub.challenge` de vuelta si el token es el nuestro.
  app.get('/v1/whatsapp/webhook', (c) => {
    if (!meta) return c.text('No encontrado', 404)
    const q = (n: string) => new URL(c.req.url).searchParams.get(n)
    if (q('hub.mode') === 'subscribe' && iguales(q('hub.verify_token'), meta.verifyToken)) {
      return c.text(q('hub.challenge') ?? '', 200)
    }
    return c.text('Prohibido', 403)
  })

  app.post('/v1/whatsapp/webhook', async (c) => {
    if (!meta) return c.text('No encontrado', 404)
    if (excedeTope()) return c.text('Demasiadas peticiones', 429)
    // La firma se calcula sobre el cuerpo tal como llegó.
    const crudo = await c.req.text()
    if (!firmaValida(crudo, c.req.header('X-Hub-Signature-256'), meta.appSecret)) {
      deps.registro('[whatsapp] webhook con firma inválida')
      return c.text('Firma inválida', 401)
    }
    let json: unknown
    try {
      json = JSON.parse(crudo)
    } catch {
      return c.json({ ok: true }) // firmado pero sin forma: nada que hacer, y Meta no debe reintentar
    }
    // Se guarda y se responde enseguida; el trabajador procesa en orden.
    await wa.registrarWebhook(deps, json)
    return c.json({ ok: true })
  })

  // Entrar con WhatsApp.
  app.use('/v1/acceso/whatsapp', a.limitar('acceso'))
  app.use('/v1/acceso/whatsapp/consultar', a.limitar('acceso'))
  app.post('/v1/acceso/whatsapp', async (c) => responder(c, await wa.iniciarReto(deps, await cuerpo(c))))
  app.post('/v1/acceso/whatsapp/consultar', async (c) => {
    const r = await wa.consultarReto(deps, await cuerpo(c))
    if (!r.ok) return responder(c, r)
    c.header('Cache-Control', 'no-store')
    if (r.valor.nueva) a.ponerCookie(c, r.valor.nueva)
    return c.json({ ok: true, valor: r.valor.estado })
  })

  // Bandeja de Sofía (solo equipo: el servicio lo revisa).
  const conSesion =
    <T>(fn: (actor: Actor, c: Context<E>) => Promise<Resultado<T>>) =>
    async (c: Context<E>) => {
      const actor = actorDe(c)
      if (!actor) return sinSesion(c)
      c.header('Cache-Control', 'no-store')
      return responder(c, await fn(actor, c))
    }
  const id = (c: Context<E>) => (c.req.param as (n: string) => string)('id')
  app.get('/v1/sofia/conversaciones', conSesion((x) => sofiaPanel.listarConversaciones(deps, x)))
  app.get('/v1/sofia/conversaciones/:id', conSesion((x, c) => sofiaPanel.obtenerConversacion(deps, x, id(c))))
  app.post('/v1/sofia/conversaciones/:id/tomar', conSesion((x, c) => sofiaPanel.tomarConversacion(deps, x, id(c))))
  app.post('/v1/sofia/conversaciones/:id/devolver', conSesion((x, c) => sofiaPanel.devolverASofia(deps, x, id(c))))
  app.post('/v1/sofia/conversaciones/:id/cerrar', conSesion((x, c) => sofiaPanel.cerrarConversacion(deps, x, id(c))))
  app.post('/v1/sofia/conversaciones/:id/responder', conSesion(async (x, c) => sofiaPanel.responderConversacion(deps, x, id(c), await cuerpo(c))))

}
