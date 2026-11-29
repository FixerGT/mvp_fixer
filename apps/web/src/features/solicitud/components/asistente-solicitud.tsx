'use client'

import { FIXO_CONFIG, hoyEnGuatemala, type Cliente, type Solicitud } from '@fixer/domain'
import type { ErrorRepo, ResultadoRepo } from '@fixer/data'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useCuenta } from '@/features/cuenta/hooks/use-cuenta'
import { rutaEntrar } from '@/features/cuenta/model/volver'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { sesionCliente } from '@/shared/lib/sesion'
import { Alerta } from '@/shared/ui/alerta'
import { Boton, claseBoton } from '@/shared/ui/boton'
import {
  AYUDA_PASO,
  AYUDA_PASO_CUENTA,
  PEDIR_ENTRAR,
  TITULOS_PASO,
  TITULOS_PASO_CUENTA,
} from '../content/textos'
import { useBorrador } from '../hooks/use-borrador'
import {
  aEntrada,
  erroresDelPaso,
  idCampo,
  mensajesDeError,
  primerPasoConError,
  validar,
  type Borrador,
  type Errores,
  type Paso,
} from '../model/borrador'
import { aEntradaConCuenta, direccionAGuardar, validarConCuenta } from '../model/con-cuenta'
import { BarraProgreso } from './barra-progreso'
import { ExitoSolicitud } from './exito-solicitud'
import { PasoCuando } from './paso-cuando'
import { PasoDonde } from './paso-donde'
import { PasoServicio } from './paso-servicio'

/** El borrador vive en sessionStorage: el asistente se monta solo en el navegador. */
export function AsistenteSolicitud() {
  const enCliente = useEnCliente()
  if (!enCliente) return <Esqueleto />
  return <ConAcceso />
}

function Esqueleto() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pt-6 font-ui" aria-busy="true">
      <div className="h-4 w-24 rounded bg-soft" />
      <div className="mt-3 h-1.5 rounded-full bg-soft" />
      <div className="mt-8 h-8 w-3/4 rounded bg-soft" />
      <div className="mt-6 grid gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-card bg-soft" />
        ))}
      </div>
    </main>
  )
}

/**
 * Con `clienteAcceso: 'cuenta'` se pide entrar antes de llenar el formulario.
 * El borrador queda en sessionStorage: al volver de /entrar sigue donde estaba.
 */
function ConAcceso() {
  const { token, cliente } = useCuenta()
  if (FIXO_CONFIG.clienteAcceso !== 'cuenta') return <Asistente cuenta={null} />
  if (cliente === undefined) return <Esqueleto />
  if (!token || !cliente) return <PedirEntrar />
  return <Asistente cuenta={{ token, cliente }} />
}

function PedirEntrar() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-16 font-ui sm:pt-16">
      <div
        aria-hidden
        className="grid h-16 w-16 place-items-center rounded-full bg-anil-l text-anil"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-8 w-8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
          <path d="M10.5 18.5h3" />
        </svg>
      </div>
      <h1 className="mt-5 font-ui text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">
        {PEDIR_ENTRAR.titulo}
      </h1>
      <p className="mt-2 text-[17px] text-ink">{PEDIR_ENTRAR.texto}</p>
      <p className="mt-1 text-[15px] text-mut">{PEDIR_ENTRAR.guardado}</p>
      <Link href={rutaEntrar('/solicitar')} className={claseBoton('principal', 'mt-8 w-full')}>
        {PEDIR_ENTRAR.boton}
      </Link>
    </main>
  )
}

interface CuentaActiva {
  token: string
  cliente: Cliente
}

function Asistente({ cuenta }: { cuenta: CuentaActiva | null }) {
  const f = useBorrador()
  const servicios = useConsulta('servicios:activos', async (r) =>
    (await r.listarServicios()).filter((s) => s.activo),
  )
  const [hoy] = useState(() => hoyEnGuatemala())
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)

  const titulo = useRef<HTMLHeadingElement>(null)
  const pasoMostrado = useRef<Paso>(f.paso)
  /** Campo que debe recibir el foco después de pintar los errores. */
  const enfocar = useRef<string | null>(null)

  // Al cambiar de paso: arriba y foco en el título, para teclado y lectores de pantalla.
  useEffect(() => {
    if (pasoMostrado.current === f.paso) return
    pasoMostrado.current = f.paso
    window.scrollTo({ top: 0 })
    if (!enfocar.current) titulo.current?.focus()
  }, [f.paso])

  useEffect(() => {
    if (!enfocar.current) return
    const el = document.getElementById(enfocar.current)
    enfocar.current = null
    el?.focus()
    el?.scrollIntoView({ block: 'center' })
  }, [errores])

  if (f.enviada) {
    return (
      <ExitoSolicitud
        codigo={f.enviada.codigo}
        token={f.enviada.token}
        telefono={cuenta ? cuenta.cliente.telefono : f.borrador.telefono}
        conCuenta={Boolean(cuenta)}
        onOtra={() => {
          setErrores({})
          f.reiniciar()
        }}
      />
    )
  }

  /** Con cuenta se valida con sus direcciones; sin cuenta, como siempre. */
  function validarTodo(b: Borrador): Errores {
    return cuenta
      ? validarConCuenta(b, f.idempotencyKey, hoy, cuenta.cliente)
      : validar(b, f.idempotencyKey, hoy)
  }

  function actualizar(cambio: (b: Borrador) => Borrador) {
    const nuevo = cambio(f.borrador)
    f.actualizar(() => nuevo)
    // Si ya había errores a la vista, se quitan los que el cliente corrigió.
    if (Object.keys(errores).length > 0) {
      const ahora = validarTodo(nuevo)
      setErrores(Object.fromEntries(Object.entries(ahora).filter(([k]) => k in errores)))
    }
  }

  function mostrarErrores(e: Errores) {
    const primero = Object.keys(e)[0]
    enfocar.current = primero ? idCampo(primero) : null
    setErrores(e)
  }

  function continuar() {
    const delPaso = erroresDelPaso(validarTodo(f.borrador), f.paso)
    if (Object.keys(delPaso).length > 0) return mostrarErrores(delPaso)
    setErrores({})
    f.irAPaso((f.paso + 1) as Paso)
  }

  function atras() {
    setErrores({})
    setErrorEnvio(null)
    f.irAPaso((f.paso - 1) as Paso)
  }

  function mostrarErrorRepo(error: ErrorRepo) {
    if (error.codigo === 'SESION_INVALIDA') {
      // Vuelve a pedir que entre; el borrador se queda guardado.
      sesionCliente.borrar()
      return
    }
    setErrorEnvio(error.mensaje)
    if (error.codigo === 'DATOS_INVALIDOS') {
      const campos = mensajesDeError(
        Object.entries(error.campos).map(([k, message]) => ({ path: k.split('.'), message })),
      )
      const paso = primerPasoConError(campos)
      if (paso && paso !== f.paso) f.irAPaso(paso)
      if (paso) mostrarErrores(erroresDelPaso(campos, paso))
    }
  }

  /** Con cuenta: nombre (si falta), la dirección nueva (si la guarda) y la solicitud. */
  async function crearConCuenta({
    token,
    cliente,
  }: CuentaActiva): Promise<ResultadoRepo<Solicitud>> {
    const r = repositorio()
    const b = f.borrador
    if (!cliente.nombre) {
      const n = await r.actualizarNombre(token, b.nombre)
      if (!n.ok) return n
    }
    const entrada = aEntradaConCuenta(b, f.idempotencyKey, cliente)
    const nueva = direccionAGuardar(b, cliente)
    if (nueva) {
      const d = await r.guardarDireccion(token, nueva)
      if (!d.ok) {
        // El error del alias se muestra en su campo.
        return d.error.codigo === 'DATOS_INVALIDOS'
          ? {
              ...d,
              error: {
                ...d.error,
                campos: Object.fromEntries(
                  Object.entries(d.error.campos).map(([k, v]) => [
                    k === 'alias' ? 'aliasDireccion' : k,
                    v,
                  ]),
                ),
              },
            }
          : d
      }
      // Ya quedó guardada: si el envío falla, el reintento la elige y no la duplica.
      f.actualizar((x) => ({ ...x, direccionId: d.valor.id, otraDireccion: false }))
      entrada.direccionId = d.valor.id
    }
    return r.crearSolicitud(entrada, token)
  }

  async function enviar() {
    const todos = validarTodo(f.borrador)
    const conError = primerPasoConError(todos)
    if (conError) {
      if (conError !== f.paso) f.irAPaso(conError)
      return mostrarErrores(erroresDelPaso(todos, conError))
    }
    setEnviando(true)
    setErrorEnvio(null)
    // Misma clave en cada intento: si se repite el envío, el repositorio devuelve la misma solicitud.
    const r = cuenta
      ? await crearConCuenta(cuenta)
      : await repositorio().crearSolicitud(aEntrada(f.borrador, f.idempotencyKey))
    setEnviando(false)
    if (!r.ok) return mostrarErrorRepo(r.error)
    f.marcarEnviada({ codigo: r.valor.codigo, token: r.valor.token })
  }

  const ultimo = f.paso === 3
  const titulos = cuenta ? TITULOS_PASO_CUENTA : TITULOS_PASO
  const ayudas = cuenta ? AYUDA_PASO_CUENTA : AYUDA_PASO

  return (
    <>
      <main className="mx-auto w-full max-w-xl px-4 pb-36 pt-5 font-ui sm:pt-8">
        <BarraProgreso paso={f.paso} />

        <h1
          ref={titulo}
          tabIndex={-1}
          className="mt-6 font-ui text-[28px] font-bold leading-tight tracking-tight outline-none sm:text-[32px]"
        >
          {titulos[f.paso]}
        </h1>
        <p className="mt-1.5 text-[15px] text-mut">{ayudas[f.paso]}</p>

        <form
          noValidate
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault()
            if (ultimo) void enviar()
            else continuar()
          }}
          id="form-solicitud"
        >
          {f.paso === 1 && (
            <PasoServicio
              borrador={f.borrador}
              errores={errores}
              servicios={servicios}
              onElegir={(servicioId) => actualizar((b) => ({ ...b, servicioId }))}
            />
          )}
          {f.paso === 2 && (
            <PasoDonde
              borrador={f.borrador}
              errores={errores}
              actualizar={actualizar}
              direcciones={cuenta ? cuenta.cliente.direcciones : null}
            />
          )}
          {f.paso === 3 && (
            <PasoCuando
              borrador={f.borrador}
              errores={errores}
              hoy={hoy}
              actualizar={actualizar}
              cuenta={cuenta?.cliente ?? null}
            />
          )}
        </form>

        <Alerta mensaje={errorEnvio} className="mt-4" />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex w-full max-w-xl items-center gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] font-ui">
          {f.paso > 1 && (
            <Boton variante="secundario" onClick={atras} disabled={enviando} className="px-5">
              Atrás
            </Boton>
          )}
          <Boton
            type="submit"
            form="form-solicitud"
            disabled={enviando}
            aria-busy={enviando}
            className="flex-1"
          >
            {ultimo ? (enviando ? 'Enviando…' : 'Enviar solicitud') : 'Continuar'}
          </Boton>
        </div>
      </div>
    </>
  )
}
