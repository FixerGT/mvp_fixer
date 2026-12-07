'use client'

import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta } from '@/shared/lib/repositorio'
import { RUTAS } from '@/shared/lib/rutas'
import { MenuCuenta } from './menu-cuenta'

/** Menú de Mis servicios. Solo aparece con sesión del personal. */
export function MenuPersonal() {
  const sesion = useSesion()
  const id = sesion?.tipo === 'proveedor' ? sesion.id : ''
  const datos = useConsulta(id ? `mis-datos:${id}` : 'mis-datos:no', (r) =>
    id ? r.obtenerMisDatos({ tipo: 'proveedor', id, nombre: '' }) : Promise.resolve(null),
  )
  if (!id) return null
  const nombre = datos?.tipo === 'proveedor' ? datos.nombre : 'Tu cuenta'

  return (
    <MenuCuenta
      nombre={nombre}
      destinoSalida={RUTAS.entrarPersonal}
      enlaces={[{ href: RUTAS.datosPersonal, texto: 'Mis datos' }]}
      marca="menu-personal"
    />
  )
}