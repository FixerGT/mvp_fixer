/**
 * Rutas que se usan desde varias features. Si una cambia, se cambia aquí.
 * El enlace viejo `/ingresar?modo=crear` redirige a `/crear-cuenta` (next.config.ts).
 */
export const RUTAS = {
  inicio: '/',
  ingresar: '/ingresar',
  crearCuenta: '/crear-cuenta',
  miHogar: '/mi-hogar',
  misDatos: '/mi-hogar/datos',
  avisos: '/mi-hogar/avisos',
  historial: '/mi-hogar/historial',
  solicitar: '/solicitar',
  trabaja: '/trabaja',
  estadoPostulacion: '/trabaja/estado',
  entrarPersonal: '/proveedor/entrar',
  personal: '/proveedor',
  trabajosCerca: '/proveedor/trabajos',
  agendaPersonal: '/proveedor/agenda',
  ganancias: '/proveedor/ganancias',
  calificaciones: '/proveedor/calificaciones',
  disponibilidad: '/proveedor/disponibilidad',
  datosPersonal: '/proveedor/datos',
  entrarEquipo: '/equipo/entrar',
  panel: '/panel',
  panelResumen: '/panel/resumen',
  calendario: '/panel/calendario',
  clientes: '/panel/clientes',
  reportes: '/panel/reportes',
  nuevaPorTelefono: '/panel/solicitudes/nueva',
  bitacora: '/panel/bitacora',
  cuentaPanel: '/panel/cuenta',
  demo: '/demo',
} as const

/** Modo de prueba: datos en el navegador y el código de acceso en pantalla. */
export function modoPrueba(): boolean {
  return process.env.NEXT_PUBLIC_FIXER_MOCK === '1'
}
