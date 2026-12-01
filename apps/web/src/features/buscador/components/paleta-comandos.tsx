'use client'

import { ESTADOS, ETIQUETA_ESTADO, hoyEnGuatemala, type Estado } from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { PREGUNTAS_FAQ } from '@/features/ayuda/content/faq'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { IconoBuscar } from '@/features/panel-shell/components/iconos'
import { TipoRegistro, type TipoRegistro as TipoRegistroId } from '@/features/panel-shell/components/tipo-registro'
import { useConsulta } from '@/shared/lib/repositorio'
import { PAGINAS_PANEL } from '../content/paginas'
import {
  buscar,
  resaltar,
  type RangoFecha,
  type ResultadoBusqueda,
  type TipoResultado,
} from '../model/buscar'

const TIPOS: { id: TipoResultado; etiqueta: string }[] = [
  { id: 'solicitud', etiqueta: 'Solicitudes' },
  { id: 'proveedor', etiqueta: 'Proveedores' },
  { id: 'postulacion', etiqueta: 'Postulaciones' },
  { id: 'pagina', etiqueta: 'Páginas' },
  { id: 'ayuda', etiqueta: 'Ayuda' },
]

const RANGOS: { id: RangoFecha; etiqueta: string }[] = [
  { id: 'cualquiera', etiqueta: 'Cualquier fecha' },
  { id: 'hoy', etiqueta: 'Hoy' },
  { id: '7d', etiqueta: '7 días' },
  { id: '30d', etiqueta: '30 días' },
]

const ETIQUETA_TIPO: Record<TipoResultado, string> = {
  solicitud: 'Solicitud',
  proveedor: 'Proveedor',
  postulacion: 'Postulación',
  pagina: 'Página',
  ayuda: 'Ayuda',
}

