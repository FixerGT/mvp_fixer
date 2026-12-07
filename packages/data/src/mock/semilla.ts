import {
  SERVICIOS_INICIALES,
  disponibilidadPorDefecto,
  type Disponibilidad,
  type Proveedor,
  type ReputacionBase,
  type UsuarioInterno,
} from '@fixer/domain'
import type { EstadoDemo } from './mock-repository'

/**
 * Teléfono ficticio para quien revisa el piloto. El mismo número entra al panel y al personal.
 * En clientes no hay cuenta: la primera vez registra sus datos. El código no vive aquí.
 */
export const TELEFONO_PRUEBA = '55550900'

/** Equipo de prueba. Entra en /equipo/entrar con su teléfono ficticio 5555-02xx y un código. */
export const USUARIOS_DEMO: UsuarioInterno[] = [
  { id: 'u-andrea', nombre: 'Andrea Ramírez', telefono: '55550201', rol: 'admin', activo: true },
  { id: 'u-lucia', nombre: 'Lucía Pérez', telefono: '55550202', rol: 'agente', activo: true },
  { id: 'u-prueba', nombre: 'Cuenta de prueba', telefono: TELEFONO_PRUEBA, rol: 'admin', activo: true },
]

/** Personal aprobado en municipios distintos, teléfono ficticio 5555-01xx. */
export const PROVEEDORES_DEMO: Proveedor[] = [
  {
    id: 'p-prueba',
    nombre: 'Cuenta de prueba',
    telefono: TELEFONO_PRUEBA,
    municipios: ['guatemala', 'mixco'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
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
  {
    id: 'p-ana',
    nombre: 'Ana Tzul',
    telefono: '55550104',
    municipios: ['guatemala', 'fraijanes'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
  {
    id: 'p-lidia',
    nombre: 'Lidia Choc',
    telefono: '55550105',
    municipios: ['villa-nueva', 'san-miguel-petapa'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
  {
    id: 'p-julia',
    nombre: 'Julia Ajú',
    telefono: '55550106',
    municipios: ['mixco', 'san-juan-sacatepequez'],
    activo: true,
    foto: null,
    identidadVerificadaEn: '2026-01-01T00:00:00.000Z',
    reclamosPerdidos: 0,
  },
]

/**
 * Calificaciones previas del personal de prueba (suma de estrellas, cuántas y servicios hechos).
 * Ordenan a quién se le ofrece primero en «Fixer elige» y se ven en las ofertas. Las nuevas
 * calificaciones de los clientes se suman encima (`reputacionDe`).
 */
export const REPUTACION_SEMILLA: Record<string, ReputacionBase> = {
  'p-rosa': { estrellas: 96, calificaciones: 20, servicios: 25 },
  'p-marta': { estrellas: 83, calificaciones: 18, servicios: 22 },
  'p-carmen': { estrellas: 147, calificaciones: 30, servicios: 41 },
  'p-ana': { estrellas: 47, calificaciones: 10, servicios: 12 },
  'p-lidia': { estrellas: 36, calificaciones: 8, servicios: 9 },
  'p-julia': { estrellas: 0, calificaciones: 0, servicios: 0 },
}

const SEMILLA_DISPONIBILIDAD = '2026-11-25T15:00:00.000Z'

/**
 * Disponibilidad distinta para que la demo la muestre. Las demás personas usan la de por
 * defecto (lunes a sábado, los dos turnos, sus municipios).
 *  - Julia solo trabaja en Mixco, en la mañana de martes a viernes y todo el sábado.
 *  - Lidia está en pausa: no recibe ofrecimientos ni ve trabajos nuevos.
 */
export function disponibilidadesSemilla(): Record<string, Disponibilidad> {
  return {
    'p-julia': {
      proveedorId: 'p-julia',
      semana: { 0: [], 1: [], 2: ['manana'], 3: ['manana'], 4: ['manana'], 5: ['manana'], 6: ['manana', 'tarde'] },
      municipios: ['mixco'],
      diasLibres: [],
      enPausa: false,
      actualizadaEn: SEMILLA_DISPONIBILIDAD,
    },
    'p-lidia': {
      ...disponibilidadPorDefecto('p-lidia', ['villa-nueva', 'san-miguel-petapa'], SEMILLA_DISPONIBILIDAD),
      enPausa: true,
    },
  }
}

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
    reputaciones: REPUTACION_SEMILLA,
    disponibilidades: disponibilidadesSemilla(),
  }
}