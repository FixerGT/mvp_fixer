'use client'

import {
  MUNICIPIOS,
  nuevoHogarSchema,
  type Hogar,
  type NuevoHogarInput,
} from '@fixer/domain'
import { useId, useState } from 'react'
import { crearObtenerUbicacion } from '@/shared/lib/ubicacion'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { CasaIsometrica } from './casa-isometrica'

export type BorradorHogar = NuevoHogarInput & { id?: string; clienteId?: string }

export function hogarVacio(): BorradorHogar {
  return {
    alias: '',
    tipo: 'casa',
    habitaciones: 2,
    banos: 1,
    niveles: 1,
    mascotas: false,
    ubicacion: { municipioId: 'guatemala', zona: null },
    privado: {
      direccion: '',
      referencias: '',
      acceso: { tipo: 'directo', instrucciones: '' },
      coordenadas: null,
      personasDeConfianza: [],
    },
  }
}

export function FormularioHogar({
  valor,
  onChange,
  idPrefix = 'hogar',
  mostrarVistaPrevia = true,
  permitirUbicacion = true,
  error,
}: {
  valor: BorradorHogar
  onChange: (v: BorradorHogar) => void
  idPrefix?: string
  mostrarVistaPrevia?: boolean
  /** false cuando llena el equipo: la ubicación de la casa la fija el cliente desde su teléfono. */
  permitirUbicacion?: boolean
  error?: string | null
}) {
  const idForm = useId()
  const pref = `${idPrefix}-${idForm}`
  const [errorUbicacion, setErrorUbicacion] = useState<string | null>(null)
  const [ubicando, setUbicando] = useState(false)
  const inmueble = {
    tipo: valor.tipo,
    habitaciones: valor.habitaciones,
    banos: valor.banos,
    niveles: valor.niveles,
    mascotas: valor.mascotas,
    notas: '',
  }

  async function usarUbicacion() {
    setUbicando(true)
    setErrorUbicacion(null)
    const u = await crearObtenerUbicacion()()
    setUbicando(false)
    if (!u) {
      setErrorUbicacion('No pudimos leer tu ubicación. Puedes continuar sin ella.')
      return
    }
    onChange({
      ...valor,
      privado: {
        ...valor.privado,
        coordenadas: { lat: u.lat, lng: u.lng },
      },
    })
  }

  return (
    <div className={mostrarVistaPrevia ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_220px]' : 'space-y-4'}>
      <div className="space-y-4">
        <Alerta mensaje={error ?? null} />
        <Campo label="Nombre corto" id={`${pref}-alias`}>
          <input
            id={`${pref}-alias`}
            required
            value={valor.alias}
            onChange={(e) => onChange({ ...valor, alias: e.target.value })}
            className={claseInput}
            placeholder="Casa, Apto de mamá…"
          />
        </Campo>
        <fieldset className="space-y-3 rounded-card border border-line p-4">
          <legend className="px-1 text-[13px] font-semibold text-mut">Tu inmueble</legend>
          <div className="flex flex-wrap gap-2">
            {(['casa', 'apartamento'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={valor.tipo === t}
                onClick={() =>
                  onChange({
                    ...valor,
                    tipo: t,
                    niveles: t === 'apartamento' ? 1 : valor.niveles,
                  })
                }
                className={`min-h-11 rounded-full px-4 text-[13px] font-semibold ${
                  valor.tipo === t ? 'bg-anil text-white' : 'bg-soft text-mut'
                }`}
              >
                {t === 'casa' ? 'Casa' : 'Apartamento'}
              </button>
            ))}
          </div>
          <Rango
            etiqueta="Cuartos"
            min={1}
            max={8}
            valor={valor.habitaciones}
            onChange={(v) => onChange({ ...valor, habitaciones: v })}
          />
          <Rango
            etiqueta="Baños"
            min={1}
            max={6}
            valor={valor.banos}
            onChange={(v) => onChange({ ...valor, banos: v })}
          />
          {valor.tipo === 'casa' && (
            <Rango
              etiqueta="Niveles"
              min={1}
              max={4}
              valor={valor.niveles}
              onChange={(v) => onChange({ ...valor, niveles: v })}
            />
          )}
          <label className="flex min-h-11 items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              checked={valor.mascotas}
              onChange={(e) => onChange({ ...valor, mascotas: e.target.checked })}
              className="size-4 rounded border-line"
            />
            Hay mascotas
          </label>
        </fieldset>
        <Campo label="Municipio" id={`${pref}-mun`}>
          <select
            id={`${pref}-mun`}
            value={valor.ubicacion.municipioId}
            onChange={(e) =>
              onChange({
                ...valor,
                ubicacion: {
                  ...valor.ubicacion,
                  municipioId: e.target.value as BorradorHogar['ubicacion']['municipioId'],
                },
              })
            }
            className={claseInput}
          >
            {MUNICIPIOS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo label="Zona (opcional)" id={`${pref}-zona`}>
          <input
            id={`${pref}-zona`}
            type="number"
            min={1}
            max={25}
            value={valor.ubicacion.zona ?? ''}
            onChange={(e) =>
              onChange({
                ...valor,
                ubicacion: {
                  ...valor.ubicacion,
                  zona: e.target.value ? Number(e.target.value) : null,
                },
              })
            }
            className={claseInput}
          />
        </Campo>
        <Campo label="Dirección" id={`${pref}-dir`}>
          <input
            id={`${pref}-dir`}
            required
            value={valor.privado.direccion}
            onChange={(e) =>
              onChange({
                ...valor,
                privado: { ...valor.privado, direccion: e.target.value },
              })
            }
            className={claseInput}
          />
        </Campo>
        <Campo label="Referencias" id={`${pref}-ref`}>
          <textarea
            id={`${pref}-ref`}
            rows={2}
            value={valor.privado.referencias}
            onChange={(e) =>
              onChange({
                ...valor,
                privado: { ...valor.privado, referencias: e.target.value },
              })
            }
            className={`${claseInput} py-2`}
          />
        </Campo>
        <fieldset className="space-y-3 rounded-card border border-line p-4">
          <legend className="px-1 text-[13px] font-semibold text-mut">Cómo se entra</legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['directo', 'Directo'],
                ['garita', 'Garita'],
                ['recepcion', 'Recepción'],
              ] as const
            ).map(([tipo, etiqueta]) => (
              <button
                key={tipo}
                type="button"
                aria-pressed={valor.privado.acceso.tipo === tipo}
                onClick={() =>
                  onChange({
                    ...valor,
                    privado: {
                      ...valor.privado,
                      acceso: { ...valor.privado.acceso, tipo },
                    },
                  })
                }
                className={`min-h-11 rounded-full px-4 text-[13px] font-semibold ${
                  valor.privado.acceso.tipo === tipo ? 'bg-anil text-white' : 'bg-soft text-mut'
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            placeholder="Instrucciones de entrada"
            value={valor.privado.acceso.instrucciones}
            onChange={(e) =>
              onChange({
                ...valor,
                privado: {
                  ...valor.privado,
                  acceso: { ...valor.privado.acceso, instrucciones: e.target.value },
                },
              })
            }
            className={`${claseInput} py-2`}
          />
        </fieldset>
        {permitirUbicacion && (
        <div className="space-y-2">
          <Boton type="button" variante="secundario" disabled={ubicando} onClick={() => void usarUbicacion()}>
            {ubicando ? 'Leyendo…' : 'Usar mi ubicación actual'}
          </Boton>
          <p className="text-[14px] text-mut">
            Solo la usamos para confirmar que el proveedor llegó. Nadie la ve.
          </p>
          {valor.privado.coordenadas && (
            <p className="text-[13px] font-medium text-ok">Ubicación guardada.</p>
          )}
          <Alerta mensaje={errorUbicacion} />
        </div>
        )}
        {mostrarVistaPrevia && (
          <aside className="lg:hidden" aria-label="Vista previa">
            <CasaIsometrica inmueble={inmueble} className="mx-auto" />
          </aside>
        )}
      </div>
      {mostrarVistaPrevia && (
        <aside className="hidden lg:block lg:sticky lg:top-20" aria-label="Vista previa">
          <CasaIsometrica inmueble={inmueble} />
        </aside>
      )}
    </div>
  )
}

export function validarBorradorHogar(v: BorradorHogar): string | null {
  const r = nuevoHogarSchema.safeParse(v)
  if (!r.success) return 'Revisa los datos de tu casa.'
  if (!v.alias.trim() || !v.privado.direccion.trim()) return 'Escribe el nombre y la dirección.'
  return null
}

export function borradorAHogar(
  v: BorradorHogar,
  clienteId: string,
  fechas?: Pick<Hogar, 'creadaEn' | 'actualizadaEn' | 'id'>,
): Hogar {
  const ahora = new Date().toISOString()
  return {
    ...(nuevoHogarSchema.parse(v) as Omit<Hogar, 'id' | 'clienteId' | 'archivada' | 'creadaEn' | 'actualizadaEn'>),
    id: fechas?.id ?? v.id ?? crypto.randomUUID(),
    clienteId,
    archivada: false,
    creadaEn: fechas?.creadaEn ?? ahora,
    actualizadaEn: fechas?.actualizadaEn ?? ahora,
  }
}

const claseInput =
  'min-h-12 w-full rounded-control border border-line bg-white px-3 text-[15px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-anil'

function Campo({
  label,
  id,
  children,
}: {
  label: string
  id: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[12.5px] font-semibold text-mut">
        {label}
      </label>
      {children}
    </div>
  )
}

function Rango({
  etiqueta,
  min,
  max,
  valor,
  onChange,
}: {
  etiqueta: string
  min: number
  max: number
  valor: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-[13px] font-semibold">{etiqueta}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-line bg-white font-bold"
          onClick={() => onChange(Math.max(min, valor - 1))}
          aria-label={`Menos ${etiqueta.toLowerCase()}`}
        >
          −
        </button>
        <span className="min-w-8 text-center font-semibold tabular-nums">{valor}</span>
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-line bg-white font-bold"
          onClick={() => onChange(Math.min(max, valor + 1))}
          aria-label={`Más ${etiqueta.toLowerCase()}`}
        >
          +
        </button>
      </div>
    </div>
  )
}