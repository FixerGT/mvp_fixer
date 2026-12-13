'use client'

import { useState, type FormEvent } from 'react'
import { BotonPanel, ErrorEnLinea, Seccion, claseCampo, claseEtiqueta } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { repositorio, useConsulta } from '@/shared/lib/repositorio'

const PAQUETES = [
  ['cocina-banos', 'Cocina y baños'],
  ['express', 'Express'],
  ['esencial', 'Esencial'],
] as const
const ADICIONALES = [
  ['cuarto', 'Cuarto extra'],
  ['bano', 'Baño extra'],
  ['patio', 'Patio'],
  ['mascotas', 'Área de mascotas'],
] as const

/** Lo que se le paga al personal por cada paquete y adicional. Vacío = pendiente: no se puede aprobar liquidación. */
export function PagoPersonal() {
  const { actor } = usePanel()
  const actual = useConsulta('pago-personal', async (r) => {
    const p = await r.obtenerPagoPersonal(actor)
    return p.ok ? p.valor : null
  })
  const [cambios, setCambios] = useState<Record<string, string>>({})
  const [mult, setMult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  if (!actual) return null

  const valor = (clave: string, q: number | null) => cambios[clave] ?? (q == null ? '' : String(q / 100))
  const aCentavos = (t: string) => (t.trim() === '' ? null : Math.round(Number(t.replace(',', '.')) * 100))

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setOk(false)
    if (!actual) return
    const paquetes = Object.fromEntries(PAQUETES.map(([id]) => [id, aCentavos(valor(`p.${id}`, actual.paquetes[id]))]))
    const adicionales = Object.fromEntries(ADICIONALES.map(([id]) => [id, aCentavos(valor(`a.${id}`, actual.adicionales[id]))]))
    const r = await repositorio().guardarPagoPersonal({ paquetes, adicionales, multiplicadorDomingo: Number(mult ?? actual.multiplicadorDomingo) }, actor)
    if (!r.ok) return setError(r.error.mensaje)
    setOk(true)
  }

  return (
    <Seccion id="pago-personal" titulo="Pago al personal">
      <p className="mb-3 text-mut">PENDIENTE de Edgar: sin estos montos no se pueden aprobar las liquidaciones.</p>
      <form onSubmit={guardar} className="grid gap-3" noValidate>
        <div className="grid gap-2 sm:grid-cols-2">
          {PAQUETES.map(([id, n]) => (
            <div key={id}>
              <label htmlFor={`pp-${id}`} className={claseEtiqueta}>
                {n} (Q)
              </label>
              <input id={`pp-${id}`} inputMode="decimal" value={valor(`p.${id}`, actual.paquetes[id])} onChange={(e) => setCambios((c) => ({ ...c, [`p.${id}`]: e.target.value }))} className={claseCampo} />
            </div>
          ))}
          {ADICIONALES.map(([id, n]) => (
            <div key={id}>
              <label htmlFor={`pa-${id}`} className={claseEtiqueta}>
                {n} (Q)
              </label>
              <input id={`pa-${id}`} inputMode="decimal" value={valor(`a.${id}`, actual.adicionales[id])} onChange={(e) => setCambios((c) => ({ ...c, [`a.${id}`]: e.target.value }))} className={claseCampo} />
            </div>
          ))}
          <div>
            <label htmlFor="pp-mult" className={claseEtiqueta}>
              Multiplicador de domingo
            </label>
            <input id="pp-mult" inputMode="decimal" value={mult ?? String(actual.multiplicadorDomingo)} onChange={(e) => setMult(e.target.value)} className={claseCampo} />
          </div>
        </div>
        <ErrorEnLinea>{error}</ErrorEnLinea>
        {ok && (
          <p role="status" className="font-semibold text-ok">
            Guardado.
          </p>
        )}
        <div>
          <BotonPanel type="submit">Guardar</BotonPanel>
        </div>
      </form>
    </Seccion>
  )
}
