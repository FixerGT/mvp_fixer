import { PGlite } from '@electric-sql/pglite'
import { HttpRepository } from '@fixer/data'
import { prepararApi } from '../arranque'
import { configDePrueba, type ConfigApi } from '../config'
import { deCliente } from '../db/conexion'
import { sembrar } from '../db/semilla'
import type { EnviadorCodigos } from '../acceso/enviador'
import type { Dependencias } from '../servicios/base'

/**
 * API en proceso para pruebas: PGlite en memoria, migrada y con semilla una sola vez por archivo;
 * cada prueba trabaja sobre un clon (rápido y aislado). Sin red ni puertos.
 */

let base: Promise<PGlite> | null = null

function baseMigrada(): Promise<PGlite> {
  base ??= (async () => {
    const cliente = new PGlite()
    const c = deCliente(cliente)
    await c.migrar()
    await sembrar(c.db)
    return cliente
  })()
  return base
}

export const ORIGEN_WEB = 'http://127.0.0.1:3000'
export const URL_API = 'http://api.prueba'

export interface ApiDePrueba {
  app: Awaited<ReturnType<typeof prepararApi>>['app']
  deps: Awaited<ReturnType<typeof prepararApi>>['deps']
  /** Todo lo que la API escribió en su registro. */
  registro: string[]
  /** Códigos que «salieron» por el enviador (solo pruebas). */
  enviados: { telefono: string; codigo: string }[]
  /** Un navegador: `fetch` con sus propias cookies contra la app en proceso. */
  navegador(): { fetch: typeof fetch; cookies: Map<string, string>; repo: HttpRepository }
  cerrar(): Promise<void>
}

export async function apiDePrueba(
  op: {
    reloj?: () => string
    codigo?: string
    config?: Partial<ConfigApi>
    /** Otras dependencias (p. ej. la hora real de los enlaces). */
    deps?: Partial<Omit<Dependencias, 'config' | 'conexion'>>
  } = {},
): Promise<ApiDePrueba> {
  const cliente = (await (await baseMigrada()).clone()) as PGlite
  const conexion = deCliente(cliente)
  const registro: string[] = []
  const enviados: { telefono: string; codigo: string }[] = []
  const enviador: EnviadorCodigos = {
    async enviar({ telefono, codigo }) {
      enviados.push({ telefono, codigo })
    },
  }
  const { app, deps } = await prepararApi(
    configDePrueba({
      migrarAlArrancar: false,
      semillaAlArrancar: false,
      origenes: [ORIGEN_WEB],
      ...op.config,
    }),
    {
      conexion,
      enviador,
      registro: (l) => registro.push(l),
      ...(op.reloj ? { reloj: op.reloj } : {}),
      ...(op.codigo ? { generarCodigo: () => op.codigo! } : {}),
      ...op.deps,
    },
  )

  function navegador() {
    const cookies = new Map<string, string>()
    const f = (async (entrada: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      headers.set('Origin', ORIGEN_WEB)
      if (cookies.size) headers.set('Cookie', [...cookies].map(([k, v]) => `${k}=${v}`).join('; '))
      const res = await app.request(String(entrada), { ...init, headers })
      for (const linea of res.headers.getSetCookie()) {
        const [par, ...attrs] = linea.split(';')
        const [k, v] = par!.split('=') as [string, string]
        const borrar = attrs.some((a) => /max-age=0/i.test(a.trim())) || v === ''
        if (borrar) cookies.delete(k.trim())
        else cookies.set(k.trim(), v)
      }
      return res
    }) as typeof fetch
    return {
      fetch: f,
      cookies,
      repo: new HttpRepository({ baseUrl: URL_API, fetch: f, intervaloMs: 0, eventos: false }),
    }
  }

  return { app, deps, registro, enviados, navegador, cerrar: () => conexion.cerrar() }
}
