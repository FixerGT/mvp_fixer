'use client'

import type { Solicitud } from '@fixer/domain'
import { LLEGADA } from '../content/textos'
import { useCodigosLlegada } from '../hooks/use-codigos-llegada'
import { digitosSeparados, vistaLlegada } from '../model/llegada'
import { CodigoQr } from './codigo-qr'
import { Tarjeta } from './tarjeta'

/**
 * QR grande y código de 4 dígitos para recibir a quien llega. Solo el día del servicio
 * y solo para el cliente con sesión. Sin títulos propios: se usa dentro de una tarjeta.
 */
export function LlegadaCliente({ solicitud: s, nombre }: { solicitud: Solicitud; nombre: string }) {
  const codigos = useCodigosLlegada(s)
  const vista = vistaLlegada(s, codigos)

  if (vista.tipo === 'oculta') return null
  if (vista.tipo === 'cargando') {
    return (
      <p className="mt-3 text-[15px] text-mut" aria-live="polite">
        {LLEGADA.cargando}
      </p>
    )
  }
  if (vista.tipo === 'bloqueada') {
    return (
      <p
        role="status"
        className="mt-3 rounded-control border border-coral-d/25 bg-coral-l px-4 py-3 text-[15px] font-medium text-coral-d"
      >
        {LLEGADA.bloqueada}
      </p>
    )
  }
  if (vista.tipo === 'otro-dia') {
    return (
      <div className="mt-3 space-y-2 text-[15px] text-mut">
        <p>{LLEGADA.otroDia(nombre)}</p>
        <p>{LLEGADA.sinNadie}</p>
      </div>
    )
  }

  const { codigo, contenidoQr } = vista.codigos
  return (
    <div className="mt-3">
      <p className="text-[15px] leading-snug text-ink">{LLEGADA.instrucciones}</p>
      <div className="mx-auto mt-4 w-full max-w-[18rem] rounded-card border border-line bg-white p-3">
        <CodigoQr contenido={contenidoQr} etiqueta={LLEGADA.qrEtiqueta(nombre)} />
      </div>
      <p className="mt-2 text-center text-[14px] text-mut">{LLEGADA.brillo}</p>
      <div className="mt-4 rounded-control bg-soft p-4 text-center">
        <p className="text-[14px] font-semibold text-mut">{LLEGADA.codigoTitulo}</p>
        <p
          data-testid="codigo-llegada"
          aria-label={`${LLEGADA.codigoTitulo}: ${digitosSeparados(codigo)}`}
          className="mt-1 font-ui text-[40px] leading-none font-bold tracking-[0.3em] text-ink tabular-nums"
        >
          {codigo}
        </p>
        <p className="mt-2 text-[14px] text-mut">{LLEGADA.codigoAyuda}</p>
      </div>
    </div>
  )
}

/** Tarjeta del seguimiento con la llegada. Destacada el día del servicio. */
export function TarjetaLlegada({ solicitud: s, nombre }: { solicitud: Solicitud; nombre: string }) {
  if (s.estado !== 'asignada') return null
  return (
    <Tarjeta id="llegada" titulo={LLEGADA.cuandoLlegue(nombre)}>
      <LlegadaCliente solicitud={s} nombre={nombre} />
    </Tarjeta>
  )
}
