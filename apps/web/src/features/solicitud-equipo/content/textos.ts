/** Textos del panel para pedir a nombre de un cliente que llamó. Frases cortas. */
import type { PasoEquipo } from '../model/flujo'

export const NUEVA = {
  titulo: 'Nueva solicitud',
  texto: 'Para clientes que llaman por teléfono.',
  boton: 'Nueva solicitud',
  continuar: 'Continuar',
  atras: 'Atrás',
  crear: 'Crear solicitud',
  creando: 'Creando…',
  sinPermiso: 'Solo agentes y admin pueden pedir a nombre de un cliente.',
} as const

export const NOMBRE_PASO: Record<PasoEquipo, string> = {
  cliente: 'Cliente',
  casa: 'Casa',
  servicio: 'Servicio',
  cuando: 'Fecha y turno',
  revisa: 'Revisa y crea',
}

export const CLIENTE = {
  buscar: 'Buscar por nombre o teléfono',
  buscarAyuda: 'Escribe al menos 3 letras o números.',
  sinResultados: 'No encontramos a nadie con esa búsqueda.',
  resultados: 'Clientes encontrados',
  elige: 'Elige un cliente o crea uno nuevo.',
  nuevoTitulo: 'Cliente nuevo',
  nuevoTexto: 'Lo creamos a su nombre. No le pedimos código: entra después con su teléfono.',
  nombre: 'Nombre y apellido',
  telefono: 'Teléfono',
  telefonoAyuda: '8 dígitos.',
  crear: 'Crear cliente',
  creando: 'Creando…',
} as const

export const CASA = {
  dialogo: (nombre: string) => `La guardamos en la cuenta de ${nombre}. La ubicación exacta la fija el cliente desde su teléfono.`,
} as const

export const REVISA = {
  para: 'Para',
  privacidad: (nombre: string) =>
    `${nombre} acepta el aviso de privacidad cuando entre con su teléfono por primera vez.`,
  resumen: (nombre: string) => `Solicitud de ${nombre}`,
} as const

export const POR_TELEFONO = 'Pedida por teléfono'
