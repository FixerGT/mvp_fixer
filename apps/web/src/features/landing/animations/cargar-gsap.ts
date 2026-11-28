/**
 * GSAP y ScrollTrigger se cargan con import() dinámico, solo cuando una sección
 * animada se acerca a la pantalla. Así no pesan en el JS inicial.
 */
type Modulos = {
  gsap: typeof import('gsap').gsap
  ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger
}

let promesa: Promise<Modulos> | null = null

export function cargarGsap(): Promise<Modulos> {
  promesa ??= Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([g, st]) => {
    g.gsap.registerPlugin(st.ScrollTrigger)
    return { gsap: g.gsap, ScrollTrigger: st.ScrollTrigger }
  })
  return promesa
}

/** Ejecuta `alEntrar` una sola vez cuando `el` queda a menos de una pantalla de distancia. */
export function alAcercarse(el: Element, alEntrar: () => void): () => void {
  const io = new IntersectionObserver(
    (entradas) => {
      if (entradas.some((e) => e.isIntersecting)) {
        io.disconnect()
        alEntrar()
      }
    },
    { rootMargin: '100% 0px' },
  )
  io.observe(el)
  return () => io.disconnect()
}
