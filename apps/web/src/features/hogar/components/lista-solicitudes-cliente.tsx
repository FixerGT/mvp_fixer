'use client'

import { FIXO_CONFIG, cotizacionVigente, formatoFechaServicio, puede, turno, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useState } from 'react'
import { EstadoChip } from '@/features/panel-shell/components/ui'
import { RUTAS } from '@/shared/lib/rutas'
import { claseBoton } from '@/shared/ui/boton'
import { Vacio } from '@/shared/ui/vacio'

const ACTIVAS = new Set(['solicitada', 'cotizada', 'confirmada', 'asignada', 'en_curso', 'finalizada'])

export function ListaSolicitudesCliente({
  solicitudes,
  ocultarNueva,
  titulo = 'Tus solicitudes',
}: {
  solicitudes: Solicitud[]
  ocultarNueva?: boolean
  titulo?: string
}) {
  const [pestaña, setPestaña] = useState<'activas' | 'historial'>('activas')
  const lista = solicitudes.filter((s) =>
    pestaña === 'activas' ? ACTIVAS.has(s.estado) : !ACTIVAS.has(s.estado),
  )

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-ui text-[18px] font-semibold">{titulo}</h2>
        {!ocultarNueva && (
          <Link href="/solicitar" className={claseBoton('secundario', 'min-h-11 px-4 text-[15px]')}>
            Nueva limpieza
          </Link>
        )}
      </div>
      <div role="tablist" aria-label="Activas o historial" className="flex gap-2">
        {(['activas', 'historial'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={pestaña === t}
            onClick={() => setPestaña(t)}
            className={`min-h-11 rounded-full px-4 text-[13px] font-semibold ${
              pestaña === t ? 'bg-anil text-white' : 'bg-soft text-mut'
            }`}
          >
            {t === 'activas' ? 'Activas' : 'Historial'}
          </button>
        ))}
      </div>
      {lista.length === 0 ? (
        <Vacio
          titulo={pestaña === 'activas' ? 'Nada activo' : 'Sin historial'}
          texto={
            pestaña === 'activas'
              ? 'Cuando pidas una limpieza, la verás aquí.'
              : 'Aquí verás tus servicios terminados o cancelados.'
          }
        />
      ) : (
        <ul className="divide-y divide-line rounded-card border border-line bg-white">
          {lista.map((s) => (
            <FilaSolicitud key={s.id} s={s} />
          ))}
        </ul>
      )}
      {pestaña === 'historial' && (
        <Link href={RUTAS.historial} className="inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4">
          Ver historial por casa y recibos
        </Link>
      )}
    </section>
  )
}

function rutaSeguimiento(s: Solicitud): string {
  return `/mi-hogar/servicios/${s.id}`
}

function FilaSolicitud({ s }: { s: Solicitud }) {
  const cot = cotizacionVigente(s)
  const puedeAceptar = s.estado === 'cotizada' && cot
  const puedeCalificar = puede(s, 'evaluar', 'cliente', FIXO_CONFIG).ok
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold tabular-nums text-anil-d">{s.codigo}</span>
        <EstadoChip estado={s.estado} />
      </div>
      <p className="text-[13px] text-mut">
        {formatoFechaServicio(s.fecha)} · {turno(s.turno).nombre}
      </p>
      <div className="flex flex-wrap gap-2">
        {puedeAceptar && (
          <Link href={rutaSeguimiento(s)} className={claseBoton('secundario', 'min-h-11 px-4 text-[15px]')}>
            Ver y aceptar cotización
          </Link>
        )}
        {!puedeAceptar && s.estado !== 'cancelada' && (
          <Link href={rutaSeguimiento(s)} className={claseBoton('secundario', 'min-h-11 px-4 text-[15px]')}>
            Ver detalle
          </Link>
        )}
        {puedeCalificar && (
          <Link href={rutaSeguimiento(s)} className={claseBoton('fantasma', 'min-h-11 px-4 text-[13px]')}>
            Calificar servicio
          </Link>
        )}
      </div>
    </li>
  )
}