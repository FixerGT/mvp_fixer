'use client'

import {
  etiquetaTurno,
  formatoFechaHora,
  formatoFechaServicio,
  nombreMunicipio,
  type Solicitud,
} from '@fixer/domain'
import type { ReactNode } from 'react'
import { Seccion } from '@/features/panel-shell/components/ui'
import { nombreServicio, useServicios } from '@/features/panel-shell/hooks/use-panel'

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-2">
      <dt className="text-mut">{etiqueta}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

export function DatosSolicitud({ s }: { s: Solicitud }) {
  const servicios = useServicios()
  const i = s.inmueble
  const inmueble = [
    i.tipo === 'casa' ? 'Casa' : 'Apartamento',
    `${i.habitaciones} ${i.habitaciones === 1 ? 'habitación' : 'habitaciones'}`,
    `${i.banos} ${i.banos === 1 ? 'baño' : 'baños'}`,
    i.niveles > 1 ? `${i.niveles} niveles` : null,
    i.mascotas ? 'con mascotas' : 'sin mascotas',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Seccion id="datos" titulo="Datos del servicio">
      <dl className="space-y-1.5">
        <Dato etiqueta="Servicio">{nombreServicio(s.servicioId, servicios)}</Dato>
        <Dato etiqueta="Cuándo">
          {mayuscula(formatoFechaServicio(s.fecha))}
          <br />
          <span className="text-mut">{etiquetaTurno(s.turno)}</span>
        </Dato>
        <Dato etiqueta="Dónde">
          {s.direccion}
          <br />
          <span className="text-mut">
            {nombreMunicipio(s.municipioId)}
            {s.zona ? `, zona ${s.zona}` : ''}
          </span>
        </Dato>
        {s.referencias && <Dato etiqueta="Referencias">{s.referencias}</Dato>}
        <Dato etiqueta="Inmueble">
          {inmueble}
          {i.notas && <span className="block text-mut">“{i.notas}”</span>}
        </Dato>
        <Dato etiqueta="Pedida">
          <time dateTime={s.creadaEn}>{formatoFechaHora(s.creadaEn)}</time>
        </Dato>
        <Dato etiqueta="Cliente ve">
          <a
            href={`/s/${s.token}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-anil underline-offset-2 hover:underline"
          >
            Enlace de seguimiento<span className="sr-only"> (abre en otra pestaña)</span>
          </a>
        </Dato>
      </dl>
    </Seccion>
  )
}
