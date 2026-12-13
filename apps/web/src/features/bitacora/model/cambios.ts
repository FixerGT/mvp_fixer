import {
  ETIQUETA_ESTADO,
  ETIQUETA_METODO_PAGO,
  ETIQUETA_VERIFICACION_HOGAR,
  etiquetaTurno,
  formatoFechaServicio,
  formatoQ,
  formatoTelefono,
  nombreMunicipio,
  type Actor,
  type Comprobante,
  type Cotizacion,
  type EntidadBitacora,
  type Estado,
  type EventoBitacora,
  type Evaluacion,
  type Inmueble,
  type LlamadaCierre,
  type Cancelacion,
  type TurnoId,
  type MetodoVerificacionHogar,
  type Propina,
  type Reprogramacion,
  type Verificacion,
} from '@fixer/domain'

/** Nombres para mostrar ids de otras entidades (proveedores, servicios…). */
export interface Nombres {
  proveedores: Record<string, string>
  servicios: Record<string, string>
}

export interface Cambio {
  campo: string
  antes: string | null
  despues: string | null
}

export const ETIQUETA_ENTIDAD: Record<EntidadBitacora, string> = {
  solicitud: 'Solicitud',
  proveedor: 'Personal',
  usuario: 'Usuario',
  servicio: 'Servicio',
  postulacion: 'Postulación',
  hogar: 'Hogar',
  cliente: 'Cliente',
  tarifario: 'Tarifario',
  credito: 'Crédito',
  queja: 'Queja',
  factura: 'Factura',
  liquidacion: 'Liquidación',
  lista_espera: 'Lista de espera',
  ajuste: 'Ajuste',
  conversacion: 'Conversación',
}

const ETIQUETA_ROL: Record<Actor['tipo'], string> = {
  admin: 'Admin',
  agente: 'Agente',
  cliente: 'Cliente',
  proveedor: 'Personal',
  sistema: 'Automático',
}

export const ETIQUETA_RESULTADO_LLAMADA: Record<LlamadaCierre['resultado'], string> = {
  conforme: 'Conforme',
  con_observaciones: 'Con observaciones',
  no_contesta: 'No contesta',
}

export const ETIQUETA_COMPROBANTE: Record<Comprobante['estado'], string> = {
  en_revision: 'En revisión',
  verificado: 'Verificado',
  rechazado: 'Rechazado',
}

const ACCIONES: Record<string, string> = {
  cotizar: 'Envió una cotización',
  recotizar: 'Cambió el precio acordado',
  precio_cambiado: 'Cambió el precio acordado',
  enlace_de_pago: 'Registró el enlace de pago',
  pago_recibido: 'Registró el pago con tarjeta',
  reembolso: 'Registró un reembolso',
  credito_aplicado: 'Aplicó un crédito al pago',
  intento_de_contacto: 'Registró un intento de contacto',
  sin_acceso_reportado: 'Reportó que nadie dio acceso',
  sin_acceso_confirmado: 'Confirmó que no hubo acceso',
  retraso_avisado: 'Avisó de un retraso',
  compensacion_elegida: 'Eligió su compensación por la tardanza',
  repaso_pedido: 'Pidió un repaso',
  repaso_programado: 'Programó el repaso',
  repaso_rechazado: 'No aceptó el repaso',
  dano_reportado: 'Reportó un daño',
  perdida_reportada: 'Reportó un objeto perdido',
  riesgo_reportado: 'Reportó un riesgo',
  retiro_por_seguridad: 'Se retiró por seguridad',
  crear_tarifario: 'Creó una versión del tarifario',
  otorgar_credito: 'Otorgó un crédito',
  resolver_queja: 'Resolvió una queja',
  emitir_factura: 'Registró la factura emitida',
  anular_factura: 'Anuló una factura',
  cambiar_pago_personal: 'Cambió el pago al personal',
  aprobar_liquidacion: 'Aprobó una liquidación',
  pagar_liquidacion: 'Marcó una liquidación como pagada',
  aceptar_cotizacion: 'Aceptó la cotización',
  subir_comprobante: 'Subió un comprobante de pago',
  verificar_comprobante: 'Verificó el comprobante',
  rechazar_comprobante: 'Rechazó el comprobante',
  asignar: 'Asignó a una persona',
  iniciar: 'Inició el servicio',
  finalizar: 'Marcó el servicio como finalizado',
  registrar_llamada: 'Registró la llamada de cierre',
  cerrar: 'Cerró la solicitud',
  cancelar: 'Canceló la solicitud',
  evaluar: 'Evaluó el servicio',
  reprogramar: 'Cambió la fecha del servicio',
  dar_propina: 'Dejó una propina',
  mover_postulacion: 'Movió una postulación de etapa',
  aprobar_postulacion: 'Aprobó una postulación',
  llegada: 'Marcó la llegada',
  llegada_manual: 'Registró la llegada a mano',
  llegada_codigo_incorrecto: 'Intentó confirmar la llegada con un código incorrecto',
  llegada_bloqueada: 'Se bloqueó la confirmación de llegada por intentos fallidos',
  verificar_hogar: 'Verificó la casa',
  vio_direccion: 'Vio la dirección',
  chat_abierto: 'Se abrió el chat del servicio',
  chat_reasignado: 'El chat pasó a la nueva persona asignada',
  chat_cerrado: 'Se cerró el chat del servicio',
  chat_mensajes_borrados: 'Se borraron los mensajes del chat por plazo',
  crear_por_llamada: 'Abrió la cuenta del cliente por llamada',
  aceptar_privacidad: 'Aceptó el aviso de privacidad',
  tomar_conversacion: 'Tomó una conversación de WhatsApp',
  devolver_a_sofia: 'Devolvió la conversación a Sofía',
  cerrar_conversacion: 'Cerró una conversación de WhatsApp',
  activar_segundo_paso: 'Activó el segundo paso al entrar',
}

