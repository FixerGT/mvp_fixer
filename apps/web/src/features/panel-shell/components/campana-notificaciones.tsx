'use client'

import { hoyEnGuatemala } from '@fixer/domain'
import Link from 'next/link'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import {
  contarAvisosSinLeer,
  leerAvisosLeidos,
  avisosLeidosServidor,
  listarAvisosNotificacion,
  marcarAvisosLeidos,
  suscribirAvisosLeidos,
} from '@/features/notificaciones/model/avisos'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { useConsulta } from '@/shared/lib/repositorio'
import { TipoRegistro } from './tipo-registro'
import { IconoCampana } from './iconos'

/** Campana con avisos del mock y marcado leído en localStorage. */
export function CampanaNotificaciones() {
  const [abierto, setAbierto] = useState(false)
  const leidos = useSyncExternalStore(suscribirAvisosLeidos, leerAvisosLeidos, avisosLeidosServidor)
  const idPanel = useId()
  const btnRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const solicitudes = useConsulta('notif:solicitudes', (r) => r.listarSolicitudes())
  const postulaciones = useConsulta('notif:postulaciones', (r) => r.listarPostulaciones())
  const hoy = hoyEnGuatemala(useAhora())

  const avisos =
    solicitudes && postulaciones !== undefined
      ? listarAvisosNotificacion(solicitudes, postulaciones, hoy)
      : []

  const sinLeer = contarAvisosSinLeer(avisos, leidos)

  useEffect(() => {
    if (!abierto) return
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setAbierto(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', alTecla)
    panelRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    return () => document.removeEventListener('keydown', alTecla)
  }, [abierto])

  const marcarLeidos = () => {
    const ids = avisos.map((a) => a.id)
    marcarAvisosLeidos(ids)
  }

  return (
    <div className="relative" data-tour="notificaciones">
      <button
        ref={btnRef}
        type="button"
        aria-expanded={abierto}
        aria-controls={idPanel}
        onClick={() => setAbierto((v) => !v)}
        className="relative flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft text-ink hover:text-anil"
        aria-label={sinLeer ? `Notificaciones, ${sinLeer} sin leer` : 'Notificaciones'}
      >
        <IconoCampana width={18} height={18} />
        {sinLeer > 0 && (
          <span className="absolute top-1.5 right-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-coral-d px-1 text-[10px] font-bold text-white">
            {sinLeer > 9 ? '9+' : sinLeer}
          </span>
        )}
      </button>
      {abierto && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-transparent"
          aria-label="Cerrar notificaciones"
          onClick={() => {
            setAbierto(false)
            btnRef.current?.focus()
          }}
        />
      )}
      <div
        ref={panelRef}
        id={idPanel}
        role="region"
        aria-label="Notificaciones"
        hidden={!abierto}
        className={`absolute top-[calc(100%+4px)] right-0 z-50 w-[min(360px,calc(100vw-24px))] rounded-card border border-line bg-white shadow-float ${
          abierto ? '' : 'pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
          <p className="font-semibold text-ink">Notificaciones</p>
          {avisos.length > 0 && (
            <button
              type="button"
              onClick={marcarLeidos}
              className="min-h-11 rounded-control px-2 text-[12px] font-semibold text-anil hover:bg-soft lg:min-h-9"
            >
              Marcar como leídas
            </button>
          )}
        </div>
        <ul className="max-h-[min(60dvh,360px)] overflow-y-auto p-2">
          {avisos.length === 0 ? (
            <li className="px-2 py-6 text-center text-[13px] text-mut">Nada pendiente por ahora.</li>
          ) : (
            avisos.map((a) => {
              const leido = leidos.has(a.id)
              return (
                <li key={a.id} className="mb-1 last:mb-0">
                  <Link
                    href={a.href}
                    onClick={() => {
                      marcarAvisosLeidos([a.id])
                      setAbierto(false)
                    }}
                    className={`flex min-h-11 flex-col gap-0.5 rounded-control px-2 py-2 hover:bg-soft ${
                      leido ? 'opacity-70' : ''
                    }`}
                  >
                    <TipoRegistro tipo={a.tipo} codigo={a.codigo} tamano="compacto" />
                    <span className="truncate text-[13px] font-semibold text-ink">{a.titulo}</span>
                    <span className="text-[12px] text-mut">{a.descripcion}</span>
                  </Link>
                </li>
              )
            })
          )}
        </ul>
      </div>
    </div>
  )
}