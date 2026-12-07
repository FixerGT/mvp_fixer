'use client'

import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta } from '@/shared/lib/repositorio'
import { EDITAR } from '../content/textos'
import { FormularioMisDatos } from './formulario-mis-datos'

/** El personal edita su nombre, su teléfono y sus municipios. */
export function DatosPersonal() {
  const sesion = useSesion()
  const id = sesion?.tipo === 'proveedor' ? sesion.id : ''
  const datos = useConsulta(id ? `mis-datos:${id}` : 'mis-datos:no', (r) =>
    id ? r.obtenerMisDatos({ tipo: 'proveedor', id, nombre: '' }) : Promise.resolve(null),
  )
  if (!datos) {
    return (
      <p className="text-mut" aria-busy={datos === undefined}>
        {datos === undefined ? 'Cargando…' : EDITAR.noEncontrada}
      </p>
    )
  }
  if (datos.tipo !== 'proveedor') return <p className="text-mut">{EDITAR.noEncontrada}</p>
  return <FormularioMisDatos datos={datos} actor={{ tipo: 'proveedor', id, nombre: datos.nombre }} />
}