import {
  etiquetaTurno,
  formatoFechaServicio,
  nombreMunicipio,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import type { ReactNode } from 'react'
import { inmuebleVista, municipioSolicitud } from '@/shared/lib/solicitud-vista'
import { nombreDePila } from '../model/seguimiento'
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
  nombreServicio,
  proveedores,
}: {
  solicitud: Solicitud
  nombreServicio: string | undefined
  proveedores: Proveedor[] | undefined
}) {
  const proveedor = s.proveedorId ? proveedores?.find((p) => p.id === s.proveedorId) : undefined
  const zona = s.zona ?? s.hogarSnapshot.zona
  const lugar = [nombreMunicipio(municipioSolicitud(s)), zona ? `zona ${zona}` : null]
    .filter(Boolean)
    .join(', ')

  return (
    <Tarjeta id="resumen" titulo="Tu limpieza">
      <dl className="mt-3 divide-y divide-line">
        <Fila termino="Servicio">
          {nombreServicio ?? '—'}
          <span className="block text-sm text-mut">{textoInmueble(s)}</span>
        </Fila>
        <Fila termino="Cuándo">
          <span className="block first-letter:uppercase">{formatoFechaServicio(s.fecha)}</span>
          <span className="block text-sm tabular-nums text-mut">{etiquetaTurno(s.turno)}</span>
        </Fila>
        <Fila termino="Dónde">
          {s.direccion ?? ''}
          <span className="block text-sm text-mut">
            {lugar}
            {s.referencias && ` · ${s.referencias}`}
          </span>
        </Fila>
        {proveedor && (
          <Fila termino="Tu personal">
            <span className="flex items-center gap-2.5">
              <span
                aria-hidden
                className="grid h-8 w-8 place-items-center rounded-full bg-sol-l text-sm font-bold text-sol-d"
              >
                {nombreDePila(proveedor.nombre).charAt(0)}
              </span>
              {nombreDePila(proveedor.nombre)}
            </span>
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
