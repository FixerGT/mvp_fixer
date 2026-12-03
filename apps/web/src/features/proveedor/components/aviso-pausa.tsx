import Link from 'next/link'
import { useId } from 'react'
import { RUTAS } from '@/shared/lib/rutas'
import { claseBoton } from '@/shared/ui/boton'
import { INICIO } from '../content/textos'

/** «Tus trabajos están en pausa», con el enlace para reanudar en Disponibilidad. */
export function AvisoPausa({ className = '' }: { className?: string }) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-card border-2 border-sol bg-sol-l/50 p-4 ${className}`}
    >
      <div className="min-w-0">
        <h2 id={id} className="font-ui text-[18px] font-bold text-ink">
          {INICIO.enPausa}
        </h2>
        <p className="text-[15px] text-mut">{INICIO.enPausaTexto}</p>
      </div>
      <Link href={RUTAS.disponibilidad} className={claseBoton('secundario')}>
        {INICIO.reanudar}
      </Link>
    </section>
  )
}
