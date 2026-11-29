/** Textos de la cuenta del cliente. Tú, frases cortas, lenguaje de negocio. */
import { REGLAS_ACCESO } from '@fixer/domain'

export const ENTRAR = {
  telefono: {
    titulo: 'Entra con tu WhatsApp',
    texto: 'Te mandamos un código. Sin contraseñas.',
    etiqueta: 'Tu número de WhatsApp',
    ayuda: '8 dígitos.',
    boton: 'Recibir código',
    enviando: 'Enviando…',
    pistaDemo: 'Para probar, usa el número de Gabriela Castillo:',
    usarPista: 'Usar 4123 0011',
  },
  codigo: {
    titulo: 'Escribe el código',
    texto: (telefono: string) => `Lo mandamos por WhatsApp al +502 ${telefono}.`,
    etiqueta: `Código de ${REGLAS_ACCESO.digitosCodigo} dígitos`,
    ayuda: `Vale por ${REGLAS_ACCESO.minutosValidezCodigo} minutos.`,
    avisoDemo: 'En la demo te mostramos el código aquí. En Fixer te llega por WhatsApp.',
    tuCodigo: 'Tu código',
    boton: 'Entrar',
    entrando: 'Entrando…',
    otroCodigo: 'Pedir otro código',
    otroEnviado: 'Te mandamos un código nuevo.',
    cambiarNumero: 'Cambiar número',
  },
  nombre: {
    titulo: '¿Cómo te llamas?',
    texto: 'Así te saludamos y sabemos a quién atender.',
    etiqueta: 'Tu nombre',
    boton: 'Continuar',
    guardando: 'Guardando…',
  },
} as const

export const ZONA = {
  saludo: (nombre: string) => (nombre ? `Hola, ${nombre}` : 'Hola'),
  secciones: [
    { href: '/mi', texto: 'Solicitudes' },
    { href: '/mi/direcciones', texto: 'Direcciones' },
    { href: '/mi/datos', texto: 'Mis datos' },
  ],
  navegacion: 'Tu cuenta',
} as const

export const SOLICITUDES = {
  titulo: 'Mis solicitudes',
  pedir: 'Pedir un servicio',
  vacio: 'Aún no tienes solicitudes.',
  vacioTexto: 'Cuando pidas una limpieza, aquí ves cómo va.',
  ver: 'Ver detalle',
} as const

export const DIRECCIONES = {
  titulo: 'Mis direcciones',
  texto: 'Elige una al pedir un servicio y no la escribes otra vez.',
  agregar: 'Agregar dirección',
  vacio: 'Aún no tienes direcciones guardadas.',
  editar: 'Editar',
  quitar: 'Quitar',
  nueva: 'Nueva dirección',
  editando: (alias: string) => `Editar «${alias}»`,
  alias: 'Nombre de la dirección',
  aliasAyuda: 'Por ejemplo: Casa, Oficina, Casa de mamá.',
  guardar: 'Guardar dirección',
  guardando: 'Guardando…',
  cancelar: 'Cancelar',
  guardada: 'Dirección guardada.',
  quitada: 'Dirección quitada.',
  avisoVerificar:
    'Si cambias el municipio, la zona o la dirección, la verificamos otra vez antes del próximo servicio.',
  seVerificaraOtraVez: 'Cambiaste el lugar: la verificaremos otra vez.',
  confirmarTitulo: (alias: string) => `¿Quitar «${alias}»?`,
  confirmarTexto: 'Ya no aparecerá al pedir un servicio. Tus solicitudes de antes no cambian.',
  confirmar: 'Sí, quitar',
  volver: 'No, volver',
} as const

export const DATOS = {
  titulo: 'Mis datos',
  texto: 'Qué guardamos, para qué, quién lo ve y por cuánto tiempo.',
  cuenta: 'Tu cuenta',
  nombre: 'Nombre',
  telefono: 'WhatsApp',
  paraQue: 'Para qué',
  quienLoVe: 'Quién lo ve',
  donde: 'Dónde se guarda',
  cuantoTiempo: 'Cuánto tiempo',
  opcional: 'Opcional',
  plazoPorConfirmar: 'Plazo por confirmar',
  noPedimos: 'Lo que no pedimos',
  salir: 'Salir',
  saliendo: 'Saliendo…',
} as const

export const ENCABEZADO = {
  entrar: 'Entrar',
  miCuenta: 'Mi cuenta',
} as const
