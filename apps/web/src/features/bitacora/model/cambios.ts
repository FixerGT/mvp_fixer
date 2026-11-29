import {
  ETIQUETA_ESTADO,
  etiquetaTurno,
  formatoFechaHora,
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
  type Llegada,
  type MetodoLlegada,
  type MetodoVerificacionDireccion,
  type TurnoId,
  type VerificacionDireccion,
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
  proveedor: 'Proveedor',
  usuario: 'Usuario',
  servicio: 'Servicio',
  cliente: 'Cliente',
}

const ETIQUETA_ROL: Record<Actor['tipo'], string> = {
  admin: 'Admin',
  agente: 'Agente',
  cliente: 'Cliente',
  personal: 'Personal',
  sistema: 'Sistema',
}

export const ETIQUETA_RESULTADO_LLAMADA: Record<LlamadaCierre['resultado'], string> = {
  conforme: 'Conforme',
  con_observaciones: 'Con observaciones',
  no_contesta: 'No contesta',
}

export const ETIQUETA_VERIFICACION: Record<MetodoVerificacionDireccion, string> = {
  llamada: 'Por llamada',
  whatsapp_foto: 'Foto por WhatsApp',
  servicio_previo: 'Servicio anterior',
}

export const ETIQUETA_LLEGADA: Record<MetodoLlegada, string> = {
  qr: 'Con QR',
  pin: 'Con PIN',
  manual: 'A mano por el equipo',
}

export const ETIQUETA_COMPROBANTE: Record<Comprobante['estado'], string> = {
  en_revision: 'En revisión',
  verificado: 'Verificado',
  rechazado: 'Rechazado',
}

const ACCIONES: Record<string, string> = {
  cotizar: 'Envió una cotización',
  aceptar_cotizacion: 'Aceptó la cotización',
  subir_comprobante: 'Subió un comprobante de pago',
  verificar_comprobante: 'Verificó el comprobante',
  rechazar_comprobante: 'Rechazó el comprobante',
  asignar: 'Asignó a una persona',
  verificar_direccion: 'Verificó la dirección',
  registrar_llegada: 'Confirmó su llegada con el código del cliente',
  registrar_llegada_manual: 'Registró la llegada a mano',
  llegada_codigo_incorrecto: 'Intentó un código de llegada incorrecto',
  crear_cuenta: 'Creó su cuenta',
  editar_nombre: 'Cambió su nombre',
  agregar_direccion: 'Agregó una dirección',
  editar_direccion: 'Editó una dirección',
  quitar_direccion: 'Quitó una dirección',
  finalizar: 'Marcó el servicio como finalizado',
  registrar_llamada: 'Registró la llamada de cierre',
  cerrar: 'Cerró la solicitud',
  cancelar: 'Canceló la solicitud',
  evaluar: 'Evaluó el servicio',
}

const ARTICULO: Record<EntidadBitacora, string> = {
  solicitud: 'la solicitud',
  proveedor: 'un proveedor',
  usuario: 'un usuario',
  servicio: 'un servicio del catálogo',
  cliente: 'un cliente',
}

/** "Envió una cotización", "Creó la solicitud", "Editó un proveedor". */
export function etiquetaAccion(ev: Pick<EventoBitacora, 'accion' | 'entidad'>): string {
  if (ev.accion === 'crear') return `Creó ${ARTICULO[ev.entidad]}`
  if (ev.accion === 'editar') return `Editó ${ARTICULO[ev.entidad]}`
  return ACCIONES[ev.accion] ?? ev.accion
}

/** "Lucía Pérez · Agente" */
export function etiquetaActor(a: Actor): string {
  return a.tipo === 'cliente' && a.id === 'cliente-web'
    ? 'Cliente (enlace de seguimiento)'
    : `${a.nombre} · ${ETIQUETA_ROL[a.tipo]}`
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
  direccionVerificada: 'Verificación de dirección',
  llegada: 'Llegada',
  finalizadaPor: 'Finalizado por',
  direcciones: 'Direcciones',
  nombre: 'Nombre',
  telefono: 'Teléfono',
  municipios: 'Municipios',
  activo: 'Activo',
  rol: 'Rol',
  oficio: 'Oficio',
  descripcion: 'Descripción',
  precioDesdeCentavos: 'Precio desde',
}

/** Cómo se lee un campo que antes estaba vacío. */
const VACIO: Record<string, string> = {
  proveedorId: 'Sin asignar',
  llamadaCierre: 'Sin llamada',
  cancelacion: 'Sin cancelar',
  evaluacion: 'Sin evaluar',
  direccionVerificada: 'Sin verificar',
  llegada: 'Sin llegada',
  finalizadaPor: '—',
}

/** Campos técnicos que no aportan nada al equipo. */
const IGNORADOS = new Set([
  'id',
  'token',
  'creadaEn',
  'actualizadaEn',
  'privacidadAceptadaEn',
  'historial',
  'clienteId',
  'direccionId',
])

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
    case 'cancelacion':
      return `Motivo: ${(v as Cancelacion).motivo}`
    case 'evaluacion': {
      const e = v as Evaluacion
      return `${e.estrellas} de 5 estrellas${e.comentario ? ` · “${e.comentario}”` : ''}`
    }
    case 'direccionVerificada': {
      const d = v as VerificacionDireccion
      return `${ETIQUETA_VERIFICACION[d.metodo]}${d.nota ? ` · “${d.nota}”` : ''}`
    }
    case 'llegada': {
      const l = v as Llegada
      if (l.registradaEn) {
        const quien = l.registradaPor ? ` · ${etiquetaActor(l.registradaPor)}` : ''
        const motivo = l.motivoManual ? ` · “${l.motivoManual}”` : ''
        return `${ETIQUETA_LLEGADA[l.metodo ?? 'manual']} · ${formatoFechaHora(l.registradaEn)}${quien}${motivo}`
      }
      if (l.bloqueada) return 'Código bloqueado por intentos fallidos'
      if (l.intentosFallidos === 1) return 'Pendiente · 1 intento fallido'
      return l.intentosFallidos > 0
        ? `Pendiente · ${l.intentosFallidos} intentos fallidos`
        : 'Pendiente'
    }
    case 'finalizadaPor':
      return etiquetaActor(v as Actor)
    case 'direcciones':
      return (
        (v as Array<{ alias: string; activa: boolean }>)
          .filter((d) => d.activa)
          .map((d) => d.alias)
          .join(', ') || 'Ninguna'
      )
    case 'activo':
      return v ? 'Sí' : 'No'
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
