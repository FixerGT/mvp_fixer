'use client'

import { MockRepository, almacenLocal, crearSemilla, type FixerRepository } from '@fixer/data'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/**
 * Punto único de acceso a datos para las pantallas.
 * Fase 1 (demo): MockRepository en el navegador.
 * Fase 2: se cambia por HttpRepository sin tocar las pantallas.
 */
let instancia: MockRepository | null = null

function relojE2E(): string {
  const f = (globalThis as { __FIXER_RELOJ?: () => string }).__FIXER_RELOJ
  return typeof f === 'function' ? f() : new Date().toISOString()
}

export function repositorio(): FixerRepository & { reiniciar(): void } {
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
    ref.current(repositorio()).then((datos) => {
      if (vivo) setEstado({ clave, datos })
    })
    return () => {
      vivo = false
    }
  }, [clave, version])
  return estado?.clave === clave ? estado.datos : undefined
}

/** true en el navegador después de hidratar (la demo vive en localStorage). */
export function useEnCliente(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
}
