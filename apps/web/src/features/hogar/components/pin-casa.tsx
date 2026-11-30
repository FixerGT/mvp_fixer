'use client'

import { centroMunicipio, redondear, type Coordenadas, type MunicipioId } from '@fixer/domain'
import { useId, useState } from 'react'
import { Mapa } from '@/features/mapa/components/mapa'
import { crearObtenerUbicacion } from '@/shared/lib/ubicacion'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'

/**
 * Pin de la casa en el mapa (opcional, recomendado). Se pone tocando el mapa, arrastrando el
 * pin, con "Usar mi ubicación" o, con teclado, moviendo el mapa y usando "Poner el pin aquí".
 * Funciona aunque el mapa no cargue: "Usar mi ubicación" basta.
 */
export function PinCasa({
  valor,
  municipioId,
  onChange,
}: {
  valor: Coordenadas | null
  municipioId: MunicipioId
  onChange: (c: Coordenadas | null) => void
}) {
  const id = useId()
  const [ubicando, setUbicando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [centroVista, setCentroVista] = useState<Coordenadas | null>(null)

  async function usarUbicacion() {
    setUbicando(true)
    setError(null)
    const u = await crearObtenerUbicacion()()
    setUbicando(false)
    if (!u) {
      setError('No pudimos leer tu ubicación. Toca el mapa donde está tu casa.')
      return
    }
    onChange(redondear({ lat: u.lat, lng: u.lng }))
  }

  return (
    <fieldset className="space-y-3 rounded-card border border-line p-4" aria-describedby={`${id}-ayuda`}>
      <legend className="px-1 text-[13px] font-semibold text-mut">Tu casa en el mapa (opcional)</legend>
      <p id={`${id}-ayuda`} className="text-[14px] text-mut">
        Toca el mapa o arrastra el pin hasta tu casa. Así la persona asignada llega sin vueltas.
      </p>
      <Mapa
        etiqueta="Mapa para fijar tu casa"
        casa={valor}
        centro={centroMunicipio(municipioId)}
        editable
        onCambiarCasa={onChange}
        onVista={setCentroVista}
        className="h-64 sm:h-72"
      />
      <p role="status" className={`text-[14px] font-medium ${valor ? 'text-ok' : 'text-mut'}`}>
        {valor ? 'Pin fijado.' : 'Todavía no fijas el pin.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Boton type="button" variante="secundario" disabled={ubicando} onClick={() => void usarUbicacion()}>
          {ubicando ? 'Leyendo…' : 'Usar mi ubicación'}
        </Boton>
        {!valor && centroVista && (
          <Boton type="button" variante="fantasma" onClick={() => onChange(centroVista)}>
            Poner el pin en el centro del mapa
          </Boton>
        )}
        {valor && (
          <Boton type="button" variante="fantasma" onClick={() => onChange(null)}>
            Quitar el pin
          </Boton>
        )}
      </div>
      <Alerta mensaje={error} />
      <p className="text-[13px] text-mut">
        Lo ven nuestro equipo y, desde el día anterior al servicio, la persona asignada.
      </p>
    </fieldset>
  )
}
