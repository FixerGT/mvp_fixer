'use client'

import type { AllowedButtons } from 'driver.js'
import { PASOS_RECORRIDO, type PasoRecorrido } from '../content/pasos'
import { elementoVisible, primerAnclaVisible } from '../model/dom'
import {
  ESPERA_ANCLA_MS,
  marcarRecorridoDePuerta,
  marcarRecorridoVisto,
  recorridoYaVisto,
  selectorParaViewport,
  type PuertaRecorrido,
} from '../model/recorrido'
import '../styles/recorrido.css'

export { marcarRecorridoVisto, recorridoYaVisto }

const BOTONES_RECORRIDO: AllowedButtons[] = ['close', 'previous', 'next']

function anchoViewport(): number {
  return typeof window !== 'undefined' ? window.innerWidth : 1024
}

function selectorActivo(paso: PasoRecorrido): string | undefined {
  const sel = selectorParaViewport(paso, anchoViewport())
  if (sel === null) return undefined
  return sel
}

function esperarAnclaVisible(selector: string | undefined, ms = ESPERA_ANCLA_MS): Promise<Element | null> {
  if (!selector) return Promise.resolve(null)
  const inmediato = primerAnclaVisible(selector)
  if (inmediato) return Promise.resolve(inmediato)

  return new Promise((resolve) => {
    const inicio = Date.now()
    const id = window.setInterval(() => {
      const el = primerAnclaVisible(selector)
      if (el) {
        window.clearInterval(id)
        resolve(el)
      } else if (Date.now() - inicio > ms) {
        window.clearInterval(id)
        resolve(null)
      }
    }, 80)
  })
}

const sinNavegar = () => {}

async function irSiHaceFalta(
  paso: PasoRecorrido,
  rutaActual: string,
  navegar: ((ruta: string) => void) | undefined,
): Promise<string> {
  if (!paso.ruta || paso.ruta === rutaActual) return rutaActual
  if (paso.requiereSesionCliente) return rutaActual
  const nav = navegar ?? sinNavegar
  nav(paso.ruta)
  const sel = selectorActivo(paso)
  await esperarAnclaVisible(sel)
  await new Promise<void>((r) => requestAnimationFrame(() => r()))
  return paso.ruta
}

/** Para los pasos de detalle: abre el primer registro si no hay ninguno abierto. */
async function abrirPrimeroSiHaceFalta(paso: PasoRecorrido) {
  if (!paso.abrirPrimero) return
  if (paso.abiertoSi && document.querySelector(paso.abiertoSi)) return
  const primero = await esperarAnclaVisible(paso.abrirPrimero)
  if (primero instanceof HTMLElement) {
    primero.click()
    if (paso.abiertoSi) await esperarAnclaVisible(paso.abiertoSi)
  }
}

function clasePopover(paso: PasoRecorrido): string {
  const base = 'fixer-recorrido'
  return paso.acento === 'sol' ? `${base} fixer-recorrido--sol` : base
}

function pasoADriver(paso: PasoRecorrido) {
  const sel = selectorActivo(paso)
  return {
    element: paso.sinAncla ? undefined : sel,
    popover: {
      title: paso.titulo,
      description: paso.descripcion,
      side: 'bottom' as const,
      align: 'start' as const,
      popoverClass: clasePopover(paso),
      showButtons: BOTONES_RECORRIDO,
      closeBtnLabel: 'Saltar recorrido',
      nextBtnText: 'Siguiente',
      prevBtnText: 'Anterior',
    },
  }
}

/** Un diálogo de Fixer abierto (no el del recorrido). */
function hayDialogoAbierto(): boolean {
  for (const el of document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]')) {
    // Los diálogos cerrados con `hidden` (p. ej. la hoja «Más» del menú móvil) no cuentan.
    if (!el.closest('.driver-popover') && el.getClientRects().length > 0) return true
  }
  return false
}

