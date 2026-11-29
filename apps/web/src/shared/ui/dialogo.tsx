'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'

/**
 * Diálogo modal nativo (<dialog>): atrapa el foco, se cierra con Escape
 * y devuelve el foco al botón que lo abrió.
 */
export function Dialogo({
  abierto,
  alCerrar,
  titulo,
  descripcion,
  children,
  ancladoAbajo,
}: {
  abierto: boolean
  alCerrar: () => void
  titulo: string
  descripcion?: ReactNode
  children: ReactNode
  /** En móvil, hoja desde abajo para resúmenes. */
  ancladoAbajo?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const tid = useId()
  const did = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])

  const clase = ancladoAbajo
    ? 'm-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-card border-x-0 border-b-0 sm:m-auto sm:max-h-none sm:w-[min(460px,calc(100vw-32px))] sm:rounded-card sm:border'
    : 'm-auto w-[min(460px,calc(100vw-32px))]'

  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      aria-labelledby={tid}
      aria-describedby={descripcion ? did : undefined}
      className={`${clase} border border-line bg-white p-0 font-ui text-[13.5px] text-ink shadow-float backdrop:bg-ink/40`}
    >
      {abierto && (
        <div className="p-5">
          <h2 id={tid} className="font-head text-[18px] font-bold tracking-tight text-ink">
            {titulo}
          </h2>
          {descripcion && (
            <div id={did} className="mt-2 text-[15px] text-mut">
              {descripcion}
            </div>
          )}
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  )
}