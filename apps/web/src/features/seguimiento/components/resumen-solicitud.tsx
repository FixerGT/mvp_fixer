import {
  etiquetaTurno,
  formatoFechaServicio,
  nombreMunicipio,
  type LineaCarrito,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import type { ReactNode } from 'react'
import { inmuebleVista, municipioSolicitud } from '@/shared/lib/solicitud-vista'
import { Tarjeta } from './tarjeta'

function textoInmueble(s: Solicitud): string {
  const i = inmuebleVista(s)
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
  return [
    i.tipo === 'casa' ? 'Casa' : 'Apartamento',
    plural(i.habitaciones, 'habitación', 'habitaciones'),
    plural(i.banos, 'baño', 'baños'),
    i.tipo === 'casa' ? plural(i.niveles, 'nivel', 'niveles') : null,
    i.mascotas ? 'con mascotas' : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function ResumenSolicitud({
  solicitud: s,
  lineas,
  ocultarDireccion,
}: {
  solicitud: Solicitud
  lineas: LineaCarrito[]
  proveedores?: Proveedor[] | undefined
  ocultarDireccion?: boolean
}) {
  const zona = s.zona ?? s.hogarSnapshot.zona
  const lugar = [nombreMunicipio(municipioSolicitud(s)), zona ? `zona ${zona}` : null]
    .filter(Boolean)
    .join(', ')
  const nombreServicio = lineas.map((l) => l.nombre).join(' · ')

  return (
    <Tarjeta id="resumen" titulo="Tu limpieza">
      <dl className="mt-3 divide-y divide-line">
        <Fila termino="Servicio">
          {nombreServicio || '—'}
          <span className="block text-sm text-mut">{textoInmueble(s)}</span>
        </Fila>
        <Fila termino="Cuándo">
          <span className="block first-letter:uppercase">{formatoFechaServicio(s.fecha)}</span>
          <span className="block text-sm tabular-nums text-mut">{etiquetaTurno(s.turno)}</span>
        </Fila>
        {!ocultarDireccion && (
          <Fila termino="Dónde">
            {s.direccion ?? 'Tu casa registrada'}
            <span className="block text-sm text-mut">
              {lugar}
              {s.referencias && ` · ${s.referencias}`}
            </span>
          </Fila>
        )}
        {ocultarDireccion && (
          <Fila termino="Dónde">
            <span className="text-mut">{lugar}</span>
          </Fila>
        )}
      </dl>
    </Tarjeta>
  )
}

function Fila({ termino, children }: { termino: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-3 last:pb-0 sm:grid-cols-[7.5rem_1fr] sm:gap-4">
      <dt className="text-sm font-semibold text-mut">{termino}</dt>
      <dd className="text-[15px] font-medium text-ink">{children}</dd>
    </div>
  )
}