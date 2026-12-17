'use client'

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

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
  // Se pinta en el <body>, fuera de cualquier formulario: así «Ir» del teclado del teléfono
  // no envía el formulario de la pantalla que está detrás.
  const montado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
  const tid = useId()
  const did = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto, montado])

  const clase = ancladoAbajo
    ? 'm-0 mt-auto max-h-[85dvh] overflow-y-auto w-full max-w-none rounded-t-card border-x-0 border-b-0 sm:m-auto sm:max-h-none sm:w-[min(460px,calc(100vw-32px))] sm:rounded-card sm:border'
    : 'm-auto max-h-[calc(100dvh-2rem)] w-[min(460px,calc(100vw-32px))] overflow-y-auto'

  if (!montado) return null
  return createPortal(
    <dialog
      ref={ref}
      onClose={alCerrar}
      aria-labelledby={tid}
      aria-describedby={descripcion ? did : undefined}
      className={`${clase} border border-line bg-white p-0 font-ui text-[15px] text-ink shadow-float backdrop:bg-ink/40`}
    >
      {abierto && (
        <div className="relative p-5">
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar"
            className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-2xl leading-none text-mut hover:bg-soft hover:text-ink"
          >
            ×
          </button>
          <h2 id={tid} className="pr-10 font-head text-[18px] font-bold tracking-tight text-ink">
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
    </dialog>,
    document.body,
  )
}