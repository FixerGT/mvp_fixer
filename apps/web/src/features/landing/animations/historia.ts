import { MASCARA_BURBUJA, NOMBRES_PIEZAS, PIEZAS, TOTAL_ESTADOS, cambia, estadoDe, type Pieza } from './estados'
import type { cargarGsap } from './cargar-gsap'

type Gsap = Awaited<ReturnType<typeof cargarGsap>>

/** Duración de cada momento en el timeline: 1 de transición + 0.7 de pausa. */
const PASO = 1.7

function aGsap(pieza: Pieza, i: number): Record<string, number> {
  const e = estadoDe(pieza, i)
  return { x: e.x, y: e.y, rotation: e.rotation, scaleX: e.scale * e.scaleX, scaleY: e.scale, opacity: e.opacity }
}

/** Solo las propiedades que cambian del estado `i - 1` al `i`, para no pisar otras animaciones. */
function diferencia(pieza: Pieza, i: number): Record<string, number> {
  const antes = aGsap(pieza, i - 1)
  const ahora = aGsap(pieza, i)
  return Object.fromEntries(Object.entries(ahora).filter(([k, v]) => antes[k] !== v))
}

/** Momento (1 a 6) que corresponde a un tiempo del timeline. */
function momentoEn(tiempo: number): number {
  return Math.max(1, Math.min(TOTAL_ESTADOS - 1, Math.floor((tiempo - 0.5) / PASO) + 1))
}

/**
 * Arma la historia de Don Neto: un timeline que pasa por los 7 estados de `estados.ts`
 * y se controla con el scroll (ScrollTrigger con scrub). La escena queda fija con CSS sticky.
 */
export function crearHistoria(
  { gsap, ScrollTrigger }: Gsap,
  raiz: HTMLElement,
  avisos: { momento: (i: number) => void; progreso: (p: number) => void },
) {
  const svg = raiz.querySelector('[data-escena]')
  if (!svg) return () => {}
  const q = (p: Pieza) => Array.from(svg.querySelectorAll<SVGGElement>(`[data-pieza="${p}"]`))
  const mascara = svg.querySelector('[data-mascara]')

  const ctx = gsap.context(() => {
    // El fotograma estático lo pinta CSS; desde aquí manda GSAP.
    for (const p of NOMBRES_PIEZAS) {
      const els = q(p)
      els.forEach((el) => el.removeAttribute('style'))
      gsap.set(els, { ...aGsap(p, 0), transformOrigin: PIEZAS[p].origen })
    }
    if (mascara) gsap.set(mascara, { attr: { r: MASCARA_BURBUJA.radios[0] } })

    const tl = gsap.timeline({ defaults: { duration: 1, ease: 'power2.inOut' } })
    for (let i = 1; i < TOTAL_ESTADOS; i++) {
      const t = (i - 1) * PASO
      for (const p of NOMBRES_PIEZAS) {
        if (!cambia(p, i)) continue
        const def = PIEZAS[p] as { curva?: string; tiempos?: Partial<Record<number, [number, number]>> }
        const [retraso, duracion] = def.tiempos?.[i] ?? [0, 1]
        tl.to(q(p), { ...diferencia(p, i), duration: duracion, ease: def.curva ?? 'power2.inOut' }, t + retraso)
      }
      if (mascara && MASCARA_BURBUJA.radios[i] !== MASCARA_BURBUJA.radios[i - 1]) {
        tl.to(mascara, { attr: { r: MASCARA_BURBUJA.radios[i] }, ease: 'power3.inOut' }, t)
      }
    }

    // Coreografía extra: el café salpica, Don Neto camina y barre.
    tl.to(q('netoCabeza'), { rotation: 4, duration: 0.25, repeat: 3, yoyo: true, ease: 'sine.inOut' }, 3 * PASO)
    tl.to(q('neto'), { y: -6, duration: 0.17, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 3 * PASO)
    tl.to(q('neto'), { y: -5, duration: 0.17, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 4 * PASO)
    tl.to(q('netoBarrer'), { rotation: -8, duration: 0.2, repeat: 7, yoyo: true, ease: 'sine.inOut' }, 4 * PASO + 0.9)
    tl.to({}, { duration: 0.6 }, '>')

    ScrollTrigger.create({
      trigger: raiz,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
      animation: tl,
      onUpdate: (st) => {
        avisos.progreso(st.progress)
        avisos.momento(momentoEn(tl.duration() * st.progress))
      },
    })
  }, raiz)

  return () => ctx.revert()
}
