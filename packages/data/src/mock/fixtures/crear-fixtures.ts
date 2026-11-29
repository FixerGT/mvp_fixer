import { SERVICIOS_INICIALES } from '@fixer/domain'
import type { EstadoDemo } from '../mock-repository'
import { PROVEEDORES_DEMO, USUARIOS_DEMO } from '../semilla'

/** Datos abundantes solo para pruebas automáticas (sin clientes en la semilla por defecto). */
export function crearMockConFixtures(): EstadoDemo {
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