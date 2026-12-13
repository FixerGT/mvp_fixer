'use client'

import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { useConsulta } from '@/shared/lib/repositorio'
import { EDITAR } from '../content/textos'
import { FormularioMisDatos } from './formulario-mis-datos'
import { SegundoPaso } from './segundo-paso'

/** Quien está en el equipo edita su nombre. El teléfono sigue siendo con el que entra. */
export function DatosEquipo() {
  const { actor } = usePanel()
  const datos = useConsulta(`mis-datos:${actor.id}`, (r) => r.obtenerMisDatos(actor))
  if (!datos) {
    return (
      <p className="p-4 text-mut" aria-busy={datos === undefined}>
        {datos === undefined ? 'Cargando…' : EDITAR.noEncontrada}
      </p>
    )
  }
  if (datos.tipo !== 'equipo') return <p className="p-4 text-mut">{EDITAR.noEncontrada}</p>
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-lg px-4 py-6">
        <p className="text-[15px] text-mut">{EDITAR.introEquipo}</p>
        <FormularioMisDatos datos={datos} actor={actor} />
        <SegundoPaso actor={actor} />
      </div>
    </div>
  )
}