'use client'

import {
  ivaIncluido,
  cotizar,
  formatoQ,
  MENSAJE_SIN_COTIZACION,
  type Hogar,
  type PaqueteId,
} from '@fixer/domain'
import { turnoEfectivo, type Borrador } from '../model/borrador'

const PAQUETES = ['cocina-banos', 'express', 'esencial']

const MOTIVO_REVISION: Record<string, string> = {
  dos_niveles: 'Tu casa tiene dos niveles: te confirmamos el precio antes de cobrar.',
  excede_turno: 'Con lo que pediste el trabajo pasa del turno: te confirmamos el precio antes de cobrar.',
}

/** El total que verá el cliente, calculado con las mismas reglas que usa Fixer al recibir la solicitud. */
export function CotizacionEnVivo({ borrador: b, hogar }: { borrador: Borrador; hogar: Hogar | null }) {
  const paquete = b.items.map((i) => i.servicioId).find((id) => PAQUETES.includes(id))
  const turno = turnoEfectivo(b)
  if (!hogar || !paquete || !b.fecha || !turno) return null
  const r = cotizar({
    paquete: paquete as PaqueteId,
    cuartos: hogar.habitaciones,
    banos: hogar.banos,
    patio: b.patio,
    mascotas: hogar.mascotas,
    dosNiveles: hogar.niveles >= 2,
    municipioId: hogar.ubicacion.municipioId,
    zona: hogar.ubicacion.zona ?? null,
    fecha: b.fecha,
    turno,
    modalidad: b.modalidad || undefined,
    ahora: new Date().toISOString(),
  })
  if (!r.ok) {
    return (
      <p role="status" className="rounded-card bg-sol-l px-4 py-3 text-[15px] font-medium text-sol-d">
        {MENSAJE_SIN_COTIZACION[r.motivo] ?? 'No pudimos calcular el precio.'}
      </p>
    )
  }
  return (
    <section aria-labelledby="cot-titulo" className="rounded-card border border-line bg-white p-5">
      <h2 id="cot-titulo" className="font-ui text-lg font-bold tracking-tight">
        Tu precio
      </h2>
      <ul className="mt-3 grid gap-1 text-[15px]">
        {r.lineas.map((l) => (
          <li key={l.concepto} className="flex justify-between gap-3">
            <span>{l.concepto}</span>
            <span className="font-semibold">{formatoQ(l.montoCentavos)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex justify-between border-t border-line pt-3 font-head text-xl font-bold">
        <span>Total</span>
        <span>{formatoQ(r.totalCentavos)}</span>
      </p>
      <p className="mt-1 text-sm text-mut">IVA incluido: {formatoQ(ivaIncluido(r.totalCentavos))}. Pagas con tarjeta, sin recargo.</p>
      {r.motivosRevision.map((m) => (
        <p key={m} className="mt-2 text-[15px] text-mut">
          {MOTIVO_REVISION[m] ?? 'Te confirmamos el precio antes de cobrar.'}
        </p>
      ))}
    </section>
  )
}
