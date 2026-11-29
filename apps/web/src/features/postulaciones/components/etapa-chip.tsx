import { ETIQUETA_ETAPA, type EtapaPostulacion } from '@fixer/domain'

const COLOR: Record<EtapaPostulacion, string> = {
  nueva: 'bg-soft text-ink',
  en_revision: 'bg-anil-l text-anil-d',
  entrevista: 'bg-cielo text-anil',
  aprobada: 'bg-ok-l text-ok',
  rechazada: 'bg-coral-l text-coral-d',
}

export function EtapaChip({ etapa }: { etapa: EtapaPostulacion }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap ${COLOR[etapa]}`}
    >
      {ETIQUETA_ETAPA[etapa]}
    </span>
  )
}