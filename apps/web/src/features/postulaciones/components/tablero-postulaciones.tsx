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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { claseCampo } from '@/features/panel-shell/components/ui'
import { EtapaChip } from './etapa-chip'
import { DetallePostulacion } from './detalle-postulacion'

export function TableroPostulaciones({ embebido = false }: { embebido?: boolean }) {
  const [texto, setTexto] = useState('')
  const [municipio, setMunicipio] = useState<MunicipioId | ''>('')
  const [etapaMovil, setEtapaMovil] = useState<EtapaPostulacion>('nueva')
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  const focoOrigen = useRef<HTMLElement | null>(null)
  const cajonRef = useRef<HTMLElement | null>(null)

  const clave = `postulaciones:${texto.trim()}`
  const lista = useConsulta(clave, (r) => r.listarPostulaciones({ texto: texto.trim() || undefined }))

  const filtrada = useMemo(() => {
    if (!lista) return undefined
    return municipio ? lista.filter((p) => p.municipioId === municipio) : lista
  }, [lista, municipio])

  const porEtapa = useMemo(() => {
    const mapa = Object.fromEntries(ETAPAS_POSTULACION.map((e) => [e, [] as Postulacion[]])) as Record<
      EtapaPostulacion,
      Postulacion[]
    >
    for (const p of filtrada ?? []) mapa[p.etapa].push(p)
    return mapa
  }, [filtrada])

  const activa = filtrada?.find((p) => p.id === seleccionada) ?? null

  const elegir = useCallback((id: string) => {
    focoOrigen.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setSeleccionada(id)
  }, [])

  const cerrar = useCallback(() => {
    setSeleccionada(null)
    const origen = focoOrigen.current
    requestAnimationFrame(() => origen?.focus())
  }, [])

  useEffect(() => {
    if (!seleccionada) return
    const cajon = cajonRef.current
    if (!cajon) return

    const selector =
      'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
    const enfocables = () =>
      [...cajon.querySelectorAll<HTMLElement>(selector)].filter(
        (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1,
      )

    const primero = enfocables().find((el) => el.offsetParent !== null)
    primero?.focus()

    function alTecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        cerrar()
        return
      }
      if (e.key !== 'Tab') return
      const lista = enfocables()
      if (lista.length === 0) return
      const prim = lista[0]
      const ult = lista[lista.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === prim) {
          e.preventDefault()
          ult.focus()
        }
      } else if (document.activeElement === ult) {
        e.preventDefault()
        prim.focus()
      }
    }

    document.addEventListener('keydown', alTecla)
    return () => document.removeEventListener('keydown', alTecla)
  }, [seleccionada, cerrar])

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      {!embebido && (
      <header className="shrink-0 border-b border-line bg-white px-4 py-4 lg:px-6">
        <h1 className="font-ui text-[20px] font-semibold">Postulaciones</h1>
        <p className="mt-0.5 text-mut">Personas que quieren sumarse al equipo de limpieza.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="min-w-0 flex-1 sm:min-w-[200px]">
            <span className="mb-1 block text-[12px] font-semibold text-mut">Buscar</span>
            <input
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Nombre, teléfono, referencia…"
              className={claseCampo}
            />
          </label>
          <label className="min-w-0 sm:min-w-[180px]">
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
      </header>
      )}
      {embebido && (
        <div className="flex shrink-0 flex-wrap items-end gap-3 border-b border-line px-4 py-3">
          <label className="min-w-0 flex-1 sm:min-w-[200px]">
            <span className="mb-1 block text-[12px] font-semibold text-mut">Buscar</span>
            <input
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Nombre, teléfono, referencia…"
              className={claseCampo}
            />
          </label>
          <label className="min-w-0 sm:min-w-[180px]">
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
      )}

      {!filtrada ? (
        <p className="p-6 text-mut">Cargando…</p>
      ) : filtrada.length === 0 ? (
        <Vacio
          titulo="No hay postulaciones"
          texto="Cuando alguien envíe el formulario en Trabaja con Fixer, aparecerá aquí."
        />
      ) : (
        <div className="min-h-0 min-w-0 flex-1">
          {/* Escritorio: kanban a todo el ancho */}
          <div className="hidden min-h-0 min-w-0 overflow-x-auto lg:block">
            <div className="flex h-full min-h-[420px] min-w-0 gap-3 p-3">
              {ETAPAS_POSTULACION.map((etapa) => (
                <Columna
                  key={etapa}
                  etapa={etapa}
                  items={porEtapa[etapa]}
                  seleccionada={seleccionada}
                  onElegir={elegir}
                />
              ))}
            </div>
          </div>

          {/* Móvil: pestañas */}
          <div className="flex min-h-0 min-w-0 flex-col lg:hidden">
            <div
              role="tablist"
              aria-label="Etapas"
              className="flex min-w-0 gap-1 overflow-x-auto border-b border-line px-2 py-2"
            >
              {ETAPAS_POSTULACION.map((etapa) => {
                const activo = etapaMovil === etapa
                const n = porEtapa[etapa].length
                return (
                  <button
                    key={etapa}
                    type="button"
                    role="tab"
                    aria-selected={activo}
                    onClick={() => setEtapaMovil(etapa)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold ${
                      activo ? 'bg-anil text-white' : 'bg-soft text-ink'
                    }`}
                  >
                    {ETIQUETA_ETAPA[etapa]} ({n})
                  </button>
                )
              })}
            </div>
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3">
              {porEtapa[etapaMovil].length === 0 ? (
                <p className="py-8 text-center text-mut">Nadie en esta etapa.</p>
              ) : (
                <ul className="flex w-full min-w-0 flex-col gap-2">
                  {porEtapa[etapaMovil].map((p) => (
                    <li key={p.id} className="min-w-0 w-full">
                      <Tarjeta p={p} activa={seleccionada === p.id} onClick={() => elegir(p.id)} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {seleccionada && activa && (
            <>
              <div
                className="fixed inset-0 z-40 bg-ink/40 lg:bg-ink/30"
                aria-hidden
                onClick={cerrar}
              />
              <aside
                ref={cajonRef}
                role="dialog"
                aria-modal="true"
                aria-label={`Detalle de ${activa.nombre}`}
                className="fixed inset-0 z-50 flex flex-col bg-white lg:inset-y-0 lg:left-auto lg:w-[min(420px,100vw)] lg:border-l lg:border-line lg:shadow-float"
              >
                <DetallePostulacion postulacion={activa} alCerrar={cerrar} />
              </aside>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Columna({
  etapa,
  items,
  seleccionada,
  onElegir,
}: {
  etapa: EtapaPostulacion
  items: Postulacion[]
  seleccionada: string | null
  onElegir: (id: string) => void
}) {
  return (
    <section
      aria-labelledby={`col-${etapa}`}
      className="flex min-w-[200px] flex-1 shrink-0 flex-col rounded-card border border-line bg-soft/40"
    >
      <h2 id={`col-${etapa}`} className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 text-[13px] font-semibold">
        {ETIQUETA_ETAPA[etapa]}
        <span className="rounded-full bg-white px-2 py-0.5 text-mut tabular-nums">{items.length}</span>
      </h2>
      <ul className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
        {items.map((p) => (
          <li key={p.id} className="min-w-0">
            <Tarjeta p={p} activa={seleccionada === p.id} onClick={() => onElegir(p.id)} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Tarjeta({ p, activa, onClick }: { p: Postulacion; activa: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-w-0 w-full max-w-full rounded-control border bg-white p-3 text-left text-[13px] transition-colors hover:border-anil ${
        activa ? 'border-anil ring-1 ring-anil/30' : 'border-line'
      }`}
    >
      <p className="truncate font-semibold text-ink">{p.nombre}</p>
      <p className="mt-0.5 truncate font-mono text-[11px] text-mut">{p.referencia}</p>
      <p className="mt-1 truncate text-mut">{nombreMunicipio(p.municipioId)}</p>
      <div className="mt-2 lg:hidden">
        <EtapaChip etapa={p.etapa} />
      </div>
    </button>
  )
}