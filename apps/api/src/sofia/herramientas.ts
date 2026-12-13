import {
  ETIQUETA_ESTADO,
  MENSAJE_SIN_COTIZACION,
  cotizar,
  formatoFechaServicio,
  formatoQ,
  zonaCubierta,
  type Estado,
  type TurnoId,
} from '@fixer/domain'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { proveedores, solicitudes, sofiaConversaciones } from '../db/esquema'
import * as bc from '../servicios/bc'
import type { Dependencias } from '../servicios/base'
import type { HerramientaLLM, LlamadaHerramienta, ResultadoHerramienta } from './llm/puerto'

/**
 * Herramientas de Sofía. Dos reglas que no se negocian:
 *  1. El modelo nunca calcula precios: `cotizar_limpieza` llama a `cotizar()` del dominio.
 *  2. La autorización va en código: cada herramienta recibe quién escribe (`waId`, `clienteId`) y
 *     solo trabaja con lo de esa persona. Un id que venga del modelo no se acepta sin comprobar
 *     que es suyo. Al modelo no le llegan teléfonos, direcciones, DPI ni NIT.
 */

export interface ContextoHerramientas {
  deps: Dependencias
  /** Número de WhatsApp de quien escribe (dígitos con código de país). */
  waId: string
  /** Teléfono de 8 dígitos. */
  telefono: string
  /** null si ese número no es de ningún cliente (prospecto). */
  clienteId: string | null
  nombreDePila: string | null
  conversacionId: string
  ahora: string
  /** Montos (centavos) que salieron de una herramienta en este turno: los únicos que Sofía puede decir. */
  montosAutorizados: Set<number>
  /** Si Sofía pidió pasar la conversación al equipo. */
  pase: { motivo: string } | null
}

interface Herramienta<A> {
  definicion: HerramientaLLM
  esquema: z.ZodType<A>
  /** Solo para clientes identificados. */
  requiereCliente: boolean
  ejecutar(ctx: ContextoHerramientas, args: A): Promise<unknown>
}

const PAQUETES = ['cocina-banos', 'express', 'esencial'] as const
const TURNOS = ['manana', 'tarde', 'jornada'] as const

const cotizarArgs = z
  .object({
    paquete: z.enum(PAQUETES).describe('Paquete: cocina-banos, express o esencial.'),
    cuartos: z.number().int().min(0).max(20).describe('Cuartos (habitaciones) de la casa.'),
    banos: z.number().int().min(0).max(20).describe('Baños de la casa.'),
    patio: z.boolean().describe('Si piden limpiar el patio.'),
    mascotas: z.boolean().describe('Si hay mascotas en la casa.'),
    dosNiveles: z.boolean().describe('Si la casa tiene dos niveles o más.'),
    zona: z.number().int().min(1).max(25).describe('Zona de la Ciudad de Guatemala.'),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Fecha del servicio, AAAA-MM-DD.'),
    turno: z.enum(TURNOS).describe('manana (8 a 12), tarde (13 a 17) o jornada (8 a 17, solo Esencial).'),
    modalidad: z.enum(['una_persona', 'dos_personas']).optional().describe('Solo Esencial: una persona en jornada o dos personas en medio turno.'),
  })
  .strict()

const coberturaArgs = z.object({ zona: z.number().int().min(1).max(25).describe('Zona de la Ciudad de Guatemala.') }).strict()

const listaEsperaArgs = z
  .object({
    zona: z.number().int().min(1).max(25).describe('Zona donde necesita el servicio.'),
    nombre: z.string().trim().min(2).max(80).describe('Nombre de la persona.'),
  })
  .strict()

const codigoArgs = z.object({ codigo: z.string().trim().min(3).max(20).describe('Código del servicio, por ejemplo FX-0123.') }).strict()
const vacio = z.object({}).strict()
const quejaArgs = z
  .object({
    texto: z.string().trim().min(10).max(1_500).describe('Qué pasó, con las palabras de la persona.'),
    codigoServicio: z.string().trim().max(20).optional().describe('Código del servicio, si lo menciona.'),
  })
  .strict()
const paseArgs = z.object({ motivo: z.string().trim().min(3).max(200).describe('Por qué se pasa a una persona.') }).strict()

const q = (c: number) => formatoQ(c)

async function tarifario(deps: Dependencias) {
  return bc.tarifarioVigente(deps)
}

/** Cada herramienta se tipa con sus propios argumentos; la lista las guarda sin ese detalle. */
const herramienta = <A>(x: Herramienta<A>) => x as unknown as Herramienta<unknown>

const HERRAMIENTAS: Herramienta<unknown>[] = [
  herramienta({
    definicion: {
      nombre: 'cotizar_limpieza',
      descripcion: 'Calcula el precio exacto de una limpieza con el tarifario oficial. Úsala siempre que haya que decir un precio: nunca calcules ni inventes montos.',
      esquema: z.toJSONSchema(cotizarArgs) as Record<string, unknown>,
    },
    esquema: cotizarArgs,
    requiereCliente: false,
    async ejecutar(ctx, a: z.infer<typeof cotizarArgs>) {
      const t = await tarifario(ctx.deps)
      const r = cotizar({ ...a, municipioId: t.zonas.municipioId, ahora: ctx.ahora }, t)
      if (!r.ok) return { ok: false, motivo: r.motivo, mensaje: MENSAJE_SIN_COTIZACION[r.motivo] }
      ctx.montosAutorizados.add(r.totalCentavos)
      for (const l of r.lineas) ctx.montosAutorizados.add(l.montoCentavos)
      return {
        ok: true,
        tarifa: r.tarifa === 'domingo' ? 'domingo' : 'lunes a sábado',
        lineas: r.lineas.map((l) => ({ concepto: l.concepto, cantidad: l.cantidad, monto: q(l.montoCentavos) })),
        total: q(r.totalCentavos),
        ivaIncluido: 'El precio ya incluye IVA.',
        requiereRevision: r.requiereRevision,
        nota: r.requiereRevision ? 'El equipo confirma este precio antes de cerrar la reserva.' : undefined,
      }
    },
  }),
  herramienta({
    definicion: {
      nombre: 'consultar_cobertura',
      descripcion: 'Dice si Fixer llega a una zona y qué turnos hay.',
      esquema: z.toJSONSchema(coberturaArgs) as Record<string, unknown>,
    },
    esquema: coberturaArgs,
    requiereCliente: false,
    async ejecutar(ctx, a: z.infer<typeof coberturaArgs>) {
      const t = await tarifario(ctx.deps)
      const cubierta = zonaCubierta(t.zonas.municipioId, a.zona, t)
      return cubierta
        ? { cubierta: true, turnos: 'Mañana de 8:00 a 12:00, tarde de 13:00 a 17:00 y jornada completa de 8:00 a 17:00 (solo Esencial). Lunes a sábado; domingo con 48 horas de aviso.' }
        : { cubierta: false, mensaje: 'Aún no llegamos a esa zona. Puedes anotarte en la lista de espera.' }
    },
  }),
  herramienta({
    definicion: {
      nombre: 'anotar_lista_espera',
      descripcion: 'Anota a la persona en la lista de espera de una zona que todavía no cubrimos. Le avisamos cuando lleguemos.',
      esquema: z.toJSONSchema(listaEsperaArgs) as Record<string, unknown>,
    },
    esquema: listaEsperaArgs,
    requiereCliente: false,
    async ejecutar(ctx, a: z.infer<typeof listaEsperaArgs>) {
      const t = await tarifario(ctx.deps)
      const r = await bc.anotarListaEspera(ctx.deps, null, {
        nombre: a.nombre,
        telefono: ctx.telefono,
        municipioId: t.zonas.municipioId,
        zona: a.zona,
        origen: 'whatsapp',
      })
      return r.ok ? { ok: true } : { ok: false, mensaje: r.error.mensaje }
    },
  }),
  herramienta({
    definicion: {
      nombre: 'mis_servicios',
      descripcion: 'Muestra los próximos servicios y los últimos 3 de la persona que escribe.',
      esquema: z.toJSONSchema(vacio) as Record<string, unknown>,
    },
    esquema: vacio,
    requiereCliente: true,
    async ejecutar(ctx) {
      const filas = await ctx.deps.conexion.db
        .select()
        .from(solicitudes)
        .where(eq(solicitudes.clienteId, ctx.clienteId!))
        .orderBy(desc(solicitudes.fecha))
        .limit(8)
      const lista = await Promise.all(filas.map((f) => resumen(ctx, f)))
      return { servicios: lista.slice(0, 6) }
    },
  }),
  herramienta({
    definicion: {
      nombre: 'estado_servicio',
      descripcion: 'Estado de un servicio por su código. Solo funciona con servicios de la persona que escribe.',
      esquema: z.toJSONSchema(codigoArgs) as Record<string, unknown>,
    },
    esquema: codigoArgs,
    requiereCliente: true,
    async ejecutar(ctx, a: z.infer<typeof codigoArgs>) {
      // La consulta incluye al dueño: un código ajeno responde igual que uno que no existe.
      const [f] = await ctx.deps.conexion.db
        .select()
        .from(solicitudes)
        .where(and(eq(solicitudes.codigo, a.codigo.toUpperCase()), eq(solicitudes.clienteId, ctx.clienteId!)))
      return f ? await resumen(ctx, f) : { ok: false, mensaje: 'No encontré un servicio tuyo con ese código.' }
    },
  }),
  herramienta({
    definicion: {
      nombre: 'enlace_para_reservar',
      descripcion: 'Da el enlace para reservar y pagar en el sitio. Sofía no toma pagos ni datos de tarjeta.',
      esquema: z.toJSONSchema(vacio) as Record<string, unknown>,
    },
    esquema: vacio,
    requiereCliente: false,
    async ejecutar(ctx) {
      return { enlace: `${ctx.deps.config.sitioUrl}/solicitar`, nota: 'La reserva se termina y se paga con tarjeta en el sitio.' }
    },
  }),
  herramienta({
    definicion: {
      nombre: 'registrar_queja',
      descripcion: 'Registra una queja de la persona. Responde con el acuse y el correo de atención.',
      esquema: z.toJSONSchema(quejaArgs) as Record<string, unknown>,
    },
    esquema: quejaArgs,
    requiereCliente: true,
    async ejecutar(ctx, a: z.infer<typeof quejaArgs>) {
      let solicitudId: string | null = null
      if (a.codigoServicio) {
        // Solo un servicio propio puede ligarse a la queja.
        const [f] = await ctx.deps.conexion.db
          .select({ id: solicitudes.id })
          .from(solicitudes)
          .where(and(eq(solicitudes.codigo, a.codigoServicio.toUpperCase()), eq(solicitudes.clienteId, ctx.clienteId!)))
        solicitudId = f?.id ?? null
      }
      const r = await bc.registrarQueja(
        ctx.deps,
        { tipo: 'cliente', id: ctx.clienteId!, nombre: ctx.nombreDePila ?? 'Cliente' },
        { texto: a.texto, ...(solicitudId ? { solicitudId } : {}) },
        'whatsapp',
      )
      if (!r.ok) return { ok: false, mensaje: r.error.mensaje }
      return { ok: true, acuse: 'Recibimos tu queja. Te respondemos por correo y por aquí.', correo: 'atencion@fixer.gt' }
    },
  }),
  herramienta({
    definicion: {
      nombre: 'pasar_a_persona',
      descripcion: 'Pasa la conversación a una persona del equipo. Úsala ante cualquier duda, enojo o tema que no sea limpieza.',
      esquema: z.toJSONSchema(paseArgs) as Record<string, unknown>,
    },
    esquema: paseArgs,
    requiereCliente: false,
    async ejecutar(ctx, a: z.infer<typeof paseArgs>) {
      ctx.pase = { motivo: a.motivo }
      return { ok: true, mensaje: 'Una persona del equipo continúa esta conversación.' }
    },
  }),
]

async function resumen(ctx: ContextoHerramientas, f: typeof solicitudes.$inferSelect) {
  let persona: string | null = null
  if (f.proveedorId) {
    const [p] = await ctx.deps.conexion.db.select({ nombre: proveedores.nombre }).from(proveedores).where(eq(proveedores.id, f.proveedorId))
    persona = p?.nombre.split(' ')[0] ?? null // solo el nombre de pila
  }
  const turno = f.turno as TurnoId
  return {
    codigo: f.codigo,
    fecha: formatoFechaServicio(f.fecha),
    turno: turno === 'manana' ? 'mañana' : turno === 'tarde' ? 'tarde' : 'jornada completa',
    estado: ETIQUETA_ESTADO[f.estado as Estado] ?? f.estado,
    persona,
  }
}

/** Lo que ve el modelo: solo nombre, descripción y esquema. */
export function definiciones(): HerramientaLLM[] {
  return HERRAMIENTAS.map((h) => h.definicion)
}

export const MAX_LLAMADAS_POR_MENSAJE = 4

/** Valida los argumentos con el esquema (estricto) de la herramienta. Devuelve el motivo si no sirven. */
export function validarLlamada(l: LlamadaHerramienta): string | null {
  const h = HERRAMIENTAS.find((x) => x.definicion.nombre === l.nombre)
  if (!h) return `La herramienta ${l.nombre} no existe.`
  const p = h.esquema.safeParse(l.argumentos)
  return p.success ? null : `Argumentos inválidos para ${l.nombre}.`
}

export async function ejecutarLlamada(ctx: ContextoHerramientas, l: LlamadaHerramienta): Promise<ResultadoHerramienta> {
  const h = HERRAMIENTAS.find((x) => x.definicion.nombre === l.nombre)
  const error = (mensaje: string): ResultadoHerramienta => ({ id: l.id, nombre: l.nombre, contenido: JSON.stringify({ ok: false, mensaje }), esError: true })
  if (!h) return error('Esa herramienta no existe.')
  if (h.requiereCliente && !ctx.clienteId) {
    return error('No encuentro una cuenta de Fixer con este número. Para ver tus servicios escribe desde el número con el que te registraste.')
  }
  const p = h.esquema.safeParse(l.argumentos)
  if (!p.success) return error('Los datos no son válidos.')
  try {
    const r = await h.ejecutar(ctx, p.data as never)
    return { id: l.id, nombre: l.nombre, contenido: JSON.stringify(r) }
  } catch {
    return error('No pude consultarlo ahora.')
  }
}

/** Para el bandeja: el estado de la conversación de un número, si existe. */
export async function conversacionDe(deps: Dependencias, waId: string) {
  const [c] = await deps.conexion.db.select().from(sofiaConversaciones).where(eq(sofiaConversaciones.waId, waId))
  return c ?? null
}
