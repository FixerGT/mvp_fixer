'use client'

import type { Propiedad, ServicioCatalogo } from '@fixer/domain'
import Link from 'next/link'
import { claseBoton } from '@/shared/ui/boton'
import { CasaIsometrica } from './casa-isometrica'
import { paramsDesdePropiedad } from '@/features/solicitud/model/prefill-propiedad'
import { direccionCorta, resumenInmueble, textoEstimacion } from '../model/texto'

export function TarjetaPropiedad({
  propiedad,
  servicio,
}: {
  propiedad: Propiedad
  servicio: ServicioCatalogo
}) {
  const est = textoEstimacion(propiedad.inmueble, propiedad.metrosCuadrados, servicio)
  return (
    <article className="flex flex-col gap-3 rounded-card border border-line bg-white p-4 shadow-sm">
      <div className="flex justify-center rounded-card bg-bg py-3">
        <CasaIsometrica inmueble={propiedad.inmueble} metrosCuadrados={propiedad.metrosCuadrados} />
      </div>
      <div>
        <h2 className="font-ui text-[17px] font-semibold">{propiedad.alias}</h2>
        <p className="mt-0.5 text-[13px] text-mut">{direccionCorta(propiedad)}</p>
        <p className="mt-1 text-[13.5px] text-ink">{resumenInmueble(propiedad.inmueble, propiedad.metrosCuadrados)}</p>
        <p className="mt-2 text-[13px] text-mut">{est.lineaHoras}</p>
        <p className="font-semibold text-anil-d">{est.lineaPrecio}</p>
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        <Link href={`/mi-hogar/propiedad/${propiedad.id}`} className={claseBoton('secundario', 'min-h-11 px-4 text-[13px]')}>
          Editar
        </Link>
        <Link
          href={`/solicitar?${paramsDesdePropiedad(propiedad).toString()}`}
          className={claseBoton('fantasma', 'min-h-11 px-4 text-[13px]')}
        >
          Nueva limpieza
        </Link>
      </div>
    </article>
  )
}