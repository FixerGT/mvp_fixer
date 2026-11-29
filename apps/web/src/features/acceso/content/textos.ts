/** Textos de las tres entradas. Tú, frases cortas, lenguaje de negocio. */
import { REGLAS_ACCESO, type TipoCuenta } from '@fixer/domain'

export interface TextosEntrada {
  titulo: string
  texto: string
}

export const ENTRADAS: Record<TipoCuenta | 'cliente-nuevo', TextosEntrada> = {
  cliente: { titulo: 'Entra con tu teléfono', texto: 'Te mandamos un código. Sin contraseñas.' },
  'cliente-nuevo': { titulo: 'Crea tu cuenta', texto: 'Empieza con tu teléfono. Te mandamos un código.' },
  proveedor: { titulo: 'Mis servicios', texto: 'Entra con el teléfono que registraste con Fixer.' },
  equipo: { titulo: 'Entrar al panel', texto: 'Solo para quien trabaja en Fixer.' },
}

export const CODIGO = {
  telefono: 'Teléfono',
  telefonoAyuda: '8 dígitos.',
  pedir: 'Recibir código',
  pidiendo: 'Enviando…',
  titulo: 'Escribe el código',
  enviado: (telefono: string) => `Te lo mandamos al +502 ${telefono}.`,
  etiqueta: `Código de ${REGLAS_ACCESO.digitosCodigo} dígitos`,
  ayuda: `Vale por ${REGLAS_ACCESO.minutosValidezCodigo} minutos.`,
  entrar: 'Entrar',
  entrando: 'Entrando…',
  otro: 'Pedir otro código',
  otroEnviado: 'Te mandamos un código nuevo.',
  cambiar: 'Cambiar teléfono',
  pruebaTexto: 'Modo de prueba: no mandamos mensajes.',
  pruebaCodigo: 'Tu código',
} as const

export const ALTA = {
  nombreTitulo: '¿Cómo te llamas?',
  nombreTexto: 'Así sabemos a quién atender.',
  nombre: 'Tu nombre',
  continuar: 'Continuar',
  casaTitulo: 'Tu primera casa',
  casaTexto: 'La guardamos para no pedírtela cada vez.',
  crear: 'Crear cuenta',
  creando: 'Creando…',
  atras: 'Atrás',
} as const
