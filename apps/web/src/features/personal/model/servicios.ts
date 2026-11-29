import {
  ZONA_HORARIA,
  nombreMunicipio,
  type Inmueble,
  type Proveedor,
  type ServicioParaPersonal,
} from '@fixer/domain'

export interface ServiciosAgrupados {
  hoy: ServicioParaPersonal[]
  proximos: ServicioParaPersonal[]
}

/**
 * "Hoy": lo de hoy, más lo que quedó en curso o pendiente de días anteriores (hay que resolverlo).
 * "Próximos": lo que viene después de hoy. Cada grupo, por fecha y turno.
 */
export function agruparServicios(
  servicios: readonly ServicioParaPersonal[],
  hoy: string,
): ServiciosAgrupados {
  const orden = (a: ServicioParaPersonal, b: ServicioParaPersonal) =>
    a.fecha.localeCompare(b.fecha) || a.turno.localeCompare(b.turno)
  const lista = [...servicios].sort(orden)
  return {
    hoy: lista.filter((s) => s.fecha <= hoy || s.estado === 'en_curso'),
    proximos: lista.filter((s) => s.fecha > hoy && s.estado !== 'en_curso'),
  }
}

/** Qué puede hacer la persona con un servicio ahora. Las reglas las vuelve a revisar el dominio al enviar. */
export type AccionPersonal = 'llegar' | 'terminar' | 'bloqueada' | 'terminado' | 'esperar'

export function accionPersonal(s: ServicioParaPersonal, hoy: string): AccionPersonal {
  if (s.estado === 'en_curso') return 'terminar'
  if (s.estado === 'finalizada' || s.estado === 'cerrada') return 'terminado'
  if (s.estado === 'asignada' && s.fecha === hoy) return s.llegadaBloqueada ? 'bloqueada' : 'llegar'
  return 'esperar'
}

/** El servicio que lleva el único botón principal de la pantalla: el primero de hoy con algo por hacer. */
export function servicioPrincipal(
  hoy: readonly ServicioParaPersonal[],
  fecha: string,
): string | null {
  const s = hoy.find((x) => {
    const a = accionPersonal(x, fecha)
    return a === 'llegar' || a === 'terminar'
  })
  return s?.id ?? null
}

export type ResultadoIdentidad =
  | { tipo: 'elegida'; proveedor: Proveedor; desdeEnlace: boolean }
  | { tipo: 'preguntar'; enlaceInvalido: boolean }

/**
 * Quién es la persona en la demo. `?como=` gana si existe y está activa;
 * si no, la que eligió antes en este navegador; si no, se pregunta.
 */
export function resolverIdentidad(
  proveedores: readonly Proveedor[],
  como: string | null,
  guardado: string | null,
): ResultadoIdentidad {
  const activa = (id: string | null) =>
    id ? (proveedores.find((p) => p.id === id && p.activo) ?? null) : null
  const desdeEnlace = activa(como)
  if (desdeEnlace) return { tipo: 'elegida', proveedor: desdeEnlace, desdeEnlace: true }
  const enlaceInvalido = Boolean(como)
  const previa = activa(guardado)
  if (previa) return { tipo: 'elegida', proveedor: previa, desdeEnlace: false }
  return { tipo: 'preguntar', enlaceInvalido }
}

/** "Mixco, zona 7" */
export function lugarCorto(s: Pick<ServicioParaPersonal, 'municipioId' | 'zona'>): string {
  return `${nombreMunicipio(s.municipioId)}${s.zona ? `, zona ${s.zona}` : ''}`
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** Detalles de la casa en frases cortas, para leer de un vistazo. */
export function detallesCasa(i: Inmueble): string[] {
  return [
    i.tipo === 'casa' ? 'Casa' : 'Apartamento',
    plural(i.habitaciones, 'habitación', 'habitaciones'),
    plural(i.banos, 'baño', 'baños'),
    i.niveles > 1 ? plural(i.niveles, 'nivel', 'niveles') : null,
    i.mascotas ? 'Hay mascotas' : 'Sin mascotas',
  ].filter((x): x is string => x !== null)
}

const horaFmt = new Intl.DateTimeFormat('es-GT', {
  timeZone: ZONA_HORARIA,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

/** ISO UTC → "8:07 a. m." en hora de Guatemala. */
export function horaGuatemala(iso: string): string {
  return horaFmt.format(new Date(iso))
}
