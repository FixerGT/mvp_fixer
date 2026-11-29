'use client'

import { ESTADOS, ETIQUETA_ESTADO, formatoQ, hoyEnGuatemala } from '@fixer/domain'
import Link from 'next/link'
import { ESTADOS_ACTIVOS } from '@/features/bandeja/model/bandeja'
import {
  COLOR_ESTADO,
  Cargando,
  Seccion,
  claseBotonPanel,
} from '@/features/panel-shell/components/ui'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { useConsulta } from '@/shared/lib/repositorio'
import { equipoHoy } from '../model/agenda'
import {
  contarActivas,
  contarPorEstado,
  ingresosVerificados,
  promedioEstrellas,
  proximosServicios,
} from '../model/resumen'
import { EquipoHoy } from './equipo-hoy'
import { ProximosServicios } from './proximos-servicios'
import { TarjetaMetrica } from './tarjeta-metrica'

/** Vistazo del día: cuántas solicitudes hay por estado, cuánto se ha cobrado y qué sigue. */
export function Resumen() {
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const hoy = hoyEnGuatemala(useAhora())

  if (!solicitudes || !proveedores) return <Cargando />

  const conteo = contarPorEstado(solicitudes)
  const activas = contarActivas(solicitudes)
  const { promedio, total } = promedioEstrellas(solicitudes)

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 lg:px-6" data-tour="resumen">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-ui text-[20px] font-semibold tracking-normal">Resumen</h1>
        {activas > 0 && (
          <Link href="/panel" className={claseBotonPanel('principal')}>
            Ir a la bandeja
          </Link>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <TarjetaMetrica
          titulo="Solicitudes activas"
          valor={activas}
          detalle={`${solicitudes.length} en total`}
        />
        <TarjetaMetrica
          titulo="Ingresos verificados"
          valor={formatoQ(ingresosVerificados(solicitudes))}
          detalle="Con comprobante verificado"
        />
        <TarjetaMetrica
          titulo="Calificación promedio"
          valor={promedio === null ? '—' : `${promedio.toFixed(1)} de 5`}
          detalle={
            total === 0
              ? 'Aún sin evaluaciones'
              : `${total} ${total === 1 ? 'evaluación' : 'evaluaciones'}`
          }
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="space-y-4">
          <Seccion titulo="Solicitudes por estado">
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ESTADOS.map((e) => {
                const activa = ESTADOS_ACTIVOS.includes(e)
                return (
                  <li key={e}>
                    <Link
                      href={`/panel?estado=${e}`}
                      aria-label={`${ETIQUETA_ESTADO[e]}: ${conteo[e]}. Abrir en la bandeja`}
                      className={`flex items-center justify-between gap-2 rounded-control border px-3 py-2 hover:bg-soft ${
                        activa ? 'border-anil/40' : 'border-line'
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap ${COLOR_ESTADO[e]}`}
                      >
                        {ETIQUETA_ESTADO[e]}
                      </span>
                      <span
                        aria-hidden
                        className={`text-[20px] leading-none font-semibold tabular-nums ${activa ? 'text-ink' : 'text-mut'}`}
                      >
                        {conteo[e]}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Seccion>
          <ProximosServicios servicios={proximosServicios(solicitudes)} proveedores={proveedores} />
        </div>
        <EquipoHoy grupos={equipoHoy(solicitudes, proveedores, hoy)} hoy={hoy} />
      </div>
    </div>
  )
}
