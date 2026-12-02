'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { EnlaceDemo } from '@/features/demo/components/enlace-demo'
import { ENTRADAS } from '../content/textos'
import { rutaSiguientePara } from '../lib/siguiente'
import { EntrarConCodigo } from './entrar-con-codigo'

/** `/equipo/entrar`: teléfono → código. El rol (admin o agente) sale de la cuenta. */
export function VistaEntrarEquipo() {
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
  const siguiente = rutaSiguientePara('equipo', params.get('siguiente'), '/panel/resumen')
  return (
    <main className="mx-auto w-full max-w-lg px-4 pt-8 pb-16 font-ui md:pt-12">
      <EntrarConCodigo key={bfcacheId} tipo="equipo" textos={ENTRADAS.equipo} siguiente={siguiente} />
      <EnlaceDemo className="mt-10" />
    </main>
  )
}
