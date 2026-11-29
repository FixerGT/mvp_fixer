'use client'

import {
  etiquetaTurno,
  formatoFechaServicio,
  type Actor,
  type ServicioParaPersonal,
} from '@fixer/domain'
import { useId, useState, type ReactNode } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Boton } from '@/shared/ui/boton'
import { TEXTOS_PERSONAL as T } from '../content/textos'
import { mensajeParaPersonal, type MensajePersonal } from '../model/llegada'
import { accionPersonal, detallesCasa, horaGuatemala, lugarCorto } from '../model/servicios'
import { GRANDE, MensajeError, useFocoAlMontar } from './piezas'

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function Dato({ termino, children }: { termino: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[15px] font-semibold text-mut">{termino}</dt>
      <dd className="text-[18px] leading-snug">{children}</dd>
    </div>
  )
}

/** Un servicio: dónde, cuándo, cómo es la casa y qué toca hacer. Sin teléfono ni montos. */
export function TarjetaServicio({
  s,
  nombreServicio,
  hoy,
  principal,
  actor,
  alLlegar,
}: {
  s: ServicioParaPersonal
  nombreServicio: string
  hoy: string
  principal: boolean
  actor: Actor
  alLlegar: () => void
}) {
  const titulo = useId()
  const accion = accionPersonal(s, hoy)
  const esHoy = s.fecha === hoy

  return (
    <article
      aria-labelledby={titulo}
      className={`rounded-card border-2 bg-white p-5 ${principal ? 'border-anil' : 'border-line'}`}
    >
      <h3 id={titulo} className="text-[24px]">
        {nombreServicio}
      </h3>
      <p className="mt-1 text-[18px] font-semibold">
        {esHoy ? 'Hoy' : mayuscula(formatoFechaServicio(s.fecha))}
        <span className="font-normal text-mut"> · {etiquetaTurno(s.turno)}</span>
      </p>

      {s.llegadaRegistradaEn && accion === 'terminar' && (
        <p className="mt-3 inline-block rounded-full bg-ok-l px-3 py-1 text-[16px] font-semibold text-ok">
          {T.llegasteA(horaGuatemala(s.llegadaRegistradaEn))}
        </p>
      )}

      <dl className="mt-4 space-y-3">
        <Dato termino="Dirección">
          {s.direccion}
          <span className="block text-mut">{lugarCorto(s)}</span>
        </Dato>
        {s.referencias && <Dato termino="Cómo encontrarla">{s.referencias}</Dato>}
        <Dato termino="La casa">
          <ul className="mt-1 flex flex-wrap gap-2">
            {detallesCasa(s.inmueble).map((d) => (
              <li key={d} className="rounded-full bg-soft px-3 py-1 text-[16px]">
                {d}
              </li>
            ))}
          </ul>
          {s.inmueble.notas && <span className="mt-2 block">“{s.inmueble.notas}”</span>}
        </Dato>
        <Dato termino="Cliente">{s.nombreCliente}</Dato>
      </dl>

      <div className="mt-5">
        {accion === 'llegar' && (
          <Boton
            variante={principal ? 'principal' : 'secundario'}
            className={GRANDE}
            onClick={alLlegar}
          >
            {T.llegue}
          </Boton>
        )}
        {accion === 'terminar' && <Terminar s={s} principal={principal} actor={actor} />}
        {accion === 'terminado' && (
          <p
            role="status"
            className="rounded-control bg-ok-l px-4 py-3 text-[18px] font-semibold text-ok"
          >
            {T.terminado}
          </p>
        )}
        {accion === 'bloqueada' && <MensajeError texto={T.bloqueada} llamar />}
        {accion === 'esperar' && s.fecha < hoy && <MensajeError texto={T.deOtroDia} llamar />}
      </div>
    </article>
  )
}

/** "Terminé", con una pregunta antes para no marcarlo por error. */
function Terminar({
  s,
  principal,
  actor,
}: {
  s: ServicioParaPersonal
  principal: boolean
  actor: Actor
}) {
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<MensajePersonal | null>(null)

  if (!confirmando)
    return (
      <Boton
        variante={principal ? 'principal' : 'secundario'}
        className={GRANDE}
        onClick={() => setConfirmando(true)}
      >
        {T.termine}
      </Boton>
    )

  async function terminar() {
    setOcupado(true)
    const r = await repositorio().ejecutarComoPersonal(s.id, { tipo: 'finalizar' }, actor)
    setOcupado(false)
    if (!r.ok) setError(mensajeParaPersonal(r.error))
    // Si salió bien, la lista se actualiza sola y la tarjeta pasa a "terminado".
  }

  return (
    <Confirmacion
      pregunta={T.confirmarFin(s.nombreCliente)}
      ocupado={ocupado}
      alConfirmar={terminar}
      alCancelar={() => {
        setConfirmando(false)
        setError(null)
      }}
      error={error}
    />
  )
}

function Confirmacion({
  pregunta,
  ocupado,
  alConfirmar,
  alCancelar,
  error,
}: {
  pregunta: string
  ocupado: boolean
  alConfirmar: () => void
  alCancelar: () => void
  error: MensajePersonal | null
}) {
  const ref = useFocoAlMontar<HTMLParagraphElement>()
  return (
    <div className="rounded-card bg-cielo p-4">
      <p ref={ref} tabIndex={-1} className="text-[20px] font-semibold outline-none">
        {pregunta}
      </p>
      <div className="mt-4 space-y-3">
        <Boton variante="principal" className={GRANDE} onClick={alConfirmar} disabled={ocupado}>
          {T.siTermine}
        </Boton>
        <Boton variante="secundario" className={GRANDE} onClick={alCancelar} disabled={ocupado}>
          {T.todaviaNo}
        </Boton>
      </div>
      <MensajeError texto={error?.texto ?? null} llamar={error?.llamar} />
    </div>
  )
}
