import { diaDeLaSemana } from '../personal/disponibilidad'
import { hoyEnGuatemala, inicioTurnoIso, sumarDias } from '../util/tiempo'
import type { Centavos } from '../util/dinero'
import { horasDelTurno, type TurnoId } from './turnos'

/**
 * Tarifario de FIXER: la lista de precios, zonas y reglas de reserva que rige desde una fecha.
 * Los precios son por servicio, con IVA incluido (12 %) y factura electrónica, en centavos.
 *
 * Es un dato versionado: cada cotización guarda el `tarifarioId` y sus líneas, así que cambiar un
 * monto en una versión nueva nunca altera un pedido ya aceptado. Todas las funciones reciben el
 * tarifario como último parámetro; si no se pasa, se usa `TARIFARIO_VIGENTE` (la versión de la base
 * de conocimiento del 15 de diciembre de 2026) mientras la API no entregue otra.
 */

export type TarifaDia = 'semana' | 'domingo'

export type ModalidadId = 'una_persona' | 'dos_personas'

/** Cómo se presta un paquete: cuántas personas, cuántas horas y en qué turnos. */
export interface Modalidad {
  id: ModalidadId
  personas: 1 | 2
  /** Horas de trabajo en la casa (de cada persona). */
  horas: number
  turnos: readonly TurnoId[]
}

export interface Paquete {
  id: 'cocina-banos' | 'express' | 'esencial'
  nombre: string
  /** Precio por servicio: lunes a sábado y domingo. */
  precio: Record<TarifaDia, Centavos>
  /** Modalidad base. `esencial` también se hace con 2 personas en la mitad de horas ("Esencial rápido"). */
  horas: number
  personas: 1
  modalidades: readonly Modalidad[]
  /** Hasta cuántos cuartos incluye. 0 = el paquete no limpia cuartos. */
  cuartosIncluidos: number
  banosIncluidos: number
  cocinas: number
  /** Para quién y para qué tamaño es (una línea). */
  tamano: string
  incluye: readonly string[]
  noIncluye: readonly string[]
  insumos: string
}

const TODOS_LOS_PRODUCTOS = 'Fixer lleva todos los productos y utensilios.'

const TURNOS_DE_MEDIO_DIA: readonly TurnoId[] = ['manana', 'tarde']

const PAQUETES_2026_12_15: readonly Paquete[] = [
  {
    id: 'cocina-banos',
    nombre: 'Cocina y baños limpios',
    precio: { semana: 12_900, domingo: 18_900 },
    horas: 2,
    personas: 1,
    modalidades: [{ id: 'una_persona', personas: 1, horas: 2, turnos: TURNOS_DE_MEDIO_DIA }],
    cuartosIncluidos: 0,
    banosIncluidos: 1,
    cocinas: 1,
    tamano: '1 cocina y 1 baño, hasta 2 horas',
    incluye: [
      'Cocina: trastes del día (hasta un fregadero lleno), mesas y superficies, estufa por fuera y quemadores, fregadero y grifería, exterior de electrodomésticos, barrido, trapeado y basura',
      'Baño: inodoro por dentro y por fuera, lavamanos, ducha o tina, espejo, grifería, barrido, trapeado y basura',
    ],
    noIncluye: [
      'Interior de horno, refrigerador o alacenas',
      'Sarro acumulado, azulejos a fondo o moho',
      'Otras habitaciones',
    ],
    insumos: 'Fixer lleva los productos del baño; tú pones los de cocina (lavatrastos y desengrasante).',
  },
  {
    id: 'express',
    nombre: 'Express',
    precio: { semana: 31_900, domingo: 43_900 },
    horas: 4,
    personas: 1,
    modalidades: [{ id: 'una_persona', personas: 1, horas: 4, turnos: TURNOS_DE_MEDIO_DIA }],
    cuartosIncluidos: 3,
    banosIncluidos: 2,
    cocinas: 1,
    tamano: 'Limpieza general de mantenimiento: hasta 3 habitaciones y 2 baños, un turno de hasta 4 horas',
    incluye: [
      'Todo lo de Cocina y baños limpios, en la cocina y hasta 2 baños',
      'Habitaciones y áreas sociales: sacudir y limpiar superficies al alcance, tender camas (cambio de sábanas si las dejas listas) y ordenar a la vista',
      'Barrido y trapeado de toda la vivienda y basura de todos los ambientes',
    ],
    noIncluye: [
      'Lavado o planchado de ropa',
      'Vidrios por fuera',
      'Alturas mayores a 2 metros',
      'Mover muebles pesados',
      'Limpieza a fondo',
    ],
    insumos: TODOS_LOS_PRODUCTOS,
  },
  {
    id: 'esencial',
    nombre: 'Esencial',
    precio: { semana: 54_900, domingo: 78_900 },
    horas: 8,
    personas: 1,
    modalidades: [
      { id: 'una_persona', personas: 1, horas: 8, turnos: ['jornada'] },
      { id: 'dos_personas', personas: 2, horas: 4, turnos: TURNOS_DE_MEDIO_DIA },
    ],
    cuartosIncluidos: 5,
    banosIncluidos: 2,
    cocinas: 1,
    tamano: 'Limpieza a fondo: hasta 5 habitaciones y 2 baños. 1 persona en 8 horas o 2 personas en 4 horas (mismo precio)',
    incluye: [
      'Todo lo de Express, en hasta 5 habitaciones',
      'Azulejos de cocina y baños, sarro superficial, interior de microondas',
      'Rodapiés, puertas, marcos, apagadores y manijas',
      'Vidrios y ventanas por dentro al alcance',
      '«Esencial rápido»: 2 personas terminan en un turno de 4 horas al mismo precio, sujeto a disponibilidad; se pide al reservar',
    ],
    noIncluye: [
      'Interior de horno y refrigerador (se cotiza)',
      'Alfombras, tapicería o colchones',
      'Limpieza post construcción o mudanza',
      'Vidrios por fuera o en altura',
    ],
    insumos: TODOS_LOS_PRODUCTOS,
  },
]

