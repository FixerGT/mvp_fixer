import { PROVEEDORES_DEMO, USUARIOS_DEMO } from '@fixer/data'
import { REPUTACION_SEMILLA, disponibilidadesSemilla } from '@fixer/data/pasos'
import { SERVICIOS_INICIALES } from '@fixer/domain'
import type { Ejecutor } from './conexion'
import { disponibilidades, proveedores, reputaciones, servicios, usuarios } from './esquema'

/**
 * Semilla mínima, la misma de la demo: catálogo de limpieza, 2 personas del equipo y 3 del
 * personal aprobado, con teléfonos ficticios 5555-01xx y 5555-02xx. Sin clientes ni solicitudes. Con las calificaciones previas y la disponibilidad de la demo.
 * Se puede correr varias veces: no pisa lo que ya existe.
 * Los municipios y turnos viven en `@fixer/domain` (catálogo fijo), no en la base.
 */
export async function sembrar(db: Ejecutor): Promise<void> {
  await db
    .insert(servicios)
    .values(
      SERVICIOS_INICIALES.map((s, orden) => ({ id: s.id, orden, activo: s.activo, datos: s })),
    )
    .onConflictDoNothing()
  await db.insert(usuarios).values(USUARIOS_DEMO).onConflictDoNothing()
  await db.insert(proveedores).values(PROVEEDORES_DEMO).onConflictDoNothing()
  // Calificaciones previas y disponibilidad de la demo (Julia solo en Mixco, Lidia en pausa).
  await db
    .insert(reputaciones)
    .values(Object.entries(REPUTACION_SEMILLA).map(([proveedorId, datos]) => ({ proveedorId, datos })))
    .onConflictDoNothing()
  await db
    .insert(disponibilidades)
    .values(
      Object.entries(disponibilidadesSemilla()).map(([proveedorId, datos]) => ({ proveedorId, datos })),
    )
    .onConflictDoNothing()
}
