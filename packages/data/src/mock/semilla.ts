import { SERVICIOS_INICIALES, type Proveedor, type UsuarioInterno } from '@fixer/domain'
import type { EstadoDemo } from './mock-repository'

/** Equipo de prueba. Entra en /equipo/entrar con su teléfono ficticio 5555-02xx y un código. */
export const USUARIOS_DEMO: UsuarioInterno[] = [
  { id: 'u-andrea', nombre: 'Andrea Ramírez', telefono: '55550201', rol: 'admin', activo: true },
  { id: 'u-lucia', nombre: 'Lucía Pérez', telefono: '55550202', rol: 'agente', activo: true },
]

/** Tres proveedores aprobados, municipios distintos, teléfono ficticio 5555-01xx. */
export const PROVEEDORES_DEMO: Proveedor[] = [
  {
    id: 'p-rosa',
    nombre: 'Rosa Méndez',
    telefono: '55550101',
    municipios: ['mixco', 'guatemala'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
  {
    id: 'p-marta',
    nombre: 'Marta Coyoy',
    telefono: '55550102',
    municipios: ['villa-nueva'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
  {
    id: 'p-carmen',
    nombre: 'Carmen Xicará',
    telefono: '55550103',
    municipios: ['guatemala', 'santa-catarina-pinula'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
]

/** Semilla vacía para la demo: sin clientes ni solicitudes de ejemplo. */
export function crearSemilla(): EstadoDemo {
  return {
    version: 1,
    contador: 0,
    solicitudes: [],
    proveedores: PROVEEDORES_DEMO,
    usuarios: USUARIOS_DEMO,
    servicios: [...SERVICIOS_INICIALES],
    bitacora: [],
    idempotencia: {},
    postulaciones: [],
    clientes: [],
    hogares: [],
    codigosAcceso: [],
    sesiones: [],
    permisosAlta: [],
  }
}