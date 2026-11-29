import type { ReactNode } from 'react'
import { IconoCasa, IconoPostulacion } from './iconos'

export type TipoRegistro = 'solicitud' | 'postulacion'

const CONFIG: Record<
  TipoRegistro,
  { etiqueta: string; icono: typeof IconoCasa; chip: string; texto: string }
> = {
  solicitud: {
    etiqueta: 'Solicitud',
    icono: IconoCasa,
    chip: 'bg-anil-l text-anil-d',
    texto: 'text-anil-d',
  },
  postulacion: {
    etiqueta: 'Postulación',
    icono: IconoPostulacion,
    chip: 'bg-sol-l text-sol-d',
    texto: 'text-sol-d',
  },
}

/** Distingue de un vistazo una solicitud de cliente de una postulación de proveedora. */
export function TipoRegistro({
  tipo,
  codigo,
  tamano = 'normal',
  className = '',
}: {
  tipo: TipoRegistro
  codigo: string
  tamano?: 'normal' | 'compacto'
  className?: string
}) {
  const { etiqueta, icono: Icono, chip, texto } = CONFIG[tipo]
  const compacto = tamano === 'compacto'
  return (
    <span
      className={`inline-flex min-w-0 max-w-full items-center gap-1.5 ${className}`}
      data-tipo-registro={tipo}
    >
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full font-semibold ${chip} ${
          compacto ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-[12px]'
        }`}
      >
        <Icono width={compacto ? 14 : 15} height={compacto ? 14 : 15} className="shrink-0" />
        <span>{etiqueta}</span>
      </span>
      <span
        className={`truncate font-mono tabular-nums font-semibold ${texto} ${
          compacto ? 'text-[11px]' : 'text-[12px]'
        }`}
      >
        {codigo}
      </span>
    </span>
  )
}

export function EncabezadoTipoRegistro({
  tipo,
  titulo,
  codigo,
  acciones,
}: {
  tipo: TipoRegistro
  titulo: string
  codigo: string
  acciones?: ReactNode
}) {
  const borde = tipo === 'solicitud' ? 'border-t-anil' : 'border-t-sol'
  return (
    <header
      className={`shrink-0 border-t-2 ${borde} border-b border-line bg-white px-4 py-3 lg:px-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <TipoRegistro tipo={tipo} codigo={codigo} className="mb-1" />
          <h1 className="font-ui text-[18px] font-semibold tracking-normal text-ink">{titulo}</h1>
        </div>
        {acciones}
      </div>
    </header>
  )
}