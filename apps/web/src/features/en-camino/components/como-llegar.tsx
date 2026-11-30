'use client'

import {
  centroMunicipio,
  enlaceGoogleMaps,
  enlaceWaze,
  nombreMunicipio,
  type Coordenadas,
  type Solicitud,
} from '@fixer/domain'
import { Mapa } from '@/features/mapa/components/mapa'
import { useConsulta } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'

/**
 * "Cómo llegar" en el servicio del personal. La dirección y el pin siguen la regla de la casa:
 * desde el día anterior al servicio hasta 2 h después de terminar. Antes, solo municipio y zona.
 */
export function ComoLlegar({
  solicitud: s,
  proveedorId,
  personal = null,
}: {
  solicitud: Solicitud
  proveedorId: string
  /** Su propia ubicación mientras va en camino, para verse en el mapa. */
  personal?: Coordenadas | null
}) {
  const hogar = useConsulta(`hogar-proveedor:${s.id}:${s.estado}`, (r) =>
    r.obtenerHogarPara(s.hogarId, s.id, { tipo: 'proveedor', id: proveedorId }),
  )
  const zona = s.hogarSnapshot.zona ? `, zona ${s.hogarSnapshot.zona}` : ''
  const lugar = `${nombreMunicipio(s.hogarSnapshot.municipioId)}${zona}`

  if (hogar === undefined) {
    return <p className="text-[15px] text-mut">Cargando la dirección…</p>
  }

  const privado = hogar?.privado ?? null
  if (!privado) {
    return (
      <section aria-labelledby="como-llegar-titulo" className="space-y-2 rounded-card border border-line bg-white p-4">
        <h2 id="como-llegar-titulo" className="font-semibold text-ink">
          Cómo llegar
        </h2>
        <p className="text-[15px] text-ink">{lugar}</p>
        <p className="text-[15px] text-mut">La dirección y el mapa aparecen el día anterior al servicio.</p>
      </section>
    )
  }

  const pin = privado.coordenadas
  const destino = pin ?? { texto: `${privado.direccion}, ${lugar}, Guatemala` }

  return (
    <section aria-labelledby="como-llegar-titulo" className="space-y-3 rounded-card border border-line bg-white p-4">
      <h2 id="como-llegar-titulo" className="font-semibold text-ink">
        Cómo llegar
      </h2>
      <div className="text-[15px]">
        <p className="font-medium text-ink">{privado.direccion}</p>
        <p className="text-mut">{lugar}</p>
        {privado.referencias && <p className="mt-1 text-mut">{privado.referencias}</p>}
        {privado.acceso.instrucciones && <p className="mt-1 text-mut">{privado.acceso.instrucciones}</p>}
      </div>
      {pin ? (
        <Mapa
          etiqueta="Mapa con el pin de la casa"
          casa={pin}
          personal={personal}
          centro={centroMunicipio(s.hogarSnapshot.municipioId)}
          className="h-56"
        />
      ) : (
        <p className="text-[14px] text-mut">El cliente no fijó su casa en el mapa: guíate por la dirección.</p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <a
          href={enlaceGoogleMaps(destino)}
          target="_blank"
          rel="noopener noreferrer"
          className={claseBoton('secundario', 'w-full')}
        >
          Abrir en Google Maps
        </a>
        <a href={enlaceWaze(destino)} target="_blank" rel="noopener noreferrer" className={claseBoton('secundario', 'w-full')}>
          Abrir en Waze
        </a>
      </div>
    </section>
  )
}
