/**
 * Textos del landing. Todo lo que lee el visitante vive aquí.
 * Reglas: tú (nunca vos), frases cortas, lenguaje de negocio.
 * No se dicen "app", "plataforma", "programa", "sistema" ni "CRM".
 */
import { FIXO_CONFIG, MUNICIPIOS, OFICIOS, TURNOS } from '@fixer/domain'

export const ENLACES = {
  solicitar: '/solicitar',
  ingresar: '/ingresar',
  ingresarCrear: '/ingresar?modo=crear',
  trabaja: '/trabaja',
  miHogar: '/mi-hogar',
  panel: '/panel',
  panelResumen: '/panel/resumen',
  proveedor: '/proveedor',
  terminos: '/terminos',
  privacidad: '/privacidad',
  whatsapp: `https://wa.me/502${FIXO_CONFIG.whatsapp.numeroAtencion}`,
} as const

const tel = FIXO_CONFIG.whatsapp.numeroAtencion
export const WHATSAPP_VISIBLE = `${tel.slice(0, 4)}-${tel.slice(4)}`

export const NAV = [
  { href: '#como-funciona', texto: 'Cómo funciona' },
  { href: '#que-es-fixer', texto: 'Qué es Fixer' },
  { href: '#oficios', texto: 'Oficios' },
  { href: ENLACES.trabaja, texto: 'Trabaja con Fixer', interno: true },
  { href: '#preguntas', texto: 'Preguntas' },
] as const

export const QUE_ES_FIXER = {
  titulo: 'Qué es Fixer',
  descripcion:
    'Limpieza doméstica en casas y apartamentos del departamento de Guatemala: equipo verificado, precio confirmado antes de agendar y pago por transferencia.',
  pasos: [
    { titulo: 'Cuéntanos qué necesitas', texto: 'El tipo de limpieza, tu zona y el turno que te conviene.' },
    { titulo: 'Validamos la solicitud', texto: 'Revisamos el alcance antes de cotizar.' },
    { titulo: 'Cotización clara', texto: 'Sin cargos ocultos ni montos inventados.' },
    { titulo: 'Coordinamos y damos seguimiento', texto: 'Te confirmamos fecha, turno y quién llega.' },
  ],
  valores: ['Honestidad', 'Responsabilidad', 'Respeto', 'Inclusión'],
  inclusion:
    'Impulsamos oportunidades para personas mayores de 40 años y migrantes guatemaltecos que retornaron. Si quieres sumarte al equipo, comparte tu perfil.',
} as const

export const HERO = {
  titulo: 'Tu casa, resuelta.',
  texto: 'Pides la limpieza, te confirmamos el precio y llega personal verificado el día y el turno que elegiste.',
} as const

export const PASOS = [
  { titulo: 'Cuentas qué necesitas', texto: 'El tipo de limpieza, tu zona y el turno.' },
  { titulo: 'Te confirmamos el precio', texto: 'Antes de agendar. Sin cobros sorpresa.' },
  {
    titulo: 'Pagas por transferencia',
    texto: 'Subes el comprobante. Nada en efectivo.',
  },
  {
    titulo: 'Llega personal verificado',
    texto: 'Al terminar, calificas el servicio.',
  },
] as const

export const ASI_FUNCIONA = {
  titulo: 'Así funciona.',
  enlaceOficio: '¿Ofreces tu oficio? Trabaja con Fixer',
} as const

