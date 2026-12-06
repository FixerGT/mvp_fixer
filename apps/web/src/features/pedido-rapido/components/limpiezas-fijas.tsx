'use client'

import {
  ETIQUETA_FRECUENCIA,
  diaDeLaSerie,
  etiquetaTurno,
  formatoFechaServicio,
  resumen,
  type Actor,
  type CambioRecurrencia,
  type Hogar,
  type Recurrencia,
  type ServicioCatalogo,
} from '@fixer/domain'
import { useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { Dialogo } from '@/shared/ui/dialogo'
import { FIJAS } from '../content/textos'

/** Limpiezas fijas del cliente: próxima fecha, pausar, reanudar y cancelar. */
export function LimpiezasFijas({
  recurrencias,
  hogares,
  servicios,
  actor,
}: {
  recurrencias: Recurrencia[]
  hogares: Hogar[]
  servicios: ServicioCatalogo[]
  actor: Actor
}) {
  const vivas = recurrencias.filter((r) => r.estado !== 'cancelada')
  if (vivas.length === 0) return null
  return (
    <section aria-labelledby="fijas-titulo" className="space-y-3">
      <h2 id="fijas-titulo" className="font-ui text-[18px] font-semibold">
        {FIJAS.titulo}
      </h2>
      <ul className="divide-y divide-line rounded-card border border-line bg-white">
        {vivas.map((r) => (
          <li key={r.id}>
            <Fila r={r} casa={hogares.find((h) => h.id === r.hogarId)} servicios={servicios} actor={actor} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Fila({
  r,
  casa,
  servicios,
  actor,
}: {
  r: Recurrencia
  casa: Hogar | undefined
  servicios: ServicioCatalogo[]
  actor: Actor
}) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const snap = casa
    ? {
        tipo: casa.tipo,
        habitaciones: casa.habitaciones,
        banos: casa.banos,
        niveles: casa.niveles,
        mascotas: casa.mascotas,
        municipioId: casa.ubicacion.municipioId,
        zona: casa.ubicacion.zona,
      }
    : null
  const servicio = snap ? resumen(r.items, servicios, snap).lineas.find((l) => l.tipo === 'base')?.nombre : null

  async function cambiar(cambio: CambioRecurrencia) {
    setOcupado(true)
    setError(null)
    const res = await repositorio().cambiarRecurrencia(r.id, cambio, actor)
    setOcupado(false)
    if (!res.ok) return setError(res.error.mensaje)
    setConfirmar(false)
  }

  return (
    <div className="space-y-1 px-4 py-3">
      <p className="font-semibold text-ink">
        {servicio ?? 'Limpieza'}
        {casa ? ` · ${casa.alias}` : ''}
      </p>
      <p className="text-[14px] text-mut">
        {r.frecuencia === 'diaria'
          ? `${ETIQUETA_FRECUENCIA[r.frecuencia]} · ${etiquetaTurno(r.turno)}`
          : `${ETIQUETA_FRECUENCIA[r.frecuencia]}, ${diaDeLaSerie(r.proximaFecha)} · ${etiquetaTurno(r.turno)}`}
      </p>
      <p className={`text-[14px] font-semibold ${r.estado === 'pausada' ? 'text-sol-d' : 'text-anil'}`}>
        {r.estado === 'pausada' ? FIJAS.pausada : FIJAS.proxima(formatoFechaServicio(r.proximaFecha))}
      </p>
      <div className="flex flex-wrap gap-x-2">
        <Boton
          variante="fantasma"
          className="-ml-3 min-h-11 px-3"
          disabled={ocupado}
          onClick={() => void cambiar(r.estado === 'pausada' ? 'reanudar' : 'pausar')}
        >
          {r.estado === 'pausada' ? FIJAS.reanudar : FIJAS.pausar}
        </Boton>
        <Boton variante="fantasma" className="min-h-11 px-3" disabled={ocupado} onClick={() => setConfirmar(true)}>
          {FIJAS.cancelar}
        </Boton>
      </div>
      <Alerta mensaje={error} />
      <Dialogo
        abierto={confirmar}
        alCerrar={() => setConfirmar(false)}
        titulo={FIJAS.confirmarCancelar}
        descripcion={FIJAS.confirmarTexto}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          <Boton variante="peligro" disabled={ocupado} onClick={() => void cambiar('cancelar')}>
            {FIJAS.siCancelar}
          </Boton>
          <Boton variante="fantasma" onClick={() => setConfirmar(false)} className="sm:order-first">
            {FIJAS.noCancelar}
          </Boton>
        </div>
      </Dialogo>
    </div>
  )
}
