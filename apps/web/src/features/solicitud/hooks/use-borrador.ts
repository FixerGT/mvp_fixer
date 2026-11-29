'use client'

import { useEffect, useState } from 'react'
import { borradorVacio, type Borrador, type Paso } from '../model/borrador'

const CLAVE = 'fixer-solicitud-borrador'

export interface SolicitudEnviada {
  codigo: string
  token: string
}

interface EstadoFormulario {
  version: 1
  borrador: Borrador
  paso: Paso
  /** Se genera una sola vez por formulario: reintentar el envío no duplica la solicitud. */
  idempotencyKey: string
  enviada: SolicitudEnviada | null
}

function nuevo(): EstadoFormulario {
  return {
    version: 1,
    borrador: borradorVacio(),
    paso: 1,
    idempotencyKey: crypto.randomUUID(),
    enviada: null,
  }
}

function leer(): EstadoFormulario | null {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE)
    if (!crudo) return null
    const e = JSON.parse(crudo) as Partial<EstadoFormulario>
    if (e.version !== 1 || typeof e.idempotencyKey !== 'string' || !e.borrador) return null
    const base = borradorVacio()
    return {
      version: 1,
      borrador: { ...base, ...e.borrador, inmueble: { ...base.inmueble, ...e.borrador.inmueble } },
      paso: e.paso === 2 || e.paso === 3 ? e.paso : 1,
      idempotencyKey: e.idempotencyKey,
      enviada: e.enviada ?? null,
    }
  } catch {
    return null
  }
}

/**
 * Estado del asistente guardado en sessionStorage: si el cliente recarga, no pierde lo escrito.
 * Debe montarse solo en el navegador (ver `useEnCliente`).
 */
export function useBorrador() {
  const [estado, setEstado] = useState<EstadoFormulario>(() => leer() ?? nuevo())

  useEffect(() => {
    try {
      window.sessionStorage.setItem(CLAVE, JSON.stringify(estado))
    } catch {
      /* sin almacenamiento: el formulario sigue funcionando en memoria */
    }
  }, [estado])

  return {
    ...estado,
    actualizar: (cambio: (b: Borrador) => Borrador) =>
      setEstado((e) => ({ ...e, borrador: cambio(e.borrador) })),
    irAPaso: (paso: Paso) => setEstado((e) => ({ ...e, paso })),
    marcarEnviada: (enviada: SolicitudEnviada) => setEstado((e) => ({ ...e, enviada })),
    /** Empieza un formulario nuevo, con su propia clave de idempotencia. */
    reiniciar: () => setEstado(nuevo()),
  }
}
