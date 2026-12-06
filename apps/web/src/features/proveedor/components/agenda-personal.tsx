'use client'

import {
  FIXO_CONFIG,
  enlaceGoogleCalendar,
  enlaceGoogleMaps,
  etiquetaTurno,
  formatoFechaServicio,
  nombreMunicipio,
  resumen,
  situacionChat,
  textoIcs,
  type Actor,
  type DatosEventoCalendario,
  type ServicioCatalogo,
} from '@fixer/domain'
import type { ServicioEnAgenda } from '@fixer/data'
import Link from 'next/link'
import { useState } from 'react'
import { useActorPersonal } from '@/features/ofertas/hooks/use-personal'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { RUTAS } from '@/shared/lib/rutas'
import { Alerta } from '@/shared/ui/alerta'
import { AGENDA } from '../content/textos'
import { useAgenda } from '../hooks/use-dia-a-dia'
import { AvisoPausa } from './aviso-pausa'

/**
 * Agenda del personal: hoy y los próximos días, turno por turno. Marca los días libres, los
 * turnos que no trabaja y la pausa. Cada servicio muestra al cliente por su nombre de pila y la
 * dirección solo cuando ya le toca verla (regla de la casa, en el repositorio).
 */
export function AgendaPersonal() {
  const enCliente = useEnCliente()
  const actor = useActorPersonal()
  const agenda = useAgenda(actor)
  const catalogo = useConsulta('servicios', (r) => r.listarServicios())
  const [elegida, setElegida] = useState<string | null>(null)

  if (!enCliente || !actor || agenda === undefined || agenda === null || !catalogo) {
    return <p className="py-8 text-center text-mut">Cargando…</p>
  }
  if (!agenda.ok) return <Alerta mensaje={agenda.error.mensaje} />
  const { dias, enPausa } = agenda.valor
  const hoy = dias.find((d) => d.esHoy)?.fecha ?? dias[0]?.fecha ?? null
  const visible = dias.some((d) => d.fecha === elegida) ? elegida : hoy

  return (
    <div className="space-y-6">
      {enPausa && <AvisoPausa />}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Link
          href={RUTAS.disponibilidad}
          className="inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4"
        >
          {AGENDA.cambiar}
        </Link>
        <SuscribirCalendario actor={actor} />
      </div>
      {dias.length > 0 && (
        <div className="hidden gap-2 lg:flex lg:flex-wrap" role="tablist" aria-label="Días de la agenda">
          {dias.map((d) => {
            const activo = d.fecha === visible
            return (
              <button
                key={d.fecha}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setElegida(d.fecha)}
                className={`min-h-11 rounded-full px-4 text-[14px] font-semibold ${
                  activo ? 'bg-anil text-white' : 'bg-soft text-ink hover:bg-anil-l'
                }`}
              >
                {d.esHoy ? `${AGENDA.hoy} · ` : ''}
                <span className="first-letter:uppercase">{formatoFechaServicio(d.fecha)}</span>
              </button>
            )
          })}
        </div>
      )}
      <ol className="grid gap-4">
        {dias.map((d) => {
          const titulo = formatoFechaServicio(d.fecha)
          return (
            <li key={d.fecha} className={d.fecha === visible ? 'min-w-0' : 'min-w-0 lg:hidden'}>
              <section
                aria-labelledby={`dia-${d.fecha}`}
                className={`h-full rounded-card border bg-white p-4 ${d.esHoy ? 'border-2 border-anil' : 'border-line'}`}
              >
                <h2 id={`dia-${d.fecha}`} className="flex flex-wrap items-baseline gap-x-2 text-[17px] font-bold text-ink">
                  {d.esHoy && <span className="text-anil">{AGENDA.hoy} ·</span>}
                  <span className="first-letter:uppercase">{titulo}</span>
                </h2>
                {d.libre && (
                  <p className="mt-2 inline-flex rounded-full bg-soft px-3 py-1 text-[14px] font-semibold text-mut">
                    {d.libre === 'dia_libre' ? AGENDA.diaLibre : AGENDA.noTrabaja}
                  </p>
                )}
                <ul className="mt-3 space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
                  {d.turnos.map((t) => (
                    <li key={t.turno}>
                      <p className="text-[14px] font-semibold text-mut">{etiquetaTurno(t.turno)}</p>
                      {t.servicios.length === 0 ? (
                        <p className="mt-1 text-[15px] text-mut">
                          {d.libre ? '—' : t.trabaja ? AGENDA.libre : AGENDA.noTrabajaTurno}
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {t.servicios.map((x) => (
                            <li key={x.solicitud.id}>
                              <ServicioDelTurno servicio={x} catalogo={catalogo} proveedorId={actor.id} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Enlace firmado en la API, o un archivo en la demo. No se escribe la dirección en ningún lado. */
function SuscribirCalendario({ actor }: { actor: Actor }) {
  const cal = useConsulta(`calendario:${actor.id}`, (r) => r.calendarioPersonal(actor.id, actor))
  if (!cal?.ok) return null
  const { url, eventos } = cal.valor
  if (url) {
    return (
      <a href={url} className="inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4">
        {AGENDA.suscribir}
      </a>
    )
  }
  return (
    <button
      type="button"
      onClick={() => descargarIcs(textoIcs(eventos))}
      className="inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4"
    >
      {AGENDA.descargar}
    </button>
  )
}

function descargarIcs(texto: string) {
  const blob = new Blob([texto], { type: 'text/calendar;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = 'fixer-agenda.ics'
  a.click()
  URL.revokeObjectURL(href)
}

/** Acciones compactas dentro de la agenda (ninguna es la principal de la pantalla). */
const ACCION =
  'inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-bold text-anil hover:bg-anil-l'

function ServicioDelTurno({
  servicio: { solicitud: s, cliente },
  catalogo,
  proveedorId,
}: {
  servicio: ServicioEnAgenda
  catalogo: ServicioCatalogo[]
  proveedorId: string
}) {
  const hogar = useConsulta(`hogar-proveedor:${s.id}`, (r) =>
    r.obtenerHogarPara(s.hogarId, s.id, { tipo: 'proveedor', id: proveedorId }),
  )
  const r = resumen(s.items, catalogo, s.hogarSnapshot)
  const municipio = nombreMunicipio(s.hogarSnapshot.municipioId)
  const zona = s.hogarSnapshot.zona ? `, zona ${s.hogarSnapshot.zona}` : ''
  const lugar = `${municipio}${zona}`
  const privado = hogar?.privado ?? null
  const calle = privado?.direccion.trim() ?? ''
  const evento: DatosEventoCalendario = {
    id: s.id,
    titulo: cliente ? `Limpieza · ${cliente}` : 'Limpieza',
    fecha: s.fecha,
    turno: s.turno,
    detalle: s.hogarSnapshot.zona ? `Zona ${s.hogarSnapshot.zona}, ${municipio}` : municipio,
    ...(calle ? { lugar: calle } : {}),
  }
  const chatAbierto = situacionChat(s, new Date().toISOString(), FIXO_CONFIG).estado === 'abierto'
  const ruta = `/proveedor/servicio/${s.id}`

  return (
    <article className="rounded-control border border-line bg-bg p-3">
      {cliente && <p className="font-semibold text-ink">{AGENDA.cliente(cliente)}</p>}
      <p className="text-[15px] text-mut">{lugar}</p>
      <p className="text-[15px]">{r.lineas.map((l) => l.nombre).join(' · ')}</p>
      <p className="mt-1 text-[15px] text-mut">
        {hogar === undefined ? '…' : privado ? privado.direccion : AGENDA.sinDireccion}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={ruta} className={`${ACCION} border-2 border-anil`}>
          {AGENDA.abrir}
        </Link>
        <a href={enlaceGoogleCalendar(evento)} target="_blank" rel="noopener noreferrer" className={ACCION}>
          {AGENDA.ponerEnCalendario}
        </a>
        {privado && (
          <a
            href={enlaceGoogleMaps(privado.coordenadas ?? { texto: `${privado.direccion}, ${lugar}, Guatemala` })}
            target="_blank"
            rel="noopener noreferrer"
            className={ACCION}
          >
            {AGENDA.comoLlegar}
          </a>
        )}
        {chatAbierto && (
          <Link href={`${ruta}?mensajes=1`} className={ACCION}>
            {AGENDA.mensajes}
          </Link>
        )}
      </div>
    </article>
  )
}
