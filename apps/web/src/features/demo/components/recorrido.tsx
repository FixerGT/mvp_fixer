'use client'

import '../demo.css'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { cerrarSesion, guardarSesion } from '@/features/acceso/hooks/use-sesion'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { modoPrueba } from '@/shared/lib/rutas'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { Logo } from '@/shared/ui/logo'
import { TEXTOS_DEMO } from '../content/textos'
import { depsDemo } from '../hooks/use-abrir-como'
import { useEscritorio } from '../hooks/use-medidas'
import { olvidarEscena, recordarEscena, useRecorrido } from '../hooks/use-recorrido'
import { sesionesDemo } from '../hooks/sesiones-demo'
import { atajosDisponibles, ejecutarAtajo, sesionDe } from '../model/atajos'
import { estadoRecorrido } from '../model/contexto'
import { GUION, resolverDestino, vistaDe } from '../model/guion'
import { PERSONAS_DEMO } from '../model/personas'
import {
  LECTURA_MS,
  actuaSolo,
  callarGuia,
  lineaDeToma,
  pasoDeToma,
  type PasoToma,
} from '../model/toma'
import { Controlador, ListaEscenas, type AvisoEscena } from './controlador'
import { EntrarComo } from './entrar-como'
import { EscenarioToma, type AccionToma } from './escenario-toma'
import { IconoPreguntas, IconoRecargar } from './iconos'
import { MarcoPantalla } from './marco-pantalla'
import { PanelPreguntas } from './panel-preguntas'
import { TodasLasPantallas } from './todas-las-pantallas'

const claseBotonBarra = 'min-h-11! px-4! text-[15px]'

/**
 * `/demo`: el servicio de punta a punta. En modo de prueba entra con las cuentas de prueba
 * («Entrar como…» y una pantalla por escena); sin modo de prueba solo muestra el aviso,
 * el guion y la lista de pantallas.
 */
export function RecorridoDemo({ cuentasDeGrabacion = false }: { cuentasDeGrabacion?: boolean }) {
  // Los datos de prueba viven en el navegador: se arma después de hidratar.
  const enCliente = useEnCliente()
  if (!enCliente) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg font-ui">
        <p role="status" className="text-mut">
          {TEXTOS_DEMO.cargando}
        </p>
      </div>
    )
  }
  return <Pagina conCuentas={cuentasDeGrabacion || modoPrueba()} />
}

