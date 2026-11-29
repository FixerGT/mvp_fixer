import { formatoFechaHora, type VerificacionDireccion } from '@fixer/domain'
import { ETIQUETA_VERIFICACION } from '@/features/bitacora/model/cambios'

/** Etiqueta corta: verificada o no. */
export function ChipVerificacion({ v }: { v: VerificacionDireccion | null }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap ${
        v ? 'bg-ok-l text-ok' : 'bg-sol-l text-sol-d'
      }`}
    >
      {v ? 'Verificada' : 'Sin verificar'}
    </span>
  )
}

/** Cómo, quién y cuándo se verificó una dirección. */
export function DetalleVerificacion({ v }: { v: VerificacionDireccion }) {
  return (
    <div className="text-[12.5px] text-mut">
      <p>
        <span className="font-semibold text-ink">{ETIQUETA_VERIFICACION[v.metodo]}</span> ·{' '}
        {v.por.nombre} · <time dateTime={v.en}>{formatoFechaHora(v.en)}</time>
      </p>
      {v.nota && <p className="text-ink">“{v.nota}”</p>}
    </div>
  )
}
