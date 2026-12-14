'use client'

import { FIXO_CONFIG } from '@fixer/domain'
import {
  HttpRepository,
  MockRepository,
  almacenLocal,
  crearSemilla,
  type FixerRepository,
} from '@fixer/data'
import { useEffect, useRef, useState } from 'react'
import './uuid-respaldo'
import './zod-sin-eval'
import { CLAVE_DATOS_DEMO } from '@/features/acceso/lib/claves'

/**
 * Punto único de acceso a datos para las pantallas. Se elige con `NEXT_PUBLIC_FIXER_DATOS`:
 *  - `mock` (por defecto): MockRepository, todo en el navegador (`localStorage`).
 *  - `http`: HttpRepository contra `apps/api` en `NEXT_PUBLIC_FIXER_API_URL`, con la sesión en
 *    una cookie httpOnly. Las pantallas no cambian.
 */
export const MODO_DATOS: 'mock' | 'http' = process.env.NEXT_PUBLIC_FIXER_DATOS === 'http' ? 'http' : 'mock'

/** Respaldo en modo `http` si no llegan eventos del servidor (SSE): cada cuánto se consulta (ms). */
const INTERVALO_HTTP_MS = Number(process.env.NEXT_PUBLIC_FIXER_INTERVALO_MS ?? 15_000)

let instancia: MockRepository | null = null
let instanciaHttp: HttpRepository | null = null

function relojFijado(): string | null {
  const f = (globalThis as { __FIXER_RELOJ?: () => string }).__FIXER_RELOJ
  return typeof f === 'function' ? f() : null
}

function relojE2E(): string {
  return relojFijado() ?? new Date().toISOString()
}

/** El código del piloto lo confirma el servidor. En la página no aparece. */
async function codigoDePiloto(codigo: string): Promise<boolean> {
  if (!/^\d{6}$/.test(codigo)) return false
  try {
    const respuesta = await fetch('/api/piloto/comprobar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ codigo }),
    })
    if (!respuesta.ok) return false
    const cuerpo = (await respuesta.json()) as { aceptado?: boolean }
    return cuerpo.aceptado === true
  } catch {
    return false
  }
}

export function repositorio(): FixerRepository & { reiniciar(): void } {
  if (MODO_DATOS === 'http') {
    instanciaHttp ??= new HttpRepository({
      baseUrl: process.env.NEXT_PUBLIC_FIXER_API_URL ?? 'http://127.0.0.1:3510',
      intervaloMs: Number.isFinite(INTERVALO_HTTP_MS) ? INTERVALO_HTTP_MS : 15_000,
      // Solo las pruebas e2e fijan la hora; la API la acepta únicamente en modo de pruebas.
      reloj: relojFijado,
    })
    return instanciaHttp
  }
  if (!instancia) {
    const base = new MockRepository({
      // v4: incluye la cuenta de prueba. Quien ya abrió una versión anterior empieza de cero.
      almacen: almacenLocal(CLAVE_DATOS_DEMO),
      semilla: () => crearSemilla(),
      reloj: relojE2E,
      // El precio sale del tarifario al pedir; solo lo raro pasa por cotización del equipo.
      precioAutomatico: true,
      // La demo muestra también «Con ofertas»; en producción la API lo tiene apagado (la BC fija el precio).
      config: { ...FIXO_CONFIG, modos: { ...FIXO_CONFIG.modos, disponibles: ['rapido', 'ofertas'] } },
    })
    const verificar = base.verificarCodigo.bind(base)
    base.verificarCodigo = async (input) => {
      if (await codigoDePiloto(input.codigo)) {
        return base.entrarConCodigoDePiloto({ tipo: input.tipo, telefono: input.telefono })
      }
      return verificar(input)
    }
    instancia = base
  }
  return instancia
}

/** Número que cambia cada vez que cambian los datos; sirve para recargar consultas. */
function useVersionDatos(): number {
  const [version, setVersion] = useState(0)
  useEffect(() => repositorio().suscribir(() => setVersion((v) => v + 1)), [])
  return version
}

/**
 * Lee datos del repositorio y se actualiza solo cuando cambian.
 * `clave` identifica la consulta (p. ej. `solicitud:${id}`): si cambia, se vuelve a leer.
 * Devuelve `undefined` mientras carga.
 */
export function useConsulta<T>(clave: string, consulta: (r: FixerRepository) => Promise<T>) {
  const version = useVersionDatos()
  const [estado, setEstado] = useState<{ clave: string; datos: T } | undefined>(undefined)
  const ref = useRef(consulta)
  useEffect(() => {
    ref.current = consulta
  })
  useEffect(() => {
    let vivo = true
    ref.current(repositorio()).then(
      (datos) => {
        if (vivo) setEstado({ clave, datos })
      },
      (e: unknown) => {
        // Modo http: red, sesión caída o algo que el servidor aún no tiene.
        // La pantalla sigue «cargando» en vez de romperse; queda el aviso en la consola.
        avisarFallo(clave, e)
        if (codigoDeError(e) === 'SIN_SESION') {
          // localStorage decía que había sesión, pero la cookie de la API no: sin esto la
          // pantalla se queda en «Cargando…» para siempre.
          invalidarSesionLocal()
        }
      },
    )
    return () => {
      vivo = false
    }
  }, [clave, version])
  return estado?.clave === clave ? estado.datos : undefined
}

const avisados = new Set<string>()

function codigoDeError(e: unknown): string {
  return (e as { error?: { codigo?: string } })?.error?.codigo ?? 'ERROR'
}

/** Quita la sesión del navegador cuando la API responde SIN_SESION (p. ej. host distinto). */
function invalidarSesionLocal() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem('fixer-sesion')
  } catch {
    /* sin almacenamiento */
  }
  window.dispatchEvent(new Event('fixer-sesion-cambio'))
}

/** Avisa una vez por consulta (sin datos de la respuesta). */
export function avisarFallo(clave: string, e: unknown) {
  const codigo = codigoDeError(e)
  const id = `${clave.split(':')[0]}:${codigo}`
  if (avisados.has(id)) return
  avisados.add(id)
  console.warn(`[fixer] no se pudo leer «${clave.split(':')[0]}»: ${codigo}`)
}

/** true en el navegador después de hidratar (la demo vive en localStorage). */
export { useEnCliente } from './en-cliente'
