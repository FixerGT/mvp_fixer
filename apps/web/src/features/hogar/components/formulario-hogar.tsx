'use client'

import {
  MUNICIPIOS,
  nuevoHogarSchema,
  type Hogar,
  type NuevoHogarInput,
} from '@fixer/domain'
import { useEffect, useId, type ReactNode } from 'react'
import { Alerta } from '@/shared/ui/alerta'
import { CasaIsometrica } from './casa-isometrica'
import { PinCasa } from './pin-casa'

export type BorradorHogar = NuevoHogarInput & { id?: string; clienteId?: string }

/** Campos que la persona puede corregir. El resto del esquema no se muestra junto a un input. */
export type CampoHogar = 'alias' | 'direccion' | 'zona' | 'referencias' | 'instrucciones'

/** Pasos del alta. Sin parte, el formulario muestra la casa completa. */
export type ParteHogar = 'como' | 'donde' | 'entrada'

export type ErroresHogar = Partial<Record<CampoHogar, string>>

const ORDEN_CAMPOS: CampoHogar[] = ['alias', 'direccion', 'zona', 'referencias', 'instrucciones']

const CAMPOS_POR_PARTE: Record<ParteHogar, CampoHogar[]> = {
  como: ['alias'],
  donde: ['direccion', 'zona', 'referencias'],
  entrada: ['instrucciones'],
}

const MENSAJE_ZONA = 'La zona va del 1 al 25.'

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

function campoDeRuta(path: readonly PropertyKey[]): CampoHogar | null {
  const partes = path.map(String)
  const ultimo = partes[partes.length - 1]
  const previo = partes[partes.length - 2]
  if (ultimo === 'alias') return 'alias'
  if (ultimo === 'direccion' && previo === 'privado') return 'direccion'
  if (ultimo === 'zona') return 'zona'
  if (ultimo === 'referencias') return 'referencias'
  if (ultimo === 'instrucciones') return 'instrucciones'
  return null
}

function mensajeCampo(campo: CampoHogar, message: string): string {
  if (campo !== 'zona') return message
  return message.startsWith('La zona') ? message : MENSAJE_ZONA
}

/** Un mensaje por campo, en el orden en que se recorre la casa. */
export function erroresHogar(v: BorradorHogar): ErroresHogar {
  const r = nuevoHogarSchema.safeParse(v)
  if (r.success) return {}
  const out: ErroresHogar = {}
  for (const issue of r.error.issues) {
    const campo = campoDeRuta(issue.path)
    if (!campo || out[campo]) continue
    out[campo] = mensajeCampo(campo, issue.message)
  }
  return out
}

/** Traduce `campos` del repositorio (`privado.direccion`, `ubicacion.zona`…). */
export function erroresHogarDesdeCampos(campos: Record<string, string> | undefined): ErroresHogar {
  if (!campos) return {}
  const out: ErroresHogar = {}
  for (const [ruta, message] of Object.entries(campos)) {
    const campo = campoDeRuta(ruta.split('.'))
    if (!campo || out[campo]) continue
    out[campo] = mensajeCampo(campo, message)
  }
  return out
}

export function erroresDeParte(v: BorradorHogar, parte: ParteHogar): ErroresHogar {
  const todos = erroresHogar(v)
  const out: ErroresHogar = {}
  for (const campo of CAMPOS_POR_PARTE[parte]) {
    if (todos[campo]) out[campo] = todos[campo]
  }
  return out
}

export function primerCampoConError(errores: ErroresHogar): CampoHogar | null {
  return ORDEN_CAMPOS.find((campo) => errores[campo]) ?? null
}

export function pasoCasaDeCampo(campo: CampoHogar): ParteHogar {
  if (campo === 'alias') return 'como'
  if (campo === 'instrucciones') return 'entrada'
  return 'donde'
}

/** Primer aviso concreto. Si el esquema falla en otro dato, usa ese mensaje. */
export function validarBorradorHogar(v: BorradorHogar): string | null {
  const errores = erroresHogar(v)
  for (const campo of ORDEN_CAMPOS) {
    if (errores[campo]) return errores[campo] ?? null
  }
  const r = nuevoHogarSchema.safeParse(v)
  if (!r.success) return r.error.issues[0]?.message ?? 'Revisa los datos de tu casa.'
  return null
}

