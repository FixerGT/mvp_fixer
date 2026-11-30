'use client'

import {
  formatoTelefono,
  hoyEnGuatemala,
  pendientesAlEntrar,
  puedeActuarPorCliente,
  type Cliente,
} from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { PasoCasa } from '@/features/solicitud/components/paso-casa'
import { PasoCuando } from '@/features/solicitud/components/paso-cuando'
import { PasoServicio } from '@/features/solicitud/components/paso-servicio'
import { TuSolicitud } from '@/features/solicitud/components/tu-solicitud'
import {
  borradorVacio,
  idCampo,
  mensajesDeError,
  quitarExtra,
  type Borrador,
  type Errores,
} from '@/features/solicitud/model/borrador'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { CASA, CLIENTE, NOMBRE_PASO, NUEVA, REVISA } from '../content/textos'
import {
  PASOS_EQUIPO,
  PASO_ASISTENTE,
  aEntradaPorEquipo,
  erroresDePaso,
  pasoAnterior,
  pasoDesdeAsistente,
  primerPasoConError,
  siguientePaso,
  validarPorEquipo,
  type PasoEquipo,
} from '../model/flujo'
import { ChipPorTelefono } from './chip-por-telefono'
import { PasoCliente } from './paso-cliente'

/**
 * El equipo pide una limpieza a nombre de un cliente que llamó: cliente → casa → servicio →
 * fecha y turno → revisa. Casa, servicio y fecha son las mismas piezas (y reglas) del asistente
 * del cliente; la solicitud queda «Pedida por teléfono» con el actor del equipo en la bitácora.
 */
export function VistaNuevaSolicitud() {
  const { actor } = usePanel()
  if (!puedeActuarPorCliente(actor)) {
    return <p className="p-6 text-mut">{NUEVA.sinPermiso}</p>
  }
  return <Flujo />
}

