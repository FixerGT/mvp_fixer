/**
 * Guion del recorrido /demo: qué muestra cada marco en cada paso y qué se explica.
 * Son datos: se prueban sin pantalla (guion.test.ts).
 */

export const MARCOS = ['cliente', 'equipo', 'personal'] as const
export type Marco = (typeof MARCOS)[number]

/** Atajos "Hacerlo por mí". La lógica vive en `atajos.ts`. */
export const ATAJOS = [
  'entrar',
  'solicitar',
  'cotizar',
  'aceptar_y_pagar',
  'verificar',
  'asignar',
  'entrar_personal',
  'llegada',
  'cierre',
] as const
export type AtajoId = (typeof ATAJOS)[number]

/**
 * Ruta de un marco. Puede llevar datos que se conocen al momento:
 *  - `{nueva.id}` / `{nueva.token}`: la solicitud que Gabriela pide en el paso 3;
 *  - `{hoy.id}` / `{hoy.token}`: la visita de hoy de Rosa (FX-0011).
 * Si el dato aún no existe se usa `siFalta`.
 */
export type Destino = string | { ruta: string; siFalta: string }

export interface PasoGuion {
  id: string
  titulo: string
  /** Una o dos frases: qué pasa y por qué importa. */
  nota: string
  /** El marco donde pasa lo importante del paso. */
  resaltado: Marco
  destinos: Record<Marco, Destino>
  atajo?: AtajoId
}

const PERSONAL_ROSA = '/personal?como=p-rosa'
const NUEVA_CLIENTE: Destino = { ruta: '/s/{nueva.token}', siFalta: '/mi' }
const NUEVA_EQUIPO: Destino = { ruta: '/panel/solicitud/{nueva.id}', siFalta: '/panel' }
const HOY_CLIENTE: Destino = { ruta: '/s/{hoy.token}', siFalta: '/mi' }
const HOY_EQUIPO: Destino = { ruta: '/panel/solicitud/{hoy.id}', siFalta: '/panel' }

