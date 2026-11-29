'use client'

import { formatoTelefono, normalizarTelefono, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { IconoAtras } from '@/features/panel-shell/components/iconos'
import { EstadoChip } from '@/features/panel-shell/components/ui'
import { BotonWhatsApp } from '@/features/whatsapp/components/boton-whatsapp'

export function Encabezado({
  s,
  proveedor,
  whatsappPrincipal,
}: {
  s: Solicitud
  proveedor: string | null
  whatsappPrincipal: boolean
}) {
  return (
    <header className="sticky top-14 z-20 border-b border-line bg-white/95 px-4 py-3 backdrop-blur lg:top-0 lg:px-5">
      <Link
        href="/panel"
        className="-ml-1 mb-1 inline-flex items-center gap-1 rounded-control px-1 text-[13px] font-semibold text-anil lg:hidden"
      >
        <IconoAtras width={16} height={16} />
        Bandeja
      </Link>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-ui text-[18px] font-semibold tracking-normal tabular-nums">
              {s.codigo}
            </h1>
            <EstadoChip estado={s.estado} />
          </div>
          <p className="truncate">
            <span className="font-semibold">{s.cliente.nombre}</span>
            <span className="text-mut"> · </span>
            <a
              href={`tel:+502${normalizarTelefono(s.cliente.telefono)}`}
              className="text-mut tabular-nums underline-offset-2 hover:text-anil hover:underline"
            >
              {formatoTelefono(s.cliente.telefono)}
            </a>
          </p>
        </div>
        <BotonWhatsApp s={s} proveedor={proveedor} principal={whatsappPrincipal} />
      </div>
    </header>
  )
}
