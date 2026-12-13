'use client'

import type { ConversacionEnLista, DetalleConversacion } from '@fixer/data'
import { formatoFechaHora } from '@fixer/domain'
import { useCallback, useEffect, useState } from 'react'
import { PaginaPanel } from '@/features/gestion-bc/components/pagina-panel'
import { BotonPanel, ErrorEnLinea, claseCampo } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio } from '@/shared/lib/repositorio'
import { BANDEJA } from '../content/textos'

const CADA_MS = 5_000

/** Vuelve a leer cada pocos segundos: los mensajes llegan por WhatsApp en cualquier momento. */
function useSondeo<T>(cargar: () => Promise<T | null>, clave: string): { datos: T | null | undefined; recargar: () => void } {
  const [datos, setDatos] = useState<{ clave: string; valor: T | null } | undefined>(undefined)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let vivo = true
    const leer = () =>
      cargar().then(
        (valor) => vivo && setDatos({ clave, valor }),
        () => undefined,
      )
    void leer()
    const t = setInterval(() => void leer(), CADA_MS)
    return () => {
      vivo = false
      clearInterval(t)
    }
    // `cargar` cambia en cada render; la clave decide cuándo se vuelve a empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, tick])
  return { datos: datos?.clave === clave ? datos.valor : undefined, recargar: () => setTick((t) => t + 1) }
}

