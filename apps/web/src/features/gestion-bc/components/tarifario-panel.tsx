'use client'

import { formatoQ, hoyEnGuatemala, sumarDias, type Tarifario } from '@fixer/domain'
import { useState, type FormEvent } from 'react'
import { BotonPanel, ErrorEnLinea, Seccion, claseCampo, claseEtiqueta } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'
import { PaginaPanel, SoloAdmin } from './pagina-panel'

/** `/panel/tarifario`: precios vigentes, historial y versión nueva con fecha de inicio. */
export function TarifarioPanel() {
  const { actor, esAdmin } = usePanel()
  const versiones = useConsulta('tarifarios', async (r) => {
    const l = await r.listarTarifarios(actor)
    return l.ok ? l.valor : []
  })
  const vigente = useConsulta('tarifario-vigente', (r) => r.tarifarioVigente())
  return (
    <PaginaPanel titulo="Tarifario" texto="Los precios que ve el cliente. Una versión no se edita: se crea otra con su fecha de inicio.">
      <SoloAdmin esAdmin={esAdmin}>
        {vigente && <Tabla t={vigente} titulo={`Vigente: ${vigente.id}`} />}
        {vigente && <NuevaVersion base={vigente} ultimo={versiones?.at(-1)?.vigenteDesde ?? vigente.vigenteDesde} />}
        <Seccion titulo="Historial">
          <ul className="grid gap-1 text-[15px]">
            {(versiones ?? []).map((v) => (
              <li key={v.id}>
                {v.id} · desde el {v.vigenteDesde}
              </li>
            ))}
          </ul>
        </Seccion>
      </SoloAdmin>
    </PaginaPanel>
  )
}

function Tabla({ t, titulo }: { t: Tarifario; titulo: string }) {
  return (
    <Seccion titulo={titulo}>
      <table className="w-full text-left text-[15px]">
        <caption className="sr-only">Precios por paquete y adicional</caption>
        <thead>
          <tr className="text-mut">
            <th className="py-1 font-semibold">Concepto</th>
            <th className="py-1 font-semibold">Lunes a sábado</th>
            <th className="py-1 font-semibold">Domingo</th>
          </tr>
        </thead>
        <tbody>
          {[...t.paquetes, ...t.adicionales].map((x) => (
            <tr key={x.id} className="border-t border-line">
              <td className="py-1.5">{x.nombre}</td>
              <td>{formatoQ(x.precio.semana)}</td>
              <td>{formatoQ(x.precio.domingo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-mut">
        Zonas cubiertas: {t.zonas.zonas.join(', ')} · Domingo con {t.horasAnticipacionDomingo} h de aviso · IVA incluido {t.ivaPorcentaje} %
      </p>
    </Seccion>
  )
}

function NuevaVersion({ base, ultimo }: { base: Tarifario; ultimo: string }) {
  const { actor } = usePanel()
  const manana = sumarDias(hoyEnGuatemala(), 1)
  const [desde, setDesde] = useState(manana > ultimo ? manana : sumarDias(ultimo, 1))
  const [precios, setPrecios] = useState<Record<string, { semana: string; domingo: string }>>(() =>
    Object.fromEntries([...base.paquetes, ...base.adicionales].map((x) => [x.id, { semana: String(x.precio.semana / 100), domingo: String(x.precio.domingo / 100) }])),
  )
  const [zonas, setZonas] = useState(base.zonas.zonas.join(', '))
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  async function crear(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setOk(false)
    const q = (v: string) => Math.round(Number(v.replace(',', '.')) * 100)
    const mapa = (lista: Tarifario['paquetes'] | Tarifario['adicionales']) =>
      lista.map((x) => ({ ...x, precio: { semana: q(precios[x.id]!.semana), domingo: q(precios[x.id]!.domingo) } }))
    const zonasNum = zonas.split(',').map((z) => Number(z.trim())).filter((z) => Number.isInteger(z))
    const r = await repositorio().crearTarifario(
      { ...base, id: desde, vigenteDesde: desde, paquetes: mapa(base.paquetes), adicionales: mapa(base.adicionales), zonas: { ...base.zonas, zonas: zonasNum } },
      actor,
    )
    if (!r.ok) return setError(r.error.mensaje)
    setOk(true)
  }

  return (
    <Seccion titulo="Nueva versión">
      <form onSubmit={crear} className="grid gap-3" noValidate>
        <div>
          <label htmlFor="tv-desde" className={claseEtiqueta}>
            Empieza el
          </label>
          <input id="tv-desde" type="date" min={manana} value={desde} onChange={(e) => setDesde(e.target.value)} className={claseCampo} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {[...base.paquetes, ...base.adicionales].map((x) => (
            <fieldset key={x.id} className="rounded-control border border-line p-3">
              <legend className="px-1 text-[13.5px] font-semibold">{x.nombre}</legend>
              <label htmlFor={`tv-${x.id}-s`} className={claseEtiqueta}>
                Lunes a sábado (Q)
              </label>
              <input
                id={`tv-${x.id}-s`}
                inputMode="decimal"
                value={precios[x.id]!.semana}
                onChange={(e) => setPrecios((p) => ({ ...p, [x.id]: { ...p[x.id]!, semana: e.target.value } }))}
                className={claseCampo}
              />
              <label htmlFor={`tv-${x.id}-d`} className={`${claseEtiqueta} mt-2`}>
                Domingo (Q)
              </label>
              <input
                id={`tv-${x.id}-d`}
                inputMode="decimal"
                value={precios[x.id]!.domingo}
                onChange={(e) => setPrecios((p) => ({ ...p, [x.id]: { ...p[x.id]!, domingo: e.target.value } }))}
                className={claseCampo}
              />
            </fieldset>
          ))}
        </div>
        <div>
          <label htmlFor="tv-zonas" className={claseEtiqueta}>
            Zonas de Guatemala cubiertas (separadas por coma)
          </label>
          <input id="tv-zonas" value={zonas} onChange={(e) => setZonas(e.target.value)} className={claseCampo} />
        </div>
        <ErrorEnLinea>{error}</ErrorEnLinea>
        {ok && (
          <p role="status" className="font-semibold text-ok">
            Versión creada.
          </p>
        )}
        <div>
          <BotonPanel type="submit">Crear versión</BotonPanel>
        </div>
      </form>
    </Seccion>
  )
}
