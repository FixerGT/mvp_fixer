'use client'

import {
  TURNOS_BASE,
  fechasDeVista,
  hoyEnGuatemala,
  sumarDias,
  type CalendarioDespacho,
  type CeldaCalendario,
  type PorAsignar,
  type Solicitud,
  type VistaCalendario,
} from '@fixer/domain'
import Link from 'next/link'
import { useId, useState } from 'react'
import { AsignarDialogo } from '@/features/asignacion/components/asignar-dialogo'
import { etiquetaDia } from '@/features/equipo/model/presentacion'
import { BotonPanel, Cargando, EstadoChip, ErrorEnLinea, Seccion } from '@/features/panel-shell/components/ui'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { CALENDARIO } from '../content/textos'

/**
 * Calendario de despacho: personas en filas y turnos en columnas, con lo que falta por asignar
 * aparte. En escritorio es una tabla; en teléfono, una lista por día y turno.
 * Asignar o reasignar abre el mismo diálogo del detalle (acción `asignar` del dominio).
 */
export function CalendarioDespachoVista() {
  const { actor } = usePanel()
  const hoy = hoyEnGuatemala(useAhora())
  const [vista, setVista] = useState<VistaCalendario>('semana')
  const [fecha, setFecha] = useState<string | null>(null)
  const [asignando, setAsignando] = useState<Solicitud | null>(null)
  const base = fecha ?? hoy
  const fechas = fechasDeVista(base, vista)
  const desde = fechas[0]!
  const hasta = fechas.at(-1)!
  const datos = useConsulta(`calendario:${desde}:${hasta}`, (r) => r.calendarioDespacho({ desde, hasta }, actor))
  const paso = vista === 'dia' ? 1 : 7

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1400px] flex-col overflow-y-auto px-4 py-4 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-ui text-[20px] font-semibold tracking-normal">{CALENDARIO.titulo}</h1>
          <p className="mt-0.5 text-mut">{CALENDARIO.intro}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label={CALENDARIO.vista} className="inline-flex rounded-full border border-line bg-white p-0.5">
            {(['dia', 'semana'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={vista === v}
                onClick={() => setVista(v)}
                className={`inline-flex min-h-10 items-center rounded-full px-3 text-[13px] font-semibold lg:min-h-8 ${
                  vista === v ? 'bg-anil text-white' : 'text-ink hover:text-anil'
                }`}
              >
                {v === 'dia' ? CALENDARIO.dia : CALENDARIO.semana}
              </button>
            ))}
          </div>
          <BotonPanel forma="icono" aria-label={CALENDARIO.anterior} onClick={() => setFecha(sumarDias(base, -paso))}>
            ‹
          </BotonPanel>
          <BotonPanel onClick={() => setFecha(null)} disabled={fecha === null}>
            {CALENDARIO.hoy}
          </BotonPanel>
          <BotonPanel forma="icono" aria-label={CALENDARIO.siguiente} onClick={() => setFecha(sumarDias(base, paso))}>
            ›
          </BotonPanel>
        </div>
      </div>
      <p className="mt-3 font-semibold" aria-live="polite">
        {vista === 'dia' ? etiquetaDia(desde, hoy) : CALENDARIO.rango(etiquetaDia(desde, hoy), etiquetaDia(hasta, hoy))}
      </p>

      {datos === undefined ? (
        <Cargando texto="Cargando calendario…" />
      ) : !datos.ok ? (
        <ErrorEnLinea>{datos.error.mensaje}</ErrorEnLinea>
      ) : (
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
          <div className="min-w-0">
            <TablaEscritorio cal={datos.valor} hoy={hoy} onAsignar={setAsignando} />
            <ListaMovil cal={datos.valor} hoy={hoy} onAsignar={setAsignando} />
          </div>
          <ListaPorAsignar items={datos.valor.porAsignar} hoy={hoy} onAsignar={setAsignando} />
        </div>
      )}
      {asignando && <AsignarDialogo s={asignando} alCerrar={() => setAsignando(null)} />}
    </div>
  )
}

function nombreTurno(turno: CeldaCalendario['turno']) {
  return TURNOS_BASE.find((t) => t.id === turno)?.nombre ?? turno
}

function ChipServicio({ s, onAsignar }: { s: Solicitud; onAsignar: (s: Solicitud) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-control border border-line bg-white px-2 py-1 text-[12.5px]">
      <Link href={`/panel/solicitud/${s.id}`} className="font-semibold text-anil-d tabular-nums hover:underline">
        {s.codigo}
      </Link>
      <EstadoChip estado={s.estado} className="ml-auto" />
      {s.estado === 'asignada' && (
        <button
          type="button"
          onClick={() => onAsignar(s)}
          className="ml-1 inline-flex min-h-8 items-center rounded-full px-1.5 font-semibold text-anil hover:bg-anil-l"
          aria-label={`${CALENDARIO.reasignar} ${s.codigo}`}
        >
          ⇄
        </button>
      )}
    </div>
  )
}

