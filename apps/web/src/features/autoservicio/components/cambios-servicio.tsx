'use client'

import { FIXO_CONFIG, puede, vistaCancelacion, type Solicitud } from '@fixer/domain'
import { useAhora } from '@/features/panel-shell/hooks/use-ahora'
import { CAMBIOS } from '../content/textos'
import { textoCancelacion } from '../model/politica'
import { DialogoCancelar } from './dialogo-cancelar'
import { DialogoReprogramar } from './dialogo-reprogramar'

/**
 * «¿Necesitas un cambio?»: cambiar la fecha o cancelar sin llamar, con la política a la vista.
 * Solo aparece mientras se puede hacer algo de eso.
 */
export function CambiosServicio({ solicitud: s, personal }: { solicitud: Solicitud; personal: string | null }) {
  const ahora = useAhora().toISOString()
  const puedeCancelar = puede(s, 'cancelar', 'cliente', FIXO_CONFIG).ok
  const puedeCambiar = puede(s, 'reprogramar', 'cliente', FIXO_CONFIG).ok
  if (!puedeCancelar && !puedeCambiar) return null
  const politica = textoCancelacion(vistaCancelacion(s, 'cliente', ahora, FIXO_CONFIG), ahora, FIXO_CONFIG)

  return (
    <section aria-labelledby="cambios-titulo" className="rounded-card border border-line bg-white p-5">
      <h2 id="cambios-titulo" className="font-ui text-lg font-bold tracking-tight">
        {CAMBIOS.titulo}
      </h2>
      <p className={`mt-1 text-[15px] ${politica.conCargo ? 'font-semibold text-coral-d' : 'text-mut'}`}>
        {politica.titulo}
      </p>
      <div className="mt-4 grid gap-2">
        {puedeCambiar && <DialogoReprogramar solicitud={s} personal={personal} />}
        {puedeCancelar && (
          <div className="text-center">
            <DialogoCancelar solicitud={s} />
          </div>
        )}
      </div>
    </section>
  )
}