export type PaqueteId = Paquete['id']

export interface Adicional {
  id: 'cuarto' | 'bano' | 'patio' | 'mascotas'
  nombre: string
  precio: Record<TarifaDia, Centavos>
  /** Horas que suma al trabajo. 0 = cabe dentro del paquete. */
  horas: number
  incluye: string
}

const ADICIONALES_2026_12_15: readonly Adicional[] = [
  {
    id: 'cuarto',
    nombre: 'Cuarto adicional',
    precio: { semana: 5_900, domingo: 7_900 },
    horas: 0,
    incluye: 'Cada habitación arriba de las incluidas: sacudir, superficies, tender cama, barrer, trapear y basura',
  },
  {
    id: 'bano',
    nombre: 'Baño adicional',
    precio: { semana: 5_900, domingo: 7_900 },
    horas: 0,
    incluye: 'Cada baño completo arriba de los incluidos',
  },
  {
    id: 'patio',
    nombre: 'Patio hasta 20 m² (1 hora)',
    precio: { semana: 6_900, domingo: 9_900 },
    horas: 1,
    incluye: 'Barrer, hojas y basura, lavar con cubeta y cepillo. Sin hidrolavadora',
  },
  {
    id: 'mascotas',
    nombre: 'Área de mascotas (1 hora)',
    precio: { semana: 7_900, domingo: 10_900 },
    horas: 1,
    incluye: 'Recoger desechos, lavar y desinfectar el piso, lavar platos y bebedero, neutralizar olores',
  },
]

/** Lo que ningún servicio incluye. La persona puede negarse a cualquier tarea de riesgo. */
export const NO_INCLUYE_NINGUNO: readonly string[] = [
  'Trabajo en alturas con escalera o fachadas',
  'Residuos peligrosos (químicos, desechos médicos, excremento acumulado de animales)',
  'Plagas',
  'Moho extenso',
  'Limpieza post construcción',
  'Cuidado de niños, adultos mayores o mascotas',
  'Cocinar, lavar ropa ni mandados',
]

