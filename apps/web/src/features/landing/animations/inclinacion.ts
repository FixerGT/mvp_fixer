import type { cargarGsap } from './cargar-gsap'

type Gsap = Awaited<ReturnType<typeof cargarGsap>>

const MAX = 12

/**
 * 3D ligero para las fichas de oficios, con CSS 3D y GSAP (sin three.js).
 * Con mouse: la ficha se inclina hacia el puntero. En pantallas táctiles: se inclina con el scroll.
 */
export function crearInclinacion({ gsap }: Gsap, raiz: HTMLElement) {
  const fichas = Array.from(raiz.querySelectorAll<HTMLElement>('[data-ficha]'))
  const conPuntero = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const limpiezas: (() => void)[] = []

  const ctx = gsap.context(() => {
    gsap.set(fichas, { transformPerspective: 1000 })
    fichas.forEach((ficha, i) => {
      if (conPuntero) {
        const rx = gsap.quickTo(ficha, 'rotationX', { duration: 0.6, ease: 'power3.out' })
        const ry = gsap.quickTo(ficha, 'rotationY', { duration: 0.6, ease: 'power3.out' })
        const mover = (e: PointerEvent) => {
          const r = ficha.getBoundingClientRect()
          const px = (e.clientX - r.left) / r.width - 0.5
          const py = (e.clientY - r.top) / r.height - 0.5
          ry(px * MAX * 2)
          rx(-py * MAX * 2)
        }
        const salir = () => {
          rx(0)
          ry(0)
        }
        ficha.addEventListener('pointermove', mover)
        ficha.addEventListener('pointerleave', salir)
        limpiezas.push(() => {
          ficha.removeEventListener('pointermove', mover)
          ficha.removeEventListener('pointerleave', salir)
        })
      } else {
        const lado = i % 2 === 0 ? 1 : -1
        gsap.fromTo(
          ficha,
          { rotationX: MAX, rotationY: -6 * lado },
          {
            rotationX: -MAX / 2,
            rotationY: 6 * lado,
            ease: 'none',
            scrollTrigger: { trigger: ficha, start: 'top bottom', end: 'bottom top', scrub: 0.5 },
          },
        )
      }
    })
  }, raiz)

  return () => {
    limpiezas.forEach((f) => f())
    ctx.revert()
  }
}
