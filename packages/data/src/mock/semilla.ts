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
import { semillaPostulaciones } from './semilla-postulaciones'
import { semillaHogar, serviciosConPreciosEjemplo } from './semilla-hogar'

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
  { id: 'p-silvia', nombre: 'Silvia Batz', telefono: '55060606', municipios: ['guatemala', 'chinautla', 'san-pedro-ayampuc', 'palencia'], activo: true },
  { id: 'p-lidia', nombre: 'Lidia Tojín', telefono: '55070707', municipios: ['mixco', 'san-pedro-sacatepequez', 'san-juan-sacatepequez', 'san-raymundo'], activo: true },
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
const rechaza = (motivo: string): [Actor, Accion] => [LUCIA, { tipo: 'rechazar_comprobante', motivo }]
const evalua = (estrellas: 1 | 2 | 3 | 4 | 5, comentario: string): [Actor, Accion] => [CLIENTE, { tipo: 'evaluar', estrellas, comentario }]
const asigna = (p: string): [Actor, Accion] => [JORGE, { tipo: 'asignar', proveedorId: p }]

const GUIONES: Guion[] = [
  // ---- Gabriela Castillo (demo Mi hogar): activa + historial ----
  {
    creadaHace: 18,
    datos: {
      servicioId: 'limpieza-basica',
      municipioId: 'guatemala',
      zona: 10,
      direccion: 'Diagonal 6, edificio Acrópolis, apto 502',
      referencias: 'Entrada por el lobby norte',
      inmueble: apto(2, 2),
      turno: 'manana',
      cliente: { nombre: 'Gabriela Castillo', telefono: '41230011' },
      enDias: 2,
    },
    pasos: [cot(320, 'Básica, apartamento de 2 habitaciones en zona 10')],
  },
  {
    creadaHace: 24 * 5,
    datos: {
      servicioId: 'limpieza-recurrente',
      municipioId: 'guatemala',
      zona: 15,
      direccion: '13 calle 5-40, Vista Hermosa I',
      referencias: 'Portón negro',
      inmueble: casa(3, 2, 2, true, 'Un perro tranquilo'),
      turno: 'tarde',
      cliente: { nombre: 'Gabriela Castillo', telefono: '41230011' },
      enDias: -4,
    },
    pasos: [
      cot(275, 'Recurrente, visita quincenal'),
      acepta(),
      paga(),
      verifica(),
      asigna('p-rosa'),
      [JORGE, { tipo: 'iniciar' }],
      [JORGE, { tipo: 'finalizar' }],
      [LUCIA, { tipo: 'registrar_llamada', resultado: 'conforme', nota: 'Todo en orden.' }],
      [LUCIA, { tipo: 'cerrar' }],
      evalua(4, 'Muy buena limpieza en la cocina.'),
    ],
  },
  // ---- Cerradas: ciclo completo, hace 1–2 semanas ----
  {
    creadaHace: 24 * 14,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'guatemala', zona: 15, direccion: '13 calle 5-40, Vista Hermosa I', referencias: 'Portón negro', inmueble: casa(3, 2, 2, true, 'Un perro tranquilo'), turno: 'manana', cliente: { nombre: 'Gabriela Castillo', telefono: '41230011' }, enDias: -12 },
    pasos: [cot(650, 'Profunda, casa de 2 niveles, 3 habitaciones'), acepta(), paga(), verifica(), asigna('p-marta'), [JORGE, { tipo: 'iniciar' }], [JORGE, { tipo: 'finalizar' }], [LUCIA, { tipo: 'registrar_llamada', resultado: 'conforme', nota: 'Muy contenta, quiere repetir cada mes.' }], [LUCIA, { tipo: 'cerrar' }], evalua(5, 'Puntual y muy ordenada.')],
  },
  {
    creadaHace: 24 * 11,
    datos: { servicioId: 'limpieza-basica', municipioId: 'mixco', zona: 4, direccion: 'Residenciales San José, casa 12', referencias: 'Frente al parque', inmueble: casa(2, 1), turno: 'tarde', cliente: { nombre: 'Alejandro Xoyón', telefono: '52340022' }, enDias: -9 },
    pasos: [cot(350, 'Básica, casa de 2 habitaciones'), acepta(), paga(), rechaza('La boleta salió cortada y no se lee el monto.'), paga(), verifica(), asigna('p-rosa'), [JORGE, { tipo: 'iniciar' }], [JORGE, { tipo: 'finalizar' }], [LUCIA, { tipo: 'registrar_llamada', resultado: 'conforme', nota: 'Todo bien. Pidió más tiempo en la cocina.' }], [LUCIA, { tipo: 'cerrar' }], evalua(4, 'Buen trabajo, solo faltó un rincón de la terraza.')],
  },
  {
    creadaHace: 24 * 8,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'guatemala', zona: 14, direccion: 'Avenida Las Américas 9-50, apto 5B', referencias: 'Avisar en recepción', inmueble: apto(3, 2, 'Entrada por el parqueo'), turno: 'manana', cliente: { nombre: 'Patricia de León', telefono: '42210077' }, enDias: -6 },
    pasos: [cot(450, 'Profunda, apartamento de 3 habitaciones'), cot(350, 'Ajuste: sin ventanas exteriores'), acepta(2), paga(), verifica(), asigna('p-ernesto'), [JORGE, { tipo: 'iniciar' }], [JORGE, { tipo: 'finalizar' }], [LUCIA, { tipo: 'registrar_llamada', resultado: 'no_contesta', nota: 'No contestó, se intentó a las 5 p. m.' }], [LUCIA, { tipo: 'registrar_llamada', resultado: 'conforme', nota: 'Contestó al día siguiente: todo en orden.' }], [LUCIA, { tipo: 'cerrar' }], evalua(5, 'Quedó impecable, la recomiendo.')],
  },
  // ---- Canceladas ----
  {
    creadaHace: 24 * 7,
    datos: { servicioId: 'limpieza-basica', municipioId: 'fraijanes', zona: null, direccion: 'Lomas de Pinares, casa 3', referencias: '', inmueble: casa(3, 2), turno: 'tarde', cliente: { nombre: 'Daniela Ruiz', telefono: '45670010' }, enDias: -3 },
    pasos: [cot(350, 'Básica, casa de 3 habitaciones'), [CLIENTE, { tipo: 'cancelar', motivo: 'Lo reprogramaré para enero.' }]],
  },
  {
    creadaHace: 24 * 6,
    datos: { servicioId: 'limpieza-recurrente', municipioId: 'guatemala', zona: 12, direccion: '7a avenida 2-45, colonia Santa Rosa', referencias: 'Casa esquinera', inmueble: casa(2, 1, 1, false, 'Cada semana'), turno: 'manana', cliente: { nombre: 'Rosario Tzoc', telefono: '56780055' }, enDias: -2 },
    pasos: [cot(275, 'Recurrente semanal, precio por visita'), [JORGE, { tipo: 'cancelar', motivo: 'Sin respuesta de la clienta después de varios intentos.' }]],
  },
  // ---- Finalizadas: falta cerrar ----
  {
    creadaHace: 100,
    datos: { servicioId: 'limpieza-basica', municipioId: 'mixco', zona: 2, direccion: '2a calle 3-15, colonia El Milagro', referencias: 'Casa celeste', inmueble: casa(2, 1), turno: 'tarde', cliente: { nombre: 'Luis Fernando Ortiz', telefono: '33450066' }, enDias: -1 },
    pasos: [cot(300, 'Básica, casa de 2 habitaciones'), acepta(), paga(), verifica(), asigna('p-lidia'), [JORGE, { tipo: 'iniciar' }], [JORGE, { tipo: 'finalizar' }], evalua(3, 'Quedó bien, pero llegaron un poco tarde.')],
  },
  {
    creadaHace: 54,
    datos: { servicioId: 'limpieza-basica', municipioId: 'chinautla', zona: null, direccion: 'Colonia Santa Cruz, 5a calle 2-18', referencias: 'Portón blanco', inmueble: casa(2, 1), turno: 'manana', cliente: { nombre: 'Luisa Coy', telefono: '30110033' }, enDias: 0 },
    pasos: [cot(275, 'Básica, casa de 2 habitaciones'), acepta(), paga(), verifica(), asigna('p-silvia'), [JORGE, { tipo: 'iniciar' }], [JORGE, { tipo: 'finalizar' }], [LUCIA, { tipo: 'registrar_llamada', resultado: 'no_contesta', nota: 'No contestó. Volver a llamar en la tarde.' }]],
  },
  // ---- En curso: hoy ----
  {
    creadaHace: 50,
    datos: { servicioId: 'limpieza-basica', municipioId: 'guatemala', zona: 10, direccion: '4a avenida 12-59, edificio Torre Sol, apto 803', referencias: 'Avisar en garita', inmueble: apto(2, 2), turno: 'manana', cliente: { nombre: 'Sofía Herrera', telefono: '30220033' }, enDias: 0 },
    pasos: [cot(275, 'Básica, apartamento de 2 habitaciones'), acepta(), paga(), verifica(), asigna('p-ernesto'), [JORGE, { tipo: 'iniciar' }]],
  },
  {
    creadaHace: 40,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'villa-nueva', zona: 4, direccion: 'Colonia Santa Clara, 3a calle 8-22', referencias: 'Junto a la iglesia', inmueble: casa(3, 2, 2), turno: 'tarde', cliente: { nombre: 'Byron Choc', telefono: '47780044' }, enDias: 0 },
    pasos: [cot(650, 'Profunda, casa de 2 niveles, 3 habitaciones'), acepta(), paga(), verifica(), asigna('p-carmen'), [JORGE, { tipo: 'iniciar' }]],
  },
  // ---- Asignadas: hoy por la tarde y próximos días ----
  {
    creadaHace: 36,
    datos: { servicioId: 'limpieza-mudanza', municipioId: 'villa-nueva', zona: null, direccion: 'Condominio Las Brisas, lote 8', referencias: 'Casa vacía, llaves con la vecina', inmueble: casa(3, 2, 2, false, 'Sin muebles'), turno: 'manana', cliente: { nombre: 'Andrés Pineda', telefono: '47710044' }, enDias: 1 },
    pasos: [cot(800, 'Mudanza, casa vacía de 2 niveles'), acepta(), paga(), verifica(), asigna('p-rosa')],
  },
  {
    creadaHace: 30,
    datos: { servicioId: 'limpieza-basica', municipioId: 'guatemala', zona: 7, direccion: '6a avenida 14-22, colonia Quinta Samayoa', referencias: 'Timbre azul', inmueble: casa(2, 1), turno: 'tarde', cliente: { nombre: 'Flor Ixchel Tzul', telefono: '54320071' }, enDias: 0 },
    pasos: [cot(350, 'Básica, casa de 2 habitaciones'), acepta(), paga(), verifica(), asigna('p-marta')],
  },
  {
    creadaHace: 28,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'san-miguel-petapa', zona: null, direccion: 'Villas de San Miguel, manzana C casa 7', referencias: 'Junto a la tienda', inmueble: casa(3, 2, 1, true), turno: 'manana', cliente: { nombre: 'Karla Morales', telefono: '50120088' }, enDias: 3 },
    pasos: [cot(450, 'Profunda, casa de 3 habitaciones'), acepta(), paga(), verifica(), asigna('p-carmen')],
  },
  // ---- Confirmadas: pagadas o con comprobante por revisar, sin asignar ----
  {
    creadaHace: 26,
    datos: { servicioId: 'limpieza-basica', municipioId: 'mixco', zona: 1, direccion: '5a calle 4-30, colonia La Brigada', referencias: 'Casa de dos pisos', inmueble: casa(2, 1), turno: 'manana', cliente: { nombre: 'Héctor Gómez', telefono: '33450067' }, enDias: 1 },
    pasos: [cot(300, 'Básica, casa de 2 habitaciones'), acepta(), paga(), verifica()],
  },
  {
    creadaHace: 22,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'santa-catarina-pinula', zona: null, direccion: 'Km 14.5 carretera a El Salvador, Condado Concepción, casa 41', referencias: '', inmueble: casa(4, 3, 2), turno: 'tarde', cliente: { nombre: 'Mónica Aguilar', telefono: '58990055' }, enDias: 2 },
    pasos: [cot(1200, 'Profunda, casa de 4 habitaciones y 2 niveles'), acepta(), paga()],
  },
  // ---- Cotizadas: esperan respuesta del cliente ----
  {
    creadaHace: 20,
    datos: { servicioId: 'limpieza-recurrente', municipioId: 'guatemala', zona: 10, direccion: '6a avenida 20-25, edificio Plaza Mayor, apto 5B', referencias: '', inmueble: apto(3, 2, 'Cada quince días'), turno: 'manana', cliente: { nombre: 'Paola Estrada', telefono: '42210078' }, enDias: 4 },
    pasos: [cot(450, 'Recurrente quincenal, precio por visita'), cot(350, 'Ajuste: precio por visita con 4 visitas al mes')],
  },
  {
    creadaHace: 14,
    datos: { servicioId: 'limpieza-mudanza', municipioId: 'villa-canales', zona: null, direccion: 'Residenciales Bosques de Prados, casa 22', referencias: 'Garita principal', inmueble: casa(4, 3, 3), turno: 'manana', cliente: { nombre: 'Marvin Tuyuc', telefono: '49870012' }, enDias: 5 },
    pasos: [cot(1200, 'Mudanza, casa vacía de 3 niveles')],
  },
  // ---- Solicitadas: recién llegadas ----
  {
    creadaHace: 5,
    datos: { servicioId: 'limpieza-basica', municipioId: 'guatemala', zona: 11, direccion: '25 avenida 7-30, Mariscal', referencias: 'Timbre no funciona, llamar', inmueble: casa(2, 1), turno: 'manana', cliente: { nombre: 'Rubén Choc', telefono: '31560099' }, enDias: 2 },
    pasos: [],
  },
  {
    creadaHace: 1,
    datos: { servicioId: 'limpieza-profunda', municipioId: 'mixco', zona: null, direccion: 'Condominio Bosques de San Nicolás, casa 18', referencias: 'Casa con portón verde', inmueble: casa(3, 2, 2, true), turno: 'tarde', cliente: { nombre: 'Brenda Cifuentes', telefono: '58140023' }, enDias: 3 },
    pasos: [],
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
    semillaFecha: hoy,
    contador: solicitudes.length,
    solicitudes,
    proveedores: PROVEEDORES_DEMO,
    usuarios: USUARIOS_DEMO,
    servicios: serviciosConPreciosEjemplo(),
    bitacora,
    idempotencia: {},
    postulaciones: semillaPostulaciones(hoy),
    ...semillaHogar(hoy, solicitudes),
  }
}
