'use client'

import { MUNICIPIOS, ZONAS } from '@fixer/domain'
import { idCampo, municipioTieneZonas, type Borrador, type Errores } from '../model/borrador'
import { Campo, Contador, Segmento, claseEntrada } from './controles'

type Inmueble = Borrador['inmueble']

export function PasoDonde({
  borrador,
  errores,
  actualizar,
}: {
  borrador: Borrador
  errores: Errores
  actualizar: (cambio: (b: Borrador) => Borrador) => void
}) {
  const inmueble = borrador.inmueble
  const conZonas = municipioTieneZonas(borrador.municipioId)
  const cambiarInmueble = <K extends keyof Inmueble>(k: K, v: Inmueble[K]) =>
    actualizar((b) => ({ ...b, inmueble: { ...b.inmueble, [k]: v } }))

  return (
    <div className="grid gap-4">
      <section
        aria-labelledby="titulo-direccion"
        className="grid gap-5 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-direccion" className="font-ui text-lg font-bold tracking-tight">
          Ubicación
        </h2>

        <div className={`grid gap-4 ${conZonas ? 'sm:grid-cols-[1fr_9rem]' : ''}`}>
          <Campo id={idCampo('municipioId')} etiqueta="Municipio" error={errores.municipioId}>
            {(p) => (
              <select
                {...p}
                value={borrador.municipioId}
                onChange={(e) =>
                  actualizar((b) => ({
                    ...b,
                    municipioId: e.target.value,
                    zona: municipioTieneZonas(e.target.value) ? b.zona : null,
                  }))
                }
                className={claseEntrada}
                autoComplete="address-level2"
              >
                <option value="" disabled>
                  Elige tu municipio
                </option>
                {MUNICIPIOS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>

          {conZonas && (
            <Campo id={idCampo('zona')} etiqueta="Zona" error={errores.zona}>
              {(p) => (
                <select
                  {...p}
                  value={borrador.zona ?? ''}
                  onChange={(e) =>
                    actualizar((b) => ({
                      ...b,
                      zona: e.target.value ? Number(e.target.value) : null,
                    }))
                  }
                  className={claseEntrada}
                >
                  <option value="">Sin zona</option>
                  {ZONAS.map((z) => (
                    <option key={z} value={z}>
                      Zona {z}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          )}
        </div>

        <Campo id={idCampo('direccion')} etiqueta="Dirección" error={errores.direccion}>
          {(p) => (
            <input
              {...p}
              type="text"
              value={borrador.direccion}
              onChange={(e) => actualizar((b) => ({ ...b, direccion: e.target.value }))}
              placeholder="Calle, avenida, número de casa"
              autoComplete="street-address"
              maxLength={200}
              className={claseEntrada}
            />
          )}
        </Campo>

        <Campo
          id={idCampo('referencias')}
          etiqueta="Referencias"
          opcional
          error={errores.referencias}
        >
          {(p) => (
            <input
              {...p}
              type="text"
              value={borrador.referencias}
              onChange={(e) => actualizar((b) => ({ ...b, referencias: e.target.value }))}
              placeholder="Portón negro, frente al parque"
              maxLength={200}
              className={claseEntrada}
            />
          )}
        </Campo>
      </section>

      <section
        aria-labelledby="titulo-inmueble"
        className="grid gap-5 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-inmueble" className="font-ui text-lg font-bold tracking-tight">
          Tu casa
        </h2>

        <Segmento
          id={idCampo('inmueble.tipo')}
          leyenda="Tipo"
          nombre="tipo-inmueble"
          opciones={[
            { valor: 'casa', etiqueta: 'Casa' },
            { valor: 'apartamento', etiqueta: 'Apartamento' },
          ]}
          valor={inmueble.tipo}
          onCambiar={(v) => cambiarInmueble('tipo', v)}
        />

        <div className="-my-1 divide-y divide-line">
          <Contador
            id={idCampo('inmueble.habitaciones')}
            etiqueta="Habitaciones"
            unidad="una habitación"
            valor={inmueble.habitaciones}
            min={0}
            max={20}
            onCambiar={(v) => cambiarInmueble('habitaciones', v)}
          />
          <Contador
            id={idCampo('inmueble.banos')}
            etiqueta="Baños"
            unidad="un baño"
            valor={inmueble.banos}
            min={0}
            max={20}
            onCambiar={(v) => cambiarInmueble('banos', v)}
          />
          <Contador
            id={idCampo('inmueble.niveles')}
            etiqueta="Niveles"
            unidad="un nivel"
            valor={inmueble.niveles}
            min={1}
            max={6}
            onCambiar={(v) => cambiarInmueble('niveles', v)}
          />
        </div>

        <Segmento
          id={idCampo('inmueble.mascotas')}
          leyenda="¿Hay mascotas?"
          nombre="mascotas"
          opciones={[
            { valor: 'no', etiqueta: 'No' },
            { valor: 'si', etiqueta: 'Sí' },
          ]}
          valor={inmueble.mascotas ? 'si' : 'no'}
          onCambiar={(v) => cambiarInmueble('mascotas', v === 'si')}
        />

        <Campo
          id={idCampo('inmueble.notas')}
          etiqueta="Notas para el personal"
          opcional
          error={errores['inmueble.notas']}
        >
          {(p) => (
            <textarea
              {...p}
              rows={3}
              value={inmueble.notas}
              onChange={(e) => cambiarInmueble('notas', e.target.value)}
              placeholder="Un perro tranquilo, no tocar el estudio…"
              maxLength={500}
              className={`${claseEntrada} resize-y`}
            />
          )}
        </Campo>
      </section>
    </div>
  )
}
