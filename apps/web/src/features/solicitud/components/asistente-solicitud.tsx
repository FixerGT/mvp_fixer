'use client'

import { favoritasParaCasa, hoyEnGuatemala, preferenciaVigente } from '@fixer/domain'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { AYUDA_PASO, DETALLES_TEXTO, TITULOS_PASO } from '../content/textos'
import { useBorrador } from '../hooks/use-borrador'
import {
  aEntrada,
  conPreferencia,
  erroresDelPaso,
  idCampo,
  mensajesDeError,
  primerPasoConError,
  quitarExtra,
  validar,
  type Borrador,
  type Errores,
  type Paso,
} from '../model/borrador'
import { BarraProgreso } from './barra-progreso'
import { CotizacionEnVivo } from './cotizacion-en-vivo'
import { DetallesVisita } from './detalles-visita'
import { ElegirModo } from './elegir-modo'
import { PasoCasa } from './paso-casa'
import { PasoCuando, PasoRevisa } from './paso-cuando'
import { PasoServicio } from './paso-servicio'
import { BarraTuSolicitud, TuSolicitud } from './tu-solicitud'

export function AsistenteSolicitud() {
  const enCliente = useEnCliente()
  if (!enCliente) return <Esqueleto />
  return <Asistente />
}

function Esqueleto() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-6 font-ui" aria-busy="true">
      <div className="h-4 w-24 rounded bg-soft" />
      <div className="mt-3 h-1.5 rounded-full bg-soft" />
      <div className="mt-8 h-8 w-3/4 rounded bg-soft" />
    </main>
  )
}

