'use client'

import {
  MUNICIPIOS,
  estimarServicio,
  formatoQ,
  inmuebleHogarSchema,
  type Hogar,
  type Propiedad,
  type ServicioCatalogo,
} from '@fixer/domain'
import { borradorPropiedadAHogar, hogarAPropiedad, type BorradorPropiedad } from '../model/adaptadores'
import { useRouter } from 'next/navigation'
import { useId, useMemo, useState } from 'react'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { CasaIsometrica } from './casa-isometrica'

type Borrador = BorradorPropiedad

const vacio = (clienteId: string): Borrador => ({
  id: crypto.randomUUID(),
  clienteId,
  alias: '',
  inmueble: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, notas: '' },
  metrosCuadrados: null,
  municipioId: 'guatemala',
  zona: null,
  direccion: '',
  referencias: '',
})

export function FormularioPropiedad({
  clienteId,
  inicial,
  servicio,
}: {
  clienteId: string
  inicial?: Hogar
  servicio: ServicioCatalogo
}) {
  const router = useRouter()
  const [datos, setDatos] = useState<Borrador>(() =>
    inicial ? hogarAPropiedad(inicial) : vacio(clienteId),
  )
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const idForm = useId()
  const clientes = useConsulta('clientes-form', (r) => r.buscarClientes())
  const nombreCliente = clientes?.find((c) => c.id === clienteId)?.nombre ?? 'Cliente'

  const estimacion = useMemo(
    () =>
      estimarServicio(
        {
          tipo: datos.inmueble.tipo,
          habitaciones: datos.inmueble.habitaciones,
          banos: datos.inmueble.banos,
          niveles: datos.inmueble.niveles,
          mascotas: datos.inmueble.mascotas,
          municipioId: datos.municipioId,
          zona: datos.zona,
        },
        servicio,
      ),
    [datos.inmueble, datos.metrosCuadrados, servicio],
  )

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const ahora = new Date().toISOString()
    const creadaEn = inicial?.creadaEn ?? ahora
    const hogar = borradorPropiedadAHogar(datos, { creadaEn, actualizadaEn: ahora })
    const campos = inmuebleHogarSchema.safeParse(datos.inmueble)
    if (!hogar.alias.trim() || !hogar.privado.direccion.trim() || !campos.success) {
      setError('Revisa alias, dirección y los datos del inmueble.')
      return
    }
    setEnviando(true)
    const actor = { tipo: 'cliente' as const, id: clienteId, nombre: nombreCliente }
    const res = await repositorio().guardarHogar(hogar, actor)
    setEnviando(false)
    if (!res.ok) {
      setError(res.error.mensaje)
      return
    }
    router.push('/mi-hogar')
    router.refresh()
  }

  return (
    <form onSubmit={enviar} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="space-y-4">
        <Alerta mensaje={error} />
        <Campo label="Alias" id={`${idForm}-alias`}>
          <input
            id={`${idForm}-alias`}
            required
            value={datos.alias}
            onChange={(e) => setDatos((d) => ({ ...d, alias: e.target.value }))}
            className="w-full min-h-11 rounded-control border border-line px-3"
            placeholder="Casa, apartamento de mamá…"
          />
        </Campo>
        <fieldset className="space-y-3 rounded-card border border-line p-4">
          <legend className="px-1 text-[13px] font-semibold text-mut">Tipo de inmueble</legend>
          <div className="flex flex-wrap gap-2">
            {(['casa', 'apartamento'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={datos.inmueble.tipo === t}
                onClick={() => setDatos((d) => ({ ...d, inmueble: { ...d.inmueble, tipo: t } }))}
                className={`min-h-11 rounded-full px-4 text-[13px] font-semibold ${
                  datos.inmueble.tipo === t ? 'bg-anil text-white' : 'bg-soft text-mut'
                }`}
              >
                {t === 'casa' ? 'Casa' : 'Apartamento'}
              </button>
            ))}
          </div>
          <Rango
            etiqueta="Habitaciones"
            min={1}
            max={8}
            valor={datos.inmueble.habitaciones}
            onChange={(v) => setDatos((d) => ({ ...d, inmueble: { ...d.inmueble, habitaciones: v } }))}
          />
          <Rango
            etiqueta="Baños"
            min={1}
            max={6}
            valor={datos.inmueble.banos}
            onChange={(v) => setDatos((d) => ({ ...d, inmueble: { ...d.inmueble, banos: v } }))}
          />
          {datos.inmueble.tipo === 'casa' && (
            <Rango
              etiqueta="Niveles"
              min={1}
              max={4}
              valor={datos.inmueble.niveles}
              onChange={(v) => setDatos((d) => ({ ...d, inmueble: { ...d.inmueble, niveles: v } }))}
            />
          )}
          <label className="flex min-h-11 items-center gap-2 text-[13.5px]">
            <input
              type="checkbox"
              checked={datos.inmueble.mascotas}
              onChange={(e) =>
                setDatos((d) => ({ ...d, inmueble: { ...d.inmueble, mascotas: e.target.checked } }))
              }
              className="size-4 rounded border-line"
            />
            Hay mascotas
          </label>
        </fieldset>
        <Campo label="Metros cuadrados (opcional)" id={`${idForm}-m2`}>
          <input
            id={`${idForm}-m2`}
            type="number"
            min={20}
            max={2000}
            value={datos.metrosCuadrados ?? ''}
            onChange={(e) =>
              setDatos((d) => ({
                ...d,
                metrosCuadrados: e.target.value ? Number(e.target.value) : null,
              }))
            }
            className="w-full min-h-11 rounded-control border border-line px-3"
          />
        </Campo>
        <Campo label="Municipio" id={`${idForm}-mun`}>
          <select
            id={`${idForm}-mun`}
            value={datos.municipioId}
            onChange={(e) =>
              setDatos((d) => ({ ...d, municipioId: e.target.value as Borrador['municipioId'] }))
            }
            className="w-full min-h-11 rounded-control border border-line px-3"
          >
            {MUNICIPIOS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo label="Zona (opcional)" id={`${idForm}-zona`}>
          <input
            id={`${idForm}-zona`}
            type="number"
            min={1}
            max={25}
            value={datos.zona ?? ''}
            onChange={(e) =>
              setDatos((d) => ({ ...d, zona: e.target.value ? Number(e.target.value) : null }))
            }
            className="w-full min-h-11 rounded-control border border-line px-3"
          />
        </Campo>
        <Campo label="Dirección" id={`${idForm}-dir`}>
          <input
            id={`${idForm}-dir`}
            required
            value={datos.direccion}
            onChange={(e) => setDatos((d) => ({ ...d, direccion: e.target.value }))}
            className="w-full min-h-11 rounded-control border border-line px-3"
          />
        </Campo>
        <Campo label="Referencias" id={`${idForm}-ref`}>
          <textarea
            id={`${idForm}-ref`}
            rows={2}
            value={datos.referencias}
            onChange={(e) => setDatos((d) => ({ ...d, referencias: e.target.value }))}
            className="w-full rounded-control border border-line px-3 py-2"
          />
        </Campo>
        <aside className="space-y-3 lg:hidden" aria-label="Vista previa">
          <VistaPreviaPropiedad
            inmueble={datos.inmueble}
            metrosCuadrados={datos.metrosCuadrados}
            estimacion={estimacion}
          />
        </aside>
        <Boton type="submit" disabled={enviando} className="w-full max-w-sm">
          {enviando ? 'Guardando…' : inicial ? 'Guardar cambios' : 'Agregar propiedad'}
        </Boton>
      </div>
      <aside
        className="hidden space-y-3 lg:sticky lg:top-20 lg:block lg:self-start"
        aria-label="Vista previa"
      >
        <VistaPreviaPropiedad
          inmueble={datos.inmueble}
          metrosCuadrados={datos.metrosCuadrados}
          estimacion={estimacion}
        />
      </aside>
    </form>
  )
}

function VistaPreviaPropiedad({
  inmueble,
  metrosCuadrados,
  estimacion,
}: {
  inmueble: Borrador['inmueble']
  metrosCuadrados: number | null
  estimacion: ReturnType<typeof estimarServicio>
}) {
  return (
    <>
      <p className="text-[13px] font-semibold text-mut">Vista previa</p>
      <div className="rounded-card border border-line bg-white p-3">
        <CasaIsometrica inmueble={inmueble} metrosCuadrados={metrosCuadrados} />
      </div>
      <div className="rounded-card border border-line bg-soft p-3 text-[13.5px]">
        <p>
          {estimacion.horas.min}–{estimacion.horas.max} h · {estimacion.personas}{' '}
          {estimacion.personas === 1 ? 'persona' : 'personas'}
        </p>
        <p className="mt-1 font-semibold text-anil-d">
          {estimacion.montoDesdeCentavos != null
            ? `Desde ${formatoQ(estimacion.montoDesdeCentavos)}`
            : 'Precio por confirmar con FIXER'}
        </p>
        <p className="mt-2 text-[12px] text-mut">Estimación de limpieza básica (ejemplo).</p>
      </div>
    </>
  )
}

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
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-semibold text-mut">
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
