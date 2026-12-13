'use client'

import {
  DIAS_SEMANA,
  MUNICIPIOS,
  NOMBRE_DIA,
  TURNOS_BASE,
  formatoFechaServicio,
  hoyEnGuatemala,
  type Actor,
  type DiaSemana,
  type Disponibilidad,
  type DisponibilidadInput,
  type MunicipioId,
  type TurnoBaseId,
} from '@fixer/domain'
import { useState } from 'react'
import { useActorPersonal } from '@/features/ofertas/hooks/use-personal'
import { repositorio, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { DISPONIBILIDAD } from '../content/textos'
import { useDisponibilidad } from '../hooks/use-dia-a-dia'

/** Lunes primero, como se piensa la semana de trabajo. */
const ORDEN_DIAS: readonly DiaSemana[] = [1, 2, 3, 4, 5, 6, 0]

function aInput(d: Disponibilidad): DisponibilidadInput {
  return {
    semana: Object.fromEntries(DIAS_SEMANA.map((dia) => [String(dia), [...d.semana[dia]]])),
    municipios: [...d.municipios],
    diasLibres: [...d.diasLibres],
    enPausa: d.enPausa,
  }
}

/**
 * Disponibilidad y zonas: turnos por día, municipios, días libres y «Pausar trabajos». La pausa
 * se guarda al tocarla (con lo que ya esté cambiado en la pantalla); lo demás, con «Guardar». Las reglas (qué es válido, cómo se normaliza)
 * las aplica el repositorio con el dominio.
 */
export function FormDisponibilidad() {
  const enCliente = useEnCliente()
  const actor = useActorPersonal()
  const guardada = useDisponibilidad(actor)

  if (!enCliente || !actor || guardada === undefined || guardada === null) {
    return <p className="py-8 text-center text-mut">Cargando…</p>
  }
  if (!guardada.ok) return <Alerta mensaje={guardada.error.mensaje} />
  // El formulario parte de lo guardado y después manda lo que la persona va cambiando.
  return <Formulario key={actor.id} inicial={guardada.valor} actor={actor} />
}

function Formulario({ inicial, actor }: { inicial: Disponibilidad; actor: Actor }) {
  const [datos, setDatos] = useState<DisponibilidadInput>(() => aInput(inicial))
  const [fechaLibre, setFechaLibre] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const hoy = hoyEnGuatemala()

  async function guardar(cambio: DisponibilidadInput, listo: string) {
    setOcupado(true)
    setError(null)
    setAviso(null)
    const r = await repositorio().guardarDisponibilidad(cambio, actor)
    setOcupado(false)
    if (!r.ok) return setError(r.error.mensaje)
    setAviso(listo)
  }

  function alternarTurno(dia: DiaSemana, turno: TurnoBaseId) {
    const clave = String(dia) as keyof DisponibilidadInput['semana']
    const actuales = datos.semana[clave] ?? []
    const nuevos = actuales.includes(turno) ? actuales.filter((t) => t !== turno) : [...actuales, turno]
    setDatos({ ...datos, semana: { ...datos.semana, [clave]: nuevos } })
  }

  function alternarMunicipio(id: MunicipioId) {
    const m = datos.municipios.includes(id) ? datos.municipios.filter((x) => x !== id) : [...datos.municipios, id]
    setDatos({ ...datos, municipios: m })
  }

  function agregarDiaLibre() {
    if (!fechaLibre) return
    if (fechaLibre < hoy) return setError(DISPONIBILIDAD.fechaPasada)
    setError(null)
    if (!datos.diasLibres.includes(fechaLibre)) {
      setDatos({ ...datos, diasLibres: [...datos.diasLibres, fechaLibre].sort() })
    }
    setFechaLibre('')
  }

  const pausa = datos.enPausa
  return (
    <form
      className="space-y-8"
      onSubmit={(e) => {
        e.preventDefault()
        void guardar(datos, DISPONIBILIDAD.guardada)
      }}
    >
      <section
        aria-labelledby="pausa-titulo"
        className={`flex items-start justify-between gap-4 rounded-card border-2 p-4 ${pausa ? 'border-sol bg-sol-l/50' : 'border-line bg-white'}`}
      >
        <div className="min-w-0">
          <h2 id="pausa-titulo" className="text-[18px] font-bold text-ink">
            {DISPONIBILIDAD.pausa}
          </h2>
          <p id="pausa-texto" className="mt-1 text-[15px] text-mut">
            {DISPONIBILIDAD.pausaTexto}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pausa}
          aria-labelledby="pausa-titulo"
          aria-describedby="pausa-texto"
          disabled={ocupado}
          onClick={() => {
            const cambio = { ...datos, enPausa: !pausa }
            setDatos(cambio)
            void guardar(cambio, cambio.enPausa ? DISPONIBILIDAD.pausada : DISPONIBILIDAD.reanudada)
          }}
          className={`relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none disabled:opacity-50 ${
            pausa ? 'bg-sol-d' : 'bg-line'
          }`}
        >
          <span
            aria-hidden
            className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${
              pausa ? 'translate-x-7' : 'translate-x-1'
            }`}
          />
        </button>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <fieldset className="min-w-0">
          <legend className="font-head text-[20px] font-bold text-ink">{DISPONIBILIDAD.semana}</legend>
          <p className="mt-1 text-[15px] text-mut">{DISPONIBILIDAD.semanaAyuda}</p>
          <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-white">
            {ORDEN_DIAS.map((dia) => {
              const turnos = datos.semana[String(dia) as keyof DisponibilidadInput['semana']] ?? []
              return (
                <li key={dia} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <span id={`dia-${dia}`} className="font-semibold text-ink">
                    {NOMBRE_DIA[dia]}
                  </span>
                  <span role="group" aria-labelledby={`dia-${dia}`} className="flex gap-2">
                    {TURNOS_BASE.map((t) => (
                      <Opcion
                        key={t.id}
                        etiqueta={t.nombre}
                        detalle={`${NOMBRE_DIA[dia]}, ${t.nombre.toLowerCase()} (${t.inicio} a ${t.fin})`}
                        marcada={turnos.includes(t.id)}
                        onCambio={() => alternarTurno(dia, t.id)}
                      />
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>
        </fieldset>

        <div className="min-w-0 space-y-8">
          <fieldset className="min-w-0">
            <legend className="font-head text-[20px] font-bold text-ink">{DISPONIBILIDAD.municipios}</legend>
            <p className="mt-1 text-[15px] text-mut">{DISPONIBILIDAD.municipiosAyuda}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {MUNICIPIOS.map((m) => (
                <Opcion
                  key={m.id}
                  etiqueta={m.nombre}
                  marcada={datos.municipios.includes(m.id)}
                  onCambio={() => alternarMunicipio(m.id)}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="font-head text-[20px] font-bold text-ink">{DISPONIBILIDAD.diasLibres}</legend>
            <p className="mt-1 text-[15px] text-mut">{DISPONIBILIDAD.diasLibresAyuda}</p>
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor="fecha-libre" className="block text-[15px] font-semibold">
                  {DISPONIBILIDAD.fechaLibre}
                </label>
                <input
                  id="fecha-libre"
                  type="date"
                  min={hoy}
                  value={fechaLibre}
                  onChange={(e) => setFechaLibre(e.target.value)}
                  className="mt-1.5 block min-h-12 w-full rounded-control border border-line bg-white px-4 text-base text-ink focus:border-anil"
                />
              </div>
              <Boton variante="secundario" onClick={agregarDiaLibre} disabled={!fechaLibre}>
                {DISPONIBILIDAD.agregar}
              </Boton>
            </div>
            {datos.diasLibres.length === 0 ? (
              <p className="mt-3 text-[15px] text-mut">{DISPONIBILIDAD.sinDiasLibres}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {datos.diasLibres.map((f) => (
                  <li
                    key={f}
                    className="flex items-center justify-between gap-2 rounded-control border border-line bg-white py-1 pr-1 pl-4"
                  >
                    <span className="text-ink first-letter:uppercase">{formatoFechaServicio(f)}</span>
                    <button
                      type="button"
                      onClick={() => setDatos({ ...datos, diasLibres: datos.diasLibres.filter((x) => x !== f) })}
                      aria-label={DISPONIBILIDAD.quitar(formatoFechaServicio(f))}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control text-coral-d hover:bg-coral-l"
                    >
                      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <path d="M6 6l12 12M18 6 6 18" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </div>
      </div>

      <div className="space-y-3">
        <Alerta mensaje={error} />
        <p role="status" className="rounded-control bg-ok-l px-3 py-2 text-[15px] font-semibold text-ok empty:hidden">
          {aviso}
        </p>
        <Boton type="submit" disabled={ocupado} aria-busy={ocupado} className="w-full sm:w-auto">
          {DISPONIBILIDAD.guardar}
        </Boton>
      </div>
    </form>
  )
}

/** Casilla con forma de botón: se marca con un toque o con el teclado (espacio). */
function Opcion({
  etiqueta,
  detalle,
  marcada,
  onCambio,
}: {
  etiqueta: string
  /** Nombre completo para lectores de pantalla, si la etiqueta visible es corta. */
  detalle?: string
  marcada: boolean
  onCambio: () => void
}) {
  return (
    <label
      className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 px-4 text-[15px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-anil motion-reduce:transition-none ${
        marcada ? 'border-anil bg-anil text-white' : 'border-line bg-white text-ink hover:border-anil'
      }`}
    >
      <input
        type="checkbox"
        className="sr-only"
        checked={marcada}
        onChange={onCambio}
        aria-label={detalle}
      />
      {etiqueta}
    </label>
  )
}
