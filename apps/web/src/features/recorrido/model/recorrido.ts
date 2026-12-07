import type { PasoRecorrido } from './tipos'

export const CLAVE_RECORRIDO_VISTO = 'fixer-recorrido-visto'
export const ID_CLIENTE_DEMO_RECORRIDO = 'cli-gabriela'
export const ANCHO_ESCRITORIO_MIN = 768
export const ESPERA_ANCLA_MS = 3000

/** Cada puerta recuerda por su cuenta si ya vio la guía. */
export type PuertaRecorrido = 'cliente' | 'proveedor' | 'equipo'

export function claveDePuerta(puerta: PuertaRecorrido): string {
  return `${CLAVE_RECORRIDO_VISTO}:${puerta}`
}

/** No se borran al cerrar sesión: la guía es de la primera visita, no de cada entrada. */
export const CLAVES_RECORRIDO_VISTO = [
  CLAVE_RECORRIDO_VISTO,
  claveDePuerta('cliente'),
  claveDePuerta('proveedor'),
  claveDePuerta('equipo'),
] as const

export function recorridoYaVisto(almacen: Pick<Storage, 'getItem'> = almacenPorDefecto()): boolean {
  return almacen.getItem(CLAVE_RECORRIDO_VISTO) === '1'
}

export function marcarRecorridoVisto(almacen: Pick<Storage, 'setItem'> = almacenPorDefecto()): void {
  almacen.setItem(CLAVE_RECORRIDO_VISTO, '1')
}

export function recorridoDePuertaVisto(
  puerta: PuertaRecorrido,
  almacen: Pick<Storage, 'getItem'> = almacenPorDefecto(),
): boolean {
  if (almacen.getItem(claveDePuerta(puerta)) === '1') return true
  // Quien ya cerró la guía larga del panel no la vuelve a ver al entrar.
  return puerta === 'equipo' && recorridoYaVisto(almacen)
}

export function marcarRecorridoDePuerta(
  puerta: PuertaRecorrido,
  almacen: Pick<Storage, 'setItem'> = almacenPorDefecto(),
): void {
  almacen.setItem(claveDePuerta(puerta), '1')
  if (puerta === 'equipo') marcarRecorridoVisto(almacen)
}

/** La guía corta arranca sola solo en el inicio de esa puerta. */
export function esInicioDePuerta(puerta: PuertaRecorrido, pathname: string): boolean {
  if (puerta === 'cliente') return pathname === '/mi-hogar'
  if (puerta === 'proveedor') return pathname === '/proveedor'
  return pathname === '/panel'
}

/**
 * Primera visita real. `automatico` es el navegador de las pruebas: ahí no se tapa la página,
 * pero la persona sí ve la guía al entrar.
 */
export function debeArrancarGuia(opts: {
  puerta: PuertaRecorrido
  pathname: string
  visto: boolean
  automatico: boolean
}): boolean {
  if (opts.automatico || opts.visto) return false
  return esInicioDePuerta(opts.puerta, opts.pathname)
}

/** localStorage en el navegador; memoria vacía en servidor o pruebas. */
function almacenPorDefecto(): Storage {
  if (typeof window !== 'undefined') {
    try {
      return window.localStorage
    } catch {
      /* sin almacenamiento: memoria vacía */
    }
  }
  return { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {}, key: () => null, length: 0 }
}

/** Ids únicos y orden: bloque solicitud antes del bloque postulación. */
export function validarOrdenPasos(pasos: PasoRecorrido[]): boolean {
  const ids = new Set<string>()
  for (const p of pasos) {
    if (ids.has(p.id)) return false
    ids.add(p.id)
  }
  let vistoPost = false
  for (const p of pasos) {
    if (p.familia === 'postulacion') vistoPost = true
    if (p.familia === 'solicitud' && vistoPost) return false
  }
  return true
}

/** Una familia por paso: solicitud y postulación no comparten el mismo id ni ancla. */
export function solicitudYPostulacionSeparadas(pasos: PasoRecorrido[]): boolean {
  const sol = pasos.filter((p) => p.familia === 'solicitud')
  const post = pasos.filter((p) => p.familia === 'postulacion')
  const idsSol = new Set(sol.map((p) => p.id))
  const idsPost = new Set(post.map((p) => p.id))
  for (const id of idsSol) {
    if (idsPost.has(id)) return false
  }
  return sol.length > 0 && post.length > 0
}

/** Selector según ancho; `null` = omitir paso en móvil. */
export function selectorParaViewport(paso: PasoRecorrido, ancho: number): string | null | undefined {
  if (paso.sinAncla) return undefined
  const movil = ancho < ANCHO_ESCRITORIO_MIN
  if (movil) {
    if (paso.anclaMovil) return paso.anclaMovil
    if (paso.omitirEnMovil) return null
  }
  return paso.ancla ?? paso.anclaMovil ?? null
}

/** Pasos que podrían mostrarse en este ancho (sin comprobar DOM). */
export function filtrarPasosPorViewport(pasos: PasoRecorrido[], ancho: number): PasoRecorrido[] {
  return pasos.filter((p) => selectorParaViewport(p, ancho) !== null)
}

/** Índice del paso siguiente disponible; `-1` si no hay. */
export function indiceSiguienteDisponible(
  pasos: PasoRecorrido[],
  desde: number,
  visible: (selector: string) => boolean,
  ancho: number,
): number {
  for (let i = desde; i < pasos.length; i++) {
    const sel = selectorParaViewport(pasos[i]!, ancho)
    if (sel === null) continue
    if (sel === undefined || pasos[i]!.sinAncla) return i
    if (visible(sel)) return i
  }
  return -1
}

