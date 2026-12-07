'use client'

import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { CampanaAvisos } from '@/features/avisos/components/campana-avisos'
import { MensajesCliente } from '@/features/chat/components/menu-mensajes'
import { useConsulta } from '@/shared/lib/repositorio'
import { RUTAS } from '@/shared/lib/rutas'
import { MENU } from '../content/textos'
import { MenuCuenta } from './menu-cuenta'

/** Menú de Mi hogar. Solo aparece con sesión de cliente. */
export function MenuCliente() {
  const sesion = useSesion()
  const id = sesion?.tipo === 'cliente' ? sesion.id : ''
  const datos = useConsulta(id ? `mis-datos:${id}` : 'mis-datos:no', (r) =>
    id ? r.obtenerMisDatos({ tipo: 'cliente', id, nombre: '' }) : Promise.resolve(null),
  )
  if (!id) return null
  const nombre = datos?.tipo === 'cliente' ? datos.nombre : 'Tu cuenta'

  return (
    <div className="flex items-center gap-0.5 sm:gap-1">
      <MensajesCliente />
      <CampanaAvisos />
      <MenuCuenta
        nombre={nombre}
        destinoSalida={RUTAS.inicio}
        enlaces={MENU.secciones.map((s) => ({ href: s.href, texto: s.texto }))}
        marca="menu-cliente"
      />
    </div>
  )
}
