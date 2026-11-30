'use client'

import { centroMunicipio, vaEnCamino, type Coordenadas, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { Mapa } from '@/features/mapa/components/mapa'
import { BotonPanel, Seccion } from '@/features/panel-shell/components/ui'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { useEta } from '../hooks/use-eta'
import { detalleUbicacion, textoDistancia, textoEnCamino } from '../model/textos'

/**
 * Detalle de la solicitud en el panel: si la persona asignada va en camino (con el tiempo
 * estimado) y un mapa pequeño con el pin de la casa. El pin se abre a pedido, como la
 * dirección: cada vez queda en la bitácora (`vio_direccion`).
 */
export function UbicacionPanel({ s, proveedor }: { s: Solicitud; proveedor: string | null }) {
  const { actor } = usePanel()
  const lector = { tipo: actor.tipo === 'admin' ? ('admin' as const) : ('agente' as const), id: actor.id }
  const enCamino = useConsulta(
    vaEnCamino(s) ? `en-camino-panel:${s.id}` : `en-camino-panel:no:${s.id}`,
    (r) => (vaEnCamino(s) ? r.posicionEnCamino(s.id, lector) : Promise.resolve(null)),
  )
  const [pin, setPin] = useState<Coordenadas | null | 'cargando' | 'sin-pin' | undefined>(undefined)
  const ahora = useAhora(30_000)
  const casa = pin && typeof pin === 'object' ? pin : null
  const eta = useEta({
    origen: enCamino?.posicion ?? null,
    destino: casa,
    distanciaM: enCamino?.distanciaM ?? null,
    vigente: enCamino?.vigente ?? false,
  })
  const nombre = proveedor?.split(/\s+/)[0] ?? 'La persona asignada'

  async function verMapa() {
    setPin('cargando')
    const h = await repositorio().obtenerHogarPara(s.hogarId, s.id, lector)
    setPin(h?.privado?.coordenadas ?? 'sin-pin')
  }

  return (
    <Seccion id="ubicacion" titulo="Ubicación">
      {enCamino && (
        <div className="mb-3 rounded-control bg-soft p-3 text-[13.5px]">
          <p className="font-semibold text-ink">{textoEnCamino(nombre, eta)}</p>
          <p className="text-mut">
            {detalleUbicacion(enCamino, ahora.getTime())}
            {enCamino.vigente && enCamino.distanciaM != null && ` A ${textoDistancia(enCamino.distanciaM)} de la casa en línea recta.`}
          </p>
        </div>
      )}
      {pin === undefined && (
        <BotonPanel onClick={() => void verMapa()}>Ver la casa en el mapa</BotonPanel>
      )}
      {pin === 'cargando' && <p className="text-[13.5px] text-mut">Cargando mapa…</p>}
      {pin === 'sin-pin' && <p className="text-[13.5px] text-mut">El cliente no fijó su casa en el mapa.</p>}
      {casa && (
        <Mapa
          etiqueta="Mapa con el pin de la casa"
          casa={casa}
          personal={enCamino?.posicion ?? null}
          centro={centroMunicipio(s.hogarSnapshot.municipioId)}
          className="h-52"
        />
      )}
    </Seccion>
  )
}
