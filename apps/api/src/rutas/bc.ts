import type { Actor } from '@fixer/domain'
import type { Context, Hono, Next } from 'hono'
import { z } from 'zod'
import { falla, type Dependencias, type Resultado } from '../servicios/base'
import { pasarelaDe } from '../pagos/pasarela'
import * as bc from '../servicios/bc'

/**
 * Rutas de los módulos de la BC. Quién actúa sale siempre de la cookie de sesión. Las rutas que no
 * piden sesión (lista de espera) tienen límite por IP; el resto exige sesión y cada paso revisa el
 * permiso (equipo, administración o dueño) en `@fixer/data/pasos`.
 */

interface Ayudas<E extends { Variables: object }> {
  deps: Dependencias
  actorDe: (c: Context<E>) => Actor | null
  responder: <T>(c: Context<E>, r: Resultado<T>) => Response
  sinSesion: (c: Context<E>) => Response
  cuerpo: (c: Context<E>) => Promise<unknown>
  limitar: (tipo: 'publico') => (c: Context<E>, next: Next) => Promise<Response | void>
}

export function montarRutasBc<E extends { Variables: object }>(app: Hono<E>, a: Ayudas<E>) {
  const { deps, actorDe, responder, sinSesion, cuerpo } = a

  /** Ruta con sesión: pasa el actor al servicio. */
  const conSesion =
    <T>(fn: (actor: Actor, c: Context<E>) => Promise<Resultado<T>>) =>
    async (c: Context<E>) => {
      const actor = actorDe(c)
      if (!actor) return sinSesion(c)
      return responder(c, await fn(actor, c))
    }
  const id = (c: Context<E>, nombre = 'id') => (c.req.param as (n: string) => string)(nombre)
  const texto = z.object({ resolucion: z.string().max(2_000) })
  const referencia = z.object({ referencia: z.string().max(80) })
  const ids = z.object({ ids: z.array(z.string().max(64)).max(200) })

  // Tarifario: el vigente es público (la web y Sofía lo usan para mostrar precios).
  app.get('/v1/tarifario', async (c) => c.json({ ok: true, valor: await bc.tarifarioVigente(deps) }))
  app.get('/v1/tarifarios', conSesion((x) => bc.listarTarifarios(deps, x)))
  app.post('/v1/tarifarios', conSesion(async (x, c) => bc.crearTarifario(deps, x, await cuerpo(c))))

  // Lista de espera: se anota cualquiera (con límite por IP); el equipo la ve y avisa.
  app.use('/v1/lista-espera', (c, next) => (c.req.method === 'POST' ? a.limitar('publico')(c, next) : next()))
  app.post('/v1/lista-espera', async (c) => responder(c, await bc.anotarListaEspera(deps, actorDe(c), await cuerpo(c))))
  app.get('/v1/lista-espera', conSesion((x) => bc.listarListaEspera(deps, x)))
  app.post(
    '/v1/lista-espera/avisadas',
    conSesion(async (x, c) => {
      const p = ids.safeParse(await cuerpo(c))
      return p.success ? bc.marcarListaEsperaAvisada(deps, x, p.data.ids) : falla('DATOS_INVALIDOS', 'Revisa los datos.')
    }),
  )

  // Créditos
  app.get('/v1/clientes/:id/creditos', conSesion((x, c) => bc.listarCreditos(deps, x, id(c))))
  app.post('/v1/creditos', conSesion(async (x, c) => bc.otorgarCredito(deps, x, await cuerpo(c))))

  // Quejas
  app.post('/v1/quejas', conSesion(async (x, c) => bc.registrarQueja(deps, x, await cuerpo(c))))
  app.get('/v1/quejas', conSesion((x) => bc.listarQuejas(deps, x)))
  app.post('/v1/quejas/:id/acuse', conSesion((x, c) => bc.acusarQueja(deps, x, id(c))))
  app.post(
    '/v1/quejas/:id/resolucion',
    conSesion(async (x, c) => {
      const p = texto.safeParse(await cuerpo(c))
      return p.success ? bc.resolverQueja(deps, x, id(c), p.data.resolucion) : falla('DATOS_INVALIDOS', 'Escribe cómo se resolvió.')
    }),
  )

  // Facturas
  app.get('/v1/clientes/:id/datos-factura', conSesion((x, c) => bc.obtenerDatosFactura(deps, x, id(c))))
  app.put('/v1/clientes/:id/datos-factura', conSesion(async (x, c) => bc.guardarDatosFactura(deps, x, id(c), await cuerpo(c))))
  app.get('/v1/facturas', conSesion((x) => bc.listarFacturas(deps, x)))
  app.get('/v1/solicitudes/:id/factura', conSesion((x, c) => bc.facturaDeSolicitud(deps, x, id(c))))
  app.post('/v1/facturas/:id/emision', conSesion(async (x, c) => bc.emitirFactura(deps, x, id(c), await cuerpo(c))))
  app.post('/v1/facturas/:id/anulacion', conSesion((x, c) => bc.anularFactura(deps, x, id(c))))

  // Pago al personal y liquidaciones
  app.get('/v1/ajustes/pago-personal', conSesion((x) => bc.obtenerPagoPersonal(deps, x)))
  app.put('/v1/ajustes/pago-personal', conSesion(async (x, c) => bc.guardarPagoPersonal(deps, x, await cuerpo(c))))
  app.post('/v1/liquidaciones/generar', conSesion((x) => bc.generarLiquidaciones(deps, x)))
  app.get('/v1/liquidaciones', conSesion((x) => bc.listarLiquidaciones(deps, x)))
  app.get('/v1/personal/:id/liquidaciones', conSesion((x, c) => bc.misLiquidaciones(deps, x, id(c))))
  app.post('/v1/liquidaciones/:id/aprobacion', conSesion((x, c) => bc.aprobarLiquidacion(deps, x, id(c))))
  app.post(
    '/v1/liquidaciones/:id/pago',
    conSesion(async (x, c) => {
      const p = referencia.safeParse(await cuerpo(c))
      return p.success ? bc.pagarLiquidacion(deps, x, id(c), p.data.referencia) : falla('DATOS_INVALIDOS', 'Escribe la referencia del pago.')
    }),
  )

  // Pagos: con el adaptador manual no hay enlace automático; el equipo lo pega en la solicitud.
  app.post(
    '/v1/pagos/enlace',
    conSesion(async (x) => {
      if (x.tipo !== 'agente' && x.tipo !== 'admin') return falla('SIN_PERMISO', 'Solo nuestro equipo puede hacer esto.')
      const r = await pasarelaDe(deps.config.pasarela).crearEnlace({ solicitudId: '', montoCentavos: 0, concepto: '', clienteNombre: '' })
      return { ok: true as const, valor: r }
    }),
  )
  // Aún no hay pasarela con avisos automáticos: se responde 501 para que nadie crea que cobra solo.
  app.post('/v1/pagos/webhook/:proveedor', (c) => c.json(falla('NO_IMPLEMENTADO', 'Todavía no hay pasarela conectada.'), 501))
}