const ARTICULO: Record<EntidadBitacora, string> = {
  solicitud: 'la solicitud',
  proveedor: 'a alguien del personal',
  usuario: 'un usuario',
  servicio: 'un servicio del catálogo',
  postulacion: 'una postulación',
  hogar: 'un hogar',
  cliente: 'un cliente',
  tarifario: 'una versión del tarifario',
  credito: 'un crédito',
  queja: 'una queja',
  factura: 'una factura',
  liquidacion: 'una liquidación',
  lista_espera: 'la lista de espera',
  ajuste: 'un ajuste',
  conversacion: 'una conversación de WhatsApp',
}

/** "Envió una cotización", "Creó la solicitud", "Editó a alguien del personal". */
export function etiquetaAccion(ev: Pick<EventoBitacora, 'accion' | 'entidad'>): string {
  if (ev.accion === 'crear') return `Creó ${ARTICULO[ev.entidad]}`
  if (ev.accion === 'editar') return `Editó ${ARTICULO[ev.entidad]}`
  return ACCIONES[ev.accion] ?? ev.accion
}

/** "Lucía Pérez · Agente", "Gabriela López · Cliente". Sin nombre: "Cliente". Fixer solo: "Automático". */
export function etiquetaActor(a: Actor): string {
  const nombre = a.nombre?.trim()
  // Lo que hace Fixer solo (vencimientos, avisos): sin nombre de persona.
  if (a.tipo === 'sistema') return ETIQUETA_ROL.sistema
  if (a.tipo === 'cliente' && (!nombre || nombre === ETIQUETA_ROL.cliente)) return ETIQUETA_ROL.cliente
  return `${nombre} · ${ETIQUETA_ROL[a.tipo]}`
}

const CAMPOS: Record<string, string> = {
  codigo: 'Código',
  estado: 'Estado',
  servicioId: 'Servicio',
  municipioId: 'Municipio',
  zona: 'Zona',
  direccion: 'Dirección',
  referencias: 'Referencias',
  inmueble: 'Inmueble',
  fecha: 'Fecha',
  turno: 'Turno',
  cliente: 'Cliente',
  proveedorId: 'Persona asignada',
  cotizaciones: 'Cotización',
  comprobantes: 'Comprobante',
  llamadaCierre: 'Llamada de cierre',
  cancelacion: 'Cancelación',
  evaluacion: 'Evaluación',
  reprogramaciones: 'Cambio de fecha',
  propina: 'Propina',
  nombre: 'Nombre',
  telefono: 'Teléfono',
  municipios: 'Municipios',
  activo: 'Activo',
  rol: 'Rol',
  oficio: 'Oficio',
  descripcion: 'Descripción',
  precioDesdeCentavos: 'Precio desde',
  verificacion: 'Verificación',
  intentosFallidos: 'Intentos fallidos',
  bloqueada: 'Bloqueada',
  llegada: 'Llegada',
  metodo: 'Método',
  chat: 'Chat',
  cantidad: 'Mensajes',
  retencionDias: 'Días guardados',
  motivo: 'Motivo',
  origen: 'Origen',
  privacidad: 'Aviso de privacidad',
}

