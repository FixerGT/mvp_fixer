import { comprobanteActual, type Postulacion, type Solicitud } from '@fixer/domain'

export type TipoAvisoRegistro = 'solicitud' | 'postulacion'

export interface AvisoNotificacion {
  id: string
  tipo: TipoAvisoRegistro
  titulo: string
  descripcion: string
  href: string
  codigo: string
}

/** Avisos derivados de los datos mock actuales (sin IO). */
export function listarAvisosNotificacion(
  solicitudes: readonly Solicitud[],
  postulaciones: readonly Postulacion[],
  hoy: string,
): AvisoNotificacion[] {
  const avisos: AvisoNotificacion[] = []

  for (const p of postulaciones) {
    if (p.etapa !== 'nueva') continue
    avisos.push({
      id: `post-nueva-${p.id}`,
      tipo: 'postulacion',
      titulo: p.nombre,
      descripcion: 'Postulación nueva por revisar',
      href: `/panel/postulaciones?elegida=${p.id}`,
      codigo: p.referencia ?? `PO-${p.id}`,
    })
  }

  for (const s of solicitudes) {
    if (s.estado === 'solicitada') {
      avisos.push({
        id: `sol-cotizar-${s.id}`,
        tipo: 'solicitud',
        titulo: s.cliente.nombre,
        descripcion: 'Solicitud sin cotizar',
        href: `/panel/solicitud/${s.id}`,
        codigo: s.codigo,
      })
    }
    const c = comprobanteActual(s)
    if (c?.estado === 'en_revision') {
      avisos.push({
        id: `sol-comp-${s.id}`,
        tipo: 'solicitud',
        titulo: s.cliente.nombre,
        descripcion: 'Comprobante en revisión',
        href: `/panel/solicitud/${s.id}`,
        codigo: s.codigo,
      })
    }
    if (s.fecha === hoy && (s.estado === 'asignada' || s.estado === 'en_curso')) {
      avisos.push({
        id: `sol-hoy-${s.id}`,
        tipo: 'solicitud',
        titulo: s.cliente.nombre,
        descripcion: 'Servicio hoy',
        href: `/panel/solicitud/${s.id}`,
        codigo: s.codigo,
      })
    }
  }

  return avisos.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'))
}

const CLAVE_LEIDOS = 'fixer-avisos-leidos'

export function leerAvisosLeidos(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(CLAVE_LEIDOS)
    if (!raw) return new Set()
    const lista = JSON.parse(raw) as string[]
    return new Set(Array.isArray(lista) ? lista : [])
  } catch {
    return new Set()
  }
}

const EVENTO_LEIDOS = 'fixer-avisos-leidos'

export function marcarAvisosLeidos(ids: readonly string[]): void {
  if (typeof window === 'undefined') return
  const actual = leerAvisosLeidos()
  for (const id of ids) actual.add(id)
  try {
    window.localStorage.setItem(CLAVE_LEIDOS, JSON.stringify([...actual]))
  } catch {
    /* sin almacenamiento */
  }
  window.dispatchEvent(new Event(EVENTO_LEIDOS))
}

export function suscribirAvisosLeidos(cb: () => void): () => void {
  const h = () => cb()
  window.addEventListener(EVENTO_LEIDOS, h)
  window.addEventListener('storage', h)
  return () => {
    window.removeEventListener(EVENTO_LEIDOS, h)
    window.removeEventListener('storage', h)
  }
}

export function contarAvisosSinLeer(avisos: readonly AvisoNotificacion[], leidos: ReadonlySet<string>): number {
  return avisos.filter((a) => !leidos.has(a.id)).length
}