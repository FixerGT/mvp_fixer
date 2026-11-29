'use client'

import { useSearchParams } from 'next/navigation'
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
  const siguiente = rutaSiguientePara('proveedor', params.get('siguiente'), '/proveedor')
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-8 pb-16 font-ui">
      <EntrarConCodigo tipo="proveedor" textos={ENTRADAS.proveedor} siguiente={siguiente} />
    </main>
  )
}