export function FormularioHogar({
  valor,
  onChange,
  idPrefix = 'hogar',
  mostrarVistaPrevia = true,
  permitirUbicacion = true,
  error,
  errores,
  parte,
  consejo,
}: {
  valor: BorradorHogar
  onChange: (v: BorradorHogar) => void
  idPrefix?: string
  mostrarVistaPrevia?: boolean
  /** false cuando llena el equipo: la ubicación de la casa la fija el cliente desde su teléfono. */
  permitirUbicacion?: boolean
  /** Aviso que no cabe en un campo (red, permiso vencido). */
  error?: string | null
  errores?: ErroresHogar
  /** Sin parte, el formulario completo. En el alta, un paso a la vez. */
  parte?: ParteHogar
  /** Una frase junto a la casa, en pantallas anchas. */
  consejo?: string
}) {
  const idForm = useId()
  const pref = `${idPrefix}-${idForm}`
  const ver = (p: ParteHogar) => parte === undefined || parte === p
  const inmueble = {
    tipo: valor.tipo,
    habitaciones: valor.habitaciones,
    banos: valor.banos,
    niveles: valor.niveles,
    mascotas: valor.mascotas,
    notas: '',
  }
  const casaEnEscritorio = mostrarVistaPrevia
  const casaEnMovil = mostrarVistaPrevia && (parte === undefined || parte === 'como')

  useEffect(() => {
    if (!errores) return
    const lista = parte ? CAMPOS_POR_PARTE[parte] : ORDEN_CAMPOS
    const primero = lista.find((campo) => errores[campo])
    if (!primero) return
    const id = `${pref}-${primero}`
    const t = window.setTimeout(() => document.getElementById(id)?.focus(), 0)
    return () => window.clearTimeout(t)
  }, [errores, parte, pref])

  return (
    <div className={casaEnEscritorio ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_220px]' : 'space-y-4'}>
      <div className="space-y-4">
        <Alerta mensaje={error ?? null} />
        {consejo && <p className="text-[15px] leading-relaxed text-ink lg:hidden">{consejo}</p>}
        {ver('como') && (
          <>
            <Campo label="Nombre corto" id={`${pref}-alias`} error={errores?.alias}>
              {(p) => (
                <input
                  {...p}
                  required
                  value={valor.alias}
                  onChange={(e) => onChange({ ...valor, alias: e.target.value })}
                  className={claseInput}
                  placeholder="Casa, Apto de mamá…"
                />
              )}
            </Campo>
            <fieldset className="space-y-3 rounded-card border border-line p-4">
              <legend className="px-1 text-[15px] font-semibold text-mut">Tu casa</legend>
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
                    className={`min-h-11 rounded-full px-4 text-[15px] font-semibold ${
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
          </>
        )}
        {ver('donde') && (
          <>
            <Campo label="Municipio" id={`${pref}-mun`}>
              {(p) => (
                <select
                  {...p}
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
              )}
            </Campo>
            <Campo label="Zona (opcional)" id={`${pref}-zona`} error={errores?.zona}>
              {(p) => (
                <input
                  {...p}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  value={valor.ubicacion.zona ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...valor,
                      ubicacion: {
                        ...valor.ubicacion,
                        zona: e.target.value.replace(/\D/g, '') ? Number(e.target.value.replace(/\D/g, '')) : null,
                      },
                    })
                  }
                  className={claseInput}
                />
              )}
            </Campo>
            <Campo label="Dirección" id={`${pref}-direccion`} error={errores?.direccion}>
              {(p) => (
                <input
                  {...p}
                  required
                  autoComplete="street-address"
                  value={valor.privado.direccion}
                  onChange={(e) =>
                    onChange({
                      ...valor,
                      privado: { ...valor.privado, direccion: e.target.value },
                    })
                  }
                  className={claseInput}
                />
              )}
            </Campo>
            <Campo label="Referencias para llegar" id={`${pref}-referencias`} error={errores?.referencias}>
              {(p) => (
                <textarea
                  {...p}
                  rows={2}
                  placeholder="Por ejemplo: portón negro, frente a la tienda"
                  value={valor.privado.referencias}
                  onChange={(e) =>
                    onChange({
                      ...valor,
                      privado: { ...valor.privado, referencias: e.target.value },
                    })
                  }
                  className={`${claseInput} py-2`}
                />
              )}
            </Campo>
          </>
        )}
        {ver('entrada') && (
          <>
            <fieldset className="space-y-3 rounded-card border border-line p-4">
              <legend className="px-1 text-[15px] font-semibold text-mut">Cómo se entra</legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['directo', 'Entro directo'],
                    ['garita', 'Hay garita'],
                    ['recepcion', 'Hay recepción'],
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
                    className={`min-h-11 rounded-full px-4 text-[15px] font-semibold ${
                      valor.privado.acceso.tipo === tipo ? 'bg-anil text-white' : 'bg-soft text-mut'
                    }`}
                  >
                    {etiqueta}
                  </button>
                ))}
              </div>
              <Campo label="Instrucciones para entrar" id={`${pref}-instrucciones`} error={errores?.instrucciones}>
                {(p) => (
                  <textarea
                    {...p}
                    rows={2}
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
                )}
              </Campo>
            </fieldset>
            {permitirUbicacion && (
              <PinCasa
                valor={valor.privado.coordenadas}
                municipioId={valor.ubicacion.municipioId}
                onChange={(coordenadas) => onChange({ ...valor, privado: { ...valor.privado, coordenadas } })}
              />
            )}
          </>
        )}
        {casaEnMovil && (
          <aside className="lg:hidden" aria-label="Vista previa">
            <CasaIsometrica inmueble={inmueble} className="mx-auto" />
          </aside>
        )}
      </div>
      {casaEnEscritorio && (
        <aside className="hidden lg:block lg:sticky lg:top-20" aria-label="Vista previa">
          <CasaIsometrica inmueble={inmueble} />
          {consejo && <p className="mt-4 text-[15px] leading-relaxed text-ink">{consejo}</p>}
        </aside>
      )}
    </div>
  )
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
  'min-h-12 w-full rounded-control border border-line bg-white px-3 text-[16px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-anil aria-[invalid=true]:border-coral-d aria-[invalid=true]:bg-coral-l/40'

function Campo({
  label,
  id,
  error,
  children,
}: {
  label: string
  id: string
  error?: string
  children: (props: {
    id: string
    'aria-invalid': boolean
    'aria-describedby': string | undefined
  }) => ReactNode
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[15px] font-semibold text-mut">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? `${id}-error` : undefined,
      })}
      {error ? (
        <p id={`${id}-error`} className="text-[14px] font-medium text-coral-d">
          {error}
        </p>
      ) : null}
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
      <span className="text-[15px] font-semibold">{etiqueta}</span>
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
