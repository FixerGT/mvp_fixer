import {
  TAMANOS,
  ZONA_HORARIA,
  direccionSchema,
  nombreMunicipio,
  type Direccion,
  type DireccionInput,
  type Inmueble,
  type MetodoVerificacionDireccion,
  type VerificacionDireccion,
} from '@fixer/domain'
import {
  borradorVacio,
  mensajesDeError,
  municipioTieneZonas,
  type Errores,
  type LugarBorrador,
} from '../../solicitud/model/borrador'

/** Lo que el cliente va llenando al agregar o editar una dirección. */
export interface DireccionBorrador extends LugarBorrador {
  /** Vacío al agregar una nueva. */
  id: string
  alias: string
}

export function borradorDireccion(d?: Direccion): DireccionBorrador {
  if (!d) {
    const { municipioId, zona, direccion, referencias, inmueble } = borradorVacio()
    return { id: '', alias: '', municipioId, zona, direccion, referencias, inmueble }
  }
  return {
    id: d.id,
    alias: d.alias,
    municipioId: d.municipioId,
    zona: d.zona,
    direccion: d.direccion,
    referencias: d.referencias,
    inmueble: { ...d.inmueble, tamano: d.inmueble.tamano ?? null },
  }
}

/** Lo que se manda a `guardarDireccion`. La zona solo aplica si el municipio tiene zonas. */
export function aDireccionInput(b: DireccionBorrador): DireccionInput {
  return {
    ...(b.id && { id: b.id }),
    alias: b.alias,
    municipioId: b.municipioId as DireccionInput['municipioId'],
    zona: municipioTieneZonas(b.municipioId) ? b.zona : null,
    direccion: b.direccion,
    referencias: b.referencias,
    inmueble: b.inmueble,
  }
}

/** Valida con las reglas del dominio (`direccionSchema`). */
export function validarDireccion(b: DireccionBorrador): Errores {
  const r = direccionSchema.safeParse(aDireccionInput(b))
  return r.success ? {} : mensajesDeError(r.error.issues)
}

/** ¿Cambió el lugar? Si cambia, la dirección se tiene que verificar otra vez. */
export function cambiaElLugar(previa: Direccion, b: DireccionBorrador): boolean {
  const nueva = aDireccionInput(b)
  return (
    previa.municipioId !== nueva.municipioId ||
    previa.zona !== nueva.zona ||
    previa.direccion !== nueva.direccion.trim()
  )
}

const fechaCorta = new Intl.DateTimeFormat('es-GT', {
  timeZone: ZONA_HORARIA,
  day: 'numeric',
  month: 'short',
})

/** ISO UTC → "24 nov", en hora de Guatemala. */
export function formatoFechaCorta(iso: string): string {
  return fechaCorta.format(new Date(iso)).replace('.', '')
}

const COMO_SE_VERIFICO: Record<MetodoVerificacionDireccion, string> = {
  llamada: 'por llamada',
  whatsapp_foto: 'con foto por WhatsApp',
  servicio_previo: 'en un servicio anterior',
}

export const POR_VERIFICAR = 'Por verificar: te contactaremos antes del primer servicio'

/** "Verificada por llamada el 24 nov" o "Por verificar: …". */
export function textoVerificacion(v: VerificacionDireccion | null): string {
  if (!v) return POR_VERIFICAR
  return `Verificada ${COMO_SE_VERIFICO[v.metodo]} el ${formatoFechaCorta(v.en)}`
}

/** "Mixco, zona 7" */
export function textoLugar(d: Pick<Direccion, 'municipioId' | 'zona'>): string {
  return [nombreMunicipio(d.municipioId), d.zona ? `zona ${d.zona}` : null]
    .filter(Boolean)
    .join(', ')
}

export function etiquetaTamano(id: Inmueble['tamano']): string | null {
  return TAMANOS.find((t) => t.id === id)?.etiqueta ?? null
}

/** "Casa · 2 habitaciones · 1 baño · 60 a 120 m²" */
export function textoInmueble(i: Inmueble): string {
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
  return [
    i.tipo === 'casa' ? 'Casa' : 'Apartamento',
    plural(i.habitaciones, 'habitación', 'habitaciones'),
    plural(i.banos, 'baño', 'baños'),
    i.tipo === 'casa' && i.niveles > 1 ? plural(i.niveles, 'nivel', 'niveles') : null,
    i.mascotas ? 'con mascotas' : null,
    etiquetaTamano(i.tamano),
  ]
    .filter(Boolean)
    .join(' · ')
}