function TablaEscritorio({
  cal,
  hoy,
  onAsignar,
}: {
  cal: CalendarioDespacho
  hoy: string
  onAsignar: (s: Solicitud) => void
}) {
  if (cal.filas.length === 0)
    return (
      <div className="hidden rounded-card border border-line bg-white lg:block">
        <Vacio titulo={CALENDARIO.sinPersonal} />
      </div>
    )
  return (
    <div tabIndex={0} role="region" aria-label="Calendario de la semana" className="hidden overflow-x-auto rounded-card border border-line bg-white lg:block">
      <table className="w-full border-collapse text-left text-[13px]">
        <caption className="sr-only">{CALENDARIO.titulo}</caption>
        <thead>
          <tr>
            <th scope="col" rowSpan={2} className="sticky left-0 z-10 min-w-40 border-b border-line bg-white px-3 py-2">
              {CALENDARIO.persona}
            </th>
            {cal.fechas.map((f) => (
              <th
                key={f}
                scope="colgroup"
                colSpan={TURNOS_BASE.length}
                className={`border-b border-l border-line px-2 py-1.5 text-center ${f === hoy ? 'bg-anil-l text-anil-d' : ''}`}
              >
                {etiquetaDia(f, hoy)}
              </th>
            ))}
          </tr>
          <tr>
            {cal.fechas.flatMap((f) =>
              TURNOS_BASE.map((t) => (
                <th key={`${f}-${t.id}`} scope="col" className="border-b border-l border-line px-2 py-1 text-center text-[12px] font-medium text-mut">
                  {t.nombre}
                </th>
              )),
            )}
          </tr>
        </thead>
        <tbody>
          {cal.filas.map((fila) => (
            <tr key={fila.proveedor.id} className="align-top">
              <th scope="row" className="sticky left-0 z-10 border-b border-line bg-white px-3 py-2 font-semibold">
                {fila.proveedor.nombre}
                <span className="block text-[12px] font-normal text-mut">{CALENDARIO.servicios(fila.total)}</span>
              </th>
              {fila.celdas.map((c) => (
                <td
                  key={`${c.fecha}-${c.turno}`}
                  className={`min-w-28 border-b border-l border-line p-1.5 ${c.trabaja ? '' : 'bg-soft/60'}`}
                >
                  {c.servicios.length > 0 ? (
                    <div className="space-y-1">
                      {c.servicios.map((s) => (
                        <ChipServicio key={s.id} s={s} onAsignar={onAsignar} />
                      ))}
                    </div>
                  ) : (
                    <span className="text-[12px] text-mut">
                      {c.trabaja ? CALENDARIO.libre : CALENDARIO.noTrabaja}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ListaMovil({
  cal,
  hoy,
  onAsignar,
}: {
  cal: CalendarioDespacho
  hoy: string
  onAsignar: (s: Solicitud) => void
}) {
  return (
    <div className="space-y-4 lg:hidden">
      {cal.fechas.map((f) => (
        <section key={f} aria-labelledby={`cal-${f}`} className="rounded-card border border-line bg-white p-3">
          <h2 id={`cal-${f}`} className="font-ui text-[15px] font-semibold tracking-normal">
            {etiquetaDia(f, hoy)}
          </h2>
          {TURNOS_BASE.map((t) => {
            const filas = cal.filas
              .map((fila) => ({ fila, celda: fila.celdas.find((c) => c.fecha === f && c.turno === t.id)! }))
              .filter(({ celda }) => celda.servicios.length > 0 || celda.trabaja)
            return (
              <div key={t.id} className="mt-3">
                <h3 className="text-[13px] font-semibold text-mut">{nombreTurno(t.id)}</h3>
                {filas.length === 0 ? (
                  <p className="mt-1 text-[13px] text-mut">{CALENDARIO.nadieTrabaja}</p>
                ) : (
                  <ul className="mt-1 space-y-1.5">
                    {filas.map(({ fila, celda }) => (
                      <li key={fila.proveedor.id} className="flex flex-wrap items-center gap-2">
                        <span className="min-w-24 font-medium">{fila.proveedor.nombre}</span>
                        {celda.servicios.length === 0 ? (
                          <span className="text-[13px] text-mut">{CALENDARIO.libre}</span>
                        ) : (
                          celda.servicios.map((s) => <ChipServicio key={s.id} s={s} onAsignar={onAsignar} />)
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}

function ListaPorAsignar({
  items,
  hoy,
  onAsignar,
}: {
  items: PorAsignar[]
  hoy: string
  onAsignar: (s: Solicitud) => void
}) {
  const ayuda = useId()
  return (
    <Seccion titulo={CALENDARIO.porAsignar(items.length)} className="xl:sticky xl:top-0">
      {items.length === 0 ? (
        <p className="text-mut">{CALENDARIO.todoAsignado}</p>
      ) : (
        <ul className="space-y-2" aria-describedby={ayuda}>
          {items.map(({ solicitud: s, listaParaAsignar, motivo }) => (
            <li key={s.id} className="rounded-control border border-line p-2.5">
              <div className="flex items-center justify-between gap-2">
                <Link href={`/panel/solicitud/${s.id}`} className="font-semibold text-anil-d tabular-nums hover:underline">
                  {s.codigo}
                </Link>
                <EstadoChip estado={s.estado} />
              </div>
              <p className="mt-0.5 text-[13px] text-mut">
                {etiquetaDia(s.fecha, hoy)} · {nombreTurno(s.turno)}
              </p>
              {listaParaAsignar ? (
                <BotonPanel className="mt-2" onClick={() => onAsignar(s)}>
                  {CALENDARIO.asignar}
                </BotonPanel>
              ) : (
                <p className="mt-1 text-[12.5px] text-sol-d">{motivo}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p id={ayuda} className="sr-only">
        {CALENDARIO.ayudaPorAsignar}
      </p>
    </Seccion>
  )
}