export interface Tarifario {
  /** Identificador de la versión (la fecha desde la que rige). */
  id: string
  /** 'AAAA-MM-DD' desde la que se aplica. */
  vigenteDesde: string
  paquetes: readonly Paquete[]
  adicionales: readonly Adicional[]
  /** Hora adicional para trabajos especiales: la agrega el equipo en una cotización manual. */
  horaExtraCentavos: Record<TarifaDia, Centavos>
  zonas: { municipioId: string; zonas: readonly number[] }
  /** El domingo se reserva con al menos estas horas de anticipación. */
  horasAnticipacionDomingo: number
  /** Desde cuántos días adelante no se acepta una fecha. */
  diasMaximosAdelante: number
  /** Porcentaje de IVA que ya viene dentro de los precios. */
  ivaPorcentaje: number
  /**
   * Si las horas de patio y mascotas se suman al turno. Con true, lo que no cabe en el turno pasa
   * a cotización del equipo (`excede_turno`). PENDIENTE de Edgar: confirmar.
   */
  extrasSumanHoras: boolean
}

export const TARIFARIO_2026_12_15: Tarifario = {
  id: '2026-12-15',
  vigenteDesde: '2026-12-15',
  paquetes: PAQUETES_2026_12_15,
  adicionales: ADICIONALES_2026_12_15,
  // PENDIENTE de Edgar: la hora adicional en domingo; mientras tanto, el mismo Q69.
  horaExtraCentavos: { semana: 6_900, domingo: 6_900 },
  zonas: { municipioId: 'guatemala', zonas: [1, 4, 5, 10, 16] },
  horasAnticipacionDomingo: 48,
  diasMaximosAdelante: 60,
  ivaPorcentaje: 12,
  extrasSumanHoras: true,
}

/** La versión que rige mientras la API no entregue otra. */
export const TARIFARIO_VIGENTE: Tarifario = TARIFARIO_2026_12_15

// Alias de la versión vigente, para la web y las pruebas que solo muestran precios.
export const PAQUETES: readonly Paquete[] = TARIFARIO_VIGENTE.paquetes
export const ADICIONALES: readonly Adicional[] = TARIFARIO_VIGENTE.adicionales
export const ZONAS_CUBIERTAS: readonly number[] = TARIFARIO_VIGENTE.zonas.zonas
export const MUNICIPIO_CUBIERTO = TARIFARIO_VIGENTE.zonas.municipioId
export const HORAS_ANTICIPACION_DOMINGO = TARIFARIO_VIGENTE.horasAnticipacionDomingo
export const IVA_PORCENTAJE = TARIFARIO_VIGENTE.ivaPorcentaje

export function paquete(id: PaqueteId, t: Tarifario = TARIFARIO_VIGENTE): Paquete {
  const p = t.paquetes.find((x) => x.id === id)
  if (!p) throw new Error(`Paquete desconocido: ${id}`)
  return p
}

export function adicional(id: Adicional['id'], t: Tarifario = TARIFARIO_VIGENTE): Adicional {
  const a = t.adicionales.find((x) => x.id === id)
  if (!a) throw new Error(`Adicional desconocido: ${id}`)
  return a
}

export function zonaCubierta(municipioId: string, zona: number | null, t: Tarifario = TARIFARIO_VIGENTE): boolean {
  return municipioId === t.zonas.municipioId && zona != null && t.zonas.zonas.includes(zona)
}

/** Parte del precio que es IVA (el precio ya lo incluye). */
export function ivaIncluido(total: Centavos, t: Tarifario = TARIFARIO_VIGENTE): Centavos {
  return total - Math.round((total * 100) / (100 + t.ivaPorcentaje))
}

export function tarifaDelDia(fecha: string): TarifaDia {
  return diaDeLaSemana(fecha) === 0 ? 'domingo' : 'semana'
}

/** Precio de un adicional suelto en la tarifa del día. */
export function precioAdicional(id: Adicional['id'], tarifa: TarifaDia, t: Tarifario = TARIFARIO_VIGENTE): Centavos {
  return adicional(id, t).precio[tarifa]
}

export interface LineaCotizacion {
  concepto: string
  cantidad: number
  montoCentavos: Centavos
}

/**
 * Líneas de precio de un paquete: el base, más los cuartos y baños que pasen de lo incluido
 * (se suman solos según la vivienda), más patio y mascotas si se piden.
 */
