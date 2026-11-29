'use client'

import type { Actor, ServicioParaPersonal } from '@fixer/domain'
import { useCallback, useId, useRef, useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Boton } from '@/shared/ui/boton'
import { TEXTOS_PERSONAL as T } from '../content/textos'
import {
  limpiarPin,
  mensajeParaPersonal,
  pinCompleto,
  type MensajePersonal,
} from '../model/llegada'
import { horaGuatemala } from '../model/servicios'
import { EscanerQr } from './escaner-qr'
import { GRANDE, MensajeError, useFocoAlMontar } from './piezas'

type Modo = 'qr' | 'pin'

/**
 * "Llegué": la persona escanea el QR que le muestra el cliente o escribe el PIN que le dicta.
 * Eso prueba que llegó, que es la persona asignada y que el cliente estaba.
 */
export function ConfirmarLlegada({
  servicio,
  actor,
  alVolver,
  alRegistrar,
}: {
  servicio: ServicioParaPersonal
  actor: Actor
  alVolver: () => void
  alRegistrar: (registradaEn: string) => void
}) {
  const [modo, setModo] = useState<Modo>('qr')
  const [avisoCamara, setAvisoCamara] = useState<string | null>(null)
  const [camaraNoSirve, setCamaraNoSirve] = useState(false)
  const [error, setError] = useState<MensajePersonal | null>(null)
  const [bloqueada, setBloqueada] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const enviando = useRef(false)
  const titulo = useFocoAlMontar<HTMLHeadingElement>()

  const enviar = useCallback(
    async (metodo: Modo, codigo: string): Promise<boolean> => {
      if (enviando.current) return false
      enviando.current = true
      setOcupado(true)
      const r = await repositorio().ejecutarComoPersonal(
        servicio.id,
        { tipo: 'registrar_llegada', metodo, codigo },
        actor,
      )
      enviando.current = false
      setOcupado(false)
      if (r.ok) {
        alRegistrar(r.valor.llegadaRegistradaEn ?? new Date().toISOString())
        return true
      }
      setError(mensajeParaPersonal(r.error))
      if (r.error.codigo === 'LLEGADA_BLOQUEADA') setBloqueada(true)
      return false
    },
    [servicio.id, actor, alRegistrar],
  )

  const sinCamara = useCallback((motivo: 'no_disponible' | 'sin_permiso') => {
    setCamaraNoSirve(true)
    setAvisoCamara(motivo === 'sin_permiso' ? T.sinPermiso : T.sinCamara)
    setModo('pin')
  }, [])

  const cambiarModo = (m: Modo) => {
    setModo(m)
    setAvisoCamara(null)
    if (!bloqueada) setError(null)
  }

  return (
    <div className="mx-auto max-w-xl px-4 pt-4 pb-12">
      <button
        type="button"
        onClick={alVolver}
        className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-control px-1 text-[17px] font-semibold text-anil"
      >
        <span aria-hidden>←</span> {T.volver}
      </button>
      <h1 ref={titulo} tabIndex={-1} className="mt-2 text-[30px] outline-none">
        {T.confirmaLlegada}
      </h1>
      <p className="mt-2 text-[19px]">
        {modo === 'qr' ? T.pideQr(servicio.nombreCliente) : T.pidePin(servicio.nombreCliente)}
      </p>

      {avisoCamara && (
        <p role="status" className="mt-4 rounded-control bg-sol-l px-4 py-3 text-[17px] text-sol-d">
          {avisoCamara}
        </p>
      )}

      {bloqueada ? (
        <MensajeError texto={error?.texto ?? T.bloqueada} llamar />
      ) : modo === 'qr' ? (
        <>
          <EscanerQr
            codigoServicio={servicio.codigo}
            pausado={ocupado || error !== null}
            revisando={ocupado}
            alLeer={(token) => void enviar('qr', token)}
            alNoPoder={sinCamara}
          />
          <MensajeError texto={error?.texto ?? null} llamar={error?.llamar} />
          {error && (
            <Boton
              variante="secundario"
              className={`${GRANDE} mt-4`}
              onClick={() => setError(null)}
            >
              {T.escanearOtraVez}
            </Boton>
          )}
          <button
            type="button"
            onClick={() => cambiarModo('pin')}
            className="mt-6 min-h-11 rounded-control px-1 text-[18px] font-semibold text-anil underline underline-offset-4"
          >
            {T.usarPin}
          </button>
        </>
      ) : (
        <>
          <FormularioPin
            ocupado={ocupado}
            error={error}
            alEnviar={(pin) => enviar('pin', pin)}
            alEscribir={() => setError(null)}
          />
          {!camaraNoSirve && (
            <button
              type="button"
              onClick={() => cambiarModo('qr')}
              className="mt-6 min-h-11 rounded-control px-1 text-[18px] font-semibold text-anil underline underline-offset-4"
            >
              {T.usarQr}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function FormularioPin({
  ocupado,
  error,
  alEnviar,
  alEscribir,
}: {
  ocupado: boolean
  error: MensajePersonal | null
  alEnviar: (pin: string) => Promise<boolean>
  alEscribir: () => void
}) {
  const [pin, setPin] = useState('')
  const [falta, setFalta] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const id = useId()
  const idError = `${id}-error`
  const mensaje = falta ? 'Escribe los 4 números del PIN.' : (error?.texto ?? null)

  return (
    <form
      noValidate
      className="mt-6"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!pinCompleto(pin)) {
          setFalta(true)
          campo.current?.focus()
          return
        }
        const ok = await alEnviar(pin)
        if (!ok) {
          setPin('')
          campo.current?.focus()
        }
      }}
    >
      <label htmlFor={id} className="block text-[18px] font-semibold">
        {T.etiquetaPin}
      </label>
      <input
        ref={campo}
        id={id}
        name="pin"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{4}"
        maxLength={4}
        required
        value={pin}
        aria-invalid={mensaje ? true : undefined}
        aria-describedby={mensaje ? idError : undefined}
        onChange={(e) => {
          setPin(limpiarPin(e.target.value))
          setFalta(false)
          alEscribir()
        }}
        className="mt-2 h-20 w-full rounded-card border-2 border-line bg-white px-4 text-center font-ui text-[40px] font-semibold tracking-[0.5em] tabular-nums focus-visible:border-anil aria-invalid:border-coral-d"
      />
      <MensajeError id={idError} texto={mensaje} llamar={!falta && error?.llamar} />
      <Boton type="submit" variante="principal" className={`${GRANDE} mt-5`} disabled={ocupado}>
        {ocupado ? T.revisando : T.confirmarLlegada}
      </Boton>
    </form>
  )
}

/** Confirmación con la hora: "Listo, quedó registrado que llegaste a las 8:07." */
export function LlegadaRegistrada({
  registradaEn,
  alVolver,
}: {
  registradaEn: string
  alVolver: () => void
}) {
  const titulo = useFocoAlMontar<HTMLHeadingElement>()
  return (
    <div className="mx-auto max-w-xl px-4 pt-10 pb-12">
      <div className="rounded-card bg-ok-l p-6">
        <svg
          viewBox="0 0 24 24"
          width="56"
          height="56"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-ok"
          aria-hidden
          focusable="false"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M7.5 12.5l3 3 6-6.5" />
        </svg>
        <h1 ref={titulo} tabIndex={-1} className="mt-4 text-[30px] text-ink outline-none">
          {T.listo(horaGuatemala(registradaEn))}
        </h1>
        <p className="mt-3 text-[19px]">{T.despuesDeLlegar}</p>
      </div>
      <Boton variante="principal" className={`${GRANDE} mt-6`} onClick={alVolver}>
        {T.volverServicios}
      </Boton>
    </div>
  )
}
