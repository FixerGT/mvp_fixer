'use client'

import { enCaminoDisponible, formatoHora, vaEnCamino, type Actor, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { useCompartirPosicion, type EstadoCompartir } from '../hooks/use-compartir-posicion'
import { ComoLlegar } from './como-llegar'

const AVISO: Record<EstadoCompartir, string | null> = {
  apagado: null,
  buscando: 'Buscando tu ubicación…',
  compartiendo: 'Compartimos tu ubicación con el cliente mientras esta pantalla esté abierta.',
  sin_permiso: 'Sin permiso de ubicación: el cliente sabe que vas en camino, pero no ve en cuánto llegas.',
  no_disponible: 'Este teléfono no da tu ubicación: el cliente sabe que vas en camino, pero no ve en cuánto llegas.',
}

/**
 * "Cómo llegar" y "Voy en camino" en el servicio del personal.
 * El día del servicio, antes de llegar, avisa que sale hacia la casa; mientras la pantalla está
 * abierta comparte su ubicación. Al marcar "Llegué" se deja de compartir y se borra.
 */
export function VoyEnCamino({ solicitud: s, actor }: { solicitud: Solicitud; actor: Actor }) {
  const ahora = useAhora(30_000)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enCamino = vaEnCamino(s)
  const estado = useCompartirPosicion(s.id, actor, enCamino)
  const propia = useConsulta(
    enCamino ? `en-camino-propio:${s.id}` : `en-camino-propio:no:${s.id}`,
    (r) => (enCamino ? r.posicionEnCamino(s.id, { tipo: 'proveedor', id: actor.id }) : Promise.resolve(null)),
  )
  const disponible = enCaminoDisponible(s, actor, ahora.toISOString())

  async function salir() {
    setEnviando(true)
    setError(null)
    const r = await repositorio().ejecutar(s.id, { tipo: 'marcar_en_camino' }, actor)
    setEnviando(false)
    if (!r.ok) setError(r.error.mensaje)
  }

  return (
    <>
      {(disponible || enCamino || error) && (
        <section aria-labelledby="en-camino-titulo" className="space-y-3 rounded-card border border-line bg-white p-4">
          <h2 id="en-camino-titulo" className="font-semibold text-ink">
            {enCamino ? 'Vas en camino' : '¿Ya sales hacia la casa?'}
          </h2>
          {enCamino && s.enCamino ? (
            <>
              <p className="text-[15px] text-mut">Saliste a las {formatoHora(s.enCamino.desde)}.</p>
              {AVISO[estado] && (
                <p role="status" className="text-[15px] text-ink">
                  {AVISO[estado]}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-[15px] text-mut">
                Avísale al cliente. Mientras esta pantalla esté abierta verá en cuánto llegas.
              </p>
              <Boton type="button" variante="secundario" disabled={enviando} onClick={() => void salir()} className="w-full">
                {enviando ? 'Avisando…' : 'Voy en camino'}
              </Boton>
            </>
          )}
          <Alerta mensaje={error} />
        </section>
      )}
      {/* Ya en la casa no hace falta: el mapa se queda hasta marcar "Llegué". */}
      {s.estado === 'asignada' && (
        <ComoLlegar solicitud={s} proveedorId={actor.id} personal={propia?.posicion ?? null} />
      )}
    </>
  )
}
