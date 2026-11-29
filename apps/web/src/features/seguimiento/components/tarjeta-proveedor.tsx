'use client'

import type { Proveedor } from '@fixer/domain'
import { nombreDePila } from '../model/seguimiento'
import { Tarjeta } from './tarjeta'

export function TarjetaProveedor({ proveedor: p }: { proveedor: Proveedor }) {
  return (
    <Tarjeta id="proveedor" titulo="Tu personal">
      <div className="mt-3 flex items-center gap-3">
        <span
          aria-hidden
          className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-sol-l text-lg font-bold text-sol-d"
        >
          {p.foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.foto} alt="" className="h-full w-full object-cover" />
          ) : (
            nombreDePila(p.nombre).charAt(0)
          )}
        </span>
        <div>
          <p className="text-[17px] font-semibold text-ink">{nombreDePila(p.nombre)}</p>
          {p.identidadVerificadaEn && (
            <p className="text-[14px] font-medium text-ok">Identidad verificada</p>
          )}
        </div>
      </div>
    </Tarjeta>
  )
}