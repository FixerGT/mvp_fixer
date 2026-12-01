import { PROVEEDORES_DEMO, USUARIOS_DEMO } from '@fixer/data'
import { SERVICIOS_INICIALES } from '@fixer/domain'
import type { Ejecutor } from './conexion'
import { proveedores, servicios, usuarios } from './esquema'

/**
 * Semilla mínima, la misma de la demo: catálogo de limpieza, 2 personas del equipo y 3 del
 * personal aprobado, con teléfonos ficticios 5555-01xx y 5555-02xx. Sin clientes ni solicitudes.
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
}
