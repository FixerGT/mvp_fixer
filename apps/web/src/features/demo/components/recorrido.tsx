'use client'

import '../demo.css'
import { hoyEnGuatemala } from '@fixer/domain'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { BotonPanel, Dialogo, PieAcciones } from '@/features/panel-shell/components/ui'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { personalDemo, sesionCliente } from '@/shared/lib/sesion'
import { AvisoDemo } from '@/shared/ui/aviso-demo'
import { Logo } from '@/shared/ui/logo'
import { TEXTOS_DEMO } from '../content/textos'
import { useEscritorio } from '../hooks/use-medidas'
import { useRecorrido } from '../hooks/use-recorrido'
import { ejecutarAtajo } from '../model/atajos'
import { contextoGuion, datosDeOtroDia } from '../model/contexto'
import { MARCOS, resolverDestino, type Marco } from '../model/guion'
import { Controlador, type AvisoPaso } from './controlador'
import { IconoDecisiones, IconoRecargar } from './iconos'
import { MarcoPantalla } from './marco-pantalla'
import { PanelDecisiones } from './panel-decisiones'

/** Recorrido guiado: el mismo servicio visto por el cliente, el equipo y el personal. */
export function RecorridoDemo() {
  // La demo vive en el almacenamiento del navegador: se arma después de hidratar.
  const enCliente = useEnCliente()
  return enCliente ? <Recorrido /> : <CargandoRecorrido />
}

function CargandoRecorrido() {
  return (
    <div className="grid h-dvh place-items-center bg-bg font-ui">
      <p role="status" className="text-mut">
        {TEXTOS_DEMO.cargando}
      </p>
    </div>
  )
}

const SIN_RECARGAS: Record<Marco, number> = { cliente: 0, equipo: 0, personal: 0 }