function Asistente() {
  const f = useBorrador()
  const router = useRouter()
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : ''
  const cliente = useConsulta(
    clienteId ? `cliente:${clienteId}` : 'cliente:off',
    (r) => (clienteId ? r.obtenerCliente(clienteId) : Promise.resolve(null)),
  )
  const hogares = useConsulta(
    clienteId ? `hogares:${clienteId}` : 'hogares:off',
    (r) => (clienteId ? r.listarHogares(clienteId) : Promise.resolve([])),
  )
  const servicios = useConsulta('servicios:activos', async (r) =>
    (await r.listarServicios()).filter((s) => s.activo),
  )
  const preferencias = useConsulta(
    clienteId ? `preferencias:${clienteId}` : 'preferencias:off',
    (r) => (clienteId ? r.listarPreferenciasHogar(clienteId) : Promise.resolve([])),
  )
  const favoritas = useConsulta(
    clienteId ? `favoritas:${clienteId}` : 'favoritas:off',
    (r) => (clienteId ? r.listarFavoritas(clienteId) : Promise.resolve([])),
  )
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const [hoy] = useState(() => hoyEnGuatemala())
  const [errores, setErrores] = useState<Errores>({})
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const pasoMostrado = useRef<Paso>(f.paso)
  const enfocar = useRef<string | null>(null)

  const hogarSel = hogares?.find((h) => h.id === f.borrador.hogarId) ?? null
  // Favoritas que pueden ir a esta casa (activas y en su municipio), con su calificación.
  const idsFavoritas =
    hogarSel && favoritas && proveedores
      ? favoritasParaCasa(favoritas, proveedores, hogarSel.ubicacion.municipioId).map((p) => p.id)
      : []
  const perfilesFavoritas = useConsulta(`perfiles:${idsFavoritas.join(',')}`, (r) =>
    idsFavoritas.length ? r.perfilesPersonal(idsFavoritas) : Promise.resolve([]),
  )

  function preferenciaDe(hogarId: string) {
    const p = preferencias?.find((x) => x.hogarId === hogarId)
    return p && servicios ? preferenciaVigente(p, servicios) : null
  }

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
  }, [errores])

  function actualizar(cambio: (b: Borrador) => Borrador) {
    const nuevo = cambio(f.borrador)
    f.actualizar(() => nuevo)
    if (Object.keys(errores).length > 0 && servicios) {
      const ahora = validar(nuevo, f.idempotencyKey, hoy, servicios)
      setErrores(Object.fromEntries(Object.entries(ahora).filter(([k]) => k in errores)))
    }
  }

  function mostrarErrores(e: Errores) {
    const primero = Object.keys(e)[0]
    enfocar.current = primero ? idCampo(primero) : null
    setErrores(e)
  }

  function continuar() {
    if (!servicios) return
    const delPaso = erroresDelPaso(validar(f.borrador, f.idempotencyKey, hoy, servicios), f.paso)
    if (Object.keys(delPaso).length > 0) return mostrarErrores(delPaso)
    setErrores({})
    // Con la limpieza de siempre ya llena, de la casa se pasa directo a la fecha.
    if (f.paso === 1 && f.borrador.desdePreferencia && f.borrador.items.length > 0) f.irAPaso(3)
    else if (f.paso < 4) f.irAPaso((f.paso + 1) as Paso)
  }

  function atras() {
    setErrores({})
    setErrorEnvio(null)
    if (f.paso > 1) f.irAPaso((f.paso - 1) as Paso)
  }

  async function enviar() {
    if (!servicios || !cliente) return
    const todos = validar(f.borrador, f.idempotencyKey, hoy, servicios)
    const conError = primerPasoConError(todos)
    if (conError) {
      if (conError !== f.paso) f.irAPaso(conError)
      return mostrarErrores(erroresDelPaso(todos, conError))
    }
    setEnviando(true)
    setErrorEnvio(null)
    const actor = { tipo: 'cliente' as const, id: cliente.id, nombre: cliente.nombre }
    const r = await repositorio().crearSolicitud(aEntrada(f.borrador, f.idempotencyKey), actor)
    if (!r.ok) {
      setEnviando(false)
      setErrorEnvio(r.error.mensaje)
      if (r.error.codigo === 'DATOS_INVALIDOS') {
        const campos = mensajesDeError(
          Object.entries(r.error.campos).map(([k, message]) => ({ path: k.split('.'), message })),
        )
        const paso = primerPasoConError(campos)
        if (paso && paso !== f.paso) f.irAPaso(paso)
        if (paso) mostrarErrores(erroresDelPaso(campos, paso))
      }
      return
    }
  const b = f.borrador
  const s = r.valor
  // La serie va después: si falla, la visita ya quedó y no se sale de esta pantalla.
  if (b.frecuencia) {
    const rec = await repositorio().crearRecurrencia(
      {
        hogarId: s.hogarId,
        items: s.items,
        turno: s.turno,
        metodoPago: s.metodoPago,
        frecuencia: b.frecuencia,
        primeraFecha: s.fecha,
        primeraSolicitudId: s.id,
        modo: s.modo,
        personaPreferidaId: s.personaPreferidaId ?? null,
        notas: s.notas ?? '',
      },
      actor,
    )
    if (!rec.ok) {
      setEnviando(false)
      setErrorEnvio(rec.error.mensaje)
      return
    }
  }
  if (b.guardarComoSiempre) {
    await repositorio().guardarPreferenciaHogar(
      s.hogarId,
      { items: s.items, turno: s.turno, metodoPago: s.metodoPago, notas: s.notas ?? '' },
      actor,
    )
  }
  setEnviando(false)
  f.marcarEnviada()
  router.push(`/mi-hogar/servicios/${s.id}`)
}

  const ultimo = f.paso === 4

  if (!clienteId || !cliente) {
    return <Esqueleto />
  }

  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 pb-28 pt-6 font-ui md:grid-cols-[1fr_340px] md:pb-12 md:pt-10">
        <main>
          <BarraProgreso paso={f.paso} />
          <h1
            ref={titulo}
            tabIndex={-1}
            className="mt-8 font-head text-[28px] font-bold leading-tight outline-none md:text-[32px]"
          >
            {TITULOS_PASO[f.paso]}
          </h1>
          <p className="mt-2 text-[15px] text-mut">{AYUDA_PASO[f.paso]}</p>

          <form
            noValidate
            className="mt-8 space-y-8"
            onSubmit={(e) => {
              e.preventDefault()
              if (ultimo) void enviar()
              else continuar()
            }}
            id="form-solicitud"
          >
            {f.paso === 1 && (
              <PasoCasa
                borrador={f.borrador}
                errores={errores}
                hogares={hogares}
                clienteId={clienteId}
                clienteNombre={cliente.nombre}
                onElegir={(id) =>
                  actualizar((b) => conPreferencia({ ...b, hogarId: id }, preferenciaDe(id)))
                }
                onNueva={(h) => actualizar((b) => ({ ...b, hogarId: h.id }))}
              />
            )}
            {f.paso === 2 && (
              <PasoServicio
                borrador={f.borrador}
                errores={errores}
                servicios={servicios}
                onCambiar={(items) => actualizar((b) => ({ ...b, items }))}
                onPatio={(patio) => actualizar((b) => ({ ...b, patio }))}
              />
            )}
            {f.paso === 1 && f.borrador.desdePreferencia && f.borrador.items.length > 0 && (
              <p role="status" className="rounded-card bg-cielo px-4 py-3 text-[15px] font-medium text-anil-d">
                {DETALLES_TEXTO.deSiempre}
              </p>
            )}
            {f.paso === 3 && (
              <>
                <PasoCuando
                  borrador={f.borrador}
                  errores={errores}
                  hoy={hoy}
                  hogar={hogarSel}
                  actualizar={actualizar}
                />
                <DetallesVisita borrador={f.borrador} errores={errores} actualizar={actualizar} />
              </>
            )}
            {f.paso === 4 && (
              <>
                <ElegirModo
                  borrador={f.borrador}
                  errores={errores}
                  favoritas={perfilesFavoritas ?? []}
                  aliasCasa={hogarSel?.alias ?? null}
                  actualizar={actualizar}
                />
                <CotizacionEnVivo borrador={f.borrador} hogar={hogarSel} />
                <PasoRevisa borrador={f.borrador} errores={errores} actualizar={actualizar} />
              </>
            )}
          </form>
          <Alerta mensaje={errorEnvio} className="mt-4" />
          <div className="mt-8 flex gap-3 md:hidden">
            {f.paso > 1 && (
              <Boton variante="secundario" onClick={atras} disabled={enviando}>
                Atrás
              </Boton>
            )}
            <Boton
              type="submit"
              form="form-solicitud"
              disabled={enviando}
              className="min-h-12 flex-1"
            >
              {ultimo ? (enviando ? 'Enviando…' : 'Enviar solicitud') : 'Continuar'}
            </Boton>
          </div>
        </main>
        <TuSolicitud
          borrador={f.borrador}
          hogar={hogarSel}
          servicios={servicios}
          paso={f.paso}
          onIrPaso={(p) => f.irAPaso(p)}
          onQuitarExtra={(id) => actualizar((b) => ({ ...b, items: quitarExtra(b.items, id) }))}
        />
      </div>

      <BarraTuSolicitud
        borrador={f.borrador}
        hogar={hogarSel}
        servicios={servicios}
        paso={f.paso}
        onIrPaso={(p) => f.irAPaso(p)}
        onQuitarExtra={(id) => actualizar((b) => ({ ...b, items: quitarExtra(b.items, id) }))}
      />

      <div className="fixed inset-x-0 bottom-0 z-30 hidden border-t border-line bg-white px-4 py-3 md:block">
        <div className="mx-auto flex max-w-5xl gap-3">
          {f.paso > 1 && (
            <Boton variante="secundario" onClick={atras} disabled={enviando}>
              Atrás
            </Boton>
          )}
          <Boton
            type="submit"
            form="form-solicitud"
            disabled={enviando}
            className="min-h-12 max-w-sm"
          >
            {ultimo ? (enviando ? 'Enviando…' : 'Enviar solicitud') : 'Continuar'}
          </Boton>
        </div>
      </div>
    </>
  )
}
