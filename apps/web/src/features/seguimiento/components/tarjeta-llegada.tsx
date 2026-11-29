'use client'

import { hoyEnGuatemala, nombreDePila, type Proveedor, type Solicitud } from '@fixer/domain'
import { useState } from 'react'
import { LLEGADA } from '../content/textos'
import { useCodigosLlegada } from '../hooks/use-seguimiento'
import { digitosSeparados, textoLlegada, vistaLlegada } from '../model/llegada'
import { CodigoQr } from './codigo-qr'
import { Tarjeta } from './tarjeta'

/**
 * Quién va y cómo se confirma que llegó. El día del servicio muestra el QR grande
 * y el PIN de respaldo; después, a qué hora llegó y cómo se confirmó.
 */
export function TarjetaLlegada({
  solicitud: s,
  proveedores,
}: {
  solicitud: Solicitud
  proveedores: Proveedor[] | undefined
}) {
  const [hoy] = useState(() => hoyEnGuatemala())
  const pedirCodigos = s.estado === 'asignada' && s.fecha === hoy && !s.llegada?.bloqueada
  const codigos = useCodigosLlegada(s.token, pedirCodigos)
  const vista = vistaLlegada(s, pedirCodigos ? codigos : null, hoy)
  const proveedor = proveedores?.find((p) => p.id === s.proveedorId)

  if (vista.tipo === 'oculta' || !proveedor) return null
  const nombre = nombreDePila(proveedor.nombre)

  if (vista.tipo === 'codigos') {
    return (
      <Tarjeta id="llegada" titulo={LLEGADA.cuandoLlegue(nombre)} destacada>
        <Persona nombre={nombre} texto={LLEGADA.hoy} />
        <p className="mt-4 text-[15px] leading-snug text-ink">{LLEGADA.instrucciones}</p>
        <div className="mx-auto mt-5 w-full max-w-[18rem] rounded-card border border-line bg-white p-3">
          <CodigoQr contenido={vista.codigos.contenidoQr} etiqueta={LLEGADA.qrEtiqueta(nombre)} />
        </div>
        <p className="mt-2 text-center text-sm text-mut">{LLEGADA.brillo}</p>
        <div className="mt-5 rounded-control bg-soft p-4 text-center">
          <p className="text-sm font-semibold text-mut">{LLEGADA.pinTitulo}</p>
          <p
            className="mt-1 font-ui text-[40px] leading-none font-bold tracking-[0.3em] text-ink tabular-nums"
            aria-label={`PIN ${digitosSeparados(vista.codigos.pin)}`}
          >
            {vista.codigos.pin}
          </p>
          <p className="mt-2 text-sm text-mut">{LLEGADA.pinAyuda}</p>
        </div>
      </Tarjeta>
    )
  }

  return (
    <Tarjeta id="llegada" titulo={LLEGADA.titulo}>
      {vista.tipo === 'registrada' ? (
        <Persona nombre={nombre} texto={textoLlegada(nombre, vista.hora, vista.metodo)} tono="ok" />
      ) : vista.tipo === 'bloqueada' ? (
        <>
          <Persona nombre={nombre} texto={LLEGADA.enCamino} />
          <p
            role="status"
            className="mt-4 rounded-control border border-coral-d/25 bg-coral-l/60 px-4 py-3 text-[15px] font-medium text-coral-d"
          >
            {LLEGADA.bloqueada}
          </p>
        </>
      ) : (
        <>
          <Persona nombre={nombre} texto={LLEGADA.enCamino} />
          <p className="mt-4 text-[15px] text-mut">
            {vista.tipo === 'cargando' ? LLEGADA.cargando : LLEGADA.otroDia}
          </p>
        </>
      )}
    </Tarjeta>
  )
}

/** Inicial en un círculo y el nombre de pila. Aún no hay fotos del personal. */
function Persona({
  nombre,
  texto,
  tono = 'sol',
}: {
  nombre: string
  texto: string
  tono?: 'sol' | 'ok'
}) {
  return (
    <div className="mt-3 flex items-center gap-3">
      <span
        aria-hidden
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-xl font-bold ${tono === 'ok' ? 'bg-ok-l text-ok' : 'bg-sol-l text-sol-d'}`}
      >
        {nombre.charAt(0)}
      </span>
      <div className="min-w-0">
        <p className="text-[17px] font-bold text-ink">{nombre}</p>
        <p className="text-[15px] text-mut">{texto}</p>
      </div>
    </div>
  )
}
