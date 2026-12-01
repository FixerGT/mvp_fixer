'use client'

import { etiquetaTurno, hoyEnGuatemala, type Proveedor, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useId, useState } from 'react'
import { BotonWhatsApp } from '@/features/whatsapp/components/boton-whatsapp'
import {
  Cargando,
  EstadoChip,
  claseCampo,
  claseEtiqueta,
} from '@/features/panel-shell/components/ui'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { nombreServicio, useServicios } from '@/features/panel-shell/hooks/use-panel'
import { agendaProveedora } from '@/features/resumen/model/agenda'
import { inmuebleVista } from '@/shared/lib/solicitud-vista'
import { lugarCorto, primerNombre } from '@/features/resumen/model/resumen'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { etiquetaDia, resumenInmueble } from '../model/presentacion'

/**
 * Agenda de una proveedora, solo lectura: lo que tiene hoy y los días que siguen.
 * Iniciar y finalizar los marca el equipo de Fixer desde la solicitud.
 */
export function AgendaEquipo() {
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const servicios = useServicios()
  const hoy = hoyEnGuatemala(useAhora())
  const [elegida, setElegida] = useState<string | null>(null)
  const idSelector = useId()

  if (!proveedores || !solicitudes) return <Cargando />

  // Si nadie eligió, arranca con la primera persona activa que tenga servicios hoy
  // (o, si nadie, con quien tenga algo más adelante).
  const activas = proveedores.filter((p) => p.activo)
  const porDefecto =
    activas.find((p) => agendaProveedora(solicitudes, p.id, hoy)[0]?.fecha === hoy) ??
    activas.find((p) => agendaProveedora(solicitudes, p.id, hoy).length > 0) ??
    activas[0] ??
    proveedores[0]
  const proveedor = proveedores.find((p) => p.id === elegida) ?? porDefecto

  return (
    <div className="mx-auto flex h-full min-h-0 max-w-3xl flex-col overflow-y-auto px-4 py-4 lg:px-5" data-tour="agenda">
      <h1 className="font-ui text-[20px] font-semibold tracking-normal">Agenda</h1>
      <p className="mt-0.5 text-mut">
        Tu equipo de Fixer marca el inicio y el fin de cada servicio.
      </p>

      {!proveedor ? (
        <div className="mt-4 rounded-card border border-line bg-white">
          <Vacio titulo="Aún no hay proveedoras" texto="Cuando haya equipo, su agenda sale aquí." />
        </div>
      ) : (
        <>
          <div className="mt-4 max-w-sm">
            <label htmlFor={idSelector} className={claseEtiqueta}>
              Proveedora
            </label>
            <select
              id={idSelector}
              value={proveedor.id}
              onChange={(e) => setElegida(e.target.value)}
              className={claseCampo}
            >
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                  {p.activo ? '' : ' (inactiva)'}
                </option>
              ))}
            </select>
          </div>
          <Dias
            proveedor={proveedor}
            solicitudes={solicitudes}
            hoy={hoy}
            nombreDe={(s) => nombreServicio(s.servicioId ?? '', servicios)}
          />
        </>
      )}
    </div>
  )
}

function Dias({
  proveedor,
  solicitudes,
  hoy,
  nombreDe,
}: {
  proveedor: Proveedor
  solicitudes: Solicitud[]
  hoy: string
  nombreDe: (s: Solicitud) => string
}) {
  const dias = agendaProveedora(solicitudes, proveedor.id, hoy)
  if (dias.length === 0) {
    return (
      <div className="mt-4 rounded-card border border-line bg-white">
        <Vacio
          titulo="Sin servicios por delante"
          texto={`${proveedor.nombre} no tiene servicios hoy ni en los próximos días.`}
        />
      </div>
    )
  }
  return (
    <div className="mt-4 space-y-5">
      {dias.map(({ fecha, servicios }) => (
        <section key={fecha} aria-labelledby={`dia-${fecha}`}>
          <h2 id={`dia-${fecha}`} className="font-ui text-[15px] font-semibold tracking-normal">
            {etiquetaDia(fecha, hoy)}
          </h2>
          <ul className="mt-2 space-y-2">
            {servicios.map((s) => (
              <li key={s.id} className="rounded-card border border-line bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/panel/solicitud/${s.id}`}
                    className="inline-flex min-h-11 items-center font-semibold text-anil-d tabular-nums underline-offset-2 hover:underline lg:min-h-0"
                  >
                    {s.codigo}
                    <span className="sr-only"> (abre la solicitud)</span>
                  </Link>
                  <EstadoChip estado={s.estado} />
                </div>
                <p className="mt-1 font-semibold">{etiquetaTurno(s.turno)}</p>
                <p className="mt-0.5">
                  {nombreDe(s)} · {primerNombre(s.cliente?.nombre ?? 'Cliente')}
                </p>
                <p className="mt-0.5 text-mut">
                  {lugarCorto(s)} · {s.direccion ?? ''}
                </p>
                <p className="mt-0.5 text-mut">{resumenInmueble(inmuebleVista(s))}</p>
                <div className="mt-3">
                  <BotonWhatsApp s={s} proveedor={proveedor.nombre} principal={false} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
