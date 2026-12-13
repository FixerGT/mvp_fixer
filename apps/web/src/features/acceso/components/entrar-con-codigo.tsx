'use client'

import { REGLAS_ACCESO, esTelefonoGT, normalizarTelefono, type SesionAcceso, type TipoCuenta } from '@fixer/domain'
import type { AccesoVerificado, EntradaWhatsapp } from '@fixer/data'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Campo, claseEntrada } from '@/features/solicitud/components/controles'
import { repositorio } from '@/shared/lib/repositorio'
import { Boton, claseBoton } from '@/shared/ui/boton'
import { CODIGO, SEGUNDO_PASO, WHATSAPP, type TextosEntrada } from '../content/textos'
import { guardarSesion, sesionDesdeAcceso } from '../hooks/use-sesion'
import {
  MENSAJES_ACCESO,
  formatearTelefono,
  limpiarCodigo,
  mensajeAcceso,
  mostrarCodigoDePrueba,
} from '../model/acceso'

type Alta = Extract<AccesoVerificado, { resultado: 'alta' }>

export const claseTitulo = 'font-head text-[28px] font-bold leading-tight text-ink outline-none'

/**
 * Entrada única con teléfono + código para cliente, proveedor y equipo.
 * Con cuenta: guarda la sesión y va a `siguiente` (o llama a `alSesion`, si se pasa).
 * Cliente sin cuenta: llama a `alAlta` con el permiso de alta (no se pide otro código).
 * La pantalla de entrada se reemplaza en el historial: con Atrás no se vuelve al código.
 */
