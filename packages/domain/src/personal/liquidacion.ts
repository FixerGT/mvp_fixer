import { adicional, paquete, type Adicional, type PaqueteId } from '../catalogo/tarifario'
import type { PagoPersonal } from '../config/pago-personal'
import type { Solicitud } from '../solicitud/tipos'
import { diaDeLaSemana } from './disponibilidad'
import { lunesDeLaSemana } from '../operacion/calendario'
import { sumarDias } from '../util/tiempo'
import type { Centavos } from '../util/dinero'

/**
 * Liquidación semanal del personal: se genera cada lunes con los servicios cerrados de la semana
 * anterior (lunes a domingo). El domingo se paga con +50 %. La propina va completa a la persona.
 */

export type EstadoLiquidacion = 'borrador' | 'aprobada' | 'pagada'

export interface LineaLiquidacion {
  solicitudId: string
  concepto: string
  montoCentavos: Centavos
}

export interface Liquidacion {
  id: string
  personaId: string
  /** Lunes de la semana liquidada. */
  semanaInicio: string
  lineas: LineaLiquidacion[]
  propinasCentavos: Centavos
  totalCentavos: Centavos
  estado: EstadoLiquidacion
  /** Conceptos sin monto en «Pago al personal»: mientras haya alguno no se puede aprobar. */
  faltantes: string[]
  creadaEn: string
  aprobadaEn: string | null
  pagadaEn: string | null
  referencia: string | null
}

/** La semana que acaba de terminar vista desde `hoy` (lunes a domingo). */
export function semanaAnterior(hoy: string): { inicio: string; fin: string } {
  const inicio = sumarDias(lunesDeLaSemana(hoy), -7)
  return { inicio, fin: sumarDias(inicio, 6) }
}

const esPaquete = (id: string): id is PaqueteId => ['cocina-banos', 'express', 'esencial'].includes(id)

/** Qué se le paga a la persona por un servicio: base, cuartos y baños de más, y extras pedidos. */
export function conceptosDePago(s: Solicitud): Array<{ concepto: string; clave: string; cantidad: number; tipo: 'paquete' | 'adicional'; id: PaqueteId | Adicional['id'] }> {
  const salida: ReturnType<typeof conceptosDePago> = []
  for (const item of s.items) {
    if (esPaquete(item.servicioId)) {
      const p = paquete(item.servicioId)
      salida.push({ concepto: p.nombre, clave: p.id, cantidad: item.cantidad, tipo: 'paquete', id: p.id })
      const cuartos = Math.max(0, s.hogarSnapshot.habitaciones - p.cuartosIncluidos)
      const banos = Math.max(0, s.hogarSnapshot.banos - p.banosIncluidos)
      if (p.cuartosIncluidos > 0 && cuartos > 0) {
        salida.push({ concepto: adicional('cuarto').nombre, clave: 'cuarto', cantidad: cuartos, tipo: 'adicional', id: 'cuarto' })
      }
      if (banos > 0) salida.push({ concepto: adicional('bano').nombre, clave: 'bano', cantidad: banos, tipo: 'adicional', id: 'bano' })
    } else if (item.servicioId.startsWith('extra-')) {
      const id = item.servicioId.slice('extra-'.length) as Adicional['id']
      if (['patio', 'mascotas', 'cuarto', 'bano'].includes(id)) {
        salida.push({ concepto: adicional(id).nombre, clave: id, cantidad: item.cantidad, tipo: 'adicional', id })
      }
    }
  }
  return salida
}

export function calcularLiquidacion(
  datos: {
    id: string
    personaId: string
    semanaInicio: string
    servicios: readonly Solicitud[]
    /** Solicitudes que ya salieron en otra liquidación. */
    yaLiquidadas?: ReadonlySet<string>
    pago: PagoPersonal
    ahora: string
  },
): Liquidacion {
  const finSemana = sumarDias(datos.semanaInicio, 6)
  const lineas: LineaLiquidacion[] = []
  const faltantes = new Set<string>()
  let propinas = 0
  const propios = datos.servicios
    .filter((s) => s.proveedorId === datos.personaId && s.estado === 'cerrada' && s.fecha <= finSemana && !datos.yaLiquidadas?.has(s.id))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.codigo.localeCompare(b.codigo))

  for (const s of propios) {
    const factor = diaDeLaSemana(s.fecha) === 0 ? datos.pago.multiplicadorDomingo : 1
    for (const c of conceptosDePago(s)) {
      const unitario = c.tipo === 'paquete' ? datos.pago.paquetes[c.id as PaqueteId] : datos.pago.adicionales[c.id as Adicional['id']]
      if (unitario == null) {
        faltantes.add(c.concepto)
        continue
      }
      lineas.push({
        solicitudId: s.id,
        concepto: `${s.codigo} · ${c.concepto}${c.cantidad > 1 ? ` ×${c.cantidad}` : ''}${factor !== 1 ? ' (domingo)' : ''}`,
        montoCentavos: Math.round(unitario * c.cantidad * factor),
      })
    }
    // La propina en efectivo se la dio el cliente en persona y la ya pagada no se repite. Se paga
    // lo que le toca a la persona (no el monto completo). Que el cobro por tarjeta llegó a Fixer
    // lo confirma el equipo antes de generar la liquidación (PENDIENTE de Edgar: registro del cobro).
    if (s.propina && s.propina.metodo !== 'efectivo' && !s.propina.pagadaAlPersonalEn) propinas += s.propina.paraPersonalCentavos
  }

  const base = lineas.reduce((t, l) => t + l.montoCentavos, 0)
  return {
    id: datos.id,
    personaId: datos.personaId,
    semanaInicio: datos.semanaInicio,
    lineas,
    propinasCentavos: propinas,
    totalCentavos: base + propinas,
    estado: 'borrador',
    faltantes: [...faltantes],
    creadaEn: datos.ahora,
    aprobadaEn: null,
    pagadaEn: null,
    referencia: null,
  }
}

export type ResultadoLiquidacion = { ok: true; liquidacion: Liquidacion } | { ok: false; mensaje: string }

export function aprobarLiquidacion(l: Liquidacion, ahora: string): ResultadoLiquidacion {
  if (l.estado !== 'borrador') return { ok: false, mensaje: 'Solo se aprueba una liquidación en borrador.' }
  if (l.faltantes.length > 0)
    return { ok: false, mensaje: `Faltan los montos de pago al personal: ${l.faltantes.join(', ')}.` }
  if (l.lineas.length === 0 && l.propinasCentavos === 0) return { ok: false, mensaje: 'No hay nada que pagar esta semana.' }
  return { ok: true, liquidacion: { ...l, estado: 'aprobada', aprobadaEn: ahora } }
}

export function marcarLiquidacionPagada(l: Liquidacion, referencia: string, ahora: string): ResultadoLiquidacion {
  if (l.estado !== 'aprobada') return { ok: false, mensaje: 'Primero aprueba la liquidación.' }
  const ref = referencia.trim()
  if (ref.length < 3) return { ok: false, mensaje: 'Escribe la referencia del pago.' }
  return { ok: true, liquidacion: { ...l, estado: 'pagada', pagadaEn: ahora, referencia: ref } }
}
