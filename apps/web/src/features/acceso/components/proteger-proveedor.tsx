'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { useEnCliente } from '@/shared/lib/repositorio'
import { Boton } from '@/shared/ui/boton'
import { useSalir } from '../hooks/use-salir'
import { enTransicionDeSesion, useSesion } from '../hooks/use-sesion'
import { SegmentoProtegido } from './segmento-protegido'

export function ProtegerProveedor({ children }: { children: ReactNode }) {
  const sesion = useSesion()
  const router = useRouter()
  const pathname = usePathname()
  const enCliente = useEnCliente()
  const autorizado = sesion?.tipo === 'proveedor'
  const otroTipo = sesion && sesion.tipo !== 'proveedor'
  const salir = useSalir(`/proveedor/entrar?siguiente=${encodeURIComponent(pathname)}`)

  useEffect(() => {
    if (!enCliente || autorizado || otroTipo) return
    if (enTransicionDeSesion(pathname)) return
    router.replace(`/proveedor/entrar?siguiente=${encodeURIComponent(pathname)}`)
  }, [enCliente, autorizado, otroTipo, router, pathname])

  return (
    <SegmentoProtegido
      enCliente={enCliente}
      listo={autorizado}
      aviso={
        otroTipo ? (
          <main className="mx-auto max-w-md px-4 py-12 text-center">
            <h1 className="font-head text-[24px] font-bold text-ink">Otra sesión activa</h1>
            <p className="mt-4 text-[15px] text-mut">Cierra sesión para entrar a Mis servicios.</p>
            <Boton type="button" className="mt-8 w-full" onClick={() => void salir()}>
              Cerrar sesión
            </Boton>
          </main>
        ) : (
          <div className="grid min-h-[40vh] place-items-center text-mut" aria-busy="true">
            <p>Cargando…</p>
          </div>
        )
      }
    >
      {children}
    </SegmentoProtegido>
  )
}
