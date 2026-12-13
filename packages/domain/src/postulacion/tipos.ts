import type { MunicipioId } from '../catalogo/municipios'
import type { VerificacionPersonal } from '../personal/verificacion-personal'
import type { Actor } from '../solicitud/tipos'

/**
 * Postulaciones de personas que quieren trabajar con Fixer.
 * Flujo: nueva → en_revision → entrevista → aprobada (se vuelve proveedora) | rechazada.
 */
export const ETAPAS_POSTULACION = ['nueva', 'en_revision', 'entrevista', 'aprobada', 'rechazada'] as const
export type EtapaPostulacion = (typeof ETAPAS_POSTULACION)[number]

export const ETIQUETA_ETAPA: Record<EtapaPostulacion, string> = {
  nueva: 'Nueva',
  en_revision: 'En revisión',
  entrevista: 'Entrevista',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
}

/** Metadatos del CV. El archivo vive en el almacén privado; aquí solo su referencia. */
export interface ArchivoAdjunto {
  nombreArchivo: string
  tipoMime: string
  tamanoBytes: number
  /** Referencia al archivo subido (`subirArchivo`). En el mock no se guarda el contenido. */
  archivoId?: string | null
}

export interface NotaPostulacion {
  texto: string
  por: Actor
  en: string
  /**
   * Etapa en la que se escribió. Las notas de antes no la tienen: no se inventa.
   */
  etapa?: EtapaPostulacion
}

/** Lo que ve quien se postuló: su nombre, la referencia y la etapa. Sin notas, CV ni teléfono. */
export interface EstadoPostulacionPropio {
  nombre: string
  postulaciones: { referencia: string; etapa: EtapaPostulacion; actualizadaEn: string }[]
}

export interface PasoPostulacion {
  etapa: EtapaPostulacion
  en: string
  por: Actor
}

export interface Postulacion {
  id: string
  /** Código que ve la persona al postularse, p. ej. "PO-261129-EONJ". */
  referencia: string
  creadaEn: string
  actualizadaEn: string
  etapa: EtapaPostulacion
  nombre: string
  telefono: string
  correo: string | null
  municipioId: MunicipioId
  /** Texto libre corto o una opción del formulario (p. ej. "Más de 5 años"). */
  experiencia: string
  /** Turnos o días en que puede trabajar. */
  disponibilidad: string[]
  sobreTi: string
  cv: ArchivoAdjunto | null
  privacidadAceptadaEn: string
  notas: NotaPostulacion[]
  historial: PasoPostulacion[]
  motivoRechazo: string | null
  /** Se llena al aprobar: id del proveedor creado. */
  proveedorId: string | null
  /** Checklist de 7 puntos. Sin los 7 aprobados no se puede aprobar. Si falta, nada está aprobado. */
  verificacion?: VerificacionPersonal
}

export interface NuevaPostulacionInput {
  idempotencyKey: string
  nombre: string
  telefono: string
  correo?: string | null
  municipioId: MunicipioId
  experiencia: string
  disponibilidad: string[]
  sobreTi: string
  cv?: ArchivoAdjunto | null
  aceptaPrivacidad: true
}
