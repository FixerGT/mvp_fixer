'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { useEnCliente } from '@/shared/lib/repositorio'
import { RUTAS } from '@/shared/lib/rutas'
import { Boton } from '@/shared/ui/boton'
import { useSalir } from '../hooks/use-salir'
import { CuentaCompleta } from './completar-cuenta'
import { enTransicionDeSesion, useSesion } from '../hooks/use-sesion'
import { SegmentoProtegido } from './segmento-protegido'

/** /mi-hogar y subrutas exigen sesión de cliente. */
export function ProtegerCliente({ children }: { children: ReactNode }) {
  const sesion = useSesion()
  const router = useRouter()
  const pathname = usePathname()
  const enCliente = useEnCliente()
  const protegida = pathname.startsWith(RUTAS.miHogar) || pathname.startsWith(RUTAS.solicitar)
  const autorizado = sesion?.tipo === 'cliente'
  const sesionEquipo = sesion?.tipo === 'equipo'
  const salir = useSalir(`${RUTAS.ingresar}?siguiente=${encodeURIComponent(pathname)}`)

  useEffect(() => {
    if (!enCliente || !protegida || autorizado) return
    if (enTransicionDeSesion(pathname)) return
    if (sesionEquipo) return
    // Pedir una limpieza sin cuenta lleva a crearla; el resto de pantallas, a entrar.
    // Las dos entradas resuelven el caso contrario (ya tenía cuenta / aún no tiene).
    const entrada = pathname.startsWith(RUTAS.solicitar) ? RUTAS.crearCuenta : RUTAS.ingresar
    router.replace(`${entrada}?siguiente=${encodeURIComponent(pathname)}`)
  }, [enCliente, protegida, autorizado, sesionEquipo, router, pathname])

  if (!protegida) return children

  return (
    <SegmentoProtegido
      enCliente={enCliente}
      listo={autorizado}
      aviso={
        sesionEquipo ? (
          <main className="mx-auto max-w-lg px-4 py-12 text-center">
            <h1 className="font-head text-[24px] font-bold text-ink">Entraste como equipo Fixer</h1>
            <p className="mt-4 text-[15px] text-mut">
              Mi hogar es para clientes. Cierra esta sesión si quieres entrar con tu cuenta de cliente.
            </p>
            <Boton type="button" className="mt-8 w-full max-w-sm" onClick={() => void salir()}>
              Cerrar sesión y entrar como cliente
            </Boton>
          </main>
        ) : (
          <div className="grid min-h-[40vh] place-items-center text-mut" aria-busy="true">
            <p>Cargando…</p>
          </div>
        )
      }
    >
      {autorizado ? <CuentaCompleta clienteId={sesion.id}>{children}</CuentaCompleta> : children}
    </SegmentoProtegido>
  )
}
