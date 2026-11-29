'use client'

import { hoyEnGuatemala } from '@fixer/domain'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { prefillDesdeParams } from '../model/prefill-propiedad'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { AYUDA_PASO, TITULOS_PASO } from '../content/textos'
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
import { BarraProgreso } from './barra-progreso'
import { ExitoSolicitud } from './exito-solicitud'
import { PasoCuando } from './paso-cuando'
import { PasoDonde } from './paso-donde'
import { PasoServicio } from './paso-servicio'

/** El borrador vive en sessionStorage: el asistente se monta solo en el navegador. */
export function AsistenteSolicitud() {
  const enCliente = useEnCliente()
  if (!enCliente) return <Esqueleto />
  return <Asistente />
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

function Asistente() {
  const f = useBorrador()
  const params = useSearchParams()
  const sesion = useSesion()
  const prefillListo = useRef(false)
  const sesionPrefill = useRef(false)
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

  useEffect(() => {
    if (sesionPrefill.current || sesion?.tipo !== 'cliente') return
    sesionPrefill.current = true
    void repositorio()
      .obtenerCliente(sesion.id)
      .then((c) => {
        if (!c) return
        f.actualizar((b) => ({
          ...b,
          nombre: b.nombre.trim() ? b.nombre : c.nombre,
          telefono: b.telefono.trim() ? b.telefono : c.telefono,
        }))
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez con la sesión
  }, [sesion])

  useEffect(() => {
    if (prefillListo.current || params.size === 0) return
    const crudo = Object.fromEntries(params.entries())
    const { borrador, hayCambios } = prefillDesdeParams(crudo, f.borrador)
    if (!hayCambios) return
    prefillListo.current = true
    f.actualizar(() => borrador)
    if (borrador.municipioId && borrador.direccion.trim()) f.irAPaso(2)
    // Solo al montar con parámetros de propiedad
    // eslint-disable-next-line react-hooks/exhaustive-deps -- prefill una vez
  }, [params])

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
        telefono={f.borrador.telefono}
        onOtra={() => {
          setErrores({})
          f.reiniciar()
        }}
      />
    )
  }

  function actualizar(cambio: (b: Borrador) => Borrador) {
    const nuevo = cambio(f.borrador)
    f.actualizar(() => nuevo)
    // Si ya había errores a la vista, se quitan los que el cliente corrigió.
    if (Object.keys(errores).length > 0) {
      const ahora = validar(nuevo, f.idempotencyKey, hoy)
      setErrores(Object.fromEntries(Object.entries(ahora).filter(([k]) => k in errores)))
    }
  }

  function mostrarErrores(e: Errores) {
    const primero = Object.keys(e)[0]
    enfocar.current = primero ? idCampo(primero) : null
    setErrores(e)
  }

  function continuar() {
    const delPaso = erroresDelPaso(validar(f.borrador, f.idempotencyKey, hoy), f.paso)
    if (Object.keys(delPaso).length > 0) return mostrarErrores(delPaso)
    setErrores({})
    f.irAPaso((f.paso + 1) as Paso)
  }

  function atras() {
    setErrores({})
    setErrorEnvio(null)
    f.irAPaso((f.paso - 1) as Paso)
  }

  async function enviar() {
    const todos = validar(f.borrador, f.idempotencyKey, hoy)
    const conError = primerPasoConError(todos)
    if (conError) {
      if (conError !== f.paso) f.irAPaso(conError)
      return mostrarErrores(erroresDelPaso(todos, conError))
    }
    setEnviando(true)
    setErrorEnvio(null)
    // Misma clave en cada intento: si se repite el envío, el repositorio devuelve la misma solicitud.
    const r = await repositorio().crearSolicitud(aEntrada(f.borrador, f.idempotencyKey))
    setEnviando(false)
    if (r.ok) {
      f.marcarEnviada({ codigo: r.valor.codigo, token: r.valor.token })
      return
    }
    setErrorEnvio(r.error.mensaje)
    if (r.error.codigo === 'DATOS_INVALIDOS') {
      const campos = mensajesDeError(
        Object.entries(r.error.campos).map(([k, message]) => ({ path: k.split('.'), message })),
      )
      const paso = primerPasoConError(campos)
      if (paso && paso !== f.paso) f.irAPaso(paso)
      if (paso) mostrarErrores(erroresDelPaso(campos, paso))
    }
  }

  const ultimo = f.paso === 3

  return (
    <>
      <main className="mx-auto w-full max-w-xl px-4 pb-36 pt-5 font-ui sm:pt-8">
        <BarraProgreso paso={f.paso} />

        <h1
          ref={titulo}
          tabIndex={-1}
          className="mt-6 font-ui text-[28px] font-bold leading-tight tracking-tight outline-none sm:text-[32px]"
        >
          {TITULOS_PASO[f.paso]}
        </h1>
        <p className="mt-1.5 text-[15px] text-mut">{AYUDA_PASO[f.paso]}</p>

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
            <PasoDonde borrador={f.borrador} errores={errores} actualizar={actualizar} />
          )}
          {f.paso === 3 && (
            <PasoCuando borrador={f.borrador} errores={errores} hoy={hoy} actualizar={actualizar} />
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