function Pagina({ conCuentas }: { conCuentas: boolean }) {
  const t = TEXTOS_DEMO
  const [verPreguntas, setVerPreguntas] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [reinicios, setReinicios] = useState(0)
  const [enToma, setEnToma] = useState(false)
  const contexto = useConsulta(`demo:contexto:${reinicios}`, estadoRecorrido)

  function prepararVideo() {
    callarGuia()
    recordarEscena(0)
    setEnToma(true)
  }

  function empezarDeNuevo() {
    repositorio().reiniciar()
    sesionesDemo.borrar()
    olvidarEscena()
    cerrarSesion()
    setConfirmar(false)
    setReinicios((n) => n + 1)
  }

  if (enToma && conCuentas) {
    return (
      <div className="min-h-dvh bg-bg font-ui text-ink">
        <Recorrido
          toma
          reinicio={false}
          cuentas={conCuentas}
          onSalir={() => setEnToma(false)}
        />
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-bg font-ui text-ink">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-white px-4 lg:px-6">
        <Link
          href="/"
          aria-label={t.irAlInicio}
          className="inline-flex shrink-0 items-center text-[17px]"
        >
          <Logo conNombre={false} titulo="Fixer" />
        </Link>
        <h1 className="min-w-0 truncate font-head text-[19px] font-bold lg:text-[22px]">
          {t.titulo}
        </h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {conCuentas && (
            <Boton variante="secundario" onClick={prepararVideo} className={claseBotonBarra}>
              <span className="sm:hidden">{t.video.prepararCorto}</span>
              <span className="max-sm:hidden">{t.video.preparar}</span>
            </Boton>
          )}
          <Boton
            variante="secundario"
            onClick={() => setVerPreguntas(true)}
            className={claseBotonBarra}
          >
            <IconoPreguntas />
            <span className="sm:hidden">{t.preguntas.abrirCorto}</span>
            <span className="max-sm:hidden">{t.preguntas.abrir}</span>
          </Boton>
          {conCuentas && (
            <Boton
              variante="fantasma"
              onClick={() => setConfirmar(true)}
              aria-label={t.reinicio.abrir}
              className={`${claseBotonBarra} max-md:w-11 max-md:px-0!`}
            >
              <IconoRecargar />
              <span aria-hidden className="max-md:hidden">
                {t.reinicio.abrir}
              </span>
            </Boton>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-[1680px] space-y-10 px-4 py-6 lg:px-6">
        {conCuentas ? (
          <EntrarComo personas={atajosDisponibles(conCuentas)} cuentas={conCuentas} />
        ) : (
          <section
            role="note"
            aria-labelledby="demo-sin-prueba"
            className="rounded-card border border-sol/60 bg-sol-l p-4"
          >
            <h2 id="demo-sin-prueba" className="font-head text-[20px] font-bold text-ink">
              {t.sinModoPrueba.titulo}
            </h2>
            <p className="mt-1 max-w-[70ch] text-[15px] text-ink">{t.sinModoPrueba.texto}</p>
          </section>
        )}

        {conCuentas ? <Recorrido key={reinicios} reinicio={reinicios > 0} cuentas={conCuentas} /> : <GuionSoloTexto />}

        <TodasLasPantallas contexto={contexto ?? null} conCuentas={conCuentas} />
      </main>

      <PanelPreguntas abierto={verPreguntas} alCerrar={() => setVerPreguntas(false)} />

      <Dialogo
        abierto={confirmar}
        alCerrar={() => setConfirmar(false)}
        titulo={t.reinicio.titulo}
        descripcion={t.reinicio.descripcion}
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Boton
            variante="fantasma"
            onClick={() => setConfirmar(false)}
            className={claseBotonBarra}
          >
            {t.reinicio.cancelar}
          </Boton>
          <Boton variante="peligro" onClick={empezarDeNuevo} className={claseBotonBarra}>
            {t.reinicio.confirmar}
          </Boton>
        </div>
      </Dialogo>
    </div>
  )
}

/** Sin modo de prueba: el guion como lista, sin pantallas ni atajos. */
function GuionSoloTexto() {
  const t = TEXTOS_DEMO.recorrido
  return (
    <section aria-labelledby="demo-guion" className="space-y-3">
      <h2 id="demo-guion" className="font-head text-[22px] font-bold text-ink">
        {t.titulo}
      </h2>
      <ol className="grid gap-2 md:grid-cols-2">
        {GUION.map((e, i) => (
          <li key={e.id} className="rounded-card border border-line bg-white p-4">
            <h3 className="font-ui text-[16px] font-semibold">
              {i + 1}. {e.titulo}
            </h3>
            <p className="mt-1 text-[14.5px] leading-snug text-mut">{e.nota}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

interface Pantalla {
  clave: string
  url: string
}

/** Una escena a la vez: el guion a un lado y la pantalla real de quien la vive al otro. */
function Recorrido({
  reinicio,
  cuentas,
  toma = false,
  onSalir,
}: {
  reinicio: boolean
  cuentas: boolean
  toma?: boolean
  onSalir?: () => void
}) {
  const t = TEXTOS_DEMO.recorrido
  const escritorio = useEscritorio()
  const [recargas, setRecargas] = useState(0)
  const [pantalla, setPantalla] = useState<Pantalla | null>(null)
  const [aviso, setAviso] = useState<(AvisoEscena & { indice: number }) | null>(
    reinicio ? { indice: 0, ok: true, mensaje: TEXTOS_DEMO.reinicio.hecho } : null,
  )
  const [haciendo, setHaciendo] = useState(false)
  const [pausada, setPausada] = useState(false)
  const [fallo, setFallo] = useState<{ indice: number; mensaje: string } | null>(null)
  const [hechoEn, setHechoEn] = useState<number | null>(null)
  const [leida, setLeida] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  const movimiento = useMovimiento()
  const reducido = movimiento === 'no'
  // En la toma las flechas no saltan escenas mientras corre sola.
  const { indice, escena, total, esPrimero, esUltimo, ir, avanzar, retroceder } = useRecorrido(
    !toma || pausada || reducido,
  )
  const persona = PERSONAS_DEMO[escena.quien]
  const hacerRef = useRef<() => void>(() => {})
  const visto = useRef({ indice: -1, intento: -1, marca: null as string | null })

  // Cada escena entra con la cuenta de quien la vive y abre su pantalla.
  useEffect(() => {
    let vigente = true
    async function preparar() {
      const deps = depsDemo(cuentas)
      const estado = await estadoRecorrido(deps.repo)
      // Si ya se salió del recorrido (p. ej. con «Entrar como…»), no se toca la sesión.
      if (!vigente) return
      let url: string
      if (escena.sinCuenta && !estado.gabrielaConCuenta) {
        cerrarSesion()
        url = escena.sinCuenta
      } else {
        const r = await sesionDe(escena.quien, deps)
        if (!vigente) return
        if (!r.ok) {
          setAviso({ indice, ok: false, mensaje: r.mensaje })
          if (toma) setFallo({ indice, mensaje: r.mensaje })
          return
        }
        guardarSesion(r.sesion)
        url = resolverDestino(escena.destino, estado)
      }
      if (vigente) setPantalla({ clave: `${indice}:${recargas}:${url}`, url })
    }
    preparar().catch(() => {
      if (!vigente) return
      const mensaje = TEXTOS_DEMO.falloAtajo
      setAviso({ indice, ok: false, mensaje })
      if (toma) setFallo({ indice, mensaje })
    })
    return () => {
      vigente = false
    }
  }, [cuentas, escena, indice, recargas, toma])

  async function hacerPorMi() {
    if (!escena.atajo || haciendo) return
    const en = indice
    setHaciendo(true)
    try {
      const r = await ejecutarAtajo(escena.atajo, depsDemo(cuentas))
      setAviso({ indice: en, ...r })
      if (r.ok) {
        setHechoEn(en)
        setRecargas((n) => n + 1)
      } else if (toma) {
        setFallo({ indice: en, mensaje: r.mensaje })
      }
    } catch {
      const mensaje = TEXTOS_DEMO.falloAtajo
      setAviso({ indice: en, ok: false, mensaje })
      if (toma) setFallo({ indice: en, mensaje })
    } finally {
      setHaciendo(false)
    }
  }

  useEffect(() => {
    hacerRef.current = hacerPorMi
  })

  const generacion = `${indice}:${recargas}`
  const lista = pantalla?.clave.startsWith(`${generacion}:`) ?? false
  const url = pantalla?.clave.startsWith(`${indice}:`) ? pantalla.url : null
  const falloAqui = fallo?.indice === indice ? fallo.mensaje : null
  const paso = pasoDeToma({
    lista,
    tieneAtajo: Boolean(escena.atajo),
    atajoHecho: hechoEn === indice,
    haciendo,
    fallo: Boolean(falloAqui),
    lecturaLista: leida === generacion,
    haySiguiente: !esUltimo,
    pausada,
  })

  useEffect(() => {
    if (!toma || movimiento === 'pendiente') return
    if (visto.current.indice !== indice || visto.current.intento !== intento) {
      visto.current = { indice, intento, marca: null }
    }
    if (!actuaSolo(paso, reducido)) return
    if (visto.current.marca === paso) return
    const marca = paso
    let vigente = true
    // El siguiente tick deja que un remontaje de desarrollo cancele el disparo doble.
    const id = window.setTimeout(() => {
      if (!vigente || visto.current.marca === marca) return
      visto.current.marca = marca
      if (marca === 'hacer') void hacerRef.current()
      else avanzar()
    }, 0)
    return () => {
      vigente = false
      window.clearTimeout(id)
    }
  }, [toma, movimiento, paso, reducido, indice, intento, avanzar])

  useEffect(() => {
    if (!toma || movimiento !== 'si' || paso !== 'leer') return
    const marca = generacion
    const id = window.setTimeout(() => setLeida(marca), LECTURA_MS)
    return () => window.clearTimeout(id)
  }, [toma, movimiento, paso, generacion])

  function reanudar() {
    const sinPantalla = !pantalla?.clave.startsWith(`${indice}:${recargas}:`)
    setPausada(false)
    setFallo(null)
    setIntento((n) => n + 1)
    if (sinPantalla) setRecargas((n) => n + 1)
  }

  if (toma && onSalir) {
    return (
      <EscenarioToma
        linea={lineaDeToma(persona.corto, escena.titulo)}
        escena={t.escena(indice + 1, total)}
        fallo={falloAqui}
        termino={paso === 'fin'}
        alVolver={onSalir}
        accion={accionDeLaToma({
          paso,
          reducido,
          movimientoListo: movimiento !== 'pendiente',
          fallo: Boolean(falloAqui),
          pausada,
          haciendo,
          haySiguiente: !esUltimo,
          alPausar: () => setPausada(true),
          alSeguir: reanudar,
          alHacer: () => void hacerPorMi(),
          alAvanzar: avanzar,
        })}
      >
        <MarcoPantalla
          limpio
          vista={vistaDe(escena.quien)}
          url={url}
          clave={pantalla?.clave ?? ''}
          nombre={persona.corto}
          escritorio={escritorio}
          alRecargar={() => setRecargas((n) => n + 1)}
        />
      </EscenarioToma>
    )
  }

  return (
    <section aria-labelledby="demo-recorrido" className="space-y-3">
      <h2 id="demo-recorrido" className="font-head text-[22px] font-bold text-ink">
        {t.titulo}
      </h2>
      <div className="grid gap-4 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-6">
        <Controlador
          indice={indice}
          escena={escena}
          esPrimero={esPrimero}
          esUltimo={esUltimo}
          ir={ir}
          avanzar={avanzar}
          retroceder={retroceder}
          alHacer={escena.atajo ? hacerPorMi : undefined}
          haciendo={haciendo}
          aviso={aviso?.indice === indice ? aviso : null}
          url={url}
        />
        <div className="flex h-[80dvh] min-h-[520px] flex-col lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-6rem)] lg:max-h-[900px]">
          <MarcoPantalla
            vista={vistaDe(escena.quien)}
            url={url}
            clave={pantalla?.clave ?? ''}
            nombre={persona.corto}
            escritorio={escritorio}
            alRecargar={() => setRecargas((n) => n + 1)}
          />
        </div>
        <ListaEscenas indice={indice} ir={ir} />
      </div>
    </section>
  )
}

function useMovimiento(): 'pendiente' | 'si' | 'no' {
  const [movimiento, setMovimiento] = useState<'pendiente' | 'si' | 'no'>('pendiente')
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const leer = () => setMovimiento(mq.matches ? 'no' : 'si')
    leer()
    mq.addEventListener('change', leer)
    return () => mq.removeEventListener('change', leer)
  }, [])
  return movimiento
}

/** Un solo botón principal: Pausa mientras corre, el paso a mano si hay menos movimiento. */
function accionDeLaToma(o: {
  paso: PasoToma
  reducido: boolean
  movimientoListo: boolean
  fallo: boolean
  pausada: boolean
  haciendo: boolean
  haySiguiente: boolean
  alPausar: () => void
  alSeguir: () => void
  alHacer: () => void
  alAvanzar: () => void
}): AccionToma | null {
  const v = TEXTOS_DEMO.video
  const r = TEXTOS_DEMO.recorrido
  if (!o.movimientoListo) return { etiqueta: v.pausa, alClick: () => {}, deshabilitada: true }
  if (o.fallo) return { etiqueta: v.otraVez, alClick: o.alSeguir }
  if (o.pausada) return { etiqueta: v.seguir, alClick: o.alSeguir }
  if (o.paso === 'fin') return null
  if (!o.reducido) return { etiqueta: v.pausa, alClick: o.alPausar }
  if (o.paso === 'hacer') {
    return {
      etiqueta: o.haciendo ? r.haciendo : r.hacerlo,
      alClick: o.alHacer,
      ocupada: o.haciendo,
      deshabilitada: o.haciendo,
    }
  }
  if (o.paso === 'esperar' || !o.haySiguiente) {
    if (!o.haySiguiente && o.paso !== 'esperar') return null
    return { etiqueta: r.siguiente, alClick: () => {}, deshabilitada: true }
  }
  return { etiqueta: r.siguiente, alClick: o.alAvanzar }
}