function Recorrido() {
  const t = TEXTOS_DEMO
  const { indice, paso, esPrimero, esUltimo, ir, avanzar, retroceder } = useRecorrido()
  const escritorio = useEscritorio()
  const solicitudes = useConsulta('demo:solicitudes', (r) => r.listarSolicitudes())
  const contexto = useMemo(() => (solicitudes ? contextoGuion(solicitudes) : null), [solicitudes])

  const [recargas, setRecargas] = useState(SIN_RECARGAS)
  const [elegido, setElegido] = useState<{ indice: number; marco: Marco } | null>(null)
  const [aviso, setAviso] = useState<(AvisoPaso & { indice: number }) | null>(null)
  const [haciendo, setHaciendo] = useState(false)
  const [verDecisiones, setVerDecisiones] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [otroDiaVisto, setOtroDiaVisto] = useState(false)

  // En móvil la pestaña sigue al paso, salvo que la persona elija otra en este paso.
  const visible: Marco = elegido?.indice === indice ? elegido.marco : paso.resaltado
  const otroDia = !otroDiaVisto && !!solicitudes && datosDeOtroDia(solicitudes, hoyEnGuatemala())

  function recargar(m: Marco) {
    setRecargas((r) => ({ ...r, [m]: r[m] + 1 }))
  }

  async function hacerPorMi() {
    if (!paso.atajo || haciendo) return
    const en = indice
    setHaciendo(true)
    try {
      const r = await ejecutarAtajo(paso.atajo, {
        repo: repositorio(),
        sesion: sesionCliente,
        personal: personalDemo,
      })
      setAviso({ indice: en, ...r })
    } catch {
      setAviso({ indice: en, ok: false, mensaje: t.falloAtajo })
    } finally {
      setHaciendo(false)
    }
  }

  function empezarDeNuevo() {
    repositorio().reiniciar()
    sesionCliente.borrar()
    personalDemo.borrar()
    setRecargas((r) => ({ cliente: r.cliente + 1, equipo: r.equipo + 1, personal: r.personal + 1 }))
    setElegido(null)
    setOtroDiaVisto(true)
    setConfirmar(false)
    ir(0)
    setAviso({ indice: 0, ok: true, mensaje: t.reinicio.hecho })
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg font-ui text-ink">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white px-4 lg:px-6">
        <Link
          href="/"
          aria-label={t.irAlInicio}
          className="inline-flex shrink-0 items-center text-[17px]"
        >
          <Logo conNombre={false} titulo="Fixer" />
        </Link>
        <h1 className="min-w-0 truncate font-head text-[18px] lg:text-[21px]">{t.titulo}</h1>
        <div className="hidden shrink-0 md:block">
          <AvisoDemo />
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <BotonPanel variante="secundario" onClick={() => setVerDecisiones(true)}>
            <IconoDecisiones />
            <span className="sm:hidden">{t.decisiones.abrirCorto}</span>
            <span className="max-sm:hidden">{t.decisiones.abrir}</span>
          </BotonPanel>
          <BotonPanel
            variante="fantasma"
            onClick={() => setConfirmar(true)}
            className="max-md:w-9 max-md:px-0!"
          >
            <IconoRecargar />
            <span className="max-md:sr-only">{t.reinicio.abrir}</span>
          </BotonPanel>
        </div>
      </header>

      {otroDia && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-sol/50 bg-sol-l px-4 py-2.5 text-[14px] text-sol-d lg:px-6">
          <p className="font-semibold">{t.otroDia.mensaje}</p>
          <div className="flex gap-2 sm:ml-auto">
            <BotonPanel variante="secundario" onClick={() => setConfirmar(true)}>
              {t.otroDia.accion}
            </BotonPanel>
            <BotonPanel
              variante="fantasma"
              onClick={() => setOtroDiaVisto(true)}
              className="text-sol-d!"
            >
              {t.otroDia.descartar}
            </BotonPanel>
          </div>
        </div>
      )}

      <div
        role="group"
        aria-label={t.verPantalla}
        className="flex shrink-0 gap-1 border-b border-line bg-white px-3 py-2 lg:hidden"
      >
        {MARCOS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={visible === m}
            onClick={() => setElegido({ indice, marco: m })}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-mut transition-colors hover:bg-anil-l aria-pressed:bg-anil aria-pressed:text-white"
          >
            {t.marcos[m].corto}
            {m === paso.resaltado && (
              <>
                <span aria-hidden className="size-2 rounded-full bg-sol" />
                <span className="sr-only">({t.aquiPasa})</span>
              </>
            )}
          </button>
        ))}
      </div>

      <main className="flex min-h-0 flex-1 flex-col p-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)_minmax(0,1fr)] lg:gap-6 lg:px-6 lg:py-4">
        {MARCOS.map((m) => (
          <MarcoPantalla
            key={m}
            marco={m}
            url={contexto ? resolverDestino(paso.destinos[m], contexto) : null}
            resaltado={paso.resaltado === m}
            visibleEnMovil={visible === m}
            escritorio={escritorio}
            recarga={recargas[m]}
            alRecargar={() => recargar(m)}
          />
        ))}
      </main>

      <Controlador
        indice={indice}
        paso={paso}
        esPrimero={esPrimero}
        esUltimo={esUltimo}
        ir={ir}
        avanzar={avanzar}
        retroceder={retroceder}
        alHacer={paso.atajo ? hacerPorMi : undefined}
        haciendo={haciendo}
        aviso={aviso?.indice === indice ? aviso : null}
      />

      <PanelDecisiones abierto={verDecisiones} alCerrar={() => setVerDecisiones(false)} />

      <Dialogo
        abierto={confirmar}
        alCerrar={() => setConfirmar(false)}
        titulo={t.reinicio.titulo}
        descripcion={t.reinicio.descripcion}
      >
        <PieAcciones>
          <BotonPanel onClick={() => setConfirmar(false)}>{t.reinicio.cancelar}</BotonPanel>
          <BotonPanel variante="peligro" onClick={empezarDeNuevo}>
            {t.reinicio.confirmar}
          </BotonPanel>
        </PieAcciones>
      </Dialogo>
    </div>
  )
}
