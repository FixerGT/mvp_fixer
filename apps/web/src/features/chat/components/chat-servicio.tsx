'use client'

import type { Conversacion as DatosConversacion } from '@fixer/data'
import type { Actor } from '@fixer/domain'
import { useSearchParams } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { claseBoton } from '@/shared/ui/boton'
import { CHAT } from '../content/textos'
import { useConversacion, useNoLeidos } from '../hooks/use-chat'
import { textoEstado, tituloChat } from '../model/chat'
import { Conversacion } from './conversacion'
import { Contador } from './contador'

/**
 * Chat del servicio para el cliente y para la persona asignada: una tarjeta con el botón
 * «Mensajes» (con los no leídos) que abre la conversación a pantalla completa en el teléfono
 * y como columna a la derecha en pantallas anchas.
 * Con `?mensajes=1` en la dirección se abre sola (lo usa el aviso del menú).
 */
export function ChatServicio({ solicitudId, actor }: { solicitudId: string; actor: Actor }) {
  const r = useConversacion(solicitudId, actor)
  const noLeidos = useNoLeidos(actor)
  const abrirDesdeMenu = useSearchParams().get('mensajes') === '1'
  const [abierto, setAbierto] = useState(abrirDesdeMenu)
  const tid = useId()

  if (!r?.ok) return null
  const c = r.valor
  // Cancelada antes de asignar: nunca hubo conversación.
  if (c.situacion.estado === 'cerrado' && !c.situacion.abiertoEn) return null

  const n = noLeidos?.porSolicitud[solicitudId] ?? 0
  const estado = textoEstado(c)
  const sinAsignar = c.situacion.estado === 'sin_asignar'
  const cerradoSinMensajes = c.situacion.estado === 'cerrado' && c.mensajes.length === 0

  return (
    <section
      id="mensajes"
      aria-labelledby={tid}
      className="scroll-mt-20 rounded-card border border-line bg-white p-5 font-ui sm:p-6"
    >
      <h2 id={tid} className="text-lg font-bold tracking-tight text-ink">
        {tituloChat(c)}
      </h2>
      <p className="mt-1 text-[15px] text-mut">
        {c.situacion.estado === 'abierto' ? CHAT.privacidad : estado}
      </p>
      {!sinAsignar && !cerradoSinMensajes && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className={claseBoton('secundario', 'mt-4 w-full sm:w-auto')}
        >
          {c.puedeEscribir ? CHAT.boton : CHAT.verMensajes}
          <Contador n={n} />
        </button>
      )}
      <HojaChat abierto={abierto} alCerrar={() => setAbierto(false)} conversacion={c} actor={actor} />
    </section>
  )
}

/** Hoja a pantalla completa en el teléfono; columna a la derecha desde 640 px. */
function HojaChat({
  abierto,
  alCerrar,
  conversacion: c,
  actor,
}: {
  abierto: boolean
  alCerrar: () => void
  conversacion: DatosConversacion
  actor: Actor
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const tid = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])

  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      aria-labelledby={tid}
      className="m-0 h-dvh max-h-none w-full max-w-none border-0 bg-white p-0 font-ui text-ink backdrop:bg-ink/40 sm:mr-0 sm:ml-auto sm:w-[min(440px,100vw)] sm:border-l sm:border-line sm:shadow-float"
    >
      {abierto && (
        <div className="flex h-full flex-col px-4 pt-3 pb-4 sm:px-5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id={tid} className="font-head text-[20px] font-bold tracking-tight">
              {tituloChat(c)}
            </h2>
            <button
              type="button"
              onClick={alCerrar}
              className="inline-flex min-h-11 items-center rounded-control px-3 text-[15px] font-semibold text-anil hover:bg-anil-l"
            >
              {CHAT.cerrar}
            </button>
          </div>
          {c.situacion.estado === 'abierto' && (
            <p className="mb-3 text-[14px] text-mut">{CHAT.privacidad}</p>
          )}
          <Conversacion conversacion={c} actor={actor} aLaVista enfocarAlAbrir={c.puedeEscribir} />
        </div>
      )}
    </dialog>
  )
}