export const GUION: readonly PasoGuion[] = [
  {
    id: 'entrar',
    titulo: 'Gabriela entra con su teléfono',
    nota: 'Sin contraseñas: escribe su número y le llega un código por WhatsApp. En esta demo el código se ve en pantalla.',
    resaltado: 'cliente',
    destinos: { cliente: '/entrar', equipo: '/panel', personal: PERSONAL_ROSA },
    atajo: 'entrar',
  },
  {
    id: 'direcciones',
    titulo: 'Sus casas, guardadas una sola vez',
    nota: 'Gabriela tiene su casa, la de su mamá y su oficina. Nuestro equipo verifica cada dirección una vez, así nadie manda personal a una dirección falsa.',
    resaltado: 'cliente',
    destinos: { cliente: '/mi/direcciones', equipo: '/panel', personal: PERSONAL_ROSA },
  },
  {
    id: 'solicitar',
    titulo: 'Pide un servicio para su oficina',
    nota: 'Elige una dirección guardada, el día y el turno. No vuelve a escribir la dirección ni sus datos.',
    resaltado: 'cliente',
    destinos: {
      cliente: { ruta: '/s/{nueva.token}', siFalta: '/solicitar' },
      equipo: '/panel',
      personal: PERSONAL_ROSA,
    },
    atajo: 'solicitar',
  },
  {
    id: 'cotizar',
    titulo: 'El equipo recibe la solicitud y cotiza',
    nota: 'La solicitud llega a la bandeja. El equipo manda el precio antes de mover a nadie: Gabriela sabe cuánto paga desde el inicio.',
    resaltado: 'equipo',
    destinos: { cliente: NUEVA_CLIENTE, equipo: NUEVA_EQUIPO, personal: PERSONAL_ROSA },
    atajo: 'cotizar',
  },
  {
    id: 'aceptar',
    titulo: 'Gabriela acepta y sube su comprobante',
    nota: 'Acepta el precio y sube la foto de su transferencia. Nadie sale hacia su casa sin pago confirmado.',
    resaltado: 'cliente',
    destinos: { cliente: NUEVA_CLIENTE, equipo: NUEVA_EQUIPO, personal: PERSONAL_ROSA },
    atajo: 'aceptar_y_pagar',
  },
  {
    id: 'verificar',
    titulo: 'El equipo confirma el pago y la dirección',
    nota: 'Revisa la transferencia y confirma la oficina con una llamada. Fixer no deja asignar personal a una dirección sin verificar.',
    resaltado: 'equipo',
    destinos: { cliente: NUEVA_CLIENTE, equipo: NUEVA_EQUIPO, personal: PERSONAL_ROSA },
    atajo: 'verificar',
  },
  {
    id: 'asignar',
    titulo: 'El equipo asigna a Rosa',
    nota: 'Solo aparece quien trabaja en esa zona. Si Rosa ya tiene otro servicio a esa hora, Fixer no deja asignarla: nunca hay dos citas a la vez.',
    resaltado: 'equipo',
    destinos: { cliente: NUEVA_CLIENTE, equipo: NUEVA_EQUIPO, personal: PERSONAL_ROSA },
    atajo: 'asignar',
  },
  {
    id: 'dia',
    titulo: 'El día del servicio',
    nota: 'Hoy Rosa limpia la casa de la mamá de Gabriela. Gabriela ve quién llega y tiene un QR y un PIN; Rosa ve su servicio, sin el teléfono ni los pagos de la clienta.',
    resaltado: 'cliente',
    destinos: { cliente: HOY_CLIENTE, equipo: HOY_EQUIPO, personal: PERSONAL_ROSA },
    atajo: 'entrar_personal',
  },
  {
    id: 'llegada',
    titulo: 'Rosa llega y lo confirma',
    nota: 'Escanea el QR del teléfono de Gabriela o escribe el PIN: queda probado que llegó, que es ella y que la clienta estaba. Nuestro equipo nunca ve ese código.',
    resaltado: 'personal',
    destinos: { cliente: HOY_CLIENTE, equipo: HOY_EQUIPO, personal: PERSONAL_ROSA },
    atajo: 'llegada',
  },
  {
    id: 'cierre',
    titulo: 'Rosa termina, el equipo cierra y Gabriela califica',
    nota: 'Rosa marca «Terminé». El equipo llama a Gabriela para confirmar que todo quedó bien y cierra; ella califica el servicio.',
    resaltado: 'equipo',
    destinos: { cliente: HOY_CLIENTE, equipo: HOY_EQUIPO, personal: PERSONAL_ROSA },
    atajo: 'cierre',
  },
  {
    id: 'bitacora',
    titulo: 'Todo queda registrado',
    nota: 'Cada paso guarda quién, qué y cuándo. Nadie puede borrarlo ni cambiarlo, y los códigos de llegada nunca aparecen aquí.',
    resaltado: 'equipo',
    destinos: { cliente: HOY_CLIENTE, equipo: '/panel/bitacora', personal: PERSONAL_ROSA },
  },
  {
    id: 'datos',
    titulo: 'Gabriela sabe qué guardamos',
    nota: 'En «Mis datos» ve qué guardamos, para qué y por cuánto tiempo. Solo pedimos lo necesario.',
    resaltado: 'cliente',
    destinos: { cliente: '/mi/datos', equipo: '/panel/bitacora', personal: PERSONAL_ROSA },
  },
]

/** Solicitudes que el guion necesita, ya encontradas en los datos. */
export interface RefSolicitud {
  id: string
  token: string
}
export interface ContextoGuion {
  nueva: RefSolicitud | null
  hoy: RefSolicitud | null
}

export const MARCADOR_RE = /\{(nueva|hoy)\.(id|token)\}/g

/** Convierte un destino en una ruta concreta con los datos del momento. */
export function resolverDestino(destino: Destino, ctx: ContextoGuion): string {
  if (typeof destino === 'string') return destino
  let falta = false
  const ruta = destino.ruta.replace(
    MARCADOR_RE,
    (_, ref: 'nueva' | 'hoy', campo: 'id' | 'token') => {
      const valor = ctx[ref]?.[campo]
      if (!valor) {
        falta = true
        return ''
      }
      return encodeURIComponent(valor)
    },
  )
  return falta ? destino.siFalta : ruta
}

/** Índice válido dentro del guion (para lo que viene guardado en el navegador). */
export function indiceValido(valor: unknown): number {
  const n =
    typeof valor === 'string' ? Number.parseInt(valor, 10) : typeof valor === 'number' ? valor : NaN
  if (!Number.isInteger(n)) return 0
  return Math.min(Math.max(n, 0), GUION.length - 1)
}
