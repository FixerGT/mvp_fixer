import { TRANSICIONES_POSTULACION, type EtapaPostulacion } from '@fixer/domain'

export const ETIQUETA_ACCION: Record<EtapaPostulacion, string> = {
  nueva: 'Nueva',
  en_revision: 'Pasar a revisión',
  entrevista: 'Agendar entrevista',
  aprobada: 'Aprobar',
  rechazada: 'Rechazar',
}

export function destinosDesde(etapa: EtapaPostulacion): EtapaPostulacion[] {
  return [...TRANSICIONES_POSTULACION[etapa]]
}