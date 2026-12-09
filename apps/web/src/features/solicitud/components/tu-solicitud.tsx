'use client'

import {
  ETIQUETA_FRECUENCIA,
  FIXO_CONFIG,
  etiquetaTurno,
  formatoFechaServicio,
  formatoQ,
  resumen,
  type Hogar,
  type ServicioCatalogo,
} from '@fixer/domain'
import { useState } from 'react'
import { Seccion } from '@/shared/ui/seccion'
import { Dialogo } from '@/shared/ui/dialogo'
import { Boton } from '@/shared/ui/boton'
import type { Borrador, Paso } from '../model/borrador'

export function TuSolicitud({
  borrador,
  hogar,
  servicios,
  paso,
  onIrPaso,
  onQuitarExtra,
  variant = 'sidebar',
  titulo = 'Tu solicitud',
}: {
  borrador: Borrador
  hogar: Hogar | null
  servicios: ServicioCatalogo[] | undefined
  paso: Paso
  onIrPaso: (p: Paso) => void
  onQuitarExtra: (servicioId: string) => void
  variant?: 'sidebar' | 'sheet'
  /** En el panel: «Solicitud de Carmen». */
  titulo?: string
}) {
  if (!servicios || !hogar) {
    return <aside className="h-48 animate-pulse rounded-card bg-soft" />
  }

  const snap = {
    tipo: hogar.tipo,
    habitaciones: hogar.habitaciones,
    banos: hogar.banos,
    niveles: hogar.niveles,
    mascotas: hogar.mascotas,
    municipioId: hogar.ubicacion.municipioId,
    zona: hogar.ubicacion.zona,
  }
  const r = resumen(borrador.items, servicios, snap, borrador.fecha || undefined)

  const contenido = (
    <Seccion className="p-6" titulo={titulo} id={`tu-solicitud-paso-${paso}`}>
      <ul className="space-y-3 text-[15px]">
        {hogar && (
          <li className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-ink">{hogar.alias}</p>
              <p className="text-mut text-[14px]">Casa</p>
            </div>
            <button
              type="button"
              onClick={() => onIrPaso(1)}
              className="shrink-0 text-[13px] font-semibold text-anil underline underline-offset-2"
            >
              Cambiar
            </button>
          </li>
        )}
        {r.lineas.map((l) => (
          <li key={l.servicioId} className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-ink">
                {l.nombre}
                {l.cantidad > 1 ? ` × ${l.cantidad}` : ''}
              </p>
              <p className="text-[14px] text-mut">
                {l.precioDesdeCentavos != null ? `Desde ${formatoQ(l.precioDesdeCentavos)}` : 'Precio por confirmar'}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {l.tipo === 'extra' ? (
                <button
                  type="button"
                  onClick={() => onQuitarExtra(l.servicioId)}
                  className="text-[13px] font-semibold text-coral-d"
                >
                  Quitar
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onIrPaso(2)}
                className="text-[13px] font-semibold text-anil underline underline-offset-2"
              >
                Cambiar
              </button>
            </div>
          </li>
        ))}
        {borrador.fecha && (
          <li>
            <p className="font-semibold text-ink first-letter:uppercase">
              {formatoFechaServicio(borrador.fecha)}
              {borrador.turno ? ` · ${etiquetaTurno(borrador.turno)}` : ''}
            </p>
            {borrador.frecuencia ? (
              <p className="text-[14px] text-mut">{ETIQUETA_FRECUENCIA[borrador.frecuencia]}</p>
            ) : null}
            <button
              type="button"
              onClick={() => onIrPaso(3)}
              className="mt-0.5 text-[13px] font-semibold text-anil underline underline-offset-2"
            >
              Cambiar
            </button>
          </li>
        )}
      </ul>
      <div className="mt-6 border-t border-line pt-4">
        <p className="text-[14px] text-mut">Total estimado</p>
        <p className="font-head text-[24px] font-bold text-ink">
          {r.desdeCentavos != null ? `Desde ${formatoQ(r.desdeCentavos)}` : 'Te confirmamos el precio'}
        </p>
        <p className="mt-1 text-[14px] text-mut">
          ~{Math.round(r.minutosEstimados / 60)} h · métodos: {FIXO_CONFIG.metodosPago.join(', ')}
        </p>
      </div>
    </Seccion>
  )

  if (variant === 'sheet') return contenido

  return (
    <aside className="sticky top-20 hidden w-[340px] md:block" aria-label={titulo}>
      {contenido}
    </aside>
  )
}

export function BarraTuSolicitud({
  borrador,
  hogar,
  servicios,
  paso,
  onIrPaso,
  onQuitarExtra,
}: {
  borrador: Borrador
  hogar: Hogar | null
  servicios: ServicioCatalogo[] | undefined
  paso: Paso
  onIrPaso: (p: Paso) => void
  onQuitarExtra: (servicioId: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const snap = hogar
    ? {
        tipo: hogar.tipo,
        habitaciones: hogar.habitaciones,
        banos: hogar.banos,
        niveles: hogar.niveles,
        mascotas: hogar.mascotas,
        municipioId: hogar.ubicacion.municipioId,
        zona: hogar.ubicacion.zona,
      }
    : null
  const r = servicios && snap ? resumen(borrador.items, servicios, snap, borrador.fecha || undefined) : null
  const lineas = (r?.lineas.length ?? 0) + (hogar ? 1 : 0)

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white md:hidden">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="flex h-16 w-full items-center justify-between px-4 text-left"
        >
          <span className="text-[15px] font-semibold">
            Tu solicitud · {lineas}
          </span>
          <span className="font-head text-[18px] font-bold text-anil">
            {r?.desdeCentavos != null ? `Desde ${formatoQ(r.desdeCentavos)}` : 'Ver resumen'}
          </span>
        </button>
      </div>
      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo="Tu solicitud" ancladoAbajo>
        <TuSolicitud
          borrador={borrador}
          hogar={hogar}
          servicios={servicios}
          paso={paso}
          onIrPaso={(p) => {
            onIrPaso(p)
            setAbierto(false)
          }}
          onQuitarExtra={onQuitarExtra}
          variant="sheet"
        />
        <Boton type="button" className="mt-4 w-full" onClick={() => setAbierto(false)}>
          Listo
        </Boton>
      </Dialogo>
    </>
  )
}
