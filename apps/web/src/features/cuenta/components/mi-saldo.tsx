'use client'

import {
  formatoFechaHora,
  formatoQ,
  validarDatosFactura,
  type Actor,
} from '@fixer/domain'
import { useState, type FormEvent } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'

const claseEntrada =
  'mt-1.5 block w-full rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil aria-[invalid=true]:border-coral-d'

const ORIGEN: Record<string, string> = {
  cancelacion: 'Por una cancelación',
  sin_acceso: 'Por no poder entrar a la casa',
  compensacion: 'Compensación de Fixer',
  equipo: 'De nuestro equipo',
}

/** `/mi-hogar/saldo`: saldo a favor, datos de factura y quejas. */
export function MiSaldo() {
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const clienteId = enCliente && sesion?.tipo === 'cliente' ? sesion.id : ''
  const cliente = useConsulta(`cliente:${clienteId || 'sin-sesion'}`, (r) =>
    clienteId ? r.obtenerCliente(clienteId) : Promise.resolve(null),
  )
  if (!clienteId || !cliente) return <p className="p-6 text-mut">Cargando…</p>
  const actor: Actor = { tipo: 'cliente', id: clienteId, nombre: cliente.nombre }
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 font-ui md:py-12">
      <h1 className="font-head text-[28px] font-bold leading-tight text-ink md:text-[32px]">Saldo, factura y quejas</h1>
      <Saldo clienteId={clienteId} actor={actor} />
      <DatosFactura clienteId={clienteId} actor={actor} />
      <Quejas clienteId={clienteId} actor={actor} />
    </main>
  )
}

function Saldo({ clienteId, actor }: { clienteId: string; actor: Actor }) {
  const datos = useConsulta(`creditos:${clienteId}`, async (r) => {
    const c = await r.listarCreditos(clienteId, actor)
    return c.ok ? c.valor : null
  })
  return (
    <section aria-labelledby="t-saldo" className="rounded-card border border-line bg-white p-5">
      <h2 id="t-saldo" className="font-ui text-lg font-bold">
        Saldo a favor
      </h2>
      {!datos ? (
        <p className="mt-2 text-mut">Cargando…</p>
      ) : datos.creditos.length === 0 ? (
        <p className="mt-2 text-mut">No tienes saldo a favor por ahora.</p>
      ) : (
        <>
          <p className="mt-2 font-head text-[28px] font-bold">{formatoQ(datos.saldoCentavos)}</p>
          <ul className="mt-3 grid gap-2">
            {datos.creditos.map((c) => (
              <li key={c.id} className="rounded-control bg-soft px-4 py-3 text-[15px]">
                <span className="font-semibold">{formatoQ(c.saldoCentavos)}</span> · {ORIGEN[c.origen] ?? c.origen}
                <span className="block text-sm text-mut">
                  {c.venceEn ? `Vence el ${formatoFechaHora(c.venceEn)}` : 'No vence'}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-mut">Lo usas al pagar tu próxima reserva.</p>
        </>
      )}
    </section>
  )
}

function DatosFactura({ clienteId, actor }: { clienteId: string; actor: Actor }) {
  const actuales = useConsulta(`datos-factura:${clienteId}`, async (r) => {
    const d = await r.obtenerDatosFactura(clienteId, actor)
    return d.ok ? d.valor : null
  })
  const [nit, setNit] = useState<string | null>(null)
  const [nombre, setNombre] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [campoError, setCampoError] = useState<'nit' | 'nombre' | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const vNit = nit ?? actuales?.nit ?? ''
  const vNombre = nombre ?? actuales?.nombre ?? ''

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setCampoError(null)
    setGuardado(false)
    const v = validarDatosFactura({ nit: vNit, nombre: vNombre })
    if (!v.ok) {
      setCampoError(v.campo)
      setError(v.mensaje)
      return
    }
    setGuardando(true)
    const r = await repositorio().guardarDatosFactura(clienteId, v.datos, actor)
    setGuardando(false)
    if (!r.ok) return setError(r.error.mensaje)
    setGuardado(true)
  }

  return (
    <section aria-labelledby="t-factura" className="rounded-card border border-line bg-white p-5">
      <h2 id="t-factura" className="font-ui text-lg font-bold">
        Datos de factura
      </h2>
      <p className="mt-1 text-[15px] text-mut">Tu factura sale con estos datos. Escribe CF si no necesitas NIT.</p>
      <form onSubmit={guardar} className="mt-3 grid gap-3" noValidate>
        <div>
          <label htmlFor="f-nit" className="text-[15px] font-semibold">
            NIT
          </label>
          <input
            id="f-nit"
            value={vNit}
            onChange={(e) => setNit(e.target.value)}
            aria-invalid={campoError === 'nit'}
            className={claseEntrada}
            autoComplete="off"
          />
        </div>
        <div>
          <label htmlFor="f-nombre" className="text-[15px] font-semibold">
            Nombre en la factura
          </label>
          <input
            id="f-nombre"
            value={vNombre}
            onChange={(e) => setNombre(e.target.value)}
            aria-invalid={campoError === 'nombre'}
            className={claseEntrada}
          />
        </div>
        <Alerta mensaje={error} />
        {guardado && (
          <p role="status" className="text-[15px] font-semibold text-ok">
            Guardado.
          </p>
        )}
        <Boton type="submit" variante="secundario" disabled={guardando} className="w-full sm:w-auto">
          {guardando ? 'Guardando…' : 'Guardar'}
        </Boton>
      </form>
    </section>
  )
}

function Quejas({ clienteId, actor }: { clienteId: string; actor: Actor }) {
  const quejas = useConsulta(`quejas:${clienteId}`, async (r) => {
    const q = await r.listarQuejas(actor)
    return q.ok ? q.valor : []
  })
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (texto.trim().length < 10) return setError('Cuéntanos qué pasó (al menos 10 letras).')
    setEnviando(true)
    const r = await repositorio().registrarQueja({ texto }, actor)
    setEnviando(false)
    if (!r.ok) return setError(r.error.mensaje)
    setTexto('')
  }

  return (
    <section aria-labelledby="t-quejas" className="rounded-card border border-line bg-white p-5">
      <h2 id="t-quejas" className="font-ui text-lg font-bold">
        Mis quejas
      </h2>
      <p className="mt-1 text-[15px] text-mut">
        Te confirmamos de recibido en 1 día hábil y te respondemos en 5. También puedes escribir a atencion@fixer.gt.
      </p>
      {quejas && quejas.length > 0 && (
        <ul className="mt-3 grid gap-2">
          {quejas.map((q) => (
            <li key={q.id} className="rounded-control bg-soft px-4 py-3 text-[15px]">
              <p>{q.texto}</p>
              <p className="mt-1 text-sm text-mut">
                {formatoFechaHora(q.creadaEn)} ·{' '}
                {q.resueltaEn ? 'Resuelta' : q.acuseEn ? 'Recibida, la estamos revisando' : 'Enviada'}
              </p>
              {q.resolucion && <p className="mt-1 text-[15px]">{q.resolucion}</p>}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={enviar} className="mt-4 grid gap-3" noValidate>
        <label htmlFor="q-texto" className="text-[15px] font-semibold">
          Cuéntanos qué pasó
        </label>
        <textarea
          id="q-texto"
          rows={3}
          maxLength={2000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={claseEntrada}
        />
        <Alerta mensaje={error} />
        <Boton type="submit" variante="secundario" disabled={enviando} className="w-full sm:w-auto">
          {enviando ? 'Enviando…' : 'Enviar queja'}
        </Boton>
      </form>
    </section>
  )
}
