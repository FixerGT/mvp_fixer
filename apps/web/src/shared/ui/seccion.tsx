import { useId, type ReactNode } from 'react'

export function Seccion({
  id,
  titulo,
  acciones,
  children,
  className,
}: {
  id?: string
  titulo?: string
  acciones?: ReactNode
  children: ReactNode
  className?: string
}) {
  const hid = useId()
  return (
    <section
      id={id}
      {...(titulo ? { 'aria-labelledby': hid } : {})}
      className={`rounded-card border border-line bg-white ${className ?? 'p-4'}`}
    >
      {titulo && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={hid} className="font-ui text-[15px] font-semibold tracking-normal">
            {titulo}
          </h2>
          {acciones}
        </div>
      )}
      {children}
    </section>
  )
}