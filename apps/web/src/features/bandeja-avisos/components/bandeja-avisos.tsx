'use client'

import { ETIQUETA_AVISO, formatoFechaHora } from '@fixer/domain'
import { useConsulta } from '@/shared/lib/repositorio'

const ESTADO = {
  bandeja: 'Por enviar',
  pendiente: 'En cola',
  enviado: 'Enviado',
  fallo: 'No salió',
} as const

/**
 * Avisos por WhatsApp que Fixer mandaría al cliente o al personal. Mientras no esté conectado
 * WhatsApp, quedan aquí para que nuestro equipo los mande a mano. El teléfono va oculto.
 */
export function BandejaAvisos() {
  const avisos = useConsulta('bandeja-avisos', (r) => r.listarBandejaAvisos())

  return (
    <section aria-labelledby="avisos-titulo" className="mx-auto max-w-6xl px-4 pb-8 lg:px-6">
      <h2 id="avisos-titulo" className="font-ui text-[17px] font-semibold">
        Avisos por WhatsApp
      </h2>
      <p className="mt-0.5 text-mut">Lo que le avisaríamos a cada persona. Mándalos a mano.</p>
      <p className="mt-2 text-[12.5px] text-mut" aria-live="polite">
        {avisos ? `${avisos.length} avisos` : 'Cargando…'}
      </p>
      {avisos && avisos.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {avisos.slice(0, 50).map((a) => (
            <li key={a.id} className="rounded-card border border-line bg-white px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-mut">
                <span>
                  <span className="font-semibold text-ink">{ETIQUETA_AVISO[a.tipo]}</span> · para{' '}
                  {a.destino.telefono || 'sin teléfono'}
                </span>
                <span>
                  {ESTADO[a.estado]} · <time dateTime={a.creadoEn}>{formatoFechaHora(a.creadoEn)}</time>
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap">{a.texto}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
