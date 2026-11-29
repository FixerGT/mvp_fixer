import {
  FIXO_CONFIG,
  SERVICIOS_INICIALES,
  aplicar,
  crearSolicitud,
  hoyEnGuatemala,
  nuevaSolicitudSchema,
  sumarDias,
  turno,
  type Accion,
  type Actor,
  type Cliente,
  type Direccion,
  type EventoBitacora,
  type Inmueble,
  type MunicipioId,
  type Proveedor,
  type Solicitud,
  type TurnoId,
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

/** Clientes de ejemplo. Gabriela es la clienta del recorrido de la demo: tiene tres direcciones. */
export const CLIENTES_DEMO = {
  gabriela: { id: 'c-gabriela', nombre: 'Gabriela Castillo', telefono: '41230011' },
  luis: { id: 'c-luis', nombre: 'Luis Fernando Ortiz', telefono: '52340022' },
  sofia: { id: 'c-sofia', nombre: 'Sofía Herrera', telefono: '30110033' },
  andres: { id: 'c-andres', nombre: 'Andrés Pineda', telefono: '47780044' },
  monica: { id: 'c-monica', nombre: 'Mónica Aguilar', telefono: '58990055' },
  hector: { id: 'c-hector', nombre: 'Héctor Gómez', telefono: '33450066' },
  paola: { id: 'c-paola', nombre: 'Paola Estrada', telefono: '42210077' },
  karla: { id: 'c-karla', nombre: 'Karla Morales', telefono: '50120088' },
  ruben: { id: 'c-ruben', nombre: 'Rubén Choc', telefono: '31560099' },
  daniela: { id: 'c-daniela', nombre: 'Daniela Ruiz', telefono: '45670010' },
} as const
type ClaveCliente = keyof typeof CLIENTES_DEMO

const LUCIA: Actor = { tipo: 'agente', id: 'u-lucia', nombre: 'Lucía Pérez' }
const JORGE: Actor = { tipo: 'agente', id: 'u-jorge', nombre: 'Jorge Sic' }
/** Se reemplaza por el cliente dueño de la solicitud. */
const CLIENTE: Actor = { tipo: 'cliente', id: '__cliente__', nombre: '' }
/** Se reemplaza por la persona asignada al servicio. */
const PERSONAL: Actor = { tipo: 'personal', id: '__asignado__', nombre: '' }

/**
 * Un paso del guion. `h` fija la hora: horas desde el inicio del turno el día del servicio.
 * Los pasos sin `h` se reparten entre el paso anterior y el siguiente.
 */
type Paso = [Actor, Accion, number?]

interface Lugar {
  alias: string
  municipioId: MunicipioId
  zona: number | null
  direccion: string
  referencias: string
  inmueble: Inmueble
}

interface Guion {
  cliente: ClaveCliente
  lugar: Lugar
  servicioId: string
  turno: TurnoId
  enDias: number
  /** Horas atrás en que se creó. */
  creadaHace: number
  pasos: Paso[]
}

const casa = (
  habitaciones: number,
  banos: number,
  niveles = 1,
  mascotas = false,
  notas = '',
  tamano: Inmueble['tamano'] = null,
): Inmueble => ({ tipo: 'casa', habitaciones, banos, niveles, mascotas, notas, tamano })
const apto = (habitaciones: number, banos: number, notas = '', tamano: Inmueble['tamano'] = null): Inmueble => ({
  tipo: 'apartamento',
  habitaciones,
  banos,
  niveles: 1,
  mascotas: false,
  notas,
  tamano,
})

const archivo = { nombre: 'boleta-transferencia.jpg', tipoMime: 'image/jpeg' as const, tamanoBytes: 184_000 }
const cot = (q: number, detalle: string): Paso => [LUCIA, { tipo: 'cotizar', montoCentavos: q * 100, detalle }]
const acepta = (version = 1): Paso => [CLIENTE, { tipo: 'aceptar_cotizacion', version }]
const paga = (): Paso => [CLIENTE, { tipo: 'subir_comprobante', archivo }]
const verifica = (): Paso => [LUCIA, { tipo: 'verificar_comprobante' }]
const direccionOk = (metodo: 'llamada' | 'whatsapp_foto' | 'servicio_previo', nota: string): Paso => [
  LUCIA,
  { tipo: 'verificar_direccion', metodo, nota },
]
const asigna = (p: string): Paso => [JORGE, { tipo: 'asignar', proveedorId: p }]
/** El código lo pone la semilla: es el que el cliente mostraría ese día. */
const llega = (metodo: 'qr' | 'pin', h: number): Paso => [
  PERSONAL,
  { tipo: 'registrar_llegada', metodo, codigo: '__auto__' },
  h,
]
const termina = (h: number): Paso => [PERSONAL, { tipo: 'finalizar' }, h]

const LUGARES = {
  gabrielaCasa: {
    alias: 'Casa',
    municipioId: 'guatemala',
    zona: 15,
    direccion: '13 calle 5-40, Vista Hermosa I',
    referencias: 'Portón negro',
    inmueble: casa(3, 2, 2, true, 'Un perro tranquilo', 'grande'),
  },
  gabrielaMama: {
    alias: 'Casa de mamá',
    municipioId: 'mixco',
    zona: 7,
    direccion: '3a calle 4-18, colonia Las Brisas',
    referencias: 'Casa amarilla, timbre a la izquierda',
    inmueble: casa(2, 1, 1, false, '', 'mediana'),
  },
  gabrielaOficina: {
    alias: 'Oficina',
    municipioId: 'guatemala',
    zona: 10,
    direccion: '12 calle 1-25, edificio Géminis, oficina 1204',
    referencias: 'Registrarse en recepción',
    inmueble: apto(1, 1, 'Oficina pequeña'),
  },
} satisfies Record<string, Lugar>

const GUIONES: Guion[] = [
  {
    cliente: 'gabriela',
    lugar: LUGARES.gabrielaCasa,
    servicioId: 'limpieza-profunda',
    turno: 'manana',
    enDias: -5,
    creadaHace: 24 * 8,
    pasos: [
      cot(650, 'Profunda, casa de 2 niveles, 3 habitaciones'),
      acepta(),
      paga(),
      verifica(),
      direccionOk('llamada', 'Confirmó la dirección y el portón negro.'),
      asigna('p-marta'),
      llega('qr', 0.1),
      termina(4.2),
      [LUCIA, { tipo: 'registrar_llamada', resultado: 'conforme', nota: 'Muy contenta, quiere repetir cada mes.' }],
      [LUCIA, { tipo: 'cerrar' }],
      [CLIENTE, { tipo: 'evaluar', estrellas: 5, comentario: 'Puntual y muy ordenada.' }],
    ],
  },
  {
    cliente: 'luis',
    lugar: { alias: 'Casa', municipioId: 'mixco', zona: 4, direccion: 'Residenciales San José, casa 12', referencias: 'Frente al parque', inmueble: casa(2, 1) },
    servicioId: 'limpieza-basica',
    turno: 'tarde',
    enDias: -1,
    creadaHace: 24 * 4,
    pasos: [
      cot(300, 'Básica, casa de 2 habitaciones'),
      acepta(),
      paga(),
      verifica(),
      direccionOk('whatsapp_foto', 'Mandó foto de la fachada con el número.'),
      asigna('p-rosa'),
      llega('pin', 0.15),
      termina(3.5),
    ],
  },
  {
    cliente: 'sofia',
    lugar: { alias: 'Apartamento', municipioId: 'guatemala', zona: 10, direccion: '4a avenida 12-59, edificio Torre Sol, apto 803', referencias: 'Avisar en garita', inmueble: apto(2, 2) },
    servicioId: 'limpieza-basica',
    turno: 'manana',
    enDias: 0,
    creadaHace: 24 * 3,
    pasos: [
      cot(275, 'Básica, apartamento de 2 habitaciones'),
      acepta(),
      paga(),
      verifica(),
      direccionOk('llamada', 'La garita confirmó el apartamento.'),
      asigna('p-ernesto'),
      [
        LUCIA,
        { tipo: 'registrar_llegada_manual', motivo: 'La clienta no tenía datos en su teléfono; confirmó por llamada que Ernesto llegó.' },
        0.2,
      ],
    ],
  },
  {
    cliente: 'andres',
    lugar: { alias: 'Casa nueva', municipioId: 'villa-nueva', zona: null, direccion: 'Condominio Las Brisas, lote 8', referencias: 'Casa vacía, llaves con la vecina', inmueble: casa(3, 2, 2, false, 'Sin muebles') },
    servicioId: 'limpieza-mudanza',
    turno: 'manana',
    enDias: 1,
    creadaHace: 50,
    pasos: [
      cot(800, 'Mudanza, casa vacía de 2 niveles'),
      acepta(),
      paga(),
      verifica(),
      direccionOk('llamada', 'Confirmó el lote y quién entrega las llaves.'),
      asigna('p-rosa'),
    ],
  },
  {
    cliente: 'monica',
    lugar: { alias: 'Casa', municipioId: 'santa-catarina-pinula', zona: null, direccion: 'Km 14.5 carretera a El Salvador, Condado Concepción, casa 41', referencias: '', inmueble: casa(4, 3, 2) },
    servicioId: 'limpieza-profunda',
    turno: 'tarde',
    enDias: 2,
    creadaHace: 30,
    pasos: [cot(900, 'Profunda, casa de 4 habitaciones'), acepta(), paga()],
  },
  {
    cliente: 'hector',
    lugar: { alias: 'Casa', municipioId: 'mixco', zona: 1, direccion: '2a calle 3-15, colonia El Milagro', referencias: 'Casa celeste', inmueble: casa(2, 1) },
    servicioId: 'limpieza-basica',
    turno: 'manana',
    enDias: 1,
    creadaHace: 26,
    pasos: [
      cot(300, 'Básica, casa de 2 habitaciones'),
      acepta(),
      paga(),
      verifica(),
      direccionOk('llamada', 'Confirmó la casa celeste.'),
    ],
  },
  {
    cliente: 'paola',
    lugar: { alias: 'Apartamento', municipioId: 'guatemala', zona: 14, direccion: 'Avenida Las Américas 9-50, apto 5B', referencias: '', inmueble: apto(3, 2, 'Cada quince días') },
    servicioId: 'limpieza-recurrente',
    turno: 'manana',
    enDias: 4,
    creadaHace: 20,
    pasos: [cot(320, 'Recurrente quincenal, precio por visita')],
  },
  {
    cliente: 'karla',
    lugar: { alias: 'Casa', municipioId: 'san-miguel-petapa', zona: null, direccion: 'Villas de San Miguel, manzana C casa 7', referencias: 'Junto a la tienda', inmueble: casa(3, 2, 1, true) },
    servicioId: 'limpieza-profunda',
    turno: 'tarde',
    enDias: 3,
    creadaHace: 6,
    pasos: [],
  },
  {
    cliente: 'ruben',
    lugar: { alias: 'Casa', municipioId: 'guatemala', zona: 11, direccion: '25 avenida 7-30, Mariscal', referencias: 'Timbre no funciona, llamar', inmueble: casa(2, 1) },
    servicioId: 'limpieza-basica',
    turno: 'manana',
    enDias: 2,
    creadaHace: 1,
    pasos: [],
  },
  {
    cliente: 'daniela',
    lugar: { alias: 'Casa', municipioId: 'fraijanes', zona: null, direccion: 'Lomas de Pinares, casa 3', referencias: '', inmueble: casa(3, 2) },
    servicioId: 'limpieza-basica',
    turno: 'tarde',
    enDias: 1,
    creadaHace: 24 * 2,
    pasos: [cot(350, 'Básica, casa de 3 habitaciones'), [LUCIA, { tipo: 'cancelar', motivo: 'La clienta reprogramará para enero.' }]],
  },
  {
    // Recorrido de la demo: Rosa llega hoy a la casa de la mamá de Gabriela.
    cliente: 'gabriela',
    lugar: LUGARES.gabrielaMama,
    servicioId: 'limpieza-basica',
    turno: 'manana',
    enDias: 0,
    creadaHace: 28,
    pasos: [
      cot(300, 'Básica, casa de 2 habitaciones'),
      acepta(),
      paga(),
      verifica(),
      direccionOk('whatsapp_foto', 'Mandó foto de la fachada amarilla.'),
      asigna('p-rosa'),
    ],
  },
]

/** Direcciones guardadas que no tienen solicitudes todavía. */
const DIRECCIONES_EXTRA: Array<{ cliente: ClaveCliente; lugar: Lugar }> = [
  { cliente: 'gabriela', lugar: LUGARES.gabrielaOficina },
]

const HORA = 3_600_000

/** Inicio del turno el día del servicio, en milisegundos. Guatemala es UTC-6 todo el año. */
function inicioTurno(fecha: string, t: TurnoId): number {
  return new Date(`${fecha}T${turno(t).inicio}:00-06:00`).getTime()
}

/** Calcula la hora de cada paso: los fijos van a su hora; los demás se reparten entre ellos. */
function horasDePasos(pasos: Paso[], t0: number, ahora: number, fecha: string, t: TurnoId): number[] {
  const fijos = pasos.map(([, , h], k) =>
    h === undefined ? null : Math.min(inicioTurno(fecha, t) + h * HORA, ahora - (pasos.length - k) * 60_000),
  )
  const horas: number[] = []
  let anclaIdx = -1
  let ancla = t0
  for (let k = 0; k < pasos.length; k++) {
    const fijo = fijos[k]
    if (fijo != null) {
      horas.push(Math.max(fijo, ancla + 1000))
      ancla = horas[k]!
      anclaIdx = k
      continue
    }
    let j = k + 1
    while (j < pasos.length && fijos[j] == null) j++
    const fin = j < pasos.length ? fijos[j]! : ahora
    // Si no hay otro paso fijo, el último queda antes de ahora.
    const tramos = j < pasos.length ? j - anclaIdx : j - anclaIdx + 1
    horas.push(ancla + ((k - anclaIdx) * (fin - ancla)) / tramos)
  }
  return horas
}

/** Arma la semilla usando las mismas reglas del dominio, así que todo es consistente. */
export function crearSemilla(ahora: Date = new Date()): EstadoDemo {
  const hoy = hoyEnGuatemala(ahora)
  const solicitudes: Solicitud[] = []
  const bitacora: EventoBitacora[] = []
  const clientes = new Map<ClaveCliente, Cliente>()
  let n = 0
  const id = () => `demo-${(++n).toString(36)}-${Math.random().toString(36).slice(2, 8)}`

  const cuenta = (clave: ClaveCliente, creadoEn: string): Cliente => {
    let c = clientes.get(clave)
    if (!c) {
      c = { ...CLIENTES_DEMO[clave], creadoEn, direcciones: [] }
      clientes.set(clave, c)
    }
    return c
  }
  const direccionDe = (c: Cliente, lugar: Lugar, creadaEn: string): Direccion => {
    let d = c.direcciones.find((x) => x.alias === lugar.alias)
    if (!d) {
      d = { id: `dir-${c.id.slice(2)}-${c.direcciones.length + 1}`, ...lugar, verificacion: null, creadaEn, activa: true }
      c.direcciones.push(d)
    }
    return d
  }

  GUIONES.forEach((g, i) => {
    const t0 = ahora.getTime() - g.creadaHace * HORA
    const creadaEn = new Date(t0).toISOString()
    const c = cuenta(g.cliente, creadaEn)
    const d = direccionDe(c, g.lugar, creadaEn)
    const actorC: Actor = { tipo: 'cliente', id: c.id, nombre: c.nombre }
    const { alias: _alias, ...lugar } = g.lugar
    const datos = nuevaSolicitudSchema.parse({
      ...lugar,
      servicioId: g.servicioId,
      turno: g.turno,
      fecha: sumarDias(hoy, g.enDias),
      cliente: { nombre: c.nombre, telefono: c.telefono },
      clienteId: c.id,
      direccionId: d.id,
      idempotencyKey: crypto.randomUUID(),
      aceptaPrivacidad: true,
    })
    const creada = crearSolicitud(
      datos,
      {
        id: `sol-${i + 1}`,
        codigo: `FX-${String(i + 1).padStart(4, '0')}`,
        token: `demo-${i + 1}-${Math.random().toString(36).slice(2, 12)}`,
      },
      { actor: actorC, ahora: creadaEn },
      { direccionVerificada: d.verificacion },
    )
    let s = creada.solicitud
    bitacora.push({ id: id(), ...creada.evento })

    const horas = horasDePasos(g.pasos, t0, ahora.getTime(), datos.fecha, g.turno)
    g.pasos.forEach(([plantilla, accionBase], k) => {
      const p = PROVEEDORES_DEMO.find((x) => x.id === s.proveedorId)
      const actor: Actor =
        plantilla === CLIENTE
          ? actorC
          : plantilla === PERSONAL
            ? { tipo: 'personal', id: p?.id ?? '', nombre: p?.nombre ?? '' }
            : plantilla
      const accion: Accion =
        accionBase.tipo === 'registrar_llegada' && s.llegada
          ? { ...accionBase, codigo: accionBase.metodo === 'qr' ? s.llegada.qrToken : s.llegada.pin }
          : accionBase
      const r = aplicar(s, accion, {
        actor,
        ahora: new Date(horas[k]!).toISOString(),
        config: FIXO_CONFIG,
        solicitudes,
        proveedores: PROVEEDORES_DEMO,
      })
      if (!r.ok) throw new Error(`Semilla ${s.codigo} ${accion.tipo}: ${r.error.mensaje}`)
      s = r.valor.solicitud
      bitacora.push({ id: id(), ...r.valor.evento })
    })
    // La verificación de la solicitud queda en la dirección guardada.
    if (s.direccionVerificada && !d.verificacion) d.verificacion = s.direccionVerificada
    solicitudes.push(s)
  })

  for (const extra of DIRECCIONES_EXTRA) {
    const c = cuenta(extra.cliente, ahora.toISOString())
    direccionDe(c, extra.lugar, new Date(ahora.getTime() - 24 * HORA).toISOString())
  }

  bitacora.sort((a, b) => a.en.localeCompare(b.en))
  return {
    version: 2,
    contador: solicitudes.length,
    solicitudes,
    proveedores: PROVEEDORES_DEMO,
    usuarios: USUARIOS_DEMO,
    servicios: SERVICIOS_INICIALES,
    clientes: [...clientes.values()],
    codigos: [],
    sesiones: [],
    bitacora,
    idempotencia: {},
  }
}
