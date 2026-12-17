import { PROVEEDORES_DEMO, USUARIOS_DEMO } from '@fixer/data'
import { REPUTACION_SEMILLA, disponibilidadesSemilla } from '@fixer/data/pasos'
import { SERVICIOS_INICIALES } from '@fixer/domain'
import { eq, notInArray } from 'drizzle-orm'
import type { Ejecutor } from './conexion'
import { disponibilidades, proveedores, reputaciones, servicios, usuarios } from './esquema'

export type OpcionesSemilla = {
  /** Teléfono de 8 dígitos para el admin de la semilla (`u-andrea`). */
  adminTelefono?: string
  /** Producción: solo catálogo y el admin. Sin cuentas de demostración (equipo ni personal). */
  soloBase?: boolean
}

/**
 * Semilla mínima, la misma de la demo: catálogo de limpieza, 2 personas del equipo y 3 del
 * personal aprobado, con teléfonos ficticios 5555-01xx y 5555-02xx. Sin clientes ni solicitudes. Con las calificaciones previas y la disponibilidad de la demo.
 * Se puede correr varias veces: no pisa lo que ya existe, salvo el teléfono del admin si
 * viene `adminTelefono` (para el piloto desde `FIXER_ADMIN_TELEFONO`).
 * Los municipios y turnos viven en `@fixer/domain` (catálogo fijo), no en la base.
 */
export async function sembrar(db: Ejecutor, opciones: OpcionesSemilla = {}): Promise<void> {
  const adminTelefono = opciones.adminTelefono?.trim() || undefined
  const usuariosSemilla = USUARIOS_DEMO.filter((u) => !opciones.soloBase || u.id === 'u-andrea').map((u) =>
    u.id === 'u-andrea' && adminTelefono ? { ...u, telefono: adminTelefono } : u,
  )

  await db
    .insert(servicios)
    .values(
      SERVICIOS_INICIALES.map((s, orden) => ({ id: s.id, orden, activo: s.activo, datos: s })),
    )
    .onConflictDoNothing()
  // Servicios de versiones anteriores del catálogo: se apagan (no se borran, hay solicitudes que los citan).
  await db
    .update(servicios)
    .set({ activo: false })
    .where(notInArray(servicios.id, SERVICIOS_INICIALES.map((s) => s.id)))
  await db.insert(usuarios).values(usuariosSemilla).onConflictDoNothing()
  if (adminTelefono) {
    // Si la fila ya existía con el teléfono de la demo, lo actualiza al del entorno.
    await db.update(usuarios).set({ telefono: adminTelefono }).where(eq(usuarios.id, 'u-andrea'))
  }
  if (opciones.soloBase) return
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