export function EntrarConCodigo({
  tipo,
  textos,
  siguiente,
  alAlta,
  alSesion,
  alEntrar,
}: {
  tipo: TipoCuenta
  textos: TextosEntrada
  siguiente: string
  alAlta?: (alta: Alta) => void
  alSesion?: (sesion: SesionAcceso) => void
  /** Justo antes de guardar la sesión y salir de la pantalla. */
  alEntrar?: () => void
}) {
  const router = useRouter()
  const [paso, setPaso] = useState<'telefono' | 'codigo' | 'whatsapp'>('telefono')
  const [reto, setReto] = useState<EntradaWhatsapp | null>(null)
  // En la versión de muestra no hay WhatsApp: se entra con el código de prueba.
  const conWhatsapp = !mostrarCodigoDePrueba()
  const [telefono, setTelefono] = useState('')
  const [codigo, setCodigo] = useState('')
  const [totp, setTotp] = useState('')
  const [errorTotp, setErrorTotp] = useState<string | null>(null)
  const [codigoPrueba, setCodigoPrueba] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const campo = useRef<HTMLInputElement>(null)

  // Al cambiar de paso, el foco va al título (teclado y lectores de pantalla).
  const pasoMostrado = useRef(paso)
  useEffect(() => {
    if (pasoMostrado.current === paso) return
    pasoMostrado.current = paso
    titulo.current?.focus()
  }, [paso])

  function fallar(mensaje: string) {
    setError(mensaje)
    setAviso(null)
    campo.current?.focus()
  }

  async function pedirCodigo(e?: FormEvent) {
    e?.preventDefault()
    if (!esTelefonoGT(telefono)) return fallar(MENSAJES_ACCESO.telefono)
    setEnviando(true)
    setError(null)
    const r = await repositorio().solicitarCodigo({ tipo, telefono: normalizarTelefono(telefono) })
    setEnviando(false)
    if (!r.ok) return fallar(mensajeAcceso(r.error, 'telefono'))
    setCodigoPrueba(mostrarCodigoDePrueba() ? (r.valor.codigoDemo ?? null) : null)
    setCodigo('')
    if (paso === 'codigo') {
      setAviso(CODIGO.otroEnviado)
      campo.current?.focus()
    } else {
      setAviso(null)
      setPaso('codigo')
    }
  }

  async function verificar(e: FormEvent) {
    e.preventDefault()
    if (codigo.length !== REGLAS_ACCESO.digitosCodigo) return fallar(MENSAJES_ACCESO.codigo)
    setEnviando(true)
    setError(null)
    setErrorTotp(null)
    const r = await repositorio().verificarCodigo({
      tipo,
      telefono: normalizarTelefono(telefono),
      codigo,
      ...(tipo === 'equipo' && totp ? { totp } : {}),
    })
    if (!r.ok) {
      setEnviando(false)
      if (r.error.codigo === 'DATOS_INVALIDOS' && r.error.campos.totp) {
        setErrorTotp(r.error.campos.totp)
        return
      }
      return fallar(mensajeAcceso(r.error, 'codigo'))
    }
    setEnviando(false)
    continuar(r.valor)
  }

  /** Lo que sigue a comprobar el teléfono, con el código o con WhatsApp: es lo mismo. */
  function continuar(v: AccesoVerificado) {
    if (v.resultado === 'alta') {
      if (alAlta) alAlta(v)
      else fallar(MENSAJES_ACCESO.general)
      return
    }
    if (alSesion) return alSesion(v.sesion)
    alEntrar?.()
    guardarSesion(sesionDesdeAcceso(v.sesion))
    router.replace(siguiente)
  }

  async function entrarConWhatsapp() {
    if (!esTelefonoGT(telefono)) return fallar(MENSAJES_ACCESO.telefono)
    setEnviando(true)
    setError(null)
    const r = await repositorio().iniciarEntradaWhatsapp({ tipo, telefono: normalizarTelefono(telefono) })
    setEnviando(false)
    if (!r.ok) return fallar(r.error.codigo === 'NO_IMPLEMENTADO' ? WHATSAPP.noDisponible : mensajeAcceso(r.error, 'telefono'))
    setReto(r.valor)
    setPaso('whatsapp')
  }

  // Mientras esperamos el mensaje, preguntamos cada 2 segundos si ya llegó.
  useEffect(() => {
    if (paso !== 'whatsapp' || !reto) return
    let vivo = true
    const t = setInterval(async () => {
      const r = await repositorio().consultarEntradaWhatsapp({ retoId: reto.retoId, reclamo: reto.reclamo, ...(tipo === 'equipo' && totp ? { totp } : {}) })
      if (!vivo) return
      if (!r.ok) {
        if (r.error.codigo === 'DATOS_INVALIDOS' && r.error.campos.totp) setErrorTotp(r.error.campos.totp)
        return
      }
      if (r.valor.estado === 'pendiente') return
      clearInterval(t)
      if (r.valor.estado === 'vencido') {
        setReto(null)
        setPaso('telefono')
        setError(WHATSAPP.vencio)
        return
      }
      continuar(r.valor.acceso)
    }, 2_000)
    return () => {
      vivo = false
      clearInterval(t)
    }
    // `continuar` se rehace en cada render; lo que decide cuándo empezar de nuevo es el reto y el segundo paso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, reto, totp])

  function cambiarTelefono() {
    setPaso('telefono')
    setError(null)
    setAviso(null)
    setCodigoPrueba(null)
  }

  if (paso === 'telefono') {
    return (
      <>
        <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
          {textos.titulo}
        </h1>
        <p className="mt-2 text-[17px] text-mut">{textos.texto}</p>
        <form noValidate onSubmit={pedirCodigo} className="mt-7 grid gap-5">
          <Campo
            id={`entrar-${tipo}-telefono`}
            etiqueta={CODIGO.telefono}
            ayuda={CODIGO.telefonoAyuda}
            error={error ?? undefined}
          >
            {(p) => (
              <div className="flex items-stretch">
                <span
                  aria-hidden
                  className="flex items-center rounded-l-control border border-r-0 border-line bg-soft px-3 text-base font-semibold text-mut"
                >
                  +502
                </span>
                <input
                  {...p}
                  ref={campo}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="5555 1234"
                  value={telefono}
                  onChange={(e) => {
                    setTelefono(formatearTelefono(e.target.value))
                    if (error) setError(null)
                  }}
                  className={`${claseEntrada} rounded-l-none text-lg tabular-nums`}
                />
              </div>
            )}
          </Campo>
          {conWhatsapp ? (
            <>
              <Boton type="button" onClick={() => void entrarConWhatsapp()} disabled={enviando} aria-busy={enviando} className="w-full">
                {enviando ? WHATSAPP.preparando : WHATSAPP.entrar}
              </Boton>
              <Boton type="submit" variante="fantasma" disabled={enviando} className="w-full">
                {WHATSAPP.prefieroCodigo}
              </Boton>
            </>
          ) : (
            <Boton type="submit" disabled={enviando} aria-busy={enviando} className="w-full">
              {enviando ? CODIGO.pidiendo : CODIGO.pedir}
            </Boton>
          )}
        </form>
      </>
    )
  }

  if (paso === 'whatsapp' && reto) {
    return (
      <>
        <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
          {WHATSAPP.titulo}
        </h1>
        <p className="mt-2 text-[17px] text-mut">{WHATSAPP.texto}</p>
        <p className="mt-2 text-[15px] text-mut">{WHATSAPP.mismoNumero(formatearTelefono(telefono))}</p>
        <div className="mt-6 grid gap-5">
          <a href={reto.enlace} target="_blank" rel="noopener noreferrer" className={claseBoton('principal', 'w-full')}>
            {WHATSAPP.abrir}
          </a>
          {tipo === 'equipo' && (
            <Campo id="entrar-equipo-totp-wa" etiqueta={SEGUNDO_PASO.etiqueta} ayuda={SEGUNDO_PASO.ayuda} error={errorTotp ?? undefined}>
              {(p) => (
                <input
                  {...p}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={totp}
                  onChange={(e) => {
                    setTotp(limpiarCodigo(e.target.value).slice(0, 6))
                    if (errorTotp) setErrorTotp(null)
                  }}
                  className={`${claseEntrada} text-center text-2xl font-bold tracking-[0.4em] tabular-nums`}
                />
              )}
            </Campo>
          )}
          <p role="status" aria-live="polite" className="text-center text-[15px] font-medium text-mut">
            {WHATSAPP.esperando}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Boton variante="fantasma" onClick={() => { setReto(null); setPaso('telefono'); void pedirCodigo() }}>
            {WHATSAPP.prefieroCodigo}
          </Boton>
          <Boton variante="fantasma" onClick={() => { setReto(null); setPaso('telefono') }}>
            {WHATSAPP.cambiar}
          </Boton>
        </div>
      </>
    )
  }

  return (
    <>
      <h1 ref={titulo} tabIndex={-1} className={claseTitulo}>
        {CODIGO.titulo}
      </h1>
      <p className="mt-2 text-[17px] text-mut">{CODIGO.enviado(formatearTelefono(telefono))}</p>

      {codigoPrueba && (
        <div role="note" className="mt-6 rounded-card border border-sol/60 bg-sol-l p-4">
          <p className="text-[15px] font-medium text-ink">{CODIGO.pruebaTexto}</p>
          <p className="mt-2 flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold text-sol-d">{CODIGO.pruebaCodigo}</span>
            <span
              data-testid="codigo-prueba"
              className="font-ui text-[28px] font-bold tracking-[0.2em] text-ink tabular-nums"
            >
              {codigoPrueba}
            </span>
          </p>
        </div>
      )}

      <form noValidate onSubmit={verificar} className="mt-6 grid gap-5">
        <Campo
          id={`entrar-${tipo}-codigo`}
          etiqueta={CODIGO.etiqueta}
          ayuda={CODIGO.ayuda}
          error={error ?? undefined}
        >
          {(p) => (
            <input
              {...p}
              ref={campo}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={REGLAS_ACCESO.digitosCodigo}
              value={codigo}
              onChange={(e) => {
                setCodigo(limpiarCodigo(e.target.value))
                if (error) setError(null)
              }}
              className={`${claseEntrada} text-center text-2xl font-bold tracking-[0.4em] tabular-nums`}
            />
          )}
        </Campo>
        {tipo === 'equipo' && (
          <Campo
            id="entrar-equipo-totp"
            etiqueta={SEGUNDO_PASO.etiqueta}
            ayuda={SEGUNDO_PASO.ayuda}
            error={errorTotp ?? undefined}
          >
            {(p) => (
              <input
                {...p}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={totp}
                onChange={(e) => {
                  setTotp(limpiarCodigo(e.target.value).slice(0, 6))
                  if (errorTotp) setErrorTotp(null)
                }}
                className={`${claseEntrada} text-center text-2xl font-bold tracking-[0.4em] tabular-nums`}
              />
            )}
          </Campo>
        )}
        <p aria-live="polite" className="-mt-2 text-sm font-medium text-ok empty:hidden">
          {aviso}
        </p>
        <Boton type="submit" disabled={enviando} aria-busy={enviando} className="w-full">
          {enviando ? CODIGO.entrando : CODIGO.entrar}
        </Boton>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Boton variante="fantasma" onClick={() => void pedirCodigo()} disabled={enviando}>
          {CODIGO.otro}
        </Boton>
        <Boton variante="fantasma" onClick={cambiarTelefono} disabled={enviando}>
          {CODIGO.cambiar}
        </Boton>
      </div>
    </>
  )
}
