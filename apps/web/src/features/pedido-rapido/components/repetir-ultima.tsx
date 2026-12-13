'use client'

import {
  FIXO_CONFIG,
  TURNOS_BASE,
  entradaParaRepetir,
  fechaParaRepetir,
  formatoFechaServicio,
  hoyEnGuatemala,
  modoDe,
  nombrePila,
  resumen,
  sumarDias,
  type Actor,
  type Hogar,
  type Proveedor,
  type ServicioCatalogo,
  type Solicitud,
  type TurnoId,
} from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { REPETIR } from '../content/textos'

const claseEntrada =
  'block w-full min-h-12 rounded-control border border-line bg-white px-4 py-3 text-base text-ink focus:border-anil'

/**
 * «Repetir la última»: la misma limpieza (servicio, extras, casa, pago, notas y, en «Fixer elige»,
 * la misma persona primero). Solo se confirma la fecha y el turno.
 */
export function RepetirUltima({
  ultima,
  hogares,
  servicios,
  proveedores,
  actor,
}: {
  ultima: Solicitud
  hogares: Hogar[]
  servicios: ServicioCatalogo[]
  proveedores: Proveedor[]
  actor: Actor
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [hoy] = useState(() => hoyEnGuatemala())
  const [fecha, setFecha] = useState(() => fechaParaRepetir(ultima, hoyEnGuatemala()))
  const [turnoId, setTurnoId] = useState<TurnoId>(ultima.turno)
  const [clave] = useState(() => crypto.randomUUID())
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const casa = hogares.find((h) => h.id === ultima.hogarId && !h.archivada)
  if (!casa) return null

  const servicio = resumen(ultima.items, servicios, ultima.hogarSnapshot).lineas.find((l) => l.tipo === 'base')?.nombre ?? 'Limpieza'
  const entrada = entradaParaRepetir(ultima, { fecha, turno: turnoId, idempotencyKey: clave }, FIXO_CONFIG)
  const persona = entrada.personaPreferidaId ? proveedores.find((p) => p.id === entrada.personaPreferidaId && p.activo) : undefined

  async function pedir() {
    setEnviando(true)
    setError(null)
    const r = await repositorio().crearSolicitud(entrada, actor)
    setEnviando(false)
    if (!r.ok) {
      setError(r.error.codigo === 'DATOS_INVALIDOS' ? (Object.values(r.error.campos)[0] ?? r.error.mensaje) : r.error.mensaje)
      return
    }
    setAbierto(false)
    router.push(`/mi-hogar/servicios/${r.valor.id}`)
  }

  return (
    <>
      <Boton variante="secundario" className="w-full sm:w-auto" onClick={() => setAbierto(true)}>
        {REPETIR.boton}
      </Boton>
      <Dialogo
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo={REPETIR.titulo}
        descripcion={REPETIR.texto(servicio, casa.alias)}
        ancladoAbajo
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void pedir()
          }}
        >
          <div>
            <label htmlFor="repetir-fecha" className="mb-1.5 block text-[15px] font-semibold">
              {REPETIR.fecha}
            </label>
            <input
              id="repetir-fecha"
              type="date"
              min={sumarDias(hoy, 1)}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className={claseEntrada}
            />
            {fecha && <p className="mt-1.5 text-sm font-medium text-anil first-letter:uppercase">{formatoFechaServicio(fecha)}</p>}
          </div>
          <fieldset>
            <legend className="mb-1.5 text-[15px] font-semibold">{REPETIR.turno}</legend>
            <div className="grid grid-cols-2 gap-2">
              {TURNOS_BASE.map((t) => (
                <label
                  key={t.id}
                  className="flex min-h-12 cursor-pointer items-center gap-2 rounded-control border-2 border-line px-3 has-[:checked]:border-anil has-[:checked]:bg-anil-l/40 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-coral"
                >
                  <input
                    type="radio"
                    name="repetir-turno"
                    value={t.id}
                    checked={turnoId === t.id}
                    onChange={() => setTurnoId(t.id)}
                    className="h-4 w-4 accent-anil"
                  />
                  <span className="font-semibold">{t.nombre}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {modoDe(ultima) === 'rapido' && persona && (
            <p className="text-[15px] text-mut">{REPETIR.conPersona(nombrePila(persona.nombre))}</p>
          )}
          <Alerta mensaje={error} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Boton type="submit" disabled={enviando} aria-busy={enviando}>
              {enviando ? REPETIR.pidiendo : REPETIR.pedir}
            </Boton>
            <Boton variante="fantasma" onClick={() => setAbierto(false)} className="sm:order-first">
              {REPETIR.volver}
            </Boton>
          </div>
        </form>
      </Dialogo>
    </>
  )
}
