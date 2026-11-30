'use client'

import { FIXO_CONFIG, debeEnviarPosicion, type Actor, type Coordenadas } from '@fixer/domain'
import { useEffect, useRef, useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'

export type EstadoCompartir = 'apagado' | 'buscando' | 'compartiendo' | 'sin_permiso' | 'no_disponible'

/**
 * Mientras `activo` (va en camino y la pantalla está abierta), sigue la ubicación del teléfono y
 * la manda cada ~30 s o al moverse más de 50 m. Se detiene al desmontar la pantalla o cuando
 * deja de ir en camino (marcó "Llegué"). No guarda nada en el teléfono.
 */
export function useCompartirPosicion(solicitudId: string, actor: Actor, activo: boolean): EstadoCompartir {
  const [estado, setEstado] = useState<EstadoCompartir>('buscando')
  const actorRef = useRef(actor)
  useEffect(() => {
    actorRef.current = actor
  })

  useEffect(() => {
    if (!activo) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      queueMicrotask(() => setEstado('no_disponible'))
      return
    }
    const cfg = FIXO_CONFIG.enCamino
    let ultimaEnviada: (Coordenadas & { enMs: number }) | null = null
    let ultimaLeida: { lat: number; lng: number; precisionM: number } | null = null
    let vivo = true

    async function enviar(l: { lat: number; lng: number; precisionM: number }) {
      const nueva = { lat: l.lat, lng: l.lng, enMs: Date.now() }
      if (!debeEnviarPosicion(ultimaEnviada, nueva, cfg)) return
      ultimaEnviada = nueva
      const r = await repositorio().actualizarPosicion(solicitudId, l, actorRef.current)
      if (vivo && r.ok) setEstado('compartiendo')
    }

    const vigilante = navigator.geolocation.watchPosition(
      (pos) => {
        ultimaLeida = { lat: pos.coords.latitude, lng: pos.coords.longitude, precisionM: pos.coords.accuracy }
        void enviar(ultimaLeida)
      },
      (err) => {
        if (vivo) setEstado(err.code === err.PERMISSION_DENIED ? 'sin_permiso' : 'no_disponible')
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    )
    // Si no se mueve, el teléfono no avisa: se reenvía la última lectura cada intervalo.
    const reloj = setInterval(() => {
      if (ultimaLeida) void enviar(ultimaLeida)
    }, cfg.intervaloSeg * 1000)

    return () => {
      vivo = false
      navigator.geolocation.clearWatch(vigilante)
      clearInterval(reloj)
    }
  }, [activo, solicitudId])

  return activo ? estado : 'apagado'
}
