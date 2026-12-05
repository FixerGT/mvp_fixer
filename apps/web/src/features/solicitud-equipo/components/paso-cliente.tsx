'use client'

import { formatoTelefono, type Actor, type Cliente } from '@fixer/domain'
import { useState, type FormEvent } from 'react'
import { Campo, TarjetaRadio, claseEntrada } from '@/features/solicitud/components/controles'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { CLIENTE } from '../content/textos'
import { datosDesdeBusqueda, normalizarBusquedaCliente } from '../model/flujo'

const MINIMO_BUSQUEDA = 3

/**
 * Paso 1: buscar al cliente que llamó por nombre o teléfono. Si no existe, el equipo lo crea a
 * su nombre (nombre + teléfono, sin código).
 */
export function PasoCliente({
  actor,
  elegido,
  error,
  onElegir,
  onCreado,
}: {
  actor: Actor
  elegido: Cliente | null
  error?: string
  onElegir: (c: Cliente) => void
  /** Cliente recién creado: se elige y se sigue a la casa. */
  onCreado: (c: Cliente) => void
}) {
  const [texto, setTexto] = useState('')
  const busqueda = normalizarBusquedaCliente(texto)
  const buscar = busqueda.length >= MINIMO_BUSQUEDA
  const resultados = useConsulta(`buscar-clientes:${buscar ? busqueda : ''}`, (r) =>
    buscar ? r.buscarClientes(busqueda) : Promise.resolve([] as Cliente[]),
  )
  const visibles = elegido && !resultados?.some((c) => c.id === elegido.id) ? [elegido, ...(resultados ?? [])] : resultados

  return (
    <div className="grid gap-8">
      <div role="search" className="grid gap-4">
        <Campo id="buscar-cliente" etiqueta={CLIENTE.buscar} ayuda={CLIENTE.buscarAyuda} error={error}>
          {(p) => (
            <input
              {...p}
              type="search"
              autoComplete="off"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className={claseEntrada}
            />
          )}
        </Campo>
        <p className="sr-only" aria-live="polite">
          {buscar && resultados ? `${resultados.length} clientes encontrados` : ''}
        </p>
        {visibles && visibles.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-[15px] font-semibold text-ink">{CLIENTE.resultados}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {visibles.map((c) => (
                <TarjetaRadio
                  key={c.id}
                  nombre="cliente"
                  valor={c.id}
                  marcada={elegido?.id === c.id}
                  onElegir={() => onElegir(c)}
                  errorId="buscar-cliente-error"
                  compacta
                >
                  <span className="block font-bold text-ink">{c.nombre}</span>
                  <span className="text-[14px] text-mut tabular-nums">{formatoTelefono(c.telefono)}</span>
                </TarjetaRadio>
              ))}
            </div>
          </fieldset>
        )}
        {buscar && resultados && resultados.length === 0 && (
          <p className="text-[15px] text-mut">{CLIENTE.sinResultados}</p>
        )}
      </div>

      <ClienteNuevo
        key={buscar ? busqueda : ''}
        actor={actor}
        inicial={datosDesdeBusqueda(texto)}
        onCreado={onCreado}
      />
    </div>
  )
}

function ClienteNuevo({
  actor,
  inicial,
  onCreado,
}: {
  actor: Actor
  inicial: { nombre: string; telefono: string }
  onCreado: (c: Cliente) => void
}) {
  const [nombre, setNombre] = useState(inicial.nombre)
  const [telefono, setTelefono] = useState(inicial.telefono)
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [creando, setCreando] = useState(false)

  async function crear(e: FormEvent) {
    e.preventDefault()
    setCreando(true)
    setError(null)
    const r = await repositorio().crearClientePorEquipo({ nombre, telefono }, actor)
    setCreando(false)
    if (r.ok) return onCreado(r.valor)
    setCampos(r.error.codigo === 'DATOS_INVALIDOS' ? r.error.campos : {})
    setError(r.error.codigo === 'DATOS_INVALIDOS' && Object.keys(r.error.campos).length ? null : r.error.mensaje)
  }

  return (
    <section aria-labelledby="titulo-cliente-nuevo" className="rounded-card border border-line bg-white p-5">
      <h3 id="titulo-cliente-nuevo" className="font-ui text-lg font-bold tracking-tight">
        {CLIENTE.nuevoTitulo}
      </h3>
      <p className="mt-1 text-[15px] text-mut">{CLIENTE.nuevoTexto}</p>
      <form noValidate onSubmit={crear} className="mt-5 grid gap-4 sm:grid-cols-2">
        <Campo id="cliente-nombre" etiqueta={CLIENTE.nombre} error={campos.nombre}>
          {(p) => (
            <input
              {...p}
              autoComplete="off"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className={claseEntrada}
            />
          )}
        </Campo>
        <Campo id="cliente-telefono" etiqueta={CLIENTE.telefono} ayuda={CLIENTE.telefonoAyuda} error={campos.telefono}>
          {(p) => (
            <input
              {...p}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className={claseEntrada}
            />
          )}
        </Campo>
        <div className="sm:col-span-2">
          <Alerta mensaje={error} />
          <Boton type="submit" variante="secundario" disabled={creando} aria-busy={creando} className="mt-1">
            {creando ? CLIENTE.creando : CLIENTE.crear}
          </Boton>
        </div>
      </form>
    </section>
  )
}
