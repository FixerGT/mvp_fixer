import { turno, type Proveedor, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { fechaCorta } from '@/features/bandeja/model/bandeja'
import {
  EstadoChip,
  Pendiente,
  Seccion,
  claseBotonPanel,
} from '@/features/panel-shell/components/ui'
import { lugarCorto, primerNombre } from '../model/resumen'

/** Los próximos servicios asignados o en curso. Cada uno abre su solicitud. */
export function ProximosServicios({
  servicios,
  proveedores,
}: {
  servicios: Solicitud[]
  proveedores: readonly Proveedor[]
}) {
  return (
    <Seccion
      titulo="Próximos servicios"
      acciones={
        <Link href="/panel?estado=asignada" className={claseBotonPanel('fantasma', 'h-8 px-2')}>
          Ver todas<span className="sr-only"> las solicitudes asignadas</span>
        </Link>
      }
    >
      {servicios.length === 0 ? (
        <Pendiente>No hay servicios asignados por ahora.</Pendiente>
      ) : (
        <ul className="-mx-4 -mb-4 divide-y divide-line border-t border-line">
          {servicios.map((s) => {
            const proveedor = proveedores.find((p) => p.id === s.proveedorId)
            return (
              <li key={s.id}>
                <Link
                  href={`/panel/solicitud/${s.id}`}
                  className="block px-4 py-2.5 outline-offset-[-3px] hover:bg-soft"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      <span className="font-semibold text-anil-d tabular-nums">{s.codigo}</span>
                      <span> · {s.cliente?.nombre ?? 'Cliente'}</span>
                    </span>
                    <EstadoChip estado={s.estado} />
                  </span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-mut">
                    {fechaCorta(s.fecha)} · {turno(s.turno).nombre} · {lugarCorto(s)}
                    {proveedor ? ` · ${primerNombre(proveedor.nombre)}` : ''}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Seccion>
  )
}
