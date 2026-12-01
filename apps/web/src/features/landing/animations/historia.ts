import { MASCARA_BURBUJA, NOMBRES_PIEZAS, PIEZAS, TOTAL_ESTADOS, cambia, estadoDe, type Pieza } from './estados'
import type { cargarGsap } from './cargar-gsap'

type Gsap = Awaited<ReturnType<typeof cargarGsap>>

/**
 * Duración de cada momento en el timeline: 1 de transición + 0.45 de pausa.
 * Antes la pausa era de 0.7: la historia se sentía lenta al bajar.
 */
const PASO = 1.45

/** Suavizado del scrub (s): la escena alcanza al scroll sin quedarse atrás ni dar tirones. */
const SUAVIZADO = 0.35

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
 *
 * Rendimiento: solo se animan transformaciones y opacidad (también la máscara de la burbuja);
 * a React solo se le avisa cuando cambia el momento, no en cada cuadro.
 */
export function crearHistoria(
  { gsap, ScrollTrigger }: Gsap,
  raiz: HTMLElement,
  avisos: { momento: (i: number) => void; progreso: (p: number) => void },
) {
  const svg = raiz.querySelector('[data-escena]')
  if (!svg) return () => {}
  const q = (p: Pieza) => Array.from(svg.querySelectorAll<SVGGElement>(`[data-pieza="${p}"]`))
  const mascara = svg.querySelector<SVGCircleElement>('[data-mascara]')
  const origenMascara = `${MASCARA_BURBUJA.cx} ${MASCARA_BURBUJA.cy}`

  const ctx = gsap.context(() => {
    // El fotograma estático lo pinta CSS; desde aquí manda GSAP.
    for (const p of NOMBRES_PIEZAS) {
      const els = q(p)
      els.forEach((el) => el.removeAttribute('style'))
      gsap.set(els, { ...aGsap(p, 0), transformOrigin: PIEZAS[p].origen })
    }
    if (mascara) {
      mascara.removeAttribute('style')
      gsap.set(mascara, { scale: MASCARA_BURBUJA.escalas[0], svgOrigin: origenMascara })
    }

    const tl = gsap.timeline({ defaults: { duration: 1, ease: 'power2.inOut' } })
    for (let i = 1; i < TOTAL_ESTADOS; i++) {
      const t = (i - 1) * PASO
      for (const p of NOMBRES_PIEZAS) {
        if (!cambia(p, i)) continue
        const def = PIEZAS[p] as {
          curva?: string
          curvas?: Partial<Record<number, string>>
          tiempos?: Partial<Record<number, [number, number]>>
        }
        const [retraso, duracion] = def.tiempos?.[i] ?? [0, 1]
        const ease = def.curvas?.[i] ?? def.curva ?? 'power2.inOut'
        tl.to(q(p), { ...diferencia(p, i), duration: duracion, ease }, t + retraso)
      }
      const escala = MASCARA_BURBUJA.escalas[i]
      if (mascara && escala !== MASCARA_BURBUJA.escalas[i - 1]) {
        // Abre rápido desde la mano y frena al llegar; se cierra un poco más rápido.
        tl.to(
          mascara,
          { scale: escala, svgOrigin: origenMascara, duration: escala ? 0.8 : 0.6, ease: escala ? 'power3.out' : 'power2.in' },
          t,
        )
      }
    }

    // Coreografía extra: Don Neto asiente al llegar, camina con un vaivén suave y barre.
    tl.to(q('netoCabeza'), { rotation: 4, duration: 0.3, repeat: 3, yoyo: true, ease: 'sine.inOut' }, 3 * PASO)
    tl.to(q('neto'), { y: -5, duration: 0.22, repeat: 3, yoyo: true, ease: 'sine.inOut' }, 3 * PASO + 0.1)
    tl.to(q('neto'), { y: -4, duration: 0.22, repeat: 3, yoyo: true, ease: 'sine.inOut' }, 4 * PASO)
    tl.to(q('netoBarrer'), { rotation: -8, duration: 0.24, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 4 * PASO + 0.6)
    tl.to({}, { duration: 0.4 }, '>')

    let momento = 0
    let progreso = -1
    ScrollTrigger.create({
      trigger: raiz,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SUAVIZADO,
      animation: tl,
      onUpdate: (st) => {
        // La barra se mueve en pasos de 0,5 %: menos escrituras al DOM, mismo resultado a la vista.
        const p = Math.round(st.progress * 200) / 200
        if (p !== progreso) {
          progreso = p
          avisos.progreso(p)
        }
        const m = momentoEn(tl.duration() * st.progress)
        if (m !== momento) {
          momento = m
          avisos.momento(m)
        }
      },
    })
  }, raiz)

  return () => ctx.revert()
}