/** Cómo se lee un campo que antes estaba vacío. */
const VACIO: Record<string, string> = {
  proveedorId: 'Sin asignar',
  llamadaCierre: 'Sin llamada',
  cancelacion: 'Sin cancelar',
  evaluacion: 'Sin evaluar',
  reprogramaciones: 'Sin cambios de fecha',
  propina: 'Sin propina',
}

/** Campos técnicos que no aportan nada al equipo. */
const IGNORADOS = new Set([
  'id',
  'token',
  'creadaEn',
  'actualizadaEn',
  'privacidadAceptadaEn',
  'historial',
  // Datos que acompañan el evento para los avisos; el cambio ya se lee en su campo.
  'de',
  'a',
  'asignacion',
  'proveedorAnteriorId',
  'estrellas',
  'avisarEquipo',
  'propinaDada',
])

const ASIGNACION_TRAS_CAMBIO: Record<Reprogramacion['asignacion'], string> = {
  se_mantiene: 'sigue la misma persona',
  se_libera: 'la persona quedó libre',
  sin_asignar: 'sin persona asignada',
}

function cotizacion(lista: Cotizacion[]): string {
  const c = lista.find((x) => x.vigente) ?? lista.at(-1)
  if (!c) return 'Sin cotización'
  return `v${c.version} · ${formatoQ(c.montoCentavos)}${c.aceptadaEn ? ' · aceptada' : ''}`
}

function comprobante(lista: Comprobante[]): string {
  const c = lista.at(-1)
  if (!c) return 'Sin comprobante'
  const motivo = c.estado === 'rechazado' && c.motivoRechazo ? ` (${c.motivoRechazo})` : ''
  return `${c.nombreArchivo} · ${ETIQUETA_COMPROBANTE[c.estado]}${motivo}`
}

function inmueble(i: Inmueble): string {
  const partes = [
    i.tipo === 'casa' ? 'Casa' : 'Apartamento',
    `${i.habitaciones} hab.`,
    `${i.banos} ${i.banos === 1 ? 'baño' : 'baños'}`,
    i.niveles > 1 ? `${i.niveles} niveles` : null,
    i.mascotas ? 'con mascotas' : null,
  ]
  return partes.filter(Boolean).join(', ')
}

const METODO_LLEGADA: Record<string, string> = {
  qr: 'Con el QR',
  codigo: 'Con el código',
  sin_codigo: 'Sin nadie en casa',
  manual: 'A mano',
}

/** De dónde vino una solicitud o una cuenta. */
const ORIGEN: Record<string, string> = {
  telefono: 'Pedida por teléfono',
  llamada: 'Por llamada',
  cliente: 'La pidió el cliente',
}

/**
 * Resumen de la verificación del servicio. El código de llegada nunca llega aquí
 * (la bitácora lo guarda enmascarado), y tampoco se muestra la máscara.
 */
function resumenVerificacion(v: Partial<Verificacion>): string | null {
  const partes: string[] = []
  if (v.codigoLlegada) partes.push('Código de llegada generado')
  if (v.intentosFallidos) partes.push(`${v.intentosFallidos} intentos fallidos`)
  if (v.bloqueada) partes.push('confirmación en persona bloqueada')
  if (v.llegada) {
    const m = v.llegada.metodo ?? (v.llegada.codigo === 'correcto' ? 'codigo' : 'sin_codigo')
    partes.push(`Llegada: ${(METODO_LLEGADA[m] ?? m).toLowerCase()}`)
  }
  if (v.fotos?.length) partes.push(`${v.fotos.length} fotos`)
  if (v.salida) partes.push('salida registrada')
  if (v.confirmacion) partes.push('confirmado')
  return partes.length ? partes.join(' · ') : null
}

