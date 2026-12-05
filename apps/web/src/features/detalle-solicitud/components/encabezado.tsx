'use client'

import { formatoTelefono, normalizarTelefono, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { IconoAtras } from '@/features/panel-shell/components/iconos'
import { TipoRegistro } from '@/features/panel-shell/components/tipo-registro'
import { EstadoChip } from '@/features/panel-shell/components/ui'
import { AccionesDetalle } from '@/features/acciones-rapidas/components/acciones-detalle'
import { ChipPorTelefono } from '@/features/solicitud-equipo/components/chip-por-telefono'
import { BotonWhatsApp } from '@/features/whatsapp/components/boton-whatsapp'
import { clienteDe, useMapaClientes } from '@/features/panel-shell/hooks/use-clientes'

export function Encabezado({
  s,
  proveedor,
  whatsappPrincipal,
}: {
  s: Solicitud
  proveedor: string | null
  whatsappPrincipal: boolean
}) {
  const mapa = useMapaClientes()
  const cliente = clienteDe(mapa, s.clienteId) ?? { nombre: 'Cliente', telefono: '' }
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-white px-4 py-3 lg:px-5">
      <Link
        href="/panel"
        className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-control px-1 text-[13px] font-semibold text-anil lg:hidden"
      >
        <IconoAtras width={16} height={16} />
        Volver
      </Link>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <TipoRegistro tipo="solicitud" codigo={s.codigo} className="mb-1" />
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-ui text-[18px] font-semibold tracking-normal">{cliente.nombre}</h1>
            <EstadoChip estado={s.estado} />
            <ChipPorTelefono s={s} />
          </div>
          <p className="truncate text-mut">
            <a
              href={`tel:+502${normalizarTelefono(cliente.telefono)}`}
              aria-keyshortcuts="L"
              className="text-mut tabular-nums underline-offset-2 hover:text-anil hover:underline"
            >
              {formatoTelefono(cliente.telefono)}
            </a>
          </p>
        </div>
        <BotonWhatsApp s={s} proveedor={proveedor} principal={whatsappPrincipal} />
      </div>
      <div className="mt-2">
        <AccionesDetalle s={s} />
      </div>
    </header>
  )
}
