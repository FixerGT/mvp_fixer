import type { ReactNode } from 'react'

/** Una cifra con su nombre y, si hace falta, una línea de contexto. */
export function TarjetaMetrica({
  titulo,
  valor,
  detalle,
}: {
  titulo: string
  valor: ReactNode
  detalle?: ReactNode
}) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <p className="font-semibold text-mut">{titulo}</p>
      <p className="mt-1 font-ui text-[26px] leading-none font-semibold tracking-normal tabular-nums">
        {valor}
      </p>
      {detalle && <p className="mt-1.5 text-[12.5px] text-mut">{detalle}</p>}
    </div>
  )
}