function Flujo() {
  const { actor } = usePanel()
  const router = useRouter()
  const [paso, setPaso] = useState<PasoEquipo>('cliente')
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [borrador, setBorrador] = useState<Borrador>(borradorVacio)
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const [hoy] = useState(() => hoyEnGuatemala())
  const [errores, setErrores] = useState<Errores>({})
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const pasoMostrado = useRef<PasoEquipo>(paso)
  const enfocar = useRef<string | null>(null)

  const clienteId = cliente?.id ?? ''
  const hogares = useConsulta(clienteId ? `hogares:${clienteId}` : 'hogares:off', (r) =>
    clienteId ? r.listarHogares(clienteId) : Promise.resolve([]),
  )
  const servicios = useConsulta('servicios:activos', async (r) =>
    (await r.listarServicios()).filter((s) => s.activo),
  )
  const hogar = hogares?.find((h) => h.id === borrador.hogarId) ?? null

  useEffect(() => {
    if (pasoMostrado.current === paso) return
    pasoMostrado.current = paso
    if (!enfocar.current) titulo.current?.focus()
  }, [paso])

  useEffect(() => {
    if (!enfocar.current) return
    const el = document.getElementById(enfocar.current)
    enfocar.current = null
    el?.focus()
  }, [errores])

  function irA(p: PasoEquipo) {
    setErrores({})
    setErrorEnvio(null)
    setPaso(p)
  }

  function mostrarErrores(e: Errores) {
    const primero = Object.keys(e)[0]
    enfocar.current = primero ? idCampo(primero) : null
    setErrores(e)
  }

  function actualizar(cambio: (b: Borrador) => Borrador) {
    const nuevo = cambio(borrador)
    setBorrador(nuevo)
    if (Object.keys(errores).length > 0 && servicios) {
      const ahora = validarPorEquipo(nuevo, idempotencyKey, hoy, servicios)
      setErrores(Object.fromEntries(Object.entries(ahora).filter(([k]) => k in errores)))
    }
  }

  function elegirCliente(c: Cliente) {
    if (c.id !== cliente?.id) setBorrador((b) => ({ ...b, hogarId: '' }))
    setCliente(c)
    setErrores({})
  }

  function continuar() {
    if (paso === 'cliente') {
      if (!cliente) {
        enfocar.current = 'buscar-cliente'
        return setErrores({ cliente: CLIENTE.elige })
      }
      return irA('casa')
    }
    if (!servicios) return
    const delPaso = erroresDePaso(validarPorEquipo(borrador, idempotencyKey, hoy, servicios), paso)
    if (Object.keys(delPaso).length > 0) return mostrarErrores(delPaso)
    irA(siguientePaso(paso))
  }

  async function crear() {
    if (!servicios || !cliente) return
    const todos = validarPorEquipo(borrador, idempotencyKey, hoy, servicios)
    const conError = primerPasoConError(todos)
    if (conError) {
      setPaso(conError)
      return mostrarErrores(erroresDePaso(todos, conError))
    }
    setEnviando(true)
    setErrorEnvio(null)
    const r = await repositorio().crearSolicitudPorEquipo(
      aEntradaPorEquipo(borrador, idempotencyKey, cliente.id),
      actor,
    )
    if (r.ok) {
      router.push(`/panel/solicitud/${r.valor.id}`)
      return
    }
    setEnviando(false)
    setErrorEnvio(r.error.mensaje)
    if (r.error.codigo === 'DATOS_INVALIDOS') {
      const campos = mensajesDeError(
        Object.entries(r.error.campos).map(([k, message]) => ({ path: k.split('.'), message })),
      )
      const p = primerPasoConError(campos)
      if (p) {
        setPaso(p)
        mostrarErrores(erroresDePaso(campos, p))
      }
    }
  }

  const ultimo = paso === 'revisa'
  const indice = PASOS_EQUIPO.indexOf(paso)
  const pasoAsistente = paso === 'cliente' ? 1 : PASO_ASISTENTE[paso]
  const resumen = cliente && (
    <TuSolicitud
      borrador={borrador}
      hogar={hogar}
      servicios={servicios}
      paso={pasoAsistente}
      onIrPaso={(p) => irA(pasoDesdeAsistente(p))}
      onQuitarExtra={(id) => actualizar((b) => ({ ...b, items: quitarExtra(b.items, id) }))}
      titulo={REVISA.resumen(cliente.nombre)}
      variant={ultimo ? 'sheet' : 'sidebar'}
    />
  )

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-6 font-ui md:grid-cols-[1fr_340px] lg:px-6">
        <div className="min-w-0">
          <h1 className="font-ui text-[20px] font-semibold tracking-normal">{NUEVA.titulo}</h1>
          <p className="mt-0.5 text-mut">{NUEVA.texto}</p>

          <ol className="mt-5 grid grid-cols-5 gap-1.5" aria-label="Pasos">
            {PASOS_EQUIPO.map((p, i) => (
              <li key={p} aria-current={p === paso ? 'step' : undefined}>
                <span
                  aria-hidden
                  className={`block h-1.5 rounded-full transition-colors duration-300 motion-reduce:transition-none ${i <= indice ? 'bg-anil' : 'bg-line'}`}
                />
                <span className={`mt-1.5 block truncate text-[12px] ${p === paso ? 'font-semibold text-ink' : 'text-mut'}`}>
                  {NOMBRE_PASO[p]}
                  {i < indice ? <span className="sr-only"> (listo)</span> : null}
                </span>
              </li>
            ))}
          </ol>

          <h2
            ref={titulo}
            tabIndex={-1}
            className="mt-6 font-head text-[24px] font-bold leading-tight outline-none"
          >
            {NOMBRE_PASO[paso]}
            {cliente && paso !== 'cliente' && (
              <span className="mt-1 block font-ui text-[15px] font-normal text-mut">
                {cliente.nombre} · {formatoTelefono(cliente.telefono)}
              </span>
            )}
          </h2>

          <div className="mt-6">
            {paso === 'cliente' && (
              <PasoCliente
                actor={actor}
                elegido={cliente}
                error={errores.cliente}
                onElegir={elegirCliente}
                onCreado={(c) => {
                  elegirCliente(c)
                  irA('casa')
                }}
              />
            )}
            {paso !== 'cliente' && cliente && (
              <form
                id="form-nueva-solicitud"
                noValidate
                className="space-y-8"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (ultimo) void crear()
                  else continuar()
                }}
              >
                {paso === 'casa' && (
                  <PasoCasa
                    borrador={borrador}
                    errores={errores}
                    hogares={hogares}
                    clienteId={cliente.id}
                    clienteNombre={cliente.nombre}
                    actor={actor}
                    descripcionDialogo={CASA.dialogo(cliente.nombre)}
                    onElegir={(id) => actualizar((b) => ({ ...b, hogarId: id }))}
                    onNueva={(h) => actualizar((b) => ({ ...b, hogarId: h.id }))}
                  />
                )}
                {paso === 'servicio' && (
                  <PasoServicio
                    borrador={borrador}
                    errores={errores}
                    servicios={servicios}
                    onCambiar={(items) => actualizar((b) => ({ ...b, items }))}
                  />
                )}
                {paso === 'cuando' && (
                  <PasoCuando
                    borrador={borrador}
                    errores={errores}
                    hoy={hoy}
                    hogar={hogar}
                    actualizar={actualizar}
                    mostrarQuienAbre={false}
                  />
                )}
                {ultimo && (
                  <div className="space-y-4">
                    <ChipPorTelefono s={{ origen: 'telefono' }} />
                    {pendientesAlEntrar(cliente).includes('privacidad') && (
                      <p className="text-[15px] text-mut">{REVISA.privacidad(cliente.nombre)}</p>
                    )}
                    {resumen}
                  </div>
                )}
              </form>
            )}
          </div>

          <Alerta mensaje={errorEnvio} className="mt-4" />

          <div className="mt-8 flex flex-wrap gap-3">
            {paso !== 'cliente' && (
              <Boton variante="secundario" onClick={() => irA(pasoAnterior(paso))} disabled={enviando}>
                {NUEVA.atras}
              </Boton>
            )}
            {paso === 'cliente' ? (
              <Boton onClick={continuar}>{NUEVA.continuar}</Boton>
            ) : (
              <Boton
                type="submit"
                form="form-nueva-solicitud"
                disabled={enviando}
                aria-busy={enviando}
                className="min-w-40"
              >
                {ultimo ? (enviando ? NUEVA.creando : NUEVA.crear) : NUEVA.continuar}
              </Boton>
            )}
          </div>
        </div>

        {!ultimo && paso !== 'cliente' && resumen}
      </div>
    </div>
  )
}
