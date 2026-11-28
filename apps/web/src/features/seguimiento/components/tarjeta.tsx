import type { ReactNode } from 'react'

/** Tarjeta con título para cada bloque del seguimiento. */
export function Tarjeta({
  id,
  titulo,
  children,
  destacada = false,
  className,
}: {
  id: string
  titulo: string
  children: ReactNode
  /** Borde añil: aquí está lo que el cliente tiene que hacer ahora. */
  destacada?: boolean
  className?: string
}) {
  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className={`rounded-card border bg-white p-5 sm:p-6 ${destacada ? 'border-2 border-anil shadow-[0_12px_32px_-18px_rgb(59_51_230/0.55)]' : 'border-line'} ${className ?? ''}`}
    >
      <h2 id={`${id}-titulo`} className="font-ui text-lg font-bold tracking-tight">
        {titulo}
      </h2>
      {children}
    </section>
  )
}
