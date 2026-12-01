'use client'

import type { Conversacion, FixerRepository, ResultadoRepo } from '@fixer/data'
import type { Actor, NoLeidosChat } from '@fixer/domain'
import { useEffect, useRef, useState } from 'react'
import { avisarFallo, repositorio } from '@/shared/lib/repositorio'

/** Cada cuánto se vuelve a leer aunque no haya cambios (el chat se cierra por hora). */
const REVISAR_CADA_MS = 60_000

/**
 * Como `useConsulta`, pero además vuelve a leer cada minuto sin perder lo que ya se muestra.
 * Los mensajes nuevos llegan por `suscribir` (en el mock, también desde otra pestaña).
 * Fase 3: el repositorio avisará en tiempo real y esto no cambia.
 */
function useDatosVivos<T>(clave: string | null, consulta: (r: FixerRepository) => Promise<T>) {
  const [version, setVersion] = useState(0)
  const [estado, setEstado] = useState<{ clave: string; datos: T } | undefined>(undefined)
  const ref = useRef(consulta)
  useEffect(() => {
    ref.current = consulta
  })
  useEffect(() => {
    const quitar = repositorio().suscribir(() => setVersion((v) => v + 1))
    const t = window.setInterval(() => setVersion((v) => v + 1), REVISAR_CADA_MS)
    return () => {
      quitar()
      window.clearInterval(t)
    }
  }, [])
  useEffect(() => {
    if (!clave) return
    let vivo = true
    ref.current(repositorio()).then(
      (datos) => {
        if (vivo) setEstado({ clave, datos })
      },
      (e: unknown) => avisarFallo(clave, e),
    )
    return () => {
      vivo = false
    }
  }, [clave, version])
  return clave && estado?.clave === clave ? estado.datos : undefined
}

const claveActor = (a: Pick<Actor, 'tipo' | 'id'>) => `${a.tipo}:${a.id}`

/** Conversación del servicio para este actor. undefined mientras carga. */
export function useConversacion(
  solicitudId: string,
  actor: Actor | null,
): ResultadoRepo<Conversacion> | undefined {
  return useDatosVivos(actor ? `chat:${solicitudId}:${claveActor(actor)}` : null, (r) =>
    r.listarMensajes(solicitudId, actor!),
  )
}

/** Mensajes sin leer del actor en todos sus servicios. */
export function useNoLeidos(actor: Actor | null): NoLeidosChat | undefined {
  return useDatosVivos(actor ? `no-leidos:${claveActor(actor)}` : null, (r) => r.noLeidos(actor!))
}

/**
 * Marca como leído lo que se ve mientras la conversación está a la vista.
 * Se repite cuando llega un mensaje nuevo (`ultimoId`).
 */
export function useMarcarLeidos(
  solicitudId: string,
  actor: Actor | null,
  aLaVista: boolean,
  ultimoId: string | null,
) {
  const actorRef = useRef(actor)
  useEffect(() => {
    actorRef.current = actor
  })
  useEffect(() => {
    const a = actorRef.current
    if (!aLaVista || !a || !ultimoId) return
    void repositorio().marcarLeidos(solicitudId, a)
  }, [solicitudId, aLaVista, ultimoId])
}

/** Envía un mensaje y recuerda el error o el aviso de contactos ocultos. */
export function useEnviarMensaje(solicitudId: string, actor: Actor | null) {
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ocultado, setOcultado] = useState(false)

  async function enviar(texto: string): Promise<boolean> {
    if (!actor || enviando) return false
    setEnviando(true)
    setError(null)
    const r = await repositorio().enviarMensaje(solicitudId, texto, actor)
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.mensaje)
      return false
    }
    setOcultado(r.valor.ocultado)
    return true
  }

  return { enviar, enviando, error, ocultado }
}
