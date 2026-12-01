import type { Cliente, EventoBitacora, Hogar, Proveedor, UsuarioInterno } from '@fixer/domain'
import type {
  bitacora,
  clientes,
  hogares,
  hogaresPrivado,
  proveedores,
  usuarios,
} from '../db/esquema'

/** Filas de la base ↔ objetos del dominio. Sin reglas: solo forma. */

type FilaCliente = typeof clientes.$inferSelect
type FilaHogar = typeof hogares.$inferSelect
type FilaPrivado = typeof hogaresPrivado.$inferSelect

export function clienteDeFila(f: FilaCliente): Cliente {
  return {
    id: f.id,
    nombre: f.nombre,
    telefono: f.telefono,
    correo: f.correo,
    ...(f.altaPorEquipo ? { altaPorEquipo: f.altaPorEquipo } : {}),
    ...(f.privacidadAceptadaEn
      ? { privacidadAceptadaEn: f.privacidadAceptadaEn }
      : f.privacidadPendiente
        ? { privacidadAceptadaEn: null }
        : {}),
  }
}

export function hogarDeFilas(h: FilaHogar, p: FilaPrivado): Hogar {
  return {
    id: h.id,
    clienteId: h.clienteId,
    alias: h.alias,
    tipo: h.tipo,
    habitaciones: h.habitaciones,
    banos: h.banos,
    niveles: h.niveles,
    mascotas: h.mascotas,
    ubicacion: { municipioId: h.municipioId, zona: h.zona },
    privado: {
      direccion: p.direccion,
      referencias: p.referencias,
      acceso: p.acceso,
      coordenadas: p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null,
      personasDeConfianza: p.personasDeConfianza,
    },
    archivada: h.archivada,
    creadaEn: h.creadaEn,
    actualizadaEn: h.actualizadaEn,
    ...(h.verificacion ? { verificacion: h.verificacion.valor } : {}),
  }
}

export function filasDeHogar(h: Hogar): { hogar: FilaHogar; privado: FilaPrivado } {
  return {
    hogar: {
      id: h.id,
      clienteId: h.clienteId,
      alias: h.alias,
      tipo: h.tipo,
      habitaciones: h.habitaciones,
      banos: h.banos,
      niveles: h.niveles,
      mascotas: h.mascotas,
      municipioId: h.ubicacion.municipioId,
      zona: h.ubicacion.zona,
      archivada: h.archivada,
      verificacion: h.verificacion === undefined ? null : { valor: h.verificacion },
      creadaEn: h.creadaEn,
      actualizadaEn: h.actualizadaEn,
    },
    privado: {
      hogarId: h.id,
      direccion: h.privado.direccion,
      referencias: h.privado.referencias,
      acceso: h.privado.acceso,
      lat: h.privado.coordenadas?.lat ?? null,
      lng: h.privado.coordenadas?.lng ?? null,
      personasDeConfianza: h.privado.personasDeConfianza,
    },
  }
}

export function proveedorDeFila(f: typeof proveedores.$inferSelect): Proveedor {
  return {
    id: f.id,
    nombre: f.nombre,
    telefono: f.telefono,
    municipios: f.municipios,
    activo: f.activo,
    foto: f.foto,
    identidadVerificadaEn: f.identidadVerificadaEn,
    reclamosPerdidos: f.reclamosPerdidos,
  }
}

export function usuarioDeFila(f: typeof usuarios.$inferSelect): UsuarioInterno {
  return { id: f.id, nombre: f.nombre, telefono: f.telefono, rol: f.rol, activo: f.activo }
}

export function eventoDeFila(f: typeof bitacora.$inferSelect): EventoBitacora {
  return {
    id: f.id,
    en: f.en,
    actor: f.actor,
    accion: f.accion,
    entidad: f.entidad as EventoBitacora['entidad'],
    entidadId: f.entidadId,
    antes: f.antes ?? null,
    despues: f.despues ?? null,
  }
}
