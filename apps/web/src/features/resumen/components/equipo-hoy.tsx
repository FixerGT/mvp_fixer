import { turno } from '@fixer/domain'
import Link from 'next/link'
import { fechaCorta } from '@/features/bandeja/model/bandeja'
import { EstadoChip, Pendiente, Seccion } from '@/features/panel-shell/components/ui'
import type { ServiciosDeProveedora } from '../model/agenda'
import { lugarCorto, primerNombre } from '../model/resumen'

/** Lo que cada persona del equipo tiene hoy. */
export function EquipoHoy({ grupos, hoy }: { grupos: ServiciosDeProveedora[]; hoy: string }) {
  return (
    <Seccion titulo="Equipo hoy" acciones={<span className="text-mut">{fechaCorta(hoy)}</span>}>
      {grupos.length === 0 ? (
        <Pendiente>Nadie tiene servicios hoy.</Pendiente>
      ) : (
        <ul className="space-y-4">
          {grupos.map(({ proveedor, servicios }) => (
            <li key={proveedor.id}>
              <h3 className="font-ui text-[13.5px] font-semibold tracking-normal">
                {proveedor.nombre}
              </h3>
              <ul className="mt-1 divide-y divide-line rounded-control border border-line">
                {servicios.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/panel/solicitud/${s.id}`}
                      className="block px-3 py-2 outline-offset-[-3px] hover:bg-soft"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          <span className="font-semibold text-anil-d tabular-nums">{s.codigo}</span>
                          <span> · {primerNombre(s.cliente?.nombre ?? 'Cliente')}</span>
                        </span>
                        <EstadoChip estado={s.estado} />
                      </span>
                      <span className="mt-0.5 block truncate text-[12.5px] text-mut">
                        {turno(s.turno).nombre} · {lugarCorto(s)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  )
}