export function lineasDePaquete(
  id: PaqueteId,
  tarifa: TarifaDia,
  extras: { cuartos: number; banos: number; patio: boolean; mascotas: boolean },
  t: Tarifario = TARIFARIO_VIGENTE,
): LineaCotizacion[] {
  const p = paquete(id, t)
  const lineas: LineaCotizacion[] = [{ concepto: p.nombre, cantidad: 1, montoCentavos: p.precio[tarifa] }]
  const sumar = (a: Adicional['id'], cantidad: number) => {
    if (cantidad <= 0) return
    const ad = adicional(a, t)
    lineas.push({ concepto: ad.nombre, cantidad, montoCentavos: ad.precio[tarifa] * cantidad })
  }
  sumar('cuarto', Math.max(0, extras.cuartos - p.cuartosIncluidos))
  sumar('bano', Math.max(0, extras.banos - p.banosIncluidos))
  sumar('patio', extras.patio ? 1 : 0)
  sumar('mascotas', extras.mascotas ? 1 : 0)
  return lineas
}

/** Línea de «Hora adicional» que agrega el equipo en una cotización manual. */
export function lineaHoraAdicional(horas: number, tarifa: TarifaDia, t: Tarifario = TARIFARIO_VIGENTE): LineaCotizacion {
  const h = Math.max(1, Math.round(horas))
  return { concepto: 'Hora adicional', cantidad: h, montoCentavos: t.horaExtraCentavos[tarifa] * h }
}

// ───────────────────────── Fecha del servicio ─────────────────────────

export type MotivoFechaInvalida =
  | 'fecha_mal_formada'
  | 'fecha_pasada'
  | 'mismo_dia'
  | 'fecha_muy_lejana'
  | 'domingo_sin_anticipacion'

export type ResultadoFecha =
  | { ok: true; tarifa: TarifaDia }
  | { ok: false; motivo: MotivoFechaInvalida }

/**
 * ¿Se puede pedir servicio para esa fecha y turno?
 *  - Lunes a sábado, siempre; el domingo solo con 48 horas o más antes de que empiece el turno.
 *  - Desde mañana (no hay servicio el mismo día) y hasta `diasMaximosAdelante` días.
 */
export function validarFechaServicio(
  e: { fecha: string; turno: TurnoId; ahora: string },
  t: Tarifario = TARIFARIO_VIGENTE,
): ResultadoFecha {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha) || Number.isNaN(Date.parse(`${e.fecha}T00:00:00Z`))) {
    return { ok: false, motivo: 'fecha_mal_formada' }
  }
  const hoy = hoyEnGuatemala(new Date(e.ahora))
  if (e.fecha < hoy) return { ok: false, motivo: 'fecha_pasada' }
  if (e.fecha === hoy) return { ok: false, motivo: 'mismo_dia' }
  if (e.fecha > sumarDias(hoy, t.diasMaximosAdelante)) return { ok: false, motivo: 'fecha_muy_lejana' }
  const tarifa = tarifaDelDia(e.fecha)
  if (tarifa === 'domingo') {
    const faltanMs = Date.parse(inicioTurnoIso(e.fecha, e.turno)) - Date.parse(e.ahora)
    if (faltanMs < t.horasAnticipacionDomingo * 3_600_000) return { ok: false, motivo: 'domingo_sin_anticipacion' }
  }
  return { ok: true, tarifa }
}

// ───────────────────────── Cotización ─────────────────────────

export interface EntradaCotizacion {
  paquete: PaqueteId
  cuartos: number
  banos: number
  patio: boolean
  mascotas: boolean
  /** Casa de dos niveles o más: solo Esencial, y el equipo confirma el precio. */
  dosNiveles: boolean
  municipioId: string
  zona: number | null
  /** Fecha del servicio, 'YYYY-MM-DD' en hora de Guatemala. */
  fecha: string
  turno: TurnoId
  /** Con Esencial: 1 persona en jornada o 2 personas en medio turno. Sin indicarla, se deduce del turno. */
  modalidad?: ModalidadId
  /** Momento actual en ISO UTC. */
  ahora: string
}

export type MotivoSinCotizacion =
  | 'fuera_de_zona'
  | 'paquete_no_disponible_dos_niveles'
  | MotivoFechaInvalida
  | 'paquete_no_alcanza'
  | 'turno_no_disponible'
  | 'modalidad_no_disponible'

/** Por qué el precio lo confirma el equipo en lugar de cerrarse solo. */
export type MotivoRevision = 'dos_niveles' | 'excede_turno'

