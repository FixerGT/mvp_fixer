'use client'

import {
  ESTADOS,
  ETIQUETA_ESTADO,
  ETAPAS_POSTULACION,
  ETIQUETA_ETAPA,
  formatoQ,
  hoyEnGuatemala,
} from '@fixer/domain'
import Link from 'next/link'
import { ESTADOS_ACTIVOS } from '@/features/bandeja/model/bandeja'
import { contarPostulacionesNuevas, contarPorEtapaPostulacion } from '@/features/panel-shell/model/contadores'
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

/** Resumen del día: bloques Clientes y Personal con scroll interno. */
export function Resumen() {
  const solicitudes = useConsulta('solicitudes', (r) => r.listarSolicitudes())
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const postulaciones = useConsulta('postulaciones', (r) => r.listarPostulaciones())
  const hoy = hoyEnGuatemala(useAhora())

  if (!solicitudes || !proveedores || postulaciones === undefined) return <Cargando />

  const conteo = contarPorEstado(solicitudes)
  const activas = contarActivas(solicitudes)
  const { promedio, total } = promedioEstrellas(solicitudes)
  const etapasPost = contarPorEtapaPostulacion(postulaciones)
  const nuevasPost = contarPostulacionesNuevas(postulaciones)

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden" data-tour="resumen">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 lg:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-ui text-[20px] font-semibold tracking-normal">Resumen</h1>
          {activas > 0 && (
            <Link href="/panel" className={claseBotonPanel('principal')}>
              Ir a solicitudes
            </Link>
          )}
        </div>

        <section className="mt-4 overflow-hidden rounded-card border border-line bg-white">
          <div className="h-1 bg-anil" aria-hidden />
          <div className="p-4">
            <h2 className="font-ui text-[16px] font-semibold text-anil-d">Clientes</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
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
            <Seccion titulo="Solicitudes por estado" className="mt-4">
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ESTADOS.map((e) => {
                  const activa = ESTADOS_ACTIVOS.includes(e)
                  return (
                    <li key={e}>
                      <Link
                        href={`/panel?estado=${e}`}
                        className={`flex min-h-11 items-center justify-between gap-2 rounded-control border px-3 py-2 hover:bg-soft ${
                          activa ? 'border-anil/40' : 'border-line'
                        }`}
                      >
                        <span className="sr-only">{`${ETIQUETA_ESTADO[e]}: ${conteo[e]}. Abrir en solicitudes`}</span>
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
        </section>

        <section className="mt-4 overflow-hidden rounded-card border border-line bg-white">
          <div className="h-1 bg-sol" aria-hidden />
          <div className="p-4">
            <h2 className="font-ui text-[16px] font-semibold text-sol-d">Personal</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <TarjetaMetrica titulo="Postulaciones nuevas" valor={nuevasPost} detalle="Por revisar" />
              <Link
                href="/panel/postulaciones"
                className="rounded-card border border-line p-4 hover:bg-soft"
              >
                <p className="text-[12px] font-semibold text-mut">Etapas de postulación</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {ETAPAS_POSTULACION.map((e) => (
                    <li
                      key={e}
                      className="rounded-full bg-sol-l px-2 py-0.5 text-[12px] font-semibold text-sol-d"
                    >
                      {ETIQUETA_ETAPA[e]} · {etapasPost[e]}
                    </li>
                  ))}
                </ul>
              </Link>
            </div>
            <EquipoHoy grupos={equipoHoy(solicitudes, proveedores, hoy)} hoy={hoy} />
          </div>
        </section>
      </div>
    </div>
  )
}
