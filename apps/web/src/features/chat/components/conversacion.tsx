'use client'

import type { Conversacion as DatosConversacion } from '@fixer/data'
import { FIXO_CONFIG, formatoFechaHora, type Actor, type Mensaje } from '@fixer/domain'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { BotonPanel } from '@/features/panel-shell/components/ui'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { CHAT } from '../content/textos'
import { useEnviarMensaje, useMarcarLeidos } from '../hooks/use-chat'
import { enterEnvia, esPropio, etiquetaAutor, etiquetaCampo, textoEstado } from '../model/chat'

/**
 * Lista de mensajes y campo para escribir. La usan el cliente y el personal (en una hoja a
 * pantalla completa) y el equipo (dentro del detalle del panel, en tamaño compacto).
 */
export function Conversacion({
  conversacion: c,
  actor,
  aLaVista = true,
  compacta = false,
  enfocarAlAbrir = false,
}: {
  conversacion: DatosConversacion
  actor: Actor
  /** Solo se marcan como leídos los mensajes mientras se ven. */
  aLaVista?: boolean
  /** Tamaño del panel del equipo. */
  compacta?: boolean
  enfocarAlAbrir?: boolean
}) {
  const ultimo = c.mensajes.at(-1)?.id ?? null
  useMarcarLeidos(c.solicitudId, actor, aLaVista, ultimo)
  const estado = textoEstado(c)

  return (
    <div className={`flex min-h-0 flex-1 flex-col font-ui ${compacta ? 'text-[13.5px]' : 'text-[16px]'}`}>
      {estado && (
        <p className={`${compacta ? 'mb-2 text-[13px]' : 'mb-3 text-[15px]'} text-mut`}>{estado}</p>
      )}
      <ListaMensajes conversacion={c} actorId={actor.id} compacta={compacta} />
      {c.puedeEscribir && (
        <Redactar
          conversacion={c}
          actor={actor}
          compacta={compacta}
          enfocarAlAbrir={enfocarAlAbrir}
        />
      )}
    </div>
  )
}

function ListaMensajes({
  conversacion: c,
  actorId,
  compacta,
}: {
  conversacion: DatosConversacion
  actorId: string
  compacta: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const cantidad = c.mensajes.length

  // Siempre a la vista el último mensaje. Sin animación: respeta «reducir movimiento».
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [cantidad])

  return (
    // El registro (role="log") envuelve a la lista: así la lista conserva su semántica.
    <div
      ref={ref}
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-label={CHAT.lista}
      tabIndex={0}
      className={`flex min-h-0 flex-1 flex-col overflow-y-auto rounded-control bg-soft p-3 ${compacta ? 'max-h-96 min-h-32' : 'min-h-40'}`}
    >
      <ol className="flex flex-1 flex-col gap-3">
        {cantidad === 0 && <li className="m-auto text-center text-mut">{CHAT.sinMensajes}</li>}
        {c.mensajes.map((m) => (
          <Burbuja key={m.id} mensaje={m} conversacion={c} actorId={actorId} compacta={compacta} />
        ))}
      </ol>
    </div>
  )
}

function Burbuja({
  mensaje: m,
  conversacion: c,
  actorId,
  compacta,
}: {
  mensaje: Mensaje
  conversacion: DatosConversacion
  actorId: string
  compacta: boolean
}) {
  const propio = esPropio(m, c, actorId)
  const delEquipo = m.autor.rol === 'equipo' && !propio
  const color = propio
    ? 'ml-auto rounded-br-md bg-anil text-white'
    : delEquipo
      ? 'mr-auto rounded-bl-md bg-sol-l text-ink'
      : 'mr-auto rounded-bl-md border border-line bg-white text-ink'
  const secundario = propio ? 'text-anil-l' : 'text-mut'

  return (
    <li className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${color}`}>
      <p className={`font-semibold ${compacta ? 'text-[12px]' : 'text-[13px]'} ${secundario}`}>
        {etiquetaAutor(m, c, actorId)}
      </p>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.texto}</p>
      <p className={`mt-1 text-[12px] ${secundario}`}>
        <time dateTime={m.enviadoEn}>{formatoFechaHora(m.enviadoEn)}</time>
        {c.rol === 'equipo' && m.ocultado && <> · {CHAT.ocultadoEquipo}</>}
      </p>
    </li>
  )
}

function Redactar({
  conversacion: c,
  actor,
  compacta,
  enfocarAlAbrir,
}: {
  conversacion: DatosConversacion
  actor: Actor
  compacta: boolean
  enfocarAlAbrir: boolean
}) {
  const [texto, setTexto] = useState('')
  const { enviar, enviando, error, ocultado } = useEnviarMensaje(c.solicitudId, actor)
  const id = useId()
  const ayudaId = useId()
  const max = FIXO_CONFIG.chat.maxCaracteres
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (enfocarAlAbrir) ref.current?.focus()
  }, [enfocarAlAbrir])

  async function onEnviar(e?: FormEvent) {
    e?.preventDefault()
    if (!texto.trim() || enviando) return
    if (await enviar(texto)) setTexto('')
    ref.current?.focus()
  }

  function onTecla(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (enterEnvia({ key: e.key, shiftKey: e.shiftKey, isComposing: e.nativeEvent.isComposing })) {
      e.preventDefault()
      void onEnviar()
    }
  }

  const cerca = texto.length > max * 0.8

  return (
    <form onSubmit={onEnviar} className="mt-3 space-y-2">
      <div role="status">
        {ocultado && (
          <p className="rounded-control bg-sol-l px-3 py-2 text-[14px] font-medium text-sol-d">
            {CHAT.aviso}
          </p>
        )}
      </div>
      <Alerta mensaje={error} />
      <label htmlFor={id} className={`block font-semibold text-ink ${compacta ? 'text-[12.5px]' : 'text-[15px]'}`}>
        {etiquetaCampo(c)}
      </label>
      <div className="flex items-end gap-2">
        <textarea
          ref={ref}
          id={id}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={onTecla}
          rows={2}
          maxLength={max}
          enterKeyHint="send"
          aria-describedby={ayudaId}
          className={`min-h-12 w-full flex-1 resize-none rounded-control border border-line bg-white px-3 py-2 text-ink placeholder:text-mut/70 focus-visible:border-anil ${compacta ? 'text-[13.5px]' : 'text-[16px]'}`}
        />
        {compacta ? (
          <BotonPanel type="submit" disabled={enviando || !texto.trim()} className="h-11!">
            {enviando ? CHAT.enviando : CHAT.enviar}
          </BotonPanel>
        ) : (
          <Boton type="submit" disabled={enviando || !texto.trim()} className="px-5!">
            {enviando ? CHAT.enviando : CHAT.enviar}
          </Boton>
        )}
      </div>
      <p id={ayudaId} className="text-[12.5px] text-mut">
        {cerca ? CHAT.caracteres(texto.length, max) : CHAT.ayudaCampo}
      </p>
    </form>
  )
}
