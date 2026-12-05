'use client'

import { etiquetaTurno, formatoFechaServicio, resumen, type ServicioCatalogo, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useConsulta } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { inmuebleVista } from '@/shared/lib/solicitud-vista'
import { CHAT } from '@/features/chat/content/textos'

export function TarjetaServicioProveedor({
  solicitud: s,
  catalogo,
  proveedorId,
  mensajesNuevos = 0,
  principal = false,
}: {
  solicitud: Solicitud
  catalogo: ServicioCatalogo[]
  proveedorId: string
  mensajesNuevos?: number
  /** Solo el servicio que sigue lleva el botón principal de la pantalla. */
  principal?: boolean
}) {
  const r = resumen(s.items, catalogo, s.hogarSnapshot)
  const hogar = useConsulta(`hogar-proveedor:${s.id}`, (repo) =>
    repo.obtenerHogarPara(s.hogarId, s.id, { tipo: 'proveedor', id: proveedorId }),
  )
  const i = inmuebleVista(s)
  const zona = s.hogarSnapshot.zona ? `zona ${s.hogarSnapshot.zona}` : ''

  return (
    <article className="rounded-card border border-line bg-white p-4">
      <p className="font-semibold text-ink">
        {formatoFechaServicio(s.fecha)} · {etiquetaTurno(s.turno)}
      </p>
      <p className="mt-1 text-[16px] text-mut">
        {zona} · {i.tipo === 'casa' ? 'Casa' : 'Apto'} · {i.habitaciones} hab
      </p>
      <p className="mt-1 text-[15px]">{r.lineas.map((l) => l.nombre).join(' · ')}</p>
      {(s.reprogramaciones?.length ?? 0) > 0 && (
        <p className="mt-1 text-[15px] font-semibold text-sol-d">
          Cambió de fecha: antes {formatoFechaServicio(s.reprogramaciones!.at(-1)!.de.fecha)}
        </p>
      )}
      <p className="mt-2 text-[15px] text-mut">
        {hogar === undefined
          ? '…'
          : hogar?.privado?.direccion
            ? hogar.privado.direccion
            : 'La dirección aparece el día anterior'}
      </p>
      {mensajesNuevos > 0 && (
        <p className="mt-2 text-[15px] font-semibold text-coral-d">{CHAT.nuevos(mensajesNuevos)}</p>
      )}
      <Link href={`/proveedor/servicio/${s.id}`} className={`mt-4 inline-flex ${claseBoton(principal ? 'principal' : 'secundario', 'w-full')}`}>
        Abrir servicio
      </Link>
    </article>
  )
}