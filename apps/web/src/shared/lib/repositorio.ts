'use client'

import {
  HttpRepository,
  MockRepository,
  almacenLocal,
  crearSemilla,
  type FixerRepository,
} from '@fixer/data'
import { useEffect, useRef, useState } from 'react'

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
  instancia ??= new MockRepository({
    almacen: almacenLocal('fixer-demo-v3'),
    semilla: () => crearSemilla(),
    reloj: relojE2E,
  })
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
      // Modo http: falla de red o algo que el servidor aún no tiene (NO_IMPLEMENTADO).
      // La pantalla sigue «cargando» en vez de romperse; queda el aviso en la consola.
      (e: unknown) => avisarFallo(clave, e),
    )
    return () => {
      vivo = false
    }
  }, [clave, version])
  return estado?.clave === clave ? estado.datos : undefined
}

const avisados = new Set<string>()

/** Avisa una vez por consulta (sin datos de la respuesta). */
export function avisarFallo(clave: string, e: unknown) {
  const codigo = (e as { error?: { codigo?: string } })?.error?.codigo ?? 'ERROR'
  const id = `${clave.split(':')[0]}:${codigo}`
  if (avisados.has(id)) return
  avisados.add(id)
  console.warn(`[fixer] no se pudo leer «${clave.split(':')[0]}»: ${codigo}`)
}

/** true en el navegador después de hidratar (la demo vive en localStorage). */
export { useEnCliente } from './en-cliente'
