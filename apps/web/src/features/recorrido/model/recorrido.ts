import type { PasoRecorrido } from './tipos'

export const CLAVE_RECORRIDO_VISTO = 'fixer-recorrido-visto'
export const ID_CLIENTE_DEMO_RECORRIDO = 'cli-gabriela'
export const ANCHO_ESCRITORIO_MIN = 768
export const ESPERA_ANCLA_MS = 3000

export function recorridoYaVisto(almacen: Pick<Storage, 'getItem'> = almacenPorDefecto()): boolean {
  return almacen.getItem(CLAVE_RECORRIDO_VISTO) === '1'
}

export function marcarRecorridoVisto(almacen: Pick<Storage, 'setItem'> = almacenPorDefecto()): void {
  almacen.setItem(CLAVE_RECORRIDO_VISTO, '1')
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

/** Auto-arranque solo en bandeja o resumen. */
export function puedeAutoArrancarRecorrido(pathname: string, yaVisto: boolean): boolean {
  if (yaVisto) return false
  return pathname === '/panel' || pathname === '/panel/resumen'
}