export function PaletaComandos({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const ahora = useAhora()
  const hoy = hoyEnGuatemala(ahora)
  const [texto, setTexto] = useState('')
  const [tipos, setTipos] = useState<Set<TipoResultado>>(() => new Set(TIPOS.map((t) => t.id)))
  const [estados, setEstados] = useState<Set<Estado>>(new Set())
  const [rango, setRango] = useState<RangoFecha>('cualquiera')
  const [indice, setIndice] = useState(0)

  const solicitudes = useConsulta('buscador:solicitudes', (r) => r.listarSolicitudes())
  const clientes = useConsulta('buscador:clientes', (r) => r.buscarClientes())
  const proveedores = useConsulta('buscador:proveedores', (r) => r.listarProveedores())
  const postulaciones = useConsulta('buscador:postulaciones', (r) => r.listarPostulaciones())

  const resultados = useMemo(() => {
    if (!solicitudes || clientes === undefined || !proveedores || postulaciones === undefined)
      return []
    return buscar(
      { texto, tipos, estados, rango, hoy },
      {
        solicitudes,
        clientes,
        proveedores,
        postulaciones,
        paginas: PAGINAS_PANEL,
        ayuda: PREGUNTAS_FAQ,
      },
    )
  }, [texto, tipos, estados, rango, hoy, solicitudes, clientes, proveedores, postulaciones])

  const agrupados = useMemo(() => agrupar(resultados), [resultados])
  const indiceActivo = resultados.length ? Math.min(indice, resultados.length - 1) : 0

  useEffect(() => {
    if (abierta) requestAnimationFrame(() => inputRef.current?.focus())
  }, [abierta])

  const ir = useCallback(
    (r: ResultadoBusqueda) => {
      cerrar()
      router.push(r.href)
    },
    [cerrar, router],
  )

  useEffect(() => {
    if (!abierta) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        cerrar()
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setIndice((i) => Math.min(i + 1, Math.max(0, resultados.length - 1)))
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setIndice((i) => Math.max(i - 1, 0))
      }
      if (e.key === 'Enter' && resultados[indiceActivo]) {
        e.preventDefault()
        ir(resultados[indiceActivo]!)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [abierta, cerrar, indiceActivo, ir, resultados])

  if (!abierta) return null

  let cursor = 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-[10vh]"
      role="dialog"
      aria-modal
      aria-labelledby={`${id}-titulo`}
      onMouseDown={(e) => e.target === e.currentTarget && cerrar()}
    >
      <div className="w-full max-w-xl rounded-card border border-line bg-white shadow-xl">
        <h2 id={`${id}-titulo`} className="sr-only">
          Buscar en el panel
        </h2>
        <div className="flex items-center gap-2 border-b border-line px-3 focus-within:ring-2 focus-within:ring-anil focus-within:ring-inset">
          <IconoBuscar width={18} height={18} className="text-mut" />
          <input
            ref={inputRef}
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Código, nombre, teléfono, dirección…"
            aria-label="Buscar en el panel"
            className="h-12 w-full text-[14px] outline-none"
            aria-controls={`${id}-lista`}
          />
          <kbd className="hidden rounded bg-soft px-1.5 py-0.5 text-[11px] text-mut sm:inline">Esc</kbd>
        </div>
        <div className="flex flex-wrap gap-1.5 border-b border-line px-3 py-2">
          {TIPOS.map((t) => (
            <ChipFiltro
              key={t.id}
              activo={tipos.has(t.id)}
              onClick={() =>
                setTipos((prev) => {
                  const next = new Set(prev)
                  if (next.has(t.id)) next.delete(t.id)
                  else next.add(t.id)
                  return next.size ? next : new Set(TIPOS.map((x) => x.id))
                })
              }
            >
              {t.etiqueta}
            </ChipFiltro>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 border-b border-line px-3 py-2">
          {RANGOS.map((r) => (
            <ChipFiltro key={r.id} activo={rango === r.id} onClick={() => setRango(r.id)}>
              {r.etiqueta}
            </ChipFiltro>
          ))}
          {ESTADOS.map((e) => (
            <ChipFiltro
              key={e}
              activo={estados.has(e)}
              onClick={() =>
                setEstados((prev) => {
                  const next = new Set(prev)
                  if (next.has(e)) next.delete(e)
                  else next.add(e)
                  return next
                })
              }
            >
              {ETIQUETA_ESTADO[e]}
            </ChipFiltro>
          ))}
        </div>
        <ul id={`${id}-lista`} className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {resultados.length === 0 ? (
            <li className="px-3 py-6 text-center text-[13px] text-mut">Sin coincidencias</li>
          ) : (
            agrupados.map(([tipo, items]) => (
              <li key={tipo} className="mb-2">
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-mut">
                  {ETIQUETA_TIPO[tipo]}
                </p>
                <ul>
                  {items.map((r) => {
                    const pos = cursor++
                    const activo = pos === indiceActivo
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={activo}
                          onMouseEnter={() => setIndice(pos)}
                          onClick={() => ir(r)}
                          className={`flex w-full flex-col gap-1 rounded-control px-3 py-2 text-left text-[13.5px] ${
                            activo ? 'bg-anil-l' : 'hover:bg-soft'
                          }`}
                        >
                          {tipoRegistroResultado(r) && (
                            <TipoRegistro
                              tipo={tipoRegistroResultado(r)!}
                              codigo={codigoResultado(r)}
                              tamano="compacto"
                            />
                          )}
                          <span className="font-semibold">
                            <TextoResaltado texto={r.titulo} consulta={texto} />
                          </span>
                          {r.subtitulo && (
                            <span className="text-[12.5px] text-mut">
                              <TextoResaltado texto={r.subtitulo} consulta={texto} />
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  )
}

function ChipFiltro({
  children,
  activo,
  onClick,
}: {
  children: React.ReactNode
  activo: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-full px-2.5 text-[12px] font-semibold lg:min-h-9 ${
        activo ? 'bg-anil text-white' : 'bg-soft text-mut'
      }`}
    >
      {children}
    </button>
  )
}

function TextoResaltado({ texto, consulta }: { texto: string; consulta: string }) {
  const partes = resaltar(texto, consulta).split(/⟨|⟩/)
  return (
    <>
      {partes.map((p, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded bg-sol-l px-0.5 text-ink">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}

function tipoRegistroResultado(r: ResultadoBusqueda): TipoRegistroId | null {
  if (r.tipo === 'solicitud') return 'solicitud'
  if (r.tipo === 'postulacion') return 'postulacion'
  return null
}

function codigoResultado(r: ResultadoBusqueda): string {
  if (r.tipo === 'solicitud') {
    const partes = r.titulo.split(' · ')
    return partes[0] ?? r.titulo
  }
  if (r.tipo === 'postulacion') return r.subtitulo ?? r.titulo
  return r.titulo
}

function agrupar(lista: ResultadoBusqueda[]) {
  const map = new Map<TipoResultado, ResultadoBusqueda[]>()
  for (const r of lista) {
    const g = map.get(r.tipo) ?? []
    g.push(r)
    map.set(r.tipo, g)
  }
  return [...map.entries()]
}

/** Atajo global Ctrl/⌘K y botón en la barra. */
export function usePaletaComandos() {
  const [abierta, setAbierta] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setAbierta((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return { abierta, abrir: () => setAbierta(true), cerrar: () => setAbierta(false) }
}