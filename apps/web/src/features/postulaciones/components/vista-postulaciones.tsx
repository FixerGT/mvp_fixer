'use client'

import {
  ETAPAS_POSTULACION,
  ETIQUETA_ETAPA,
  MUNICIPIOS,
  nombreMunicipio,
  type EtapaPostulacion,
  type MunicipioId,
  type Postulacion,
} from '@fixer/domain'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useMemo, useState } from 'react'
import { contarPorEtapaPostulacion } from '@/features/panel-shell/model/contadores'
import { TipoRegistro } from '@/features/panel-shell/components/tipo-registro'
import { BotonPanel, claseCampo } from '@/features/panel-shell/components/ui'
import { IconoAtras } from '@/features/panel-shell/components/iconos'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { DetallePostulacion } from './detalle-postulacion'
import { EtapaChip } from './etapa-chip'
import { TableroPostulaciones } from './tablero-postulaciones'

/** Lista + detalle por etapa; tablero kanban opcional. */
export function VistaPostulaciones() {
  const [modo, setModo] = useState<'lista' | 'tablero'>('lista')
  if (modo === 'tablero') {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-end border-b border-line bg-white px-4 py-2">
          <BotonPanel onClick={() => setModo('lista')}>Ver como lista</BotonPanel>
        </div>
        <div className="min-h-0 flex-1">
          <TableroPostulaciones embebido />
        </div>
      </div>
    )
  }
  return <ListaDetallePostulaciones alTablero={() => setModo('tablero')} />
}

function ListaDetallePostulaciones({ alTablero }: { alTablero: () => void }) {
  const router = useRouter()
  const params = useSearchParams()
  const elegidaUrl = params.get('elegida')

  const [texto, setTexto] = useState('')
  const [municipio, setMunicipio] = useState<MunicipioId | ''>('')
  const [etapa, setEtapa] = useState<EtapaPostulacion>('nueva')
  const seleccionada = elegidaUrl

  const clave = `postulaciones:${texto.trim()}`
  const lista = useConsulta(clave, (r) => r.listarPostulaciones({ texto: texto.trim() || undefined }))

  const filtrada = useMemo(() => {
    if (!lista) return undefined
    return municipio ? lista.filter((p) => p.municipioId === municipio) : lista
  }, [lista, municipio])

  const conteo = useMemo(
    () => (filtrada ? contarPorEtapaPostulacion(filtrada) : null),
    [filtrada],
  )

  const visibles = useMemo(
    () => filtrada?.filter((p) => p.etapa === etapa) ?? [],
    [filtrada, etapa],
  )

  const activa = filtrada?.find((p) => p.id === seleccionada) ?? null

  const elegir = useCallback(
    (id: string) => {
      const q = new URLSearchParams(params.toString())
      q.set('elegida', id)
      router.replace(`/panel/postulaciones?${q}`, { scroll: false })
    },
    [params, router],
  )

  const volver = useCallback(() => {
    const q = new URLSearchParams(params.toString())
    q.delete('elegida')
    const s = q.toString()
    router.replace(s ? `/panel/postulaciones?${s}` : '/panel/postulaciones', { scroll: false })
  }, [params, router])

  return (
    <div className="group/post flex h-full min-h-0 flex-col overflow-hidden">
      <div className="h-1 shrink-0 bg-sol" aria-hidden />
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-3 lg:px-5">
        <div>
          <p className="text-[12px] font-semibold text-sol-d">Proveedores</p>
          <h1 className="font-ui text-[18px] font-semibold text-ink">Postulaciones</h1>
        </div>
        <BotonPanel onClick={alTablero} className="hidden lg:inline-flex">
          Ver como tablero
        </BotonPanel>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
        <div
          className="flex min-h-0 flex-col bg-white lg:h-full lg:border-r lg:border-line max-lg:group-has-[[data-detalle-post]]/post:hidden"
          data-tour="lista-postulaciones"
        >
          <div className="space-y-2.5 border-b border-line px-4 py-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <label className="min-w-0 flex-1 sm:min-w-[160px]">
                <span className="mb-1 block text-[12px] font-semibold text-mut">Buscar</span>
                <input
                  type="search"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Nombre, teléfono, referencia…"
                  className={claseCampo}
                />
              </label>
              <label className="min-w-0 sm:min-w-[140px]">
                <span className="mb-1 block text-[12px] font-semibold text-mut">Municipio</span>
                <select
                  value={municipio}
                  onChange={(e) => setMunicipio(e.target.value as MunicipioId | '')}
                  className={claseCampo}
                >
                  <option value="">Todos</option>
                  {MUNICIPIOS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div
              role="tablist"
              aria-label="Etapas de postulación"
              data-tour="etapas-postulacion"
              className="flex gap-1 overflow-x-auto pb-0.5"
            >
              {ETAPAS_POSTULACION.map((e) => {
                const activo = etapa === e
                const n = conteo?.[e] ?? 0
                return (
                  <button
                    key={e}
                    type="button"
                    role="tab"
                    aria-selected={activo}
                    onClick={() => setEtapa(e)}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold ${
                      activo ? 'bg-sol text-sol-d' : 'bg-soft text-mut hover:text-ink'
                    }`}
                  >
                    {ETIQUETA_ETAPA[e]}
                    <span className="rounded-full bg-white/80 px-1.5 text-[11px] tabular-nums">{n}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {!filtrada ? (
            <p className="p-4 text-mut">Cargando…</p>
          ) : visibles.length === 0 ? (
            <Vacio titulo="Nadie en esta etapa" texto="Prueba otra etapa o quita filtros." />
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Postulaciones">
              {visibles.map((p) => (
                <FilaPostulacion
                  key={p.id}
                  p={p}
                  actual={p.id === seleccionada}
                  onElegir={() => elegir(p.id)}
                />
              ))}
            </ul>
          )}
        </div>

        <section
          className="min-h-0 min-w-0 lg:h-full lg:overflow-y-auto"
          data-tour="detalle-postulacion"
        >
          {activa ? (
            <div data-detalle-post className="flex h-full min-h-0 flex-col">
              <div className="flex shrink-0 items-center gap-2 border-b border-line bg-white px-3 py-2 lg:hidden">
                <button
                  type="button"
                  onClick={volver}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line bg-soft"
                  aria-label="Volver a la lista"
                >
                  <IconoAtras />
                </button>
                <TipoRegistro tipo="postulacion" codigo={activa.referencia ?? `PO-${activa.id}`} />
              </div>
              <DetallePostulacion postulacion={activa} alCerrar={volver} variante="panel" />
            </div>
          ) : (
            <div className="grid h-full place-items-center max-lg:hidden">
              <Vacio
                titulo="Elige una postulación"
                texto="Su historial y el siguiente paso aparecen aquí."
              />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function FilaPostulacion({
  p,
  actual,
  onElegir,
}: {
  p: Postulacion
  actual: boolean
  onElegir: () => void
}) {
  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={onElegir}
        aria-current={actual ? 'true' : undefined}
        className={`block w-full px-4 py-3 text-left hover:bg-soft ${actual ? 'bg-sol-l' : ''}`}
      >
        <TipoRegistro tipo="postulacion" codigo={p.referencia ?? `PO-${p.id}`} className="mb-1" />
        <p className="truncate font-semibold text-ink">{p.nombre}</p>
        <p className="mt-0.5 truncate text-[12.5px] text-mut">{nombreMunicipio(p.municipioId)}</p>
        <div className="mt-1.5">
          <EtapaChip etapa={p.etapa} />
        </div>
      </button>
    </li>
  )
}