function iniciarDriver(
  pasos: PasoRecorrido[],
  navegar: ((ruta: string) => void) | undefined,
  alVer: () => void,
) {
  let ruta = typeof window !== 'undefined' ? window.location.pathname : '/panel'

  void import('driver.js').then(({ driver }) => {
    // Nunca encima de un diálogo: si hay uno abierto, el recorrido no arranca.
    if (hayDialogoAbierto()) return
    // Si se abre un diálogo durante el recorrido (p. ej. el buscador con ⌘K), el recorrido se cierra.
    const vigia = new MutationObserver(() => {
      if (hayDialogoAbierto()) d.destroy()
    })
    const d = driver({
      showProgress: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Siguiente',
      prevBtnText: 'Anterior',
      doneBtnText: 'Listo',
      closeBtnLabel: 'Saltar recorrido',
      showButtons: BOTONES_RECORRIDO,
      waitForElement: ESPERA_ANCLA_MS,
      // Los pasos viven en rutas distintas: el salto lo hace `avanzar`. Con `true`, driver.js
      // daría el recorrido por terminado si el siguiente ancla aún no está en esta página.
      skipMissingElement: false,
      smoothScroll: true,
      stagePadding: 8,
      stageRadius: 12,
      popoverClass: 'fixer-recorrido',
      allowClose: true,
      overlayClickBehavior: 'none',
      steps: pasos.map(pasoADriver),
      onCloseClick: () => {
        alVer()
        d.destroy()
      },
      onDestroyed: () => {
        vigia.disconnect()
        alVer()
      },
      onNextClick: (_el, _step, opts) => {
        void avanzar((opts.index ?? 0) + 1, 1)
      },
      onPrevClick: (_el, _step, opts) => {
        void avanzar((opts.index ?? 0) - 1, -1)
      },
      onDoneClick: () => {
        alVer()
        d.destroy()
      },
    })

    vigia.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open', 'aria-modal', 'hidden'],
    })

    async function avanzar(desde: number, dir: 1 | -1) {
      for (let i = desde; i >= 0 && i < pasos.length; i += dir) {
        const paso = pasos[i]
        if (!paso) break
        const sel = selectorParaViewport(paso, anchoViewport())
        if (sel === null) continue

        if (paso.ruta && paso.ruta !== ruta) {
          ruta = await irSiHaceFalta(paso, ruta, navegar)
        }

        if (paso.sinAncla) {
          d.moveTo(i)
          return
        }
        await abrirPrimeroSiHaceFalta(paso)

        const el = await esperarAnclaVisible(selectorActivo(paso))
        if (el && elementoVisible(el)) {
          d.moveTo(i)
          return
        }
      }
      if (dir === 1) {
        alVer()
        d.destroy()
      }
    }

    void (async () => {
      for (let i = 0; i < pasos.length; i++) {
        const paso = pasos[i]!
        const sel = selectorParaViewport(paso, anchoViewport())
        if (sel === null) continue
        if (paso.ruta && paso.ruta !== ruta) {
          ruta = await irSiHaceFalta(paso, ruta, navegar)
        }
        if (paso.sinAncla) {
          d.drive(i)
          return
        }
        await abrirPrimeroSiHaceFalta(paso)
        const el = await esperarAnclaVisible(selectorActivo(paso))
        if (el && elementoVisible(el)) {
          d.drive(i)
          return
        }
      }
      alVer()
      d.destroy()
    })()
  })
}

export interface OpcionesRecorrido {
  /** Si viene, se recuerda solo esa puerta. Si no, es la guía larga del panel. */
  puerta?: PuertaRecorrido
  pasos?: readonly PasoRecorrido[]
}

export async function ejecutarRecorrido(navegar?: (ruta: string) => void, opciones?: OpcionesRecorrido) {
  const fuente = opciones?.pasos ?? PASOS_RECORRIDO
  const pasos = fuente.filter((p) => selectorParaViewport(p, anchoViewport()) !== null)
  const alVer = () => {
    if (opciones?.puerta) marcarRecorridoDePuerta(opciones.puerta)
    else marcarRecorridoVisto()
  }
  if (pasos.length === 0) {
    alVer()
    return
  }
  iniciarDriver([...pasos], navegar, alVer)
}

export function lanzarRecorrido(navegar?: (ruta: string) => void, opciones?: OpcionesRecorrido) {
  void ejecutarRecorrido(navegar, opciones)
}
