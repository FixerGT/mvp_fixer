'use client'

import {
  etiquetaTurno,
  formatoFechaHora,
  formatoFechaServicio,
  nombreMunicipio,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { resumenInmueble } from '@/features/equipo/model/presentacion'
import { IconoEnlaceExterno } from '@/features/panel-shell/components/iconos'
import { Seccion, claseBotonPanel } from '@/features/panel-shell/components/ui'
import { nombreServicio, useServicios } from '@/features/panel-shell/hooks/use-panel'
import { rutaClienteDesdePanel } from '@/features/seguimiento/model/enlaces-demo'
import { inmuebleVista, municipioSolicitud } from '@/shared/lib/solicitud-vista'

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
  const i = inmuebleVista(s)
  const zona = s.zona ?? s.hogarSnapshot.zona

  return (
    <div className="space-y-3">
      <Link href={rutaClienteDesdePanel(s.token)} className={claseBotonPanel('fantasma', '-ml-3')}>
        <IconoEnlaceExterno />
        Abrir enlace del cliente
      </Link>
      <Seccion id="datos" titulo="Datos del servicio">
        <dl className="space-y-1.5">
          <Dato etiqueta="Servicio">{nombreServicio(s.servicioId ?? '', servicios)}</Dato>
          <Dato etiqueta="Cuándo">
            {mayuscula(formatoFechaServicio(s.fecha))}
            <br />
            <span className="text-mut">{etiquetaTurno(s.turno)}</span>
          </Dato>
          <Dato etiqueta="Dónde">
            {s.direccion ?? ''}
            <br />
            <span className="text-mut">
              {nombreMunicipio(municipioSolicitud(s))}
              {zona ? `, zona ${zona}` : ''}
            </span>
          </Dato>
          {s.referencias && <Dato etiqueta="Referencias">{s.referencias}</Dato>}
          <Dato etiqueta="Inmueble">
            {resumenInmueble(i)}
            {i.notas && <span className="block text-mut">“{i.notas}”</span>}
          </Dato>
          <Dato etiqueta="Pedida">
            <time dateTime={s.creadaEn}>{formatoFechaHora(s.creadaEn)}</time>
          </Dato>
        </dl>
      </Seccion>
    </div>
  )
}