export type CotizacionTarifario =
  | {
      ok: true
      tarifarioId: string
      tarifa: TarifaDia
      modalidad: Modalidad
      lineas: LineaCotizacion[]
      totalCentavos: Centavos
      ivaCentavos: Centavos
      /** Horas de trabajo estimadas (de todas las personas) frente a las que caben en el turno. */
      horasEstimadas: number
      horasDelTurno: number
      requiereRevision: boolean
      motivosRevision: MotivoRevision[]
    }
  | { ok: false; motivo: MotivoSinCotizacion }

/** Horas de trabajo que caben en un turno: la jornada descuenta la hora de almuerzo. */
export function horasDeTrabajoDelTurno(turno: TurnoId): number {
  return turno === 'jornada' ? horasDelTurno(turno) - 1 : horasDelTurno(turno)
}

/**
 * Precio final de un servicio con la regla del tarifario: paquete base más los cuartos y
 * baños que pasen de lo incluido, más patio y mascotas. Los domingos usan su tarifa.
 *
 * Si no se puede cotizar devuelve el motivo (zona, fecha, paquete o turno). Si se puede pero el
 * equipo debe confirmar el precio (casa de dos niveles, o más horas de las que caben en el turno)
 * devuelve `ok: true` con `requiereRevision`.
 */
export function cotizar(e: EntradaCotizacion, t: Tarifario = TARIFARIO_VIGENTE): CotizacionTarifario {
  if (!zonaCubierta(e.municipioId, e.zona, t)) return { ok: false, motivo: 'fuera_de_zona' }
  if (e.dosNiveles && e.paquete !== 'esencial') return { ok: false, motivo: 'paquete_no_disponible_dos_niveles' }

  const fecha = validarFechaServicio(e, t)
  if (!fecha.ok) return { ok: false, motivo: fecha.motivo }

  const p = paquete(e.paquete, t)
  // Cocina y baños no limpia cuartos: con cuartos hay que pasar a Express o Esencial.
  if (p.cuartosIncluidos === 0 && e.cuartos > 0) return { ok: false, motivo: 'paquete_no_alcanza' }

  if (e.modalidad && !p.modalidades.some((m) => m.id === e.modalidad)) {
    return { ok: false, motivo: 'modalidad_no_disponible' }
  }
  const modalidad = p.modalidades.find((m) => (!e.modalidad || m.id === e.modalidad) && m.turnos.includes(e.turno))
  if (!modalidad) return { ok: false, motivo: 'turno_no_disponible' }

  const lineas = lineasDePaquete(p.id, fecha.tarifa, e, t)
  const totalCentavos = lineas.reduce((s, l) => s + l.montoCentavos, 0)

  // Horas de trabajo: las del paquete más las de patio y mascotas, contra lo que cabe en el turno.
  const horasExtra = t.extrasSumanHoras
    ? (e.patio ? adicional('patio', t).horas : 0) + (e.mascotas ? adicional('mascotas', t).horas : 0)
    : 0
  const horasEstimadas = p.horas * p.personas + horasExtra
  const capacidad = horasDeTrabajoDelTurno(e.turno) * modalidad.personas
  const motivosRevision: MotivoRevision[] = []
  if (e.dosNiveles) motivosRevision.push('dos_niveles')
  if (horasEstimadas > capacidad) motivosRevision.push('excede_turno')

  return {
    ok: true,
    tarifarioId: t.id,
    tarifa: fecha.tarifa,
    modalidad,
    lineas,
    totalCentavos,
    ivaCentavos: ivaIncluido(totalCentavos, t),
    horasEstimadas,
    horasDelTurno: capacidad,
    requiereRevision: motivosRevision.length > 0,
    motivosRevision,
  }
}

/** Turnos que se pueden elegir para un paquete (y modalidad, si se indica). */
export function turnosDelPaquete(id: PaqueteId, modalidad?: ModalidadId, t: Tarifario = TARIFARIO_VIGENTE): TurnoId[] {
  const set = new Set<TurnoId>()
  for (const m of paquete(id, t).modalidades) if (!modalidad || m.id === modalidad) for (const x of m.turnos) set.add(x)
  return [...set]
}
