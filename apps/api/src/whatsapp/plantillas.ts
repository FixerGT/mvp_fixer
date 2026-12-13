import type { TipoAvisoWhatsApp } from '@fixer/domain'

/**
 * Plantillas de Meta. Fuera de la ventana de 24 horas solo se puede escribir con una plantilla
 * aprobada; dentro de ella se manda texto libre (que no cuesta plantilla). El texto de cada
 * plantilla y su estado de aprobación viven en `docs/whatsapp/plantillas.md`.
 *
 * Todas tienen una sola variable, {{1}}: el texto del aviso que ya armó el dominio.
 */
export const NOMBRE_PLANTILLA: Record<TipoAvisoWhatsApp, string> = {
  codigo_acceso: 'codigo_acceso',
  cotizacion_lista: 'cotizacion_lista',
  persona_asignada: 'persona_asignada',
  servicio_nuevo: 'servicio_nuevo',
  en_camino: 'en_camino',
  todo_bien: 'todo_bien',
  enlace_pago: 'enlace_pago',
  pago_recibido: 'pago_recibido',
  recordatorio_servicio: 'recordatorio_servicio',
  retraso_personal: 'retraso_personal',
  garantia_respuesta: 'garantia_respuesta',
  credito_disponible: 'credito_disponible',
  liquidacion_lista: 'liquidacion_lista',
  zona_disponible: 'zona_disponible',
}

/** Meta no acepta saltos de línea, tabulaciones ni más de 4 espacios seguidos en una variable. */
export function variableDePlantilla(texto: string, enlace: string | null): string {
  const t = enlace ? `${texto} ${enlace}` : texto
  return t.replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, 900)
}
