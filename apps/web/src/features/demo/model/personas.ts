import type { NuevoHogarInput, TipoCuenta } from '@fixer/domain'
import { RUTAS } from '@/shared/lib/rutas'

/**
 * Personas del recorrido. Los teléfonos del equipo y del personal salen de la semilla
 * (`packages/data/src/mock/semilla.ts`). Gabriela no está en la semilla: si no tiene
 * cuenta, el atajo la crea con su casa de ejemplo (dirección y teléfono ficticios).
 */
export const PERSONAS = ['gabriela', 'andrea', 'lucia', 'rosa'] as const
export type PersonaId = (typeof PERSONAS)[number]

export interface PersonaDemo {
  id: PersonaId
  /** Nombre completo, como queda en la cuenta. */
  nombre: string
  /** Nombre corto para los botones: «Entrar como Gabriela». */
  corto: string
  /** Qué papel tiene en Fixer. */
  papel: string
  tipo: TipoCuenta
  telefono: string
  /** A dónde lleva «Entrar como…». */
  destino: string
}

export const PERSONAS_DEMO: Record<PersonaId, PersonaDemo> = {
  gabriela: {
    id: 'gabriela',
    nombre: 'Gabriela Castillo',
    corto: 'Gabriela',
    papel: 'Cliente',
    tipo: 'cliente',
    telefono: '41230011',
    destino: RUTAS.miHogar,
  },
  andrea: {
    id: 'andrea',
    nombre: 'Andrea Ramírez',
    corto: 'Andrea',
    papel: 'Equipo · administra',
    tipo: 'equipo',
    telefono: '55550201',
    destino: RUTAS.panel,
  },
  lucia: {
    id: 'lucia',
    nombre: 'Lucía Pérez',
    corto: 'Lucía',
    papel: 'Equipo · atiende solicitudes',
    tipo: 'equipo',
    telefono: '55550202',
    destino: RUTAS.panel,
  },
  rosa: {
    id: 'rosa',
    nombre: 'Rosa Méndez',
    corto: 'Rosa',
    papel: 'Personal de limpieza',
    tipo: 'proveedor',
    telefono: '55550101',
    destino: RUTAS.personal,
  },
}

/** Ids de las cuentas de la semilla (equipo y personal). */
export const CUENTA_SEMILLA: Partial<Record<PersonaId, string>> = {
  andrea: 'u-andrea',
  lucia: 'u-lucia',
  rosa: 'p-rosa',
}

/**
 * Casa de ejemplo de Gabriela: en zona 10 de Guatemala (zona cubierta), de un nivel, con su pin.
 * Dirección ficticia.
 */
export const CASA_GABRIELA: NuevoHogarInput = {
  alias: 'Mi casa',
  tipo: 'casa',
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: true,
  ubicacion: { municipioId: 'guatemala', zona: 10 },
  privado: {
    direccion: '13 calle 15-20, colonia de ejemplo',
    referencias: 'Portón negro frente al parque',
    acceso: { tipo: 'garita', instrucciones: 'Avisar en garita que vienes de Fixer.' },
    coordenadas: { lat: 14.5925, lng: -90.4865 },
    personasDeConfianza: [],
  },
}
