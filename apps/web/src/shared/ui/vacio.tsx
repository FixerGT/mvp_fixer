import type { ReactNode } from 'react'
import { DonNetoVacio } from './don-neto-vacio'

/** Estado vacío: Don Neto, un título corto y, si ayuda, una línea de apoyo. */
export function Vacio({
  titulo,
  texto,
  children,
}: {
  titulo: string
  texto?: string
  children?: ReactNode
}) {
  return (
    <div className="grid place-items-center p-8 text-center">
      <DonNetoVacio className="h-24 w-24 text-anil-l" />
      <p className="mt-3 text-[15px] font-semibold text-ink">{titulo}</p>
      {texto && <p className="mt-1 text-mut">{texto}</p>}
      {children}
    </div>
  )
}
