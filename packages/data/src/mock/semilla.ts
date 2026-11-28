import {
  FIXO_CONFIG,
  SERVICIOS_INICIALES,
  aplicar,
  crearSolicitud,
  hoyEnGuatemala,
  nuevaSolicitudSchema,
  sumarDias,
  type Accion,
  type Actor,
  type EventoBitacora,
  type NuevaSolicitudInput,
  type Proveedor,
  type Solicitud,
  type UsuarioInterno,
} from '@fixer/domain'
import type { EstadoDemo } from './mock-repository'

/** Datos de EJEMPLO para la demo. Nombres y teléfonos ficticios. */
export const USUARIOS_DEMO: UsuarioInterno[] = [
  { id: 'u-andrea', nombre: 'Andrea Ramírez', rol: 'admin', activo: true },
  { id: 'u-lucia', nombre: 'Lucía Pérez', rol: 'agente', activo: true },
  { id: 'u-jorge', nombre: 'Jorge Sic', rol: 'agente', activo: true },
]

export const PROVEEDORES_DEMO: Proveedor[] = [
  { id: 'p-rosa', nombre: 'Rosa Méndez', telefono: '55010101', municipios: ['mixco', 'guatemala', 'villa-nueva'], activo: true },
  { id: 'p-marta', nombre: 'Marta Coyoy', telefono: '55020202', municipios: ['guatemala', 'santa-catarina-pinula', 'fraijanes', 'san-jose-pinula'], activo: true },
  { id: 'p-carmen', nombre: 'Carmen Xicará', telefono: '55030303', municipios: ['villa-nueva', 'san-miguel-petapa', 'amatitlan', 'villa-canales'], activo: true },
  { id: 'p-ernesto', nombre: 'Ernesto Ajú', telefono: '55040404', municipios: ['guatemala', 'mixco', 'chinautla'], activo: true },
  { id: 'p-teresa', nombre: 'Teresa López', telefono: '55050505', municipios: ['san-juan-sacatepequez', 'san-pedro-sacatepequez', 'san-raymundo'], activo: false },
]

const LUCIA: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const JORGE: Actor = { tipo: 'agente', id: 'u-jorge', nombre: 'Jorge Sic' }
const CLIENTE: Actor = { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' }

interface Guion {
  datos: Omit<NuevaSolicitudInput, 'idempotencyKey' | 'aceptaPrivacidad' | 'fecha'> & { enDias: number }
  /** Horas atrás en que se creó. */
  creadaHace: number
  pasos: Array<[Actor, Accion]>
}

const casa = (habitaciones: number, banos: number, niveles = 1, mascotas = false, notas = '') => ({
  tipo: 'casa' as const,
  habitaciones,
  banos,
  niveles,
  mascotas,
  notas,
})
const apto = (habitaciones: number, banos: number, notas = '') => ({
  tipo: 'apartamento' as const,
  habitaciones,
  banos,
  niveles: 1,
  mascotas: false,
  notas,
})

const archivo = { nombre: 'boleta-transferencia.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 184_000 }
const cot = (q: number, detalle: string): [Actor, Accion] => [LUCIA, { tipo: 'cotizar', montoCentavos: q * 100, detalle }]
const acepta = (version = 1): [Actor, Accion] => [CLIENTE, { tipo: 'aceptar_cotizacion', version }]
const paga = (): [Actor, Accion] => [CLIENTE, { tipo: 'subir_comprobante', archivo }]
const verifica = (): [Actor, Accion] => [LUCIA, { tipo: 'verificar_comprobante' }]
const asigna = (p: string): [Actor, Accion] => [JORGE, { tipo: 'asignar', proveedorId: p }]

const GUIONES: Guion[] = [
  {
    creadaHace: 24 * 8,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'guatemala', zona: 15, direccion: '13 calle 5-40, Vista Hermosa I', referencias: 'Portón negro', inmueble: casa(3, 2, 2, true, 'Un perro tranquilo'), turno: 'manana', cliente: { nombre: 'Gabriela Castillo', telefono: '41230011' }, enDias: -5 },
    pasos: [cot(650, 'Profunda, casa de 2 niveles, 3 habitaciones'), acepta(), paga(), verifica(), asigna('p-marta'), [JORGE, { tipo: 'iniciar' }], [JORGE, { tipo: 'finalizar' }], [LUCIA, { tipo: 'registrar_llamada', resultado: 'conforme', nota: 'Muy contenta, quiere repetir cada mes.' }], [LUCIA, { tipo: 'cerrar' }], [CLIENTE, { tipo: 'evaluar', estrellas: 5, comentario: 'Puntual y muy ordenada.' }]],
  },
  {
    creadaHace: 24 * 4,
    datos: { servicioId: 'limpieza-basica', municipioId: 'mixco', zona: 4, direccion: 'Residenciales San José, casa 12', referencias: 'Frente al parque', inmueble: casa(2, 1), turno: 'tarde', cliente: { nombre: 'Luis Fernando Ortiz', telefono: '52340022' }, enDias: -1 },
    pasos: [cot(300, 'Básica, casa de 2 habitaciones'), acepta(), paga(), verifica(), asigna('p-rosa'), [JORGE, { tipo: 'iniciar' }], [JORGE, { tipo: 'finalizar' }]],
  },
  {
    creadaHace: 24 * 3,
    datos: { servicioId: 'limpieza-basica', municipioId: 'guatemala', zona: 10, direccion: '4a avenida 12-59, edificio Torre Sol, apto 803', referencias: 'Avisar en garita', inmueble: apto(2, 2), turno: 'manana', cliente: { nombre: 'Sofía Herrera', telefono: '30110033' }, enDias: 0 },
    pasos: [cot(275, 'Básica, apartamento de 2 habitaciones'), acepta(), paga(), verifica(), asigna('p-ernesto'), [JORGE, { tipo: 'iniciar' }]],
  },
  {
    creadaHace: 50,
    datos: { servicioId: 'limpieza-mudanza', municipioId: 'villa-nueva', zona: null, direccion: 'Condominio Las Brisas, lote 8', referencias: 'Casa vacía, llaves con la vecina', inmueble: casa(3, 2, 2, false, 'Sin muebles'), turno: 'manana', cliente: { nombre: 'Andrés Pineda', telefono: '47780044' }, enDias: 1 },
    pasos: [cot(800, 'Mudanza, casa vacía de 2 niveles'), acepta(), paga(), verifica(), asigna('p-rosa')],
  },
  {
    creadaHace: 30,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'santa-catarina-pinula', zona: null, direccion: 'Km 14.5 carretera a El Salvador, Condado Concepción, casa 41', referencias: '', inmueble: casa(4, 3, 2), turno: 'tarde', cliente: { nombre: 'Mónica Aguilar', telefono: '58990055' }, enDias: 2 },
    pasos: [cot(900, 'Profunda, casa de 4 habitaciones'), acepta(), paga()],
  },
  {
    creadaHace: 26,
    datos: { servicioId: 'limpieza-basica', municipioId: 'mixco', zona: 1, direccion: '2a calle 3-15, colonia El Milagro', referencias: 'Casa celeste', inmueble: casa(2, 1), turno: 'manana', cliente: { nombre: 'Héctor Gómez', telefono: '33450066' }, enDias: 1 },
    pasos: [cot(300, 'Básica, casa de 2 habitaciones'), acepta(), paga(), verifica()],
  },
  {
    creadaHace: 20,
    datos: { servicioId: 'limpieza-recurrente', municipioId: 'guatemala', zona: 14, direccion: 'Avenida Las Américas 9-50, apto 5B', referencias: '', inmueble: apto(3, 2, 'Cada quince días'), turno: 'manana', cliente: { nombre: 'Paola Estrada', telefono: '42210077' }, enDias: 4 },
    pasos: [cot(320, 'Recurrente quincenal, precio por visita')],
  },
  {
    creadaHace: 6,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'san-miguel-petapa', zona: null, direccion: 'Villas de San Miguel, manzana C casa 7', referencias: 'Junto a la tienda', inmueble: casa(3, 2, 1, true), turno: 'tarde', cliente: { nombre: 'Karla Morales', telefono: '50120088' }, enDias: 3 },
    pasos: [],
  },
  {
    creadaHace: 1,
    datos: { servicioId: 'limpieza-basica', municipioId: 'guatemala', zona: 11, direccion: '25 avenida 7-30, Mariscal', referencias: 'Timbre no funciona, llamar', inmueble: casa(2, 1), turno: 'manana', cliente: { nombre: 'Rubén Choc', telefono: '31560099' }, enDias: 2 },
    pasos: [],
  },
  {
    creadaHace: 24 * 2,
    datos: { servicioId: 'limpieza-basica', municipioId: 'fraijanes', zona: null, direccion: 'Lomas de Pinares, casa 3', referencias: '', inmueble: casa(3, 2), turno: 'tarde', cliente: { nombre: 'Daniela Ruiz', telefono: '45670010' }, enDias: 1 },
    pasos: [cot(350, 'Básica, casa de 3 habitaciones'), [LUCIA, { tipo: 'cancelar', motivo: 'La clienta reprogramará para enero.' }]],
  },
]