/** Seis momentos de la historia de Don Neto. Rótulos de 3 a 7 palabras. */
export const HISTORIA = {
  titulo: 'Conoce a Don Neto.',
  descripcion:
    'Historia ilustrada: a una persona se le riega el café en la sala. Pide la limpieza en Fixer desde su teléfono, le confirman el precio y, en el turno que eligió, llega Don Neto. Barre, recoge y la casa queda resuelta. Al final, la persona califica con cinco estrellas.',
  momentos: [
    {
      rotulo: 'Se te regó el café.',
      apoyo: 'Pasa en cualquier casa.',
      alt: 'En la sala, la taza cae de la mesa y el café mancha el piso.',
    },
    {
      rotulo: 'Pides la limpieza en Fixer.',
      apoyo: 'Eliges el servicio, el día y el turno.',
      alt: 'Desde su teléfono, la persona pide una limpieza básica en Fixer.',
    },
    {
      rotulo: 'Te confirmamos el precio.',
      apoyo: 'Antes de agendar. Sabes cuánto pagas.',
      alt: 'En el teléfono aparece el aviso de precio confirmado.',
    },
    {
      rotulo: 'Don Neto llega a tu turno.',
      apoyo: 'El día y el turno que elegiste.',
      alt: 'Un reloj marca el turno de la mañana y Don Neto entra por la puerta.',
    },
    {
      rotulo: 'Barre y recoge con cuidado.',
      apoyo: 'Personal verificado por Fixer.',
      alt: 'Don Neto barre la mancha y la taza vuelve a la mesa.',
    },
    {
      rotulo: 'Casa resuelta. Tú calificas.',
      apoyo: 'Y te llamamos para saber cómo quedó.',
      alt: 'La sala queda limpia y la persona califica con cinco estrellas.',
    },
  ],
} as const

export const EQUIPO = {
  titulo: 'Detrás hay un equipo.',
  texto: 'Personas de Fixer acompañan cada servicio, de principio a fin.',
  tareas: [
    { verbo: 'Validan', texto: 'Revisan cada solicitud y cada perfil.' },
    { verbo: 'Cotizan', texto: 'Te confirman el precio antes de agendar.' },
    { verbo: 'Asignan', texto: 'Eligen a quien trabaja cerca y en tu turno.' },
    { verbo: 'Llaman', texto: 'Al final, para saber si todo quedó bien.' },
  ],
} as const

const [manana, tarde] = TURNOS
const hora = (h: string) => String(Number(h.slice(0, 2)))

export const CONFIANZA = {
  titulo: 'Reglas claras para los dos lados.',
  datos: [
    { cifra: 'Q0', texto: 'en efectivo. Pagas por transferencia, con comprobante.' },
    {
      cifra: `${FIXO_CONFIG.retencionDpiDias} días`,
      texto: 'y tu DPI se borra. Solo lo usamos para validar el pago.',
    },
    { cifra: 'Verificado', texto: 'Todo el personal pasa por la revisión de nuestro equipo.' },
    { cifra: '40+', texto: 'Contratamos a personas de 40 años o más y a migrantes retornados.' },
    { cifra: String(MUNICIPIOS.length), texto: 'municipios del departamento de Guatemala.' },
    {
      cifra: `${TURNOS.length} turnos`,
      texto: `${manana.nombre}, de ${hora(manana.inicio)} a ${hora(manana.fin)}. ${tarde.nombre}, de ${hora(tarde.inicio)} a ${hora(tarde.fin)}.`,
    },
  ],
} as const

export const DESCRIPCION_OFICIO: Record<(typeof OFICIOS)[number]['id'], string> = {
  limpieza: 'Básica, profunda, de mudanza y recurrente.',
  plomeria: 'Fugas, llaves y tuberías.',
  electricidad: 'Tomacorrientes, lámparas y revisiones.',
  albanileria: 'Reparaciones y acabados.',
}

export const OFICIOS_TEXTO = {
  titulo: 'Hoy, limpieza. Después, cada oficio de tu casa.',
  texto: 'Empezamos con uno, bien hecho.',
  estado: { disponible: 'Disponible', pronto: 'Pronto' },
  otro: '¿Tienes otro oficio?',
  otroEnlace: 'Cuéntanos en tu perfil',
} as const

