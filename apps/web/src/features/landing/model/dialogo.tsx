'use client'

import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react'

interface ContextoLanding {
  abrirIngresar: () => void
  registrarIngresar: (abrir: () => void) => void
}

const Contexto = createContext<ContextoLanding | null>(null)

/** Estado compartido del landing: apertura del diálogo "Ingresar". */
export function ProveedorLanding({ children }: { children: ReactNode }) {
  const abrir = useRef<() => void>(() => {})
  const registrarIngresar = useCallback((fn: () => void) => {
    abrir.current = fn
  }, [])
  const abrirIngresar = useCallback(() => abrir.current(), [])
  const valor = useMemo(() => ({ abrirIngresar, registrarIngresar }), [abrirIngresar, registrarIngresar])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useLanding(): ContextoLanding {
  const ctx = useContext(Contexto)
  if (!ctx) throw new Error('useLanding debe usarse dentro de <ProveedorLanding>')
  return ctx
}