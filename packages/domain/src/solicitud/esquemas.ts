import { z } from 'zod'
import { TURNO_IDS } from '../catalogo/turnos'
import { FECHA_RE } from '../util/tiempo'
import { validarItems } from './carrito'
import type { ServicioCatalogo } from '../catalogo/servicios'

const texto = (max: number) => z.string().trim().max(max)

const itemSchema = z.object({
  servicioId: z.string().min(1).max(64),
  cantidad: z.number().int().min(1).max(9),
})

const ubicacionSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  precisionM: z.number().min(0),
})

const fotoSchema = z.object({
  id: z.string().min(1),
  momento: z.enum(['fachada', 'antes', 'despues']),
  tomadaEn: z.string().min(1),
  tipoMime: z.enum(['image/jpeg', 'image/webp']),
  /**
   * Lo que se muestra. En el mock, la miniatura en data URL; con la API va vacía al guardar
   * (la foto vive en el almacén de archivos) y al leer trae un enlace que vence.
   */
  miniatura: z.string().max(100_000),
  /** Referencia a la foto guardada en el almacén de archivos (solo con la API). */
  archivoId: z.string().min(1).max(64).nullish(),
})

/** Lo que manda el cliente al pedir un servicio. */
export const nuevaSolicitudSchema = z.object({
  idempotencyKey: z.uuid(),
  hogarId: z.string().min(1).max(64),
  items: z.array(itemSchema).min(1).max(7),
  fecha: z.string().regex(FECHA_RE, 'Fecha inválida'),
  turno: z.enum(TURNO_IDS),
  /** Las reservas nuevas se pagan solo con tarjeta. */
  metodoPago: z.literal('tarjeta', { error: 'Paga con tarjeta' }),
  aceptaPrivacidad: z.literal(true, { error: 'Necesitamos tu autorización' }),
  /** Cómo se elige a la persona. Si falta, el predeterminado de `FIXO_CONFIG.modos`. */
  modo: z.enum(['rapido', 'ofertas']).optional(),
  /** «Fixer elige»: persona favorita a la que se ofrece primero. */
  personaPreferidaId: z.string().min(1).max(64).nullish(),
  /** «Con ofertas»: precio que sugiere el cliente (centavos). */
  precioSugeridoCentavos: z.number().int().positive().max(100_000_00).nullish(),
  notas: texto(300).optional(),
  /** Quién abre la puerta el día del servicio. */
  quienAbre: z.enum(['yo', 'confianza', 'nadie']).optional(),
  /** Si abre alguien de confianza: cuál de las personas de la casa. */
  personaConfianzaId: z.string().min(1).max(64).nullish(),
  /** Pide el patio (hasta 20 m²). Solo lo usa el precio automático. */
  patio: z.boolean().optional(),
  /** Esencial: 1 persona en jornada o 2 personas en medio turno. */
  modalidad: z.enum(['una_persona', 'dos_personas']).optional(),
})

export type NuevaSolicitudInput = z.input<typeof nuevaSolicitudSchema>
export type NuevaSolicitud = z.output<typeof nuevaSolicitudSchema>

export function nuevaSolicitudConCatalogo(
  input: unknown,
  catalogo: readonly ServicioCatalogo[],
):
  | { ok: true; data: NuevaSolicitud }
  | { ok: false; mensaje: string } {
  const p = nuevaSolicitudSchema.safeParse(input)
  if (!p.success) return { ok: false, mensaje: 'Datos inválidos' }
  const val = validarItems(p.data.items, catalogo)
  if (!val.ok) return { ok: false, mensaje: val.mensaje }
  return { ok: true, data: p.data }
}

export const TIPOS_COMPROBANTE = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const
export const MAX_COMPROBANTE_BYTES = 5 * 1024 * 1024

export const archivoComprobanteSchema = z.object({
  nombre: texto(120).min(1),
  tipoMime: z.enum(TIPOS_COMPROBANTE, { error: 'Sube una foto (JPG, PNG, WEBP) o un PDF' }),
  tamanoBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_COMPROBANTE_BYTES, 'El archivo pesa más de 5 MB'),
  /** Referencia al archivo subido (`subirArchivo`). En el mock no se guarda el contenido. */
  archivoId: z.string().min(1).max(64).nullish(),
})

const motivo = texto(300).min(3, 'Escribe el motivo')

export const accionSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('cotizar'),
    montoCentavos: z.number().int().positive().max(100_000_00),
    detalle: texto(500).min(3, 'Explica qué incluye'),
  }),
  z.object({ tipo: z.literal('aceptar_cotizacion'), version: z.number().int().positive() }),
  /** Cambiar el precio ya aceptado, con motivo: vuelve a «cotizada» y el cliente acepta de nuevo. Nunca con el pago hecho. */
  z.object({
    tipo: z.literal('recotizar'),
    montoCentavos: z.number().int().positive().max(100_000_00),
    detalle: texto(500).min(3, 'Explica qué incluye'),
    motivo,
  }),
  z.object({ tipo: z.literal('subir_comprobante'), archivo: archivoComprobanteSchema }),
  z.object({ tipo: z.literal('verificar_comprobante') }),
  z.object({ tipo: z.literal('rechazar_comprobante'), motivo }),
  z.object({
    tipo: z.literal('asignar'),
    proveedorId: z.string().min(1),
    /** «Esencial rápido»: la segunda persona. */
    segundaPersonaId: z.string().min(1).optional(),
  }),
  /** "Voy en camino": la persona asignada salió hacia la casa. No lleva ubicación. */
  z.object({ tipo: z.literal('marcar_en_camino') }),
  z.object({
    tipo: z.literal('registrar_llegada'),
    en: z.string().min(1),
    ubicacion: ubicacionSchema.nullish(),
    foto: fotoSchema,
    /**
     * Confirmación en persona: el texto del QR que muestra el cliente o el código de 4 dígitos.
     * Sin esto, la llegada queda «sin código» (no había nadie) y se avisa al cliente.
     */
    presencial: z
      .object({ metodo: z.enum(['qr', 'codigo']), valor: z.string().trim().min(1).max(128) })
      .optional(),
  }),
  z.object({ tipo: z.literal('registrar_llegada_manual'), motivo }),
  z.object({ tipo: z.literal('subir_foto'), momento: z.enum(['antes', 'despues']), foto: fotoSchema }),
  z.object({
    tipo: z.literal('registrar_salida'),
    en: z.string().min(1),
    ubicacion: ubicacionSchema.nullish(),
    cobroEfectivoCentavos: z.number().int().positive().nullish(),
  }),
  z.object({
    tipo: z.literal('confirmar_servicio'),
    efectivoDeclaradoCentavos: z.number().int().positive().nullish(),
  }),
  z.object({
    tipo: z.literal('abrir_disputa'),
    motivo: z.enum(['no_llego', 'incompleto', 'dano', 'cobro', 'otro']),
    detalle: texto(500).min(10, 'Cuéntanos qué pasó'),
  }),
  z.object({ tipo: z.literal('vencer_ventana') }),
  z.object({
    tipo: z.literal('resolver_disputa'),
    resultado: z.enum(['favor_cliente', 'favor_proveedor', 'parcial']),
    nota: texto(500).min(10, 'Escribe al menos 10 caracteres'),
    /** Cómo se resolvió: Fixer repara, repone o paga. */
    forma: z.enum(['reparar', 'reponer', 'pagar', 'ninguna']).optional(),
    /** Lo que Fixer cubre (centavos). Tope por servicio en `politicas.garantia`. */
    montoCubiertoCentavos: z.number().int().min(0).max(100_000_00).nullish(),
  }),
  z.object({
    tipo: z.literal('registrar_llamada'),
    resultado: z.enum(['conforme', 'con_observaciones', 'no_contesta']),
    nota: texto(500).default(''),
  }),
  z.object({
    tipo: z.literal('cancelar'),
    motivo,
    /** Adónde va lo que se devuelve. Por defecto, la tarjeta. */
    destino: z.enum(['reembolso', 'credito']).optional(),
    /** Solo el equipo: lluvia fuerte, bloqueos, cortes de agua o luz. */
    fuerzaMayor: z.boolean().optional(),
  }),
  // ---------- «Fixer elige» (modos.ts) ----------
  /** Ofrecer el servicio a una persona; sin `proveedorId`, a la mejor disponible. */
  z.object({ tipo: z.literal('ofrecer_servicio'), proveedorId: z.string().min(1).optional() }),
  z.object({ tipo: z.literal('aceptar_servicio') }),
  z.object({ tipo: z.literal('rechazar_servicio'), motivo: texto(300).default('') }),
  z.object({ tipo: z.literal('vencer_ofrecimiento') }),
  z.object({ tipo: z.literal('pedir_cambio_persona'), motivo }),
  // ---------- «Con ofertas» (ofertas.ts) ----------
  z.object({
    tipo: z.literal('ofertar'),
    montoCentavos: z.number().int().positive().max(100_000_00),
    comentario: texto(200).default(''),
  }),
  z.object({ tipo: z.literal('retirar_oferta'), ofertaId: z.string().min(1).max(32) }),
  z.object({ tipo: z.literal('elegir_oferta'), ofertaId: z.string().min(1).max(32) }),
  z.object({ tipo: z.literal('cerrar_publicacion') }),
  z.object({ tipo: z.literal('pasar_a_rapido') }),
  z.object({
    tipo: z.literal('evaluar'),
    estrellas: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    comentario: texto(500).default(''),
    /** Etiquetas rápidas de `politicas.calificacion.etiquetas`. */
    etiquetas: z.array(texto(40).min(1)).max(10).default([]),
  }),
  /** Cambiar la fecha y el turno (`reprogramacion.ts`). */
  z.object({
    tipo: z.literal('reprogramar'),
    fecha: z.string().regex(FECHA_RE, 'Fecha inválida'),
    turno: z.enum(TURNO_IDS),
    motivo: texto(300).default(''),
    /** El cliente cambia por su cuenta; el equipo puede marcar fuerza mayor (sin cargo ni descuento del límite). */
    motivoTipo: z.enum(['cliente', 'equipo', 'fuerza_mayor']).optional(),
  }),
  // ---------- Pago con tarjeta por enlace (`pagos/pago.ts`) ----------
  /** El equipo pega el enlace de pago oficial que creó en la pasarela o el banco. */
  z.object({
    tipo: z.literal('registrar_enlace_pago'),
    url: z.string().trim().url().max(500),
    proveedor: texto(40).min(1).default('manual'),
    referencia: texto(80).min(1),
    venceEn: z.string().min(1).nullish(),
  }),
  /** El pago se hizo: lo marca el equipo con la referencia, o la pasarela por su webhook. */
  z.object({ tipo: z.literal('registrar_pago'), referencia: texto(80).min(1) }),
  z.object({
    tipo: z.literal('registrar_reembolso'),
    montoCentavos: z.number().int().positive().max(100_000_00),
    motivo,
    referencia: texto(80).min(1),
    destino: z.enum(['tarjeta', 'credito']).default('tarjeta'),
  }),
  /** Usar el saldo a favor para pagar (todo o una parte). */
  z.object({ tipo: z.literal('aplicar_credito'), montoCentavos: z.number().int().positive().max(100_000_00).optional() }),
  // ---------- Nadie da acceso, retraso y compensación ----------
  z.object({
    tipo: z.literal('registrar_intento_contacto'),
    medio: z.enum(['llamada', 'chat', 'whatsapp']),
    nota: texto(200).default(''),
  }),
  z.object({ tipo: z.literal('reportar_sin_acceso'), nota: texto(300).default('') }),
  z.object({ tipo: z.literal('confirmar_sin_acceso'), nota: texto(300).default('') }),
  z.object({
    tipo: z.literal('avisar_retraso'),
    minutos: z.number().int().min(5).max(180),
    motivo,
  }),
  z.object({ tipo: z.literal('elegir_compensacion'), opcion: z.enum(['reembolso_total', 'descuento_10']) }),
  // ---------- Garantía: repaso, daños, pérdidas y riesgo ----------
  z.object({
    tipo: z.literal('solicitar_repaso'),
    detalle: texto(500).min(10, 'Cuéntanos qué faltó'),
    fotos: z.array(z.string().min(1).max(64)).min(1, 'Agrega al menos una foto').max(6),
  }),
  z.object({
    tipo: z.literal('reportar_dano'),
    detalle: texto(500).min(10, 'Cuéntanos qué pasó'),
    fotos: z.array(z.string().min(1).max(64)).min(1, 'Agrega al menos una foto').max(6),
    montoEstimadoCentavos: z.number().int().min(0).max(100_000_00).nullish(),
  }),
  z.object({ tipo: z.literal('reportar_perdida'), detalle: texto(500).min(10, 'Describe el objeto y dónde estaba') }),
  /** El equipo acepta el repaso y fija cuándo se hace (dentro de las 72 horas). */
  z.object({
    tipo: z.literal('programar_repaso'),
    fecha: z.string().regex(FECHA_RE, 'Fecha inválida'),
    turno: z.enum(TURNO_IDS),
    nota: texto(300).default(''),
  }),
  z.object({ tipo: z.literal('rechazar_repaso'), motivo }),
  /** La persona avisa de una tarea de riesgo: no cambia el estado, avisa al equipo. */
  z.object({ tipo: z.literal('reportar_riesgo'), detalle: texto(500).min(5, 'Cuéntanos qué riesgo ves') }),
  /** La persona se retira por seguridad: pasa a revisión del equipo. */
  z.object({ tipo: z.literal('retirarse_por_seguridad'), detalle: texto(500).min(5, 'Cuéntanos qué pasó') }),
  /** Propina opcional al terminar (`pagos/propina.ts`). En centavos. */
  z.object({
    tipo: z.literal('dar_propina'),
    montoCentavos: z.number().int().positive().max(100_000_00),
    metodo: z.enum(['transferencia', 'tarjeta', 'efectivo']),
  }),
])
export type AccionInput = z.input<typeof accionSchema>
export type Accion = z.output<typeof accionSchema>
export type TipoAccion = Accion['tipo']