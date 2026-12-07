'use client'

import { formatoQ, type Actor } from '@fixer/domain'
import Link from 'next/link'
import { useId, type ReactNode } from 'react'
import { RUTAS } from '@/shared/lib/rutas'
import { ACCESOS, INICIO } from '../content/textos'
import { useCalificaciones, useDisponibilidad, useGanancias } from '../hooks/use-dia-a-dia'

/**
 * Accesos del inicio del personal: agenda, ganancias, calificaciones y disponibilidad, cada uno
 * con un dato corto. Si un dato todavía no se puede leer, el acceso queda sin él.
 */
export function AccesosDelDia({ actor, className }: { actor: Actor; className?: string }) {
  const disponibilidad = useDisponibilidad(actor)
  const ganancias = useGanancias(actor)
  const calificaciones = useCalificaciones(actor)
  const tituloId = useId()

  const enPausa = disponibilidad?.ok === true && disponibilidad.valor.enPausa
  const semana = ganancias?.ok ? ACCESOS.gananciasSemana(formatoQ(ganancias.valor.semana.totalCentavos)) : null
  const promedio = calificaciones?.ok ? calificaciones.valor.reputacion.promedio : undefined

  return (
    <nav aria-labelledby={tituloId} data-tour="accesos-personal" className={className}>
      <h2 id={tituloId} className="font-head text-[20px] font-bold text-ink">
        {INICIO.accesos}
      </h2>
      <ul className="mt-4 grid grid-cols-2 gap-3">
        <Acceso href={RUTAS.agendaPersonal} titulo={ACCESOS.agenda} icono={<IconoAgenda />}>
          {ACCESOS.agendaTexto}
        </Acceso>
        <Acceso href={RUTAS.ganancias} titulo={ACCESOS.ganancias} icono={<IconoGanancias />}>
          {semana}
        </Acceso>
        <Acceso href={RUTAS.calificaciones} titulo={ACCESOS.calificaciones} icono={<IconoEstrella />}>
          {promedio === undefined
            ? null
            : promedio == null
              ? ACCESOS.calificacionNueva
              : ACCESOS.calificacionTexto(promedio.toFixed(1))}
        </Acceso>
        <Acceso
          href={RUTAS.disponibilidad}
          titulo={ACCESOS.disponibilidad}
          icono={<IconoReloj />}
          destacado={enPausa}
        >
          {enPausa ? ACCESOS.disponibilidadPausa : ACCESOS.disponibilidadTexto}
        </Acceso>
      </ul>
    </nav>
  )
}

function Acceso({
  href,
  titulo,
  icono,
  destacado = false,
  children,
}: {
  href: string
  titulo: string
  icono: ReactNode
  destacado?: boolean
  children?: ReactNode
}) {
  return (
    <li>
      <Link
        href={href}
        className={`flex h-full min-h-24 flex-col gap-1 rounded-card border bg-white p-3 transition-colors hover:border-anil hover:bg-anil-l/40 ${
          destacado ? 'border-sol-d' : 'border-line'
        }`}
      >
        <span className="text-anil" aria-hidden>
          {icono}
        </span>
        <span className="text-[16px] font-bold text-ink">{titulo}</span>
        {children && (
          <span className={`text-[14px] leading-snug ${destacado ? 'font-semibold text-sol-d' : 'text-mut'}`}>
            {children}
          </span>
        )}
      </Link>
    </li>
  )
}

const trazo = {
  viewBox: '0 0 24 24',
  className: 'h-6 w-6',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

function IconoAgenda() {
  return (
    <svg {...trazo}>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4M8 14h3M8 17h6" />
    </svg>
  )
}

function IconoGanancias() {
  return (
    <svg {...trazo}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 9.5v5M18 9.5v5" />
    </svg>
  )
}

function IconoEstrella() {
  return (
    <svg {...trazo}>
      <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
    </svg>
  )
}

function IconoReloj() {
  return (
    <svg {...trazo}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}
