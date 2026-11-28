'use client'

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Rol } from '../content/textos'

interface ContextoLanding {
  rol: Rol
  cambiarRol: (rol: Rol) => void
  /** Abre el diálogo "Ingresar". */
  abrirIngresar: () => void
  /** El diálogo se registra aquí al montarse. */
  registrarIngresar: (abrir: () => void) => void
}

const Contexto = createContext<ContextoLanding | null>(null)

/** Estado compartido del landing: rol elegido en el hero y apertura del diálogo "Ingresar". */
export function ProveedorLanding({ children }: { children: ReactNode }) {
  const [rol, setRol] = useState<Rol>('cliente')
  const abrir = useRef<() => void>(() => {})
  const registrarIngresar = useCallback((fn: () => void) => {
    abrir.current = fn
  }, [])
  const abrirIngresar = useCallback(() => abrir.current(), [])
  const valor = useMemo(
    () => ({ rol, cambiarRol: setRol, abrirIngresar, registrarIngresar }),
    [rol, abrirIngresar, registrarIngresar],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useLanding(): ContextoLanding {
  const ctx = useContext(Contexto)
  if (!ctx) throw new Error('useLanding debe usarse dentro de <ProveedorLanding>')
  return ctx
}
