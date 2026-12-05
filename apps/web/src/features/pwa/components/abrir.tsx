'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { sesionActual } from '@/features/acceso/hooks/use-sesion'
import { ABRIR } from '../content/textos'
import { destinoAlAbrir } from '../model/abrir'

/** Inicio de Fixer instalado: lleva a cada quien a su pantalla según su sesión. */
export function Abrir() {
  const router = useRouter()
  useEffect(() => {
    router.replace(destinoAlAbrir(sesionActual()))
  }, [router])
  return (
    <main className="grid min-h-dvh place-items-center bg-bg font-ui text-mut" aria-busy="true">
      <p role="status">{ABRIR.abriendo}</p>
    </main>
  )
}