/** Valor legible de un campo. null = no hay nada que mostrar. */
export function valorLegible(campo: string, v: unknown, n: Nombres): string | null {
  if (v === null || v === undefined) return null
  switch (campo) {
    case 'estado':
      return ETIQUETA_ESTADO[v as Estado] ?? String(v)
    case 'servicioId':
      return n.servicios[v as string] ?? String(v)
    case 'proveedorId':
      return n.proveedores[v as string] ?? String(v)
    case 'municipioId':
      return nombreMunicipio(v as string)
    case 'municipios':
      return (v as string[]).map(nombreMunicipio).join(', ') || 'Ninguno'
    case 'zona':
      return `Zona ${v}`
    case 'fecha':
      return formatoFechaServicio(v as string)
    case 'turno':
      return etiquetaTurno(v as TurnoId)
    case 'telefono':
      return formatoTelefono(v as string)
    case 'cliente': {
      const c = v as { nombre: string; telefono: string }
      return `${c.nombre} · ${formatoTelefono(c.telefono)}`
    }
    case 'inmueble':
      return inmueble(v as Inmueble)
    case 'cotizaciones':
      return cotizacion(v as Cotizacion[])
    case 'comprobantes':
      return comprobante(v as Comprobante[])
    case 'llamadaCierre': {
      const l = v as LlamadaCierre
      return `${ETIQUETA_RESULTADO_LLAMADA[l.resultado]}${l.nota ? ` · “${l.nota}”` : ''}`
    }
    case 'cancelacion': {
      const c = v as Cancelacion
      const cargo = c.cargo?.cargoCentavos ? ` · cargo ${formatoQ(c.cargo.cargoCentavos)}` : ''
      return `Motivo: ${c.motivo}${cargo}`
    }
    case 'evaluacion': {
      const e = v as Evaluacion
      const etiquetas = e.etiquetas?.length ? ` · ${e.etiquetas.join(', ')}` : ''
      return `${e.estrellas} de 5 estrellas${etiquetas}${e.comentario ? ` · “${e.comentario}”` : ''}`
    }
    case 'reprogramaciones': {
      const r = (v as Reprogramacion[]).at(-1)
      if (!r) return null
      const fecha = `${formatoFechaServicio(r.a.fecha)}, ${etiquetaTurno(r.a.turno).toLowerCase()}`
      return `${fecha} · ${ASIGNACION_TRAS_CAMBIO[r.asignacion]}`
    }
    case 'propina': {
      const p = v as Propina
      return `${formatoQ(p.montoCentavos)} · ${ETIQUETA_METODO_PAGO[p.metodo]}`
    }
    case 'origen':
      return ORIGEN[v as string] ?? String(v)
    case 'privacidad':
      return v === 'aceptada' ? 'Aceptado' : 'Pendiente'
    case 'activo':
    case 'bloqueada':
      return v ? 'Sí' : 'No'
    case 'metodo':
      return METODO_LLEGADA[v as string] ?? String(v)
    case 'llegada': {
      const l = v as { metodo?: string; confianza?: string; motivo?: string | null }
      const partes = [
        l.metodo ? (METODO_LLEGADA[l.metodo] ?? l.metodo) : null,
        l.confianza ? `confianza ${l.confianza}` : null,
        l.motivo ? `“${l.motivo}”` : null,
      ]
      return partes.filter(Boolean).join(' · ') || null
    }
    case 'verificacion': {
      // En una casa: cómo la verificó el equipo. En una solicitud: la verificación del servicio.
      if ('nota' in (v as object)) {
        const h = v as { metodo: MetodoVerificacionHogar; nota: string }
        const metodo = ETIQUETA_VERIFICACION_HOGAR[h.metodo] ?? h.metodo
        return h.nota ? `${metodo} · “${h.nota}”` : metodo
      }
      return resumenVerificacion(v as Partial<Verificacion>)
    }
    case 'chat':
      return v === 'abierto' ? 'Abierto' : v === 'cerrado' ? 'Cerrado' : String(v)
    case 'motivo':
      return v === 'plazo' ? 'Pasó el plazo' : v === 'cancelada' ? 'Se canceló el servicio' : String(v)
    case 'rol':
      return v === 'admin' ? 'Admin' : v === 'agente' ? 'Agente' : String(v)
    case 'precioDesdeCentavos':
      return formatoQ(v as number)
    default:
      return typeof v === 'string' ? v || null : JSON.stringify(v)
  }
}

/**
 * Lista de cambios "antes → después" en lenguaje del equipo.
 * Al crear (sin "antes"), muestra los datos con los que nació.
 */
export function cambiosLegibles(
  ev: Pick<EventoBitacora, 'antes' | 'despues'>,
  n: Nombres,
): Cambio[] {
  const antes = ev.antes ?? {}
  const despues = ev.despues ?? {}
  const creacion = ev.antes === null
  const claves = [...new Set([...Object.keys(antes), ...Object.keys(despues)])].filter(
    (k) => !IGNORADOS.has(k),
  )
  const out: Cambio[] = []
  for (const k of claves) {
    let a = creacion ? null : valorLegible(k, antes[k], n)
    let d = valorLegible(k, despues[k], n)
    if (creacion && (d === null || d === 'Sin cotización' || d === 'Sin comprobante')) continue
    if (!creacion && k === 'precioDesdeCentavos') {
      a ??= 'Pendiente de FIXO'
      d ??= 'Pendiente de FIXO'
    }
    if (!creacion) a ??= VACIO[k] ?? '—'
    if (a === d) continue
    out.push({ campo: CAMPOS[k] ?? k, antes: a, despues: d })
  }
  return out
}
