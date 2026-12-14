'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { SegundoPaso } from '@/features/cuenta/components/segundo-paso'
import { repositorio } from '@/shared/lib/repositorio'
import { useSesion } from '../hooks/use-sesion'
import { SEGUNDO_PASO_OBLIGATORIO } from '../content/textos'

type Estado = 'revisando' | 'pendiente' | 'listo'

/**
 * El equipo no entra al panel sin su segundo paso. Si falta, esta pantalla lo explica y deja
 * activarlo ahí mismo; al confirmar, el panel se abre sin volver a entrar.
 */
export function ExigeSegundoPaso({ children }: { children: ReactNode }) {
  const sesion = useSesion()
  const [estado, setEstado] = useState<Estado>('revisando')
  const id = sesion?.tipo === 'equipo' ? sesion.id : null

  useEffect(() => {
    if (!id) return
    let vigente = true
    void repositorio()
      .estadoSegundoPaso({ tipo: 'agente', id, nombre: '' })
      .then((r) => {
        if (vigente) setEstado(r.ok && r.valor.obligatorio && !r.valor.activo ? 'pendiente' : 'listo')
      })
    return () => {
      vigente = false
    }
  }, [id])

  if (!id) return <>{children}</>
  if (estado === 'listo') return <>{children}</>
  if (estado === 'revisando') {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg font-ui text-mut" aria-busy="true">
        <p>Cargando…</p>
      </div>
    )
  }
  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-bg px-4 py-10 font-ui">
      <h1 className="font-head text-2xl font-bold text-ink">{SEGUNDO_PASO_OBLIGATORIO.titulo}</h1>
      <p className="mt-2 text-[15px] text-mut">{SEGUNDO_PASO_OBLIGATORIO.texto}</p>
      <SegundoPaso actor={{ tipo: 'agente', id, nombre: '' }} alActivar={() => setEstado('listo')} />
    </main>
  )
}
