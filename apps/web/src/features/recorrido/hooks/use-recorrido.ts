'use client'

import type { AllowedButtons } from 'driver.js'
import { useCallback, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { cambiarSesionHacia, type SesionFixer } from '@/features/acceso/hooks/use-sesion'
import { guardarClienteDemo } from '@/features/hogar/hooks/use-cliente-demo'
import { PASOS_RECORRIDO, type PasoRecorrido } from '../content/pasos'
import { elementoVisible, primerAnclaVisible } from '../model/dom'
import {
  ESPERA_ANCLA_MS,
  ID_CLIENTE_DEMO_RECORRIDO,
  marcarRecorridoVisto,
  puedeAutoArrancarRecorrido,
  recorridoYaVisto,
  selectorParaViewport,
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

const CLAVE_SESION_PREVIA = 'fixer-recorrido-sesion-previa'

function leerSesionActual(): SesionFixer | null {
  try {
    const crudo = window.localStorage.getItem('fixer-sesion')
    return crudo ? (JSON.parse(crudo) as SesionFixer) : null
  } catch {
    return null
  }
}

const sinNavegar = () => {}

/** Mi hogar necesita sesión de cliente: guardamos la del equipo para devolverla al salir de Mi hogar. */
function irComoClienteDemo(ruta: string, navegar: (ruta: string) => void) {
  const actual = leerSesionActual()
  try {
    if (actual?.tipo === 'equipo' && !window.sessionStorage.getItem(CLAVE_SESION_PREVIA)) {
      window.sessionStorage.setItem(CLAVE_SESION_PREVIA, JSON.stringify(actual))
    }
  } catch {
    /* sin almacenamiento */
  }
  guardarClienteDemo(ID_CLIENTE_DEMO_RECORRIDO)
  cambiarSesionHacia({ tipo: 'cliente', id: ID_CLIENTE_DEMO_RECORRIDO }, ruta, navegar)
}

/** Devuelve la sesión del equipo (y navega a `ruta`) si el recorrido la cambió. true si lo hizo. */
function volverComoEquipo(ruta: string, navegar: (ruta: string) => void): boolean {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE_SESION_PREVIA)
    if (!crudo) return false
    window.sessionStorage.removeItem(CLAVE_SESION_PREVIA)
    cambiarSesionHacia(JSON.parse(crudo) as SesionFixer, ruta, navegar)
    return true
  } catch {
    return false
  }
}

async function irSiHaceFalta(
  paso: PasoRecorrido,
  rutaActual: string,
  navegar: ((ruta: string) => void) | undefined,
): Promise<string> {
  if (!paso.ruta || paso.ruta === rutaActual) return rutaActual
  const nav = navegar ?? sinNavegar
  if (paso.requiereSesionCliente) irComoClienteDemo(paso.ruta, nav)
  else if (!(paso.ruta.startsWith('/panel') && volverComoEquipo(paso.ruta, nav))) nav(paso.ruta)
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
      closeBtnLabel: 'Saltar',
      nextBtnText: 'Siguiente',
      prevBtnText: 'Anterior',
    },
  }
}

function iniciarDriver(pasos: PasoRecorrido[], navegar?: (ruta: string) => void) {
  let ruta = typeof window !== 'undefined' ? window.location.pathname : '/panel'

  void import('driver.js').then(({ driver }) => {
    const d = driver({
      showProgress: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Siguiente',
      prevBtnText: 'Anterior',
      doneBtnText: 'Listo',
      closeBtnLabel: 'Saltar',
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
        marcarRecorridoVisto()
        d.destroy()
      },
      onDestroyed: () => {
        marcarRecorridoVisto()
        volverComoEquipo('/panel/resumen', navegar ?? sinNavegar)
      },
      onNextClick: (_el, _step, opts) => {
        void avanzar((opts.index ?? 0) + 1, 1)
      },
      onPrevClick: (_el, _step, opts) => {
        void avanzar((opts.index ?? 0) - 1, -1)
      },
      onDoneClick: () => {
        marcarRecorridoVisto()
        d.destroy()
      },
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
        marcarRecorridoVisto()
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
      marcarRecorridoVisto()
      d.destroy()
    })()
  })
}

export async function ejecutarRecorrido(navegar?: (ruta: string) => void) {
  const pasos = PASOS_RECORRIDO.filter((p) => selectorParaViewport(p, anchoViewport()) !== null)
  if (pasos.length === 0) {
    marcarRecorridoVisto()
    return
  }
  iniciarDriver(pasos, navegar)
}

export function lanzarRecorrido(navegar?: (ruta: string) => void) {
  void ejecutarRecorrido(navegar)
}

/** Primera visita: recorrido completo solo en /panel o /panel/resumen. */
export function useRecorridoInicial(habilitado: boolean) {
  const router = useRouter()
  const pathname = usePathname()

  const iniciar = useCallback(() => {
    if (!habilitado || !puedeAutoArrancarRecorrido(pathname, recorridoYaVisto())) return
    requestAnimationFrame(() => {
      void ejecutarRecorrido((r) => router.push(r))
    })
  }, [habilitado, pathname, router])

  useEffect(() => {
    iniciar()
  }, [iniciar])
}