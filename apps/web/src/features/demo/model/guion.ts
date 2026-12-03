import { FIXO_CONFIG } from '@fixer/domain'
import { RUTAS } from '@/shared/lib/rutas'
import type { AtajoId } from './atajos'
import { PERSONAS_DEMO, type PersonaId } from './personas'

/**
 * Guion del recorrido /demo: una escena por momento del servicio, de la cuenta nueva a la
 * bitácora. Cada escena dice quién la vive, qué pantalla se abre y qué se explica.
 * Son datos: se prueban sin pantalla (guion.test.ts). Sirve también para grabar el video.
 */

/**
 * Ruta de una escena. Puede llevar datos que se conocen en el momento:
 *  - `{servicio.id}` / `{servicio.token}`: la limpieza que Gabriela pide en el recorrido;
 *  - `{casa.id}`: la casa de Gabriela;
 *  - `{ofertas.id}`: la limpieza que Gabriela publica «Con ofertas».
 * Si el dato aún no existe se usa `siFalta`.
 */
export type Destino = string | { ruta: string; siFalta: string }

export interface Escena {
  id: string
  titulo: string
  /** Una o dos frases: qué pasa y por qué importa. */
  nota: string
  /** Quién la vive: el recorrido entra con su cuenta para mostrar su pantalla. */
  quien: PersonaId
  destino: Destino
  /** Mientras Gabriela no tiene cuenta, se muestra esta ruta sin sesión. */
  sinCuenta?: string
  atajo?: AtajoId
}

export type Vista = 'telefono' | 'ventana'

/** El equipo trabaja en computadora; el cliente y el personal, en su teléfono. */
export function vistaDe(quien: PersonaId): Vista {
  return PERSONAS_DEMO[quien].tipo === 'equipo' ? 'ventana' : 'telefono'
}

const CLIENTE_SERVICIO: Destino = {
  ruta: '/mi-hogar/servicios/{servicio.id}',
  siFalta: RUTAS.miHogar,
}
const PANEL_SERVICIO: Destino = { ruta: '/panel/solicitud/{servicio.id}', siFalta: RUTAS.panel }
const PERSONAL_SERVICIO: Destino = {
  ruta: '/proveedor/servicio/{servicio.id}',
  siFalta: RUTAS.personal,
}
const HORAS = FIXO_CONFIG.horasConfirmacion
const CLIENTE_OFERTAS: Destino = {
  ruta: '/mi-hogar/servicios/{ofertas.id}',
  siFalta: RUTAS.miHogar,
}

export const GUION: readonly Escena[] = [
  {
    id: 'cuenta',
    titulo: 'Gabriela crea su cuenta y su casa',
    nota: 'Entra con su teléfono y un código, sin contraseña. Guarda su casa una sola vez, con un pin en el mapa.',
    quien: 'gabriela',
    destino: RUTAS.miHogar,
    sinCuenta: RUTAS.crearCuenta,
    atajo: 'crear_cuenta',
  },
  {
    id: 'solicitar',
    titulo: 'Pide una limpieza',
    nota: 'Elige su casa, el servicio, los extras, el día y el turno; «Tu solicitud» resume todo. Con «Hacerlo por mí» la pedimos para hoy, así sigues el día del servicio sin esperar.',
    quien: 'gabriela',
    destino: { ruta: '/mi-hogar/servicios/{servicio.id}', siFalta: RUTAS.solicitar },
    atajo: 'solicitar',
  },
  {
    id: 'cotizar',
    titulo: 'El equipo recibe la solicitud y cotiza',
    nota: 'Llega a la bandeja del panel. Lucía manda el precio final antes de mover a nadie.',
    quien: 'lucia',
    destino: PANEL_SERVICIO,
    atajo: 'cotizar',
  },
  {
    id: 'pagar',
    titulo: 'Gabriela acepta el precio y paga',
    nota: 'Acepta la cotización y sube la foto de su transferencia. Nadie sale hacia su casa sin pago verificado.',
    quien: 'gabriela',
    destino: CLIENTE_SERVICIO,
    atajo: 'pagar',
  },
  {
    id: 'verificar',
    titulo: 'El equipo verifica el pago y la casa',
    nota: 'Lucía revisa la transferencia y confirma la casa con una llamada. La casa se verifica una sola vez; sin eso no se puede asignar.',
    quien: 'lucia',
    destino: PANEL_SERVICIO,
    atajo: 'verificar',
  },
  {
    id: 'asignar',
    titulo: 'El equipo asigna a Rosa',
    nota: 'Solo aparece quien trabaja en esa zona y no tiene otro servicio a esa hora.',
    quien: 'lucia',
    destino: PANEL_SERVICIO,
    atajo: 'asignar',
  },
  {
    id: 'en-camino',
    titulo: 'Rosa ve su servicio y sale',
    nota: 'Ve la dirección desde el día anterior, sin el teléfono de Gabriela. El día del servicio toca «Voy en camino».',
    quien: 'rosa',
    destino: PERSONAL_SERVICIO,
    atajo: 'en_camino',
  },
  {
    id: 'llega-en',
    titulo: 'Gabriela ve cuándo llega y le escribe',
    nota: 'Ve «Rosa va en camino · llega en ~N min» y le escribe por el chat de Fixer, sin compartir números.',
    quien: 'gabriela',
    destino: CLIENTE_SERVICIO,
  },
  {
    id: 'llegada',
    titulo: 'Rosa llega y lo confirma',
    nota: 'Escanea el QR del teléfono de Gabriela o escribe su código de 4 dígitos. Si no hay nadie, marca la llegada con foto de la fachada y Gabriela recibe «¿No es así?».',
    quien: 'rosa',
    destino: PERSONAL_SERVICIO,
  },
  {
    id: 'fotos',
    titulo: 'Fotos antes y después',
    nota: 'Rosa toma al menos 3 fotos antes y 3 después, en el momento. Las ven Gabriela y el equipo.',
    quien: 'rosa',
    destino: PERSONAL_SERVICIO,
  },
  {
    id: 'salida',
    titulo: 'Rosa marca su salida',
    nota: `No se puede marcar antes del tiempo mínimo del servicio. Desde ese momento Gabriela tiene ${HORAS} horas para confirmar.`,
    quien: 'rosa',
    destino: PERSONAL_SERVICIO,
  },
  {
    id: 'confirmar',
    titulo: 'Gabriela confirma o reclama',
    nota: `Toca «Todo bien» y califica, o abre un reclamo con lo que pasó. Si no responde en ${HORAS} horas, se confirma solo.`,
    quien: 'gabriela',
    destino: CLIENTE_SERVICIO,
  },
  {
    id: 'recibo',
    titulo: 'Gabriela ve su recibo',
    nota: 'Cada servicio terminado deja un recibo con el desglose, la propina y el método de pago, listo para imprimir. En «Historial» ve todos por casa.',
    quien: 'gabriela',
    destino: { ruta: '/mi-hogar/servicios/{servicio.id}/recibo', siFalta: RUTAS.historial },
  },
  {
    id: 'bitacora',
    titulo: 'El equipo ve la bitácora',
    nota: 'Cada paso guarda quién, qué y cuándo. Nadie puede editarla y los códigos de llegada nunca aparecen.',
    quien: 'andrea',
    destino: RUTAS.bitacora,
  },
  {
    id: 'por-telefono',
    titulo: 'El equipo pide por quien llama',
    nota: 'Si un cliente llama, Lucía lo busca o le abre su cuenta y pide la limpieza a su nombre. Queda «Pedida por teléfono».',
    quien: 'lucia',
    destino: RUTAS.nuevaPorTelefono,
  },
  {
    id: 'avisos',
    titulo: 'Gabriela revisa sus avisos',
    nota: 'La campana junta cada paso de sus servicios: precio listo, quién llega, en camino, terminado y recibo. Lo nuevo se marca hasta que lo abre.',
    quien: 'gabriela',
    destino: RUTAS.avisos,
  },
  {
    id: 'datos',
    titulo: 'Gabriela ve sus datos',
    nota: 'En «Mis datos» ve qué guardamos, para qué, quién lo ve y cuánto tiempo.',
    quien: 'gabriela',
    destino: RUTAS.misDatos,
  },
  // ---------- «Con ofertas» y «Fixer elige» (después del recorrido principal) ----------
  {
    id: 'publicar-ofertas',
    titulo: 'Gabriela pide «Con ofertas»',
    nota: 'Elige «Con ofertas» y sugiere un precio. Personas verificadas de su zona le mandan su precio.',
    quien: 'gabriela',
    destino: CLIENTE_OFERTAS,
    atajo: 'publicar_ofertas',
  },
  {
    id: 'trabajos-cerca',
    titulo: 'Rosa ve «Trabajos cerca» y oferta',
    nota: 'Ve zona, tamaño de la casa, servicio y turno, sin dirección ni datos de Gabriela. Manda su precio y ve cuánto recibe.',
    quien: 'rosa',
    destino: RUTAS.trabajosCerca,
    atajo: 'ofertar',
  },
  {
    id: 'elegir-oferta',
    titulo: 'Gabriela compara y elige',
    nota: 'Compara precio, calificación y comentario. Al elegir, paga como siempre y la persona queda asignada.',
    quien: 'gabriela',
    destino: CLIENTE_OFERTAS,
    atajo: 'elegir_oferta',
  },
  {
    id: 'fixer-elige',
    titulo: '«Fixer elige»: la mejor persona libre',
    nota: 'Lucía le ofrece el servicio a la favorita del cliente o a la mejor calificada. Si no acepta a tiempo, pasa a la siguiente.',
    quien: 'lucia',
    destino: RUTAS.panel,
  },
  {
    id: 'un-toque',
    titulo: 'Pedir en 1 toque',
    nota: 'Desde Mi hogar repite la última, guarda su limpieza de siempre o la deja fija cada semana.',
    quien: 'gabriela',
    destino: RUTAS.miHogar,
  },
]

/** Datos del momento que necesitan las rutas. */
export interface ContextoGuion {
  servicio: { id: string; token: string } | null
  casa: { id: string } | null
  /** La limpieza «Con ofertas» de Gabriela, si ya la publicó. */
  ofertas?: { id: string } | null
}

export const MARCADOR_RE = /\{(servicio\.id|servicio\.token|casa\.id|ofertas\.id)\}/g

/** Convierte un destino en una ruta concreta con los datos del momento. */
export function resolverDestino(destino: Destino, ctx: ContextoGuion): string {
  if (typeof destino === 'string') return destino
  let falta = false
  const ruta = destino.ruta.replace(MARCADOR_RE, (_, marcador: string) => {
    const valor =
      marcador === 'servicio.id'
        ? ctx.servicio?.id
        : marcador === 'servicio.token'
          ? ctx.servicio?.token
          : marcador === 'ofertas.id'
            ? ctx.ofertas?.id
            : ctx.casa?.id
    if (!valor) {
      falta = true
      return ''
    }
    return encodeURIComponent(valor)
  })
  return falta ? destino.siFalta : ruta
}

/** Índice válido dentro del guion (para lo que viene guardado en el navegador). */
export function indiceValido(valor: unknown): number {
  const n =
    typeof valor === 'string' ? Number.parseInt(valor, 10) : typeof valor === 'number' ? valor : NaN
  if (!Number.isInteger(n)) return 0
  return Math.min(Math.max(n, 0), GUION.length - 1)
}
