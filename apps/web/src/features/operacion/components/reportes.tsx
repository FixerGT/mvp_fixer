'use client'

import {
  AGRUPACIONES,
  ETIQUETA_AGRUPACION,
  filtroReporteValido,
  formatoDuracion,
  formatoQ,
  hoyEnGuatemala,
  rangoPorDefecto,
  type Agrupacion,
  type FiltroReporte,
  type ReporteOperacion,
} from '@fixer/domain'
import { useId, useState } from 'react'
import { Cargando, ErrorEnLinea, Seccion, claseCampo, claseEtiqueta } from '@/features/panel-shell/components/ui'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { Vacio } from '@/shared/ui/vacio'
import { REPORTES } from '../content/textos'

/**
 * Reportes de la operación. Los números los calcula el dominio (`calcularReporte`) vía el
 * repositorio; aquí solo se eligen el periodo y la agrupación, y se dibujan barras en CSS.
 */
export function Reportes() {
  const { actor } = usePanel()
  const hoy = hoyEnGuatemala(useAhora())
  const [filtro, setFiltro] = useState<FiltroReporte | null>(null)
  const actual = filtro ?? rangoPorDefecto('dia', hoy)
  const valido = filtroReporteValido(actual)
  const clave = `reporte:${actual.desde}:${actual.hasta}:${actual.agrupacion}`
  const reporte = useConsulta(clave, (r) => (valido ? r.reporteOperacion(actual, actor) : Promise.resolve(null)))
  const ids = { agrupar: useId(), desde: useId(), hasta: useId() }

  function cambiarAgrupacion(a: Agrupacion) {
    setFiltro(rangoPorDefecto(a, hoy))
  }

  return (
    <div className="mx-auto h-full min-h-0 w-full max-w-6xl overflow-y-auto px-4 py-4 lg:px-6">
      <h1 className="font-ui text-[20px] font-semibold tracking-normal">{REPORTES.titulo}</h1>
      <p className="mt-0.5 text-mut">{REPORTES.intro}</p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-2xl">
        <div>
          <label htmlFor={ids.agrupar} className={claseEtiqueta}>
            {REPORTES.agrupar}
          </label>
          <select
            id={ids.agrupar}
            value={actual.agrupacion}
            onChange={(e) => cambiarAgrupacion(e.target.value as Agrupacion)}
            className={claseCampo}
          >
            {AGRUPACIONES.map((a) => (
              <option key={a} value={a}>
                {ETIQUETA_AGRUPACION[a]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={ids.desde} className={claseEtiqueta}>
            {REPORTES.desde}
          </label>
          <input
            id={ids.desde}
            type="date"
            value={actual.desde}
            max={actual.hasta}
            onChange={(e) => setFiltro({ ...actual, desde: e.target.value })}
            className={claseCampo}
          />
        </div>
        <div>
          <label htmlFor={ids.hasta} className={claseEtiqueta}>
            {REPORTES.hasta}
          </label>
          <input
            id={ids.hasta}
            type="date"
            value={actual.hasta}
            min={actual.desde}
            onChange={(e) => setFiltro({ ...actual, hasta: e.target.value })}
            className={claseCampo}
          />
        </div>
      </div>

      {!valido ? (
        <ErrorEnLinea>{REPORTES.rangoInvalido}</ErrorEnLinea>
      ) : reporte === undefined ? (
        <Cargando texto="Calculando…" />
      ) : reporte === null || !reporte.ok ? (
        <ErrorEnLinea>{reporte?.ok === false ? reporte.error.mensaje : REPORTES.rangoInvalido}</ErrorEnLinea>
      ) : (
        <VistaReporte r={reporte.valor} />
      )}
    </div>
  )
}

function Metrica({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div className="rounded-card border border-line bg-white p-3">
      <dt className="text-[12.5px] font-semibold text-mut">{titulo}</dt>
      <dd className="mt-0.5 font-ui text-[20px] font-semibold tabular-nums">{valor}</dd>
      {detalle && <dd className="text-[12px] text-mut">{detalle}</dd>}
    </div>
  )
}

function VistaReporte({ r }: { r: ReporteOperacion }) {
  const t = r.totales
  const maxIngresos = Math.max(1, ...r.periodos.map((p) => p.ingresosCentavos))
  const maxServicios = Math.max(1, ...r.periodos.map((p) => p.servicios))
  const conMovimiento = r.periodos.some((p) => p.servicios || p.cancelaciones || p.reclamos || p.ingresosCentavos)

  return (
    <>
      <dl className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Metrica titulo={REPORTES.ingresos} valor={formatoQ(t.ingresosCentavos)} />
        <Metrica titulo={REPORTES.servicios} valor={String(t.servicios)} />
        <Metrica titulo={REPORTES.cancelaciones} valor={String(t.cancelaciones)} />
        <Metrica titulo={REPORTES.reclamos} valor={String(t.reclamos)} />
        <Metrica
          titulo={REPORTES.calificacion}
          valor={t.calificacionPromedio === null ? REPORTES.sinDatos : `${t.calificacionPromedio.toFixed(1)} ★`}
          detalle={REPORTES.calificaciones(t.calificaciones)}
        />
        <Metrica
          titulo={REPORTES.hastaAsignar}
          valor={t.minutosHastaAsignar === null ? REPORTES.sinDatos : formatoDuracion(t.minutosHastaAsignar)}
          detalle={REPORTES.asignadas(t.asignadas)}
        />
      </dl>
      <p className="mt-2 text-[12px] text-mut">{REPORTES.nota}</p>

      <Seccion titulo={REPORTES.porPeriodo} className="mt-4">
        {!conMovimiento ? (
          <Vacio titulo={REPORTES.vacio} />
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabla de reportes" className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-mut">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">{REPORTES.periodo}</th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">{REPORTES.ingresos}</th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">{REPORTES.servicios}</th>
                  <th scope="col" className="py-1.5 pr-3 text-right font-semibold">{REPORTES.cancelaciones}</th>
                  <th scope="col" className="py-1.5 text-right font-semibold">{REPORTES.reclamos}</th>
                </tr>
              </thead>
              <tbody>
                {r.periodos.map((p) => (
                  <tr key={p.inicio} className="border-b border-line last:border-0">
                    <th scope="row" className="py-1.5 pr-3 font-medium whitespace-nowrap">{p.etiqueta}</th>
                    <td className="py-1.5 pr-3">
                      <Barra valor={p.ingresosCentavos} max={maxIngresos} texto={formatoQ(p.ingresosCentavos)} color="bg-anil" />
                    </td>
                    <td className="py-1.5 pr-3">
                      <Barra valor={p.servicios} max={maxServicios} texto={String(p.servicios)} color="bg-ok" />
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{p.cancelaciones}</td>
                    <td className="py-1.5 text-right tabular-nums">{p.reclamos}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>
    </>
  )
}

/** Barra horizontal con el número al lado; el número es el dato, la barra solo ayuda a comparar. */
function Barra({ valor, max, texto, color }: { valor: number; max: number; texto: string; color: string }) {
  const ancho = valor > 0 ? Math.max(2, Math.round((valor / max) * 100)) : 0
  return (
    <div className="flex items-center gap-2">
      <div className="h-2.5 w-24 shrink-0 overflow-hidden rounded-full bg-soft lg:w-40" aria-hidden>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${ancho}%` }} />
      </div>
      <span className="tabular-nums">{texto}</span>
    </div>
  )
}