/** `/panel/conversaciones`: lo que la gente escribe por WhatsApp y cuándo entra una persona. */
export function BandejaConversaciones() {
  const { actor } = usePanel()
  const [elegida, setElegida] = useState<string | null>(null)
  const [soloEspera, setSoloEspera] = useState(false)
  const lista = useSondeo<ConversacionEnLista[]>(
    useCallback(async () => {
      const r = await repositorio().listarConversaciones(actor)
      return r.ok ? r.valor : null
    }, [actor]),
    'lista',
  )

  const visibles = (lista.datos ?? []).filter((c) => !soloEspera || (c.estado === 'equipo' && !c.tomadaPor))
  const esperan = (lista.datos ?? []).filter((c) => c.estado === 'equipo' && !c.tomadaPor).length

  return (
    <PaginaPanel titulo={BANDEJA.titulo} texto={BANDEJA.texto}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
        <section aria-label="Lista de conversaciones" className="rounded-card border border-line bg-white">
          <div className="flex gap-2 border-b border-line p-3">
            <BotonPanel variante={soloEspera ? 'secundario' : 'principal'} onClick={() => setSoloEspera(false)} aria-pressed={!soloEspera}>
              {BANDEJA.todas}
            </BotonPanel>
            <BotonPanel variante={soloEspera ? 'principal' : 'secundario'} onClick={() => setSoloEspera(true)} aria-pressed={soloEspera}>
              {BANDEJA.esperan} ({esperan})
            </BotonPanel>
          </div>
          {lista.datos === undefined ? (
            <p role="status" className="p-4 text-mut">{BANDEJA.cargando}</p>
          ) : visibles.length === 0 ? (
            <p className="p-4 text-mut">{BANDEJA.vacio}</p>
          ) : (
            <ul className="divide-y divide-line">
              {visibles.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setElegida(c.id)}
                    aria-current={elegida === c.id}
                    className={`block w-full px-4 py-3 text-left hover:bg-soft ${elegida === c.id ? 'bg-anil-l' : ''}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{c.nombre ?? BANDEJA.sinNombre} · {c.telefonoOculto}</span>
                      <EtiquetaEstado c={c} yo={actor.id} />
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-mut">{c.ultimoMensaje}</span>
                    <span className="mt-0.5 block text-[12px] text-mut">{formatoFechaHora(c.actualizadaEn)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Conversación" className="min-w-0 rounded-card border border-line bg-white">
          {elegida ? <Detalle id={elegida} alCambiar={lista.recargar} /> : <p className="p-4 text-mut">{BANDEJA.elegir}</p>}
        </section>
      </div>
    </PaginaPanel>
  )
}

function textoEstado(c: ConversacionEnLista, yo: string): string {
  if (c.estado === 'sofia') return BANDEJA.estado.sofia
  if (c.estado === 'cerrada') return BANDEJA.estado.cerrada
  if (!c.tomadaPor) return BANDEJA.estado.equipoLibre
  return c.tomadaPor === yo ? BANDEJA.estado.equipoMia : BANDEJA.estado.equipoOtra
}

function EtiquetaEstado({ c, yo }: { c: ConversacionEnLista; yo: string }) {
  const espera = c.estado === 'equipo' && !c.tomadaPor
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${espera ? 'bg-coral-l text-coral-d' : 'bg-soft text-mut'}`}>
      {textoEstado(c, yo)}
    </span>
  )
}

function Detalle({ id, alCambiar }: { id: string; alCambiar: () => void }) {
  const { actor } = usePanel()
  const d = useSondeo<DetalleConversacion>(
    useCallback(async () => {
      const r = await repositorio().obtenerConversacion(id, actor)
      return r.ok ? r.valor : null
    }, [id, actor]),
    `detalle:${id}`,
  )
  const [texto, setTexto] = useState('')
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function correr(f: () => Promise<{ ok: boolean; error?: { mensaje: string } }>, alExito?: () => void) {
    setTrabajando(true)
    setError(null)
    const r = await f()
    setTrabajando(false)
    if (!r.ok) return setError(r.error?.mensaje ?? 'No se pudo.')
    alExito?.()
    d.recargar()
    alCambiar()
  }

  if (d.datos === undefined) return <p role="status" className="p-4 text-mut">{BANDEJA.cargando}</p>
  if (d.datos === null) return <p className="p-4 text-mut">{BANDEJA.vacio}</p>
  const c = d.datos
  const mia = c.estado === 'equipo' && c.tomadaPor === actor.id
  const repo = repositorio()

  return (
    <div className="flex min-h-0 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3">
        <div>
          <h2 className="font-ui text-[16px] font-semibold">{c.nombre ?? BANDEJA.sinNombre} · {c.telefonoOculto}</h2>
          {c.motivoPase && <p className="text-[13px] text-mut">{c.motivoPase}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {c.estado !== 'cerrada' && !mia && (
            <BotonPanel variante="principal" disabled={trabajando} onClick={() => correr(() => repo.tomarConversacion(id, actor))}>
              {BANDEJA.tomar}
            </BotonPanel>
          )}
          {(mia || c.estado === 'equipo') && (
            <BotonPanel disabled={trabajando} onClick={() => correr(() => repo.devolverConversacionASofia(id, actor))}>
              {BANDEJA.devolver}
            </BotonPanel>
          )}
          {c.estado !== 'cerrada' && (
            <BotonPanel disabled={trabajando} onClick={() => correr(() => repo.cerrarConversacion(id, actor))}>
              {BANDEJA.cerrar}
            </BotonPanel>
          )}
        </div>
      </header>

      <ol className="max-h-[55vh] space-y-3 overflow-y-auto p-4" aria-label="Mensajes">
        {c.mensajes.map((m) => (
          <li key={m.id} className={m.rol === 'cliente' ? 'pr-10' : 'pl-10'}>
            <div className={`rounded-card px-3 py-2 text-[14px] ${m.rol === 'cliente' ? 'bg-soft' : m.rol === 'equipo' ? 'bg-sol-l' : 'bg-anil-l'}`}>
              <p className="text-[12px] font-semibold text-mut">{BANDEJA.roles[m.rol]} · {formatoFechaHora(m.creadoEn)}</p>
              <p className="mt-0.5 whitespace-pre-wrap">{m.texto}</p>
              {m.herramientas.length > 0 && (
                <p className="mt-1 text-[12px] text-mut">{m.herramientas.map((h) => BANDEJA.herramientas[h.nombre] ?? h.nombre).join(' · ')}</p>
              )}
              {m.guardas.length > 0 && <p className="mt-1 text-[12px] font-medium text-coral-d">{BANDEJA.sofiaCorrigio}</p>}
            </div>
          </li>
        ))}
      </ol>

      <form
        className="border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault()
          void correr(() => repo.responderConversacion(id, texto.trim(), actor), () => setTexto(''))
        }}
      >
        <label htmlFor="respuesta-conversacion" className="mb-1 block text-[12.5px] font-semibold text-mut">
          {BANDEJA.responder}
        </label>
        <textarea
          id="respuesta-conversacion"
          rows={3}
          maxLength={1000}
          value={texto}
          disabled={!mia}
          onChange={(e) => setTexto(e.target.value)}
          className={claseCampo}
        />
        {!mia && <p className="mt-1 text-[13px] text-mut">{BANDEJA.primeroTomar}</p>}
        {mia && !c.ventanaAbierta && <p className="mt-1 text-[13px] text-mut">{BANDEJA.plantilla}</p>}
        <ErrorEnLinea>{error}</ErrorEnLinea>
        <div className="mt-2">
          <BotonPanel type="submit" variante="principal" disabled={!mia || trabajando || texto.trim().length === 0}>
            {trabajando ? BANDEJA.enviando : BANDEJA.enviar}
          </BotonPanel>
        </div>
      </form>
    </div>
  )
}
