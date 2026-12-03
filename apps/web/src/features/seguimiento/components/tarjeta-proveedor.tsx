'use client'

import { FIXO_CONFIG, accionSchema, esFavorita, puede, type Proveedor, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { PERSONA } from '@/features/ofertas/content/textos'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { PerfilPersona } from '@/shared/ui/perfil-persona'
import { useAccionCliente } from '../hooks/use-seguimiento'
import { actorCliente, nombreDePila } from '../model/seguimiento'
import { Tarjeta } from './tarjeta'

/**
 * Quién va: foto, nombre de pila y calificación. Con sesión, el cliente pide otra persona
 * (antes de que salga hacia la casa) o la guarda como favorita después del servicio.
 */
export function TarjetaProveedor({
  proveedor: p,
  solicitud: s,
  clienteId,
}: {
  proveedor: Proveedor
  solicitud: Solicitud
  /** Solo con sesión: favoritas y cambio de persona. */
  clienteId?: string
}) {
  const perfil = useConsulta(`perfil:${p.id}`, async (r) => (await r.perfilesPersonal([p.id]))[0] ?? null)
  const favoritas = useConsulta(clienteId ? `favoritas:${clienteId}` : 'favoritas:off', (r) =>
    clienteId ? r.listarFavoritas(clienteId) : Promise.resolve([]),
  )
  const favorita = esFavorita(favoritas ?? [], p.id)
  const terminado = s.estado === 'finalizada' || s.estado === 'cerrada'
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function alternarFavorita() {
    if (!clienteId) return
    setOcupado(true)
    setError(null)
    const actor = actorCliente(s, clienteId)
    const r = favorita
      ? await repositorio().quitarFavorita(p.id, actor)
      : await repositorio().marcarFavorita(p.id, actor)
    setOcupado(false)
    if (!r.ok) return setError(r.error.mensaje)
    setAviso(favorita ? null : PERSONA.marcada(nombreDePila(p.nombre)))
  }

  return (
    <Tarjeta id="proveedor" titulo="Tu personal">
      <div className="mt-3">
        {perfil ? (
          <PerfilPersona perfil={perfil} distintivo={favorita ? PERSONA.favorita : undefined} />
        ) : (
          <p className="text-[17px] font-semibold text-ink">{nombreDePila(p.nombre)}</p>
        )}
      </div>
      {s.cambioPersona && s.estado === 'asignada' && (
        <p className="mt-3 rounded-control bg-sol-l px-3 py-2 text-[15px] font-semibold text-sol-d">
          {PERSONA.cambioPedido}
        </p>
      )}
      {clienteId && (
        <div className="mt-3 flex flex-wrap gap-x-2">
          {(terminado || favorita) && FIXO_CONFIG.favoritas.maximo > 0 && (
            <Boton
              variante="fantasma"
              className="-ml-3 min-h-11 px-3"
              disabled={ocupado}
              aria-pressed={favorita}
              onClick={() => void alternarFavorita()}
            >
              {favorita ? PERSONA.quitar : PERSONA.marcar}
            </Boton>
          )}
          <PedirCambio s={s} />
        </div>
      )}
      <p role="status" className="text-[14px] text-ok empty:hidden">
        {aviso}
      </p>
      <Alerta mensaje={error} className="mt-2" />
    </Tarjeta>
  )
}

function PedirCambio({ s }: { s: Solicitud }) {
  const [abierto, setAbierto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null)
  const { ejecutar, enviando, error, limpiarError } = useAccionCliente(s)
  if (!puede(s, 'pedir_cambio_persona', 'cliente', FIXO_CONFIG).ok) return null

  async function enviar() {
    const accion = { tipo: 'pedir_cambio_persona' as const, motivo }
    const v = accionSchema.safeParse(accion)
    if (!v.success) {
      setErrorMotivo(v.error.issues[0]?.message ?? 'Escribe el motivo')
      document.getElementById('motivo-cambio')?.focus()
      return
    }
    if (await ejecutar(accion)) setAbierto(false)
  }

  return (
    <>
      <Boton
        variante="fantasma"
        className="-ml-3 min-h-11 px-3"
        onClick={() => {
          setMotivo('')
          setErrorMotivo(null)
          limpiarError()
          setAbierto(true)
        }}
      >
        {PERSONA.cambiar}
      </Boton>
      <Dialogo
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo={PERSONA.cambiarTitulo}
        descripcion={PERSONA.cambiarTexto}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void enviar()
          }}
        >
          <label htmlFor="motivo-cambio" className="block text-[15px] font-semibold">
            {PERSONA.cambiarMotivo}
          </label>
          <textarea
            id="motivo-cambio"
            rows={3}
            maxLength={300}
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value)
              if (errorMotivo) setErrorMotivo(null)
            }}
            aria-invalid={Boolean(errorMotivo)}
            aria-describedby={errorMotivo ? 'motivo-cambio-error' : undefined}
            className="mt-1.5 block w-full rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil aria-[invalid=true]:border-coral-d"
          />
          {errorMotivo && (
            <p id="motivo-cambio-error" className="mt-2 text-sm font-medium text-coral-d">
              {errorMotivo}
            </p>
          )}
          <Alerta mensaje={error} className="mt-3" />
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Boton type="submit" variante="secundario" disabled={enviando} aria-busy={enviando}>
              {PERSONA.cambiarEnviar}
            </Boton>
            <Boton variante="fantasma" onClick={() => setAbierto(false)} className="sm:order-first">
              {PERSONA.cambiarVolver}
            </Boton>
          </div>
        </form>
      </Dialogo>
    </>
  )
}