/** Arma la semilla usando las mismas reglas del dominio, así que todo es consistente. */
export function crearSemilla(ahora: Date = new Date()): EstadoDemo {
  const hoy = hoyEnGuatemala(ahora)
  const solicitudes: Solicitud[] = []
  const bitacora: EventoBitacora[] = []
  let n = 0
  const id = () => `demo-${(++n).toString(36)}-${Math.random().toString(36).slice(2, 8)}`

  GUIONES.forEach((g, i) => {
    const t0 = ahora.getTime() - g.creadaHace * 3_600_000
    const { enDias, ...resto } = g.datos
    const datos = nuevaSolicitudSchema.parse({
      ...resto,
      fecha: sumarDias(hoy, enDias),
      idempotencyKey: crypto.randomUUID(),
      aceptaPrivacidad: true,
    })
    const creada = crearSolicitud(
      datos,
      { id: `sol-${i + 1}`, codigo: `FX-${String(i + 1).padStart(4, '0')}`, token: `demo-${i + 1}-${Math.random().toString(36).slice(2, 12)}` },
      { actor: CLIENTE, ahora: new Date(t0).toISOString() },
    )
    let s = creada.solicitud
    bitacora.push({ id: id(), ...creada.evento })
    g.pasos.forEach(([actor, accion], k) => {
      // Pasos repartidos entre la creación y ahora.
      const t = t0 + ((k + 1) * (ahora.getTime() - t0)) / (g.pasos.length + 1)
      const r = aplicar(s, accion, {
        actor,
        ahora: new Date(t).toISOString(),
        config: FIXO_CONFIG,
        solicitudes,
        proveedores: PROVEEDORES_DEMO,
      })
      if (!r.ok) throw new Error(`Semilla ${s.codigo} ${accion.tipo}: ${r.error.mensaje}`)
      s = r.valor.solicitud
      bitacora.push({ id: id(), ...r.valor.evento })
    })
    solicitudes.push(s)
  })

  bitacora.sort((a, b) => a.en.localeCompare(b.en))
  return {
    version: 1,
    contador: solicitudes.length,
    solicitudes,
    proveedores: PROVEEDORES_DEMO,
    usuarios: USUARIOS_DEMO,
    servicios: SERVICIOS_INICIALES,
    bitacora,
    idempotencia: {},
  }
}
