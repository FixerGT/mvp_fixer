'use client'

import type { Actor } from '@fixer/domain'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { AvisoMensajes } from './aviso-mensajes'

const claseEnlace =
  'rounded-control px-2.5 text-[15px] font-semibold text-anil hover:bg-anil-l'

function useActor(tipo: 'cliente' | 'proveedor'): Actor | null {
  const sesion = useSesion()
  if (sesion?.tipo !== tipo) return null
  return { tipo, id: sesion.id, nombre: '' }
}

/** Contador de mensajes en el menú del cliente. */
export function MensajesCliente() {
  return (
    <AvisoMensajes
      actor={useActor('cliente')}
      rutaServicio={(id) => `/mi-hogar/servicios/${id}`}
      rutaLista="/mi-hogar"
      className={claseEnlace}
    />
  )
}

/** Contador de mensajes en la barra del personal. */
export function MensajesPersonal() {
  return (
    <AvisoMensajes
      actor={useActor('proveedor')}
      rutaServicio={(id) => `/proveedor/servicio/${id}`}
      rutaLista="/proveedor"
      className={claseEnlace}
    />
  )
}