export const listaMunicipios = (() => {
  const nombres = MUNICIPIOS.map((m) => m.nombre)
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}.`
})()

export const PREGUNTAS = {
  titulo: 'Preguntas frecuentes',
  lista: [
    {
      p: '¿Cuánto cuesta?',
      r: 'Ves un precio desde. El precio final te lo confirmamos antes de agendar, según el tamaño y el estado del lugar.',
    },
    {
      p: '¿Cómo pago?',
      r: 'Por transferencia, cuando el precio ya está confirmado. Luego subes el comprobante. Por ahora no aceptamos efectivo ni tarjeta.',
    },
    {
      p: '¿Qué pasa con mis datos y mi DPI?',
      r: `Pedimos solo lo necesario para el servicio. Tu DPI se borra a los ${FIXO_CONFIG.retencionDpiDias} días.`,
    },
    {
      p: '¿Dónde atienden?',
      r: `En ${MUNICIPIOS.length} municipios del departamento de Guatemala: ${listaMunicipios}`,
    },
    {
      p: '¿Puedo cancelar?',
      r: 'Sí, antes de que empiece el servicio. Fixer te confirma la política final al agendar.',
    },
    {
      p: '¿Cómo me asignan servicios si ofrezco mi oficio?',
      r: 'Según tu perfil, tu zona y tu horario. Compartir tu perfil no garantiza servicios, pero te llamamos cuando hay uno cerca.',
    },
    {
      p: '¿Qué oficios vienen después?',
      r: 'Plomería, electricidad y albañilería. Si tienes otro oficio, cuéntanos en tu perfil.',
    },
  ],
} as const

export const CTA_FINAL = {
  titulo: 'Pide tu primera limpieza.',
  texto: 'Te confirmamos el precio antes de agendar.',
} as const

type ClaveCta = 'sin_sesion' | 'cliente' | 'equipo' | 'proveedor'

export const CTA_POR_SESION: Record<
  ClaveCta,
  {
    principal: { texto: string; href: string }
    secundario: { texto: string; href?: string; accion?: 'ingresar_dialogo' }
    navPanel?: { texto: string; href: string }
    navProveedor?: { texto: string; href: string }
  }
> = {
  sin_sesion: {
    principal: { texto: 'Crear cuenta', href: '/ingresar?modo=crear' },
    secundario: { texto: 'Ingresar', accion: 'ingresar_dialogo' },
  },
  cliente: {
    principal: { texto: 'Pide una limpieza', href: '/solicitar' },
    secundario: { texto: 'Mi hogar', href: '/mi-hogar' },
  },
  equipo: {
    principal: { texto: 'Crear cuenta', href: '/ingresar?modo=crear' },
    secundario: { texto: 'Ingresar', accion: 'ingresar_dialogo' },
    navPanel: { texto: 'Ir al panel', href: '/panel/resumen' },
  },
  proveedor: {
    principal: { texto: 'Crear cuenta', href: '/ingresar?modo=crear' },
    secundario: { texto: 'Ingresar', accion: 'ingresar_dialogo' },
    navProveedor: { texto: 'Mis servicios', href: '/proveedor' },
  },
}

export const BOTONES = {
  ingresar: 'Ingresar',
  crearCuenta: 'Crear cuenta',
  otraPestana: '(se abre en otra pestaña)',
} as const

export const INGRESAR = {
  titulo: 'Ingresar',
  texto: 'Escribe el número de WhatsApp con el que pediste tu servicio.',
  etiqueta: 'Tu número de WhatsApp',
  ayuda: '8 dígitos, sin +502.',
  boton: 'Ver mi servicio',
  buscando: 'Buscando…',
  cerrar: 'Cerrar',
  errorFormato: 'Escribe un número de Guatemala de 8 dígitos.',
  sinServicios: 'No encontramos servicios con ese número.',
  invitacion: 'Pide tu primera limpieza',
  equipo: '¿Eres del equipo Fixer?',
  equipoEnlace: 'Entra al panel',
} as const

export const PIE = {
  whatsapp: `WhatsApp ${WHATSAPP_VISIBLE}`,
  terminos: 'Términos',
  privacidad: 'Privacidad',
  derechos: '© 2026 Fixer · Guatemala',
} as const
