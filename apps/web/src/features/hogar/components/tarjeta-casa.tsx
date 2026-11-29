'use client'

import { hogarVerificado, type Hogar } from '@fixer/domain'
import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { CasaIsometrica } from './casa-isometrica'
import { resumenHogar } from '../model/texto'

export function TarjetaCasa({ hogar }: { hogar: Hogar }) {
  const inmueble = {
    tipo: hogar.tipo,
    habitaciones: hogar.habitaciones,
    banos: hogar.banos,
    niveles: hogar.niveles,
    mascotas: hogar.mascotas,
    notas: '',
  }
  return (
    <article className="rounded-card border border-line bg-white p-4">
      <div className="flex gap-3">
        <div className="shrink-0" aria-hidden>
          <CasaIsometrica inmueble={inmueble} className="h-[72px] w-[72px]" animar={false} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-ui text-[16px] font-semibold text-ink">{hogar.alias}</h3>
          <p className="mt-0.5 text-[14px] text-mut">{resumenHogar(hogar)}</p>
          <p
            className={`mt-1 text-[13px] font-semibold ${hogarVerificado(hogar) ? 'text-ok' : 'text-sol-d'}`}
          >
            {hogarVerificado(hogar)
              ? 'Verificada'
              : 'Por verificar: te contactaremos antes del primer servicio'}
          </p>
          <Link
            href={`/mi-hogar/casas/${hogar.id}`}
            className={`mt-3 inline-flex ${claseBoton('secundario', 'min-h-10 px-3 text-[13px]')}`}
          >
            Editar
          </Link>
        </div>
      </div>
    </article>
  )
}