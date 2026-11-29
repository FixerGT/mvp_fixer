'use client'

import { REGLAS_ACCESO, esTelefonoGT, nombreClienteSchema, normalizarTelefono } from '@fixer/domain'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Campo, claseEntrada } from '@/features/solicitud/components/controles'
import { repositorio, useEnCliente } from '@/shared/lib/repositorio'
import { sesionCliente } from '@/shared/lib/sesion'
import { Boton } from '@/shared/ui/boton'
import { ENTRAR } from '../content/textos'
import { useCuenta } from '../hooks/use-cuenta'
import { MENSAJES_ACCESO, formatearTelefono, limpiarCodigo, mensajeAcceso } from '../model/acceso'
import { rutaVolver } from '../model/volver'

const TELEFONO_DEMO = '41230011'

/** Entrar con teléfono y código. Lee `?volver=` (va dentro de <Suspense> en la página). */
export function Entrar() {
  const volver = rutaVolver(useSearchParams().get('volver'))
  const enCliente = useEnCliente()
  if (!enCliente) return <CargandoEntrar />
  return <Acceso volver={volver} />
}

export function CargandoEntrar() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-8 font-ui" aria-busy="true">
      <div className="h-8 w-3/4 rounded bg-soft" />
      <div className="mt-3 h-5 w-1/2 rounded bg-soft" />
      <div className="mt-8 h-40 rounded-card bg-soft" />
    </main>
  )
}

type Paso = 'telefono' | 'codigo'

function Acceso({ volver }: { volver: string }) {
  const router = useRouter()
  const { token, cliente } = useCuenta()
  const [paso, setPaso] = useState<Paso>('telefono')
  const [telefono, setTelefono] = useState('')
  const [codigo, setCodigo] = useState('')
  const [codigoDemo, setCodigoDemo] = useState<string | null>(null)
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const titulo = useRef<HTMLHeadingElement>(null)
  const campo = useRef<HTMLInputElement>(null)

  // Con sesión y nombre ya no hay nada que hacer aquí: vuelve a donde iba.
  const listo = Boolean(cliente?.nombre)
  useEffect(() => {
    if (listo) router.replace(volver)
  }, [listo, volver, router])

  // Con sesión pero sin nombre (cuenta nueva), falta el nombre.
  const vista: Paso | 'nombre' | 'cargando' =
    listo || (token && cliente === undefined) ? 'cargando' : cliente ? 'nombre' : paso

  // Al cambiar de paso, el foco va al título (teclado y lectores de pantalla).
  const vistaMostrada = useRef(vista)
  useEffect(() => {
    if (vistaMostrada.current === vista) return
    vistaMostrada.current = vista
    if (vista !== 'cargando') titulo.current?.focus()
  }, [vista])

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
    const r = await repositorio().solicitarCodigo(normalizarTelefono(telefono))
    setEnviando(false)
    if (!r.ok) return fallar(mensajeAcceso(r.error, 'telefono'))
    setCodigoDemo(r.valor.codigoDemo ?? null)
    setCodigo('')
    if (paso === 'codigo') {
      setAviso(ENTRAR.codigo.otroEnviado)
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
    const r = await repositorio().verificarCodigo(normalizarTelefono(telefono), codigo)
    setEnviando(false)
    if (!r.ok) return fallar(mensajeAcceso(r.error, 'codigo'))
    // A partir de aquí manda la sesión: con nombre vuelve a `volver`; sin nombre lo pide.
    sesionCliente.guardar(r.valor.sesion.token)
  }

  async function guardarNombre(e: FormEvent) {
    e.preventDefault()
    const p = nombreClienteSchema.safeParse(nombre)
    if (!p.success) return fallar(p.error.issues[0]?.message ?? MENSAJES_ACCESO.general)
    if (!token) return
    setEnviando(true)
    setError(null)
    const r = await repositorio().actualizarNombre(token, p.data)
    setEnviando(false)
    if (!r.ok) {
      if (r.error.codigo === 'SESION_INVALIDA') sesionCliente.borrar()
      return fallar(mensajeAcceso(r.error, 'nombre'))
    }
  }

  function cambiarNumero() {
    setPaso('telefono')
    setError(null)
    setAviso(null)
    setCodigoDemo(null)
  }

  if (vista === 'cargando') return <CargandoEntrar />

  const tituloClase =
    'font-ui text-[28px] font-bold leading-tight tracking-tight outline-none sm:text-[32px]'

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-8 pb-16 font-ui sm:pt-14">
      {vista === 'telefono' && (
        <>
          <h1 ref={titulo} tabIndex={-1} className={tituloClase}>
            {ENTRAR.telefono.titulo}
          </h1>
          <p className="mt-2 text-[17px] text-mut">{ENTRAR.telefono.texto}</p>

          <form noValidate onSubmit={pedirCodigo} className="mt-7 grid gap-5">
            <Campo
              id="entrar-telefono"
              etiqueta={ENTRAR.telefono.etiqueta}
              ayuda={ENTRAR.telefono.ayuda}
              error={error ?? undefined}
            >
              {(p) => (
                <div className="flex items-stretch">
                  <span className="flex items-center rounded-l-control border border-r-0 border-line bg-soft px-3 text-base font-semibold text-mut">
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
            <Boton type="submit" disabled={enviando} aria-busy={enviando} className="w-full">
              {enviando ? ENTRAR.telefono.enviando : ENTRAR.telefono.boton}
            </Boton>
          </form>

          <div className="mt-8 rounded-card border border-dashed border-line bg-white p-4 text-[15px]">
            <p className="text-mut">{ENTRAR.telefono.pistaDemo}</p>
            <button
              type="button"
              onClick={() => {
                setTelefono(formatearTelefono(TELEFONO_DEMO))
                setError(null)
                campo.current?.focus()
              }}
              className="mt-1 inline-flex min-h-11 items-center font-semibold text-anil underline underline-offset-4 hover:no-underline"
            >
              {ENTRAR.telefono.usarPista}
            </button>
          </div>
        </>
      )}

      {vista === 'codigo' && (
        <>
          <h1 ref={titulo} tabIndex={-1} className={tituloClase}>
            {ENTRAR.codigo.titulo}
          </h1>
          <p className="mt-2 text-[17px] text-mut">
            {ENTRAR.codigo.texto(formatearTelefono(telefono))}
          </p>

          {codigoDemo && (
            <div role="note" className="mt-6 rounded-card border border-sol/60 bg-sol-l p-4">
              <p className="text-[15px] font-medium text-ink">{ENTRAR.codigo.avisoDemo}</p>
              <p className="mt-3 flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-sol-d">{ENTRAR.codigo.tuCodigo}</span>
                <span className="font-ui text-[28px] font-bold tracking-[0.2em] text-ink tabular-nums">
                  {codigoDemo}
                </span>
              </p>
            </div>
          )}

          <form noValidate onSubmit={verificar} className="mt-6 grid gap-5">
            <Campo
              id="entrar-codigo"
              etiqueta={ENTRAR.codigo.etiqueta}
              ayuda={ENTRAR.codigo.ayuda}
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
            <p aria-live="polite" className="-mt-2 text-sm font-medium text-ok empty:hidden">
              {aviso}
            </p>
            <Boton type="submit" disabled={enviando} aria-busy={enviando} className="w-full">
              {enviando ? ENTRAR.codigo.entrando : ENTRAR.codigo.boton}
            </Boton>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Boton variante="fantasma" onClick={() => void pedirCodigo()} disabled={enviando}>
              {ENTRAR.codigo.otroCodigo}
            </Boton>
            <Boton variante="fantasma" onClick={cambiarNumero} disabled={enviando}>
              {ENTRAR.codigo.cambiarNumero}
            </Boton>
          </div>
        </>
      )}

      {vista === 'nombre' && (
        <>
          <h1 ref={titulo} tabIndex={-1} className={tituloClase}>
            {ENTRAR.nombre.titulo}
          </h1>
          <p className="mt-2 text-[17px] text-mut">{ENTRAR.nombre.texto}</p>

          <form noValidate onSubmit={guardarNombre} className="mt-7 grid gap-5">
            <Campo id="entrar-nombre" etiqueta={ENTRAR.nombre.etiqueta} error={error ?? undefined}>
              {(p) => (
                <input
                  {...p}
                  ref={campo}
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  value={nombre}
                  onChange={(e) => {
                    setNombre(e.target.value)
                    if (error) setError(null)
                  }}
                  className={claseEntrada}
                />
              )}
            </Campo>
            <Boton type="submit" disabled={enviando} aria-busy={enviando} className="w-full">
              {enviando ? ENTRAR.nombre.guardando : ENTRAR.nombre.boton}
            </Boton>
          </form>
        </>
      )}
    </main>
  )
}
