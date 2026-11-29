'use client'

import { useEffect, useState } from 'react'
import { claveDeCuenta, useSesion } from '@/features/acceso/hooks/use-sesion'
import { borradorVacio, type Borrador, type Paso } from '../model/borrador'

const BASE_CLAVE = 'fixer-solicitud-borrador'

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
}

function nuevo(): EstadoFormulario {
  return {
    version: 1,
    borrador: borradorVacio(),
    paso: 1,
    idempotencyKey: crypto.randomUUID(),
  }
}

function leer(clave: string): EstadoFormulario | null {
  try {
    const crudo = window.sessionStorage.getItem(clave)
    if (!crudo) return null
    const e = JSON.parse(crudo) as Partial<EstadoFormulario>
    if (e.version !== 1 || typeof e.idempotencyKey !== 'string' || !e.borrador) return null
    const base = borradorVacio()
    return {
      version: 1,
      borrador: { ...base, ...e.borrador, inmueble: { ...base.inmueble, ...e.borrador.inmueble } },
      paso: e.paso === 2 || e.paso === 3 ? e.paso : 1,
      idempotencyKey: e.idempotencyKey,
    }
  } catch {
    return null
  }
}

/**
 * Estado del asistente guardado en sessionStorage: si el cliente recarga, no pierde lo escrito.
 * La clave depende de la cuenta; `enviada` no se persiste.
 */
export function useBorrador() {
  const sesion = useSesion()
  const clave = claveDeCuenta(BASE_CLAVE, sesion)
  const [estado, setEstado] = useState<EstadoFormulario>(() => leer(clave) ?? nuevo())

  useEffect(() => {
    const guardado = leer(clave)
    // Al cambiar de cuenta recargamos el borrador guardado.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con la clave de storage al cambiar sesión
    setEstado(guardado ?? nuevo())
  }, [clave])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(clave, JSON.stringify(estado))
    } catch {
      /* sin almacenamiento */
    }
  }, [estado, clave])

  return {
    ...estado,
    enviada: null as SolicitudEnviada | null,
    actualizar: (cambio: (b: Borrador) => Borrador) =>
      setEstado((e) => ({ ...e, borrador: cambio(e.borrador) })),
    irAPaso: (paso: Paso) => setEstado((e) => ({ ...e, paso })),
    marcarEnviada: (_enviada: SolicitudEnviada) => {
      try {
        window.sessionStorage.removeItem(clave)
      } catch {
        /* sin almacenamiento */
      }
      setEstado(nuevo())
    },
    reiniciar: () => setEstado(nuevo()),
  }
}
