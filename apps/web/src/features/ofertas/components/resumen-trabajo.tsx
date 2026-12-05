'use client'

import {
  etiquetaTurno,
  formatoFechaServicio,
  nombreMunicipio,
  resumen,
  type ServicioCatalogo,
  type TrabajoVisible,
} from '@fixer/domain'

/** Lo que el personal ve de un trabajo antes de que se lo asignen: sin dirección ni datos del cliente. */
export function ResumenTrabajo({ t, catalogo }: { t: TrabajoVisible; catalogo: ServicioCatalogo[] }) {
  const r = resumen(t.items, catalogo, t.casa)
  const zona = t.casa.zona ? `, zona ${t.casa.zona}` : ''
  return (
    <div>
      <p className="font-semibold text-ink first-letter:uppercase">
        {formatoFechaServicio(t.fecha)} · {etiquetaTurno(t.turno)}
      </p>
      <p className="mt-1 text-[16px] text-mut">
        {nombreMunicipio(t.casa.municipioId)}
        {zona} · {t.casa.tipo === 'casa' ? 'Casa' : 'Apto'} · {t.casa.habitaciones} hab · {t.casa.banos} baños
        {t.casa.mascotas ? ' · Mascotas' : ''}
      </p>
      <p className="mt-1 text-[15px]">{r.lineas.map((l) => l.nombre).join(' · ')}</p>
    </div>
  )
}
