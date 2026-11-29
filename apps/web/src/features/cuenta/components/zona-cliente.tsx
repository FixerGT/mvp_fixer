'use client'

import type { Cliente } from '@fixer/domain'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { repositorio, useEnCliente } from '@/shared/lib/repositorio'
import { sesionCliente } from '@/shared/lib/sesion'
import { ZONA } from '../content/textos'
import { useCuenta } from '../hooks/use-cuenta'
import { rutaEntrar } from '../model/volver'

interface CuentaActiva {
  token: string
  cliente: Cliente
  /** Cierra la sesión y lleva al inicio. */
  salir: () => Promise<void>
}

const Contexto = createContext<CuentaActiva | null>(null)

/** Cuenta del cliente dentro de /mi. Solo se usa debajo de <ZonaCliente>. */
export function useCuentaActiva(): CuentaActiva {
  const c = useContext(Contexto)
  if (!c) throw new Error('useCuentaActiva va dentro de <ZonaCliente>')
  return c
}

/** Marco de /mi: navegación y contenido. Cada página va envuelta en <ConCuenta>. */
export function ZonaCliente({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-5 pb-16 font-ui sm:pt-8">
      <Navegacion />
      {children}
    </div>
  )
}

/**
 * /mi necesita sesión: sin ella, manda a entrar y vuelve aquí después.
 * Va dentro de cada página (no en el layout) para que la página siempre se renderice.
 */
export function ConCuenta({ children }: { children: ReactNode }) {
  const enCliente = useEnCliente()
  return enCliente ? <ConSesion>{children}</ConSesion> : <CargandoZona />
}

function ConSesion({ children }: { children: ReactNode }) {
  const router = useRouter()
  const ruta = usePathname()
  const { token, cliente } = useCuenta()
  /** Al salir no se manda a entrar otra vez: se va al inicio. */
  const saliendo = useRef(false)

  useEffect(() => {
    if (cliente === null && !saliendo.current) router.replace(rutaEntrar(ruta))
  }, [cliente, ruta, router])

  if (!token || !cliente) return <CargandoZona />

  async function salir() {
    if (!token) return
    saliendo.current = true
    router.replace('/')
    await repositorio().cerrarSesion(token)
    sesionCliente.borrar()
  }

  return <Contexto value={{ token, cliente, salir }}>{children}</Contexto>
}

function CargandoZona() {
  return (
    <div className="mt-8" aria-busy="true" aria-label="Cargando tu cuenta">
      <div className="h-8 w-1/2 rounded bg-soft" />
      <div className="mt-6 grid gap-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 rounded-card bg-soft" />
        ))}
      </div>
    </div>
  )
}

function Navegacion() {
  const ruta = usePathname()
  return (
    <nav aria-label={ZONA.navegacion}>
      <ul className="grid grid-cols-3 gap-1 rounded-control bg-soft p-1">
        {ZONA.secciones.map((s) => {
          const actual = ruta === s.href
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                aria-current={actual ? 'page' : undefined}
                className={
                  'flex min-h-11 items-center justify-center rounded-[6px] px-2 text-center text-[15px] font-semibold transition-colors ' +
                  (actual ? 'bg-white text-anil shadow-sm' : 'text-mut hover:text-ink')
                }
              >
                {s.texto}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
