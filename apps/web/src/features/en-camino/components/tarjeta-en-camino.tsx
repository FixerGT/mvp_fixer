'use client'

import { centroMunicipio, vaEnCamino, type Solicitud } from '@fixer/domain'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { Mapa } from '@/features/mapa/components/mapa'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { Tarjeta } from '@/features/seguimiento/components/tarjeta'
import { useConsulta } from '@/shared/lib/repositorio'
import { useEta } from '../hooks/use-eta'
import { detalleUbicacion, textoEnCamino } from '../model/textos'

/**
 * Seguimiento del cliente: "Rosa va en camino · llega en ~12 min" con el punto de Rosa y el pin
 * de la casa. Se actualiza solo cada vez que llega una ubicación nueva.
 */
export function TarjetaEnCamino({ solicitud: s, nombre }: { solicitud: Solicitud; nombre: string }) {
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : null
  const pedir = clienteId !== null && vaEnCamino(s)
  const enCamino = useConsulta(pedir ? `en-camino:${s.id}:${clienteId}` : `en-camino:no:${s.id}`, (r) =>
    pedir ? r.posicionEnCamino(s.id, { tipo: 'cliente', id: clienteId }) : Promise.resolve(null),
  )
  const hogar = useConsulta(pedir ? `hogar-cliente:${s.hogarId}:${clienteId}` : `hogar-cliente:no:${s.id}`, (r) =>
    pedir ? r.obtenerHogarPara(s.hogarId, s.id, { tipo: 'cliente', id: clienteId }) : Promise.resolve(null),
  )
  const ahora = useAhora(30_000)
  const casa = hogar?.privado?.coordenadas ?? null
  const posicion = enCamino?.posicion ?? null
  const eta = useEta({
    origen: posicion,
    destino: casa,
    distanciaM: enCamino?.distanciaM ?? null,
    vigente: enCamino?.vigente ?? false,
  })

  if (!enCamino) return null

  return (
    <Tarjeta id="en-camino" titulo={textoEnCamino(nombre, eta)}>
      <p className="mt-1 text-[15px] text-mut" aria-live="polite">
        {detalleUbicacion(enCamino, ahora.getTime())}
      </p>
      {posicion && (
        <Mapa
          etiqueta={`Mapa con ${nombre} y tu casa`}
          casa={casa}
          personal={posicion}
          centro={centroMunicipio(s.hogarSnapshot.municipioId)}
          className="mt-4 h-60"
        />
      )}
      {!casa && (
        <p className="mt-3 text-[14px] text-mut">
          Fija tu casa en el mapa (en Mi hogar) para ver en cuánto llega.
        </p>
      )}
    </Tarjeta>
  )
}
