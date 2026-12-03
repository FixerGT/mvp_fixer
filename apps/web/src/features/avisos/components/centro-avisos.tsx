'use client'

import { formatoFechaHora, type AvisoCliente } from '@fixer/domain'
import Link from 'next/link'
import { useMemo } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useEnCliente } from '@/shared/lib/repositorio'
import { Boton } from '@/shared/ui/boton'
import { Vacio } from '@/shared/ui/vacio'
import { AVISOS } from '../content/textos'
import { useAvisos } from '../hooks/use-avisos'

function Cargando() {
  return (
    <p className="p-6 text-mut" aria-busy="true">
      {AVISOS.cargando}
    </p>
  )
}

/** Centro de avisos del cliente: cada paso de sus servicios, con no leídos y enlace. */
export function CentroAvisos() {
  const enCliente = useEnCliente()
  const sesion = useSesion()
  if (!enCliente || sesion?.tipo !== 'cliente') return <Cargando />
  return <Lista clienteId={sesion.id} />
}

function Lista({ clienteId }: { clienteId: string }) {
  const actor = useMemo(() => ({ tipo: 'cliente' as const, id: clienteId, nombre: '' }), [clienteId])
  const { avisos, sinLeer, marcar } = useAvisos(actor)
  if (!avisos) return <Cargando />

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 font-ui md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-head text-[28px] font-bold text-ink md:text-[32px]">{AVISOS.titulo}</h1>
        {sinLeer > 0 && (
          <Boton variante="fantasma" className="min-h-11! px-3!" onClick={() => void marcar('todos')}>
            {AVISOS.marcarTodo}
          </Boton>
        )}
      </div>

      {avisos.length === 0 ? (
        <div className="mt-8">
          <Vacio titulo={AVISOS.vacio} texto={AVISOS.vacioTexto} />
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded-card border border-line bg-white" aria-label={AVISOS.titulo}>
          {avisos.map((a) => (
            <FilaAviso key={a.id} aviso={a} onAbrir={() => void marcar([a.id])} />
          ))}
        </ul>
      )}
    </main>
  )
}

function FilaAviso({ aviso: a, onAbrir }: { aviso: AvisoCliente; onAbrir: () => void }) {
  return (
    <li>
      <Link
        href={a.ruta}
        onClick={onAbrir}
        className={`flex gap-3 px-4 py-4 hover:bg-soft ${a.leido ? '' : 'bg-anil-l/30'}`}
      >
        <span
          aria-hidden
          className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${a.leido ? 'bg-transparent' : 'bg-coral-d'}`}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className={`text-[16px] text-ink ${a.leido ? 'font-medium' : 'font-bold'}`}>
              {!a.leido && <span className="sr-only">{AVISOS.nuevo}: </span>}
              {a.titulo}
            </span>
            <span className="text-[13px] text-mut tabular-nums">{formatoFechaHora(a.en)}</span>
          </span>
          <span className="mt-0.5 block text-[15px] text-mut">
            {a.texto} <span className="tabular-nums">· {a.codigo}</span>
          </span>
        </span>
      </Link>
    </li>
  )
}
