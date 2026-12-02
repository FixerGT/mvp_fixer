'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { ENTRADAS } from '../content/textos'
import { rutaSiguientePara } from '../lib/siguiente'
import { EntrarConCodigo } from './entrar-con-codigo'

/** `/proveedor/entrar`: teléfono → código. Solo entra quien ya fue aprobado. */
export function VistaEntrarProveedor() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-mut">Cargando…</p>}>
      <Contenido />
    </Suspense>
  )
}

function Contenido() {
  const params = useSearchParams()
  // Cada entrada nueva arranca de cero; con Atrás/Adelante sigue donde iba.
  const { bfcacheId } = useRouter()
  const siguiente = rutaSiguientePara('proveedor', params.get('siguiente'), '/proveedor')
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-8 pb-16 font-ui">
      <EntrarConCodigo key={bfcacheId} tipo="proveedor" textos={ENTRADAS.proveedor} siguiente={siguiente} />
    </main>
  )
}
