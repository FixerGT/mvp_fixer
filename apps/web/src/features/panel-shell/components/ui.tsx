'use client'

import type { Estado } from '@fixer/domain'
import { ETIQUETA_ESTADO } from '@fixer/domain'
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

/*
 * Piezas de interfaz del panel: más compactas que las del sitio, para trabajar todo el día.
 * En pantallas táctiles (menos de 1024 px) los controles miden al menos 44 px.
 */

type VarianteBoton = 'principal' | 'secundario' | 'peligro' | 'fantasma'

const baseBoton =
  'inline-flex h-11 shrink-0 items-center lg:h-9 gap-1.5 rounded-full text-[13.5px] font-semibold whitespace-nowrap [&_svg]:shrink-0 ' +
  'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-60'

/** normal: botón con texto · icono: cuadrado, solo ícono · bloque: ocupa el ancho, alineado a la izquierda. */
type FormaBoton = 'normal' | 'icono' | 'bloque'
const formasBoton: Record<FormaBoton, string> = {
  normal: 'justify-center px-4',
  icono: 'w-11 justify-center px-0 lg:w-9',
  bloque: 'w-full justify-start px-3',
}

const variantesBoton: Record<VarianteBoton, string> = {
  principal: 'bg-anil text-white shadow-[0_2px_0_var(--anil-d)] hover:bg-anil-d',
  secundario: 'border border-line bg-white text-ink hover:border-anil hover:text-anil',
  peligro: 'border border-coral-d/40 bg-white text-coral-d hover:bg-coral-l',
  fantasma: 'text-anil hover:bg-anil-l',
}

export function claseBotonPanel(
  variante: VarianteBoton = 'secundario',
  extra = '',
  forma: FormaBoton = 'normal',
) {
  return `${baseBoton} ${formasBoton[forma]} ${variantesBoton[variante]} ${extra}`
}

export interface BotonPanelProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton
  forma?: FormaBoton
}

export function BotonPanel({
  variante = 'secundario',
  forma = 'normal',
  className,
  type = 'button',
  ...props
}: BotonPanelProps) {
  return <button type={type} className={claseBotonPanel(variante, className, forma)} {...props} />
}

export const claseCampo =
  'min-h-11 w-full rounded-control border border-line bg-white px-3 py-2 text-[13.5px] lg:min-h-9 text-ink placeholder:text-mut/70 ' +
  'focus-visible:border-anil aria-invalid:border-coral-d'

export const claseEtiqueta = 'mb-1 block text-[12.5px] font-semibold text-mut'

export function Seccion({
  id,
  titulo,
  acciones,
  children,
  className,
}: {
  id?: string
  titulo: string
  acciones?: ReactNode
  children: ReactNode
  className?: string
}) {
  const hid = useId()
  return (
    <section
      id={id}
      aria-labelledby={hid}
      className={`scroll-mt-28 rounded-card border border-line bg-white p-4 ${className ?? ''}`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={hid} className="font-ui text-[15px] font-semibold tracking-normal">
          {titulo}
        </h2>
        {acciones}
      </div>
      {children}
    </section>
  )
}

/** Texto gris para lo que todavía no aplica. */
export function Pendiente({ children }: { children: ReactNode }) {
  return <p className="text-mut">{children}</p>
}

export function ErrorEnLinea({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p className="mt-2 rounded-control bg-coral-l px-3 py-2 text-[13px] font-medium text-coral-d">
      {children}
    </p>
  )
}

export const COLOR_ESTADO: Record<Estado, string> = {
  solicitada: 'bg-sol-l text-sol-d',
  cotizada: 'bg-anil-l text-anil-d',
  confirmada: 'bg-cielo text-anil ring-1 ring-anil/30 ring-inset',
  asignada: 'bg-white text-anil ring-1 ring-anil ring-inset',
  en_curso: 'bg-anil text-white',
  finalizada: 'bg-coral-l text-coral-d',
  en_disputa: 'bg-coral-d text-white',
  cerrada: 'bg-ok-l text-ok',
  cancelada: 'bg-soft text-mut',
}

export function EstadoChip({ estado, className }: { estado: Estado; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap ${COLOR_ESTADO[estado]} ${className ?? ''}`}
    >
      {ETIQUETA_ESTADO[estado]}
    </span>
  )
}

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
}: {
  abierto: boolean
  alCerrar: () => void
  titulo: string
  descripcion?: ReactNode
  children: ReactNode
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

  return (
    <dialog
      ref={ref}
      onClose={alCerrar}
      aria-labelledby={tid}
      aria-describedby={descripcion ? did : undefined}
      className="m-auto w-[min(460px,calc(100vw-32px))] rounded-card border border-line bg-white p-0 font-ui text-[13.5px] text-ink shadow-float backdrop:bg-ink/40"
    >
      {abierto && (
        <div className="p-5">
          <h2 id={tid} className="font-ui text-[16px] font-semibold tracking-normal">
            {titulo}
          </h2>
          {descripcion && (
            <div id={did} className="mt-1 text-mut">
              {descripcion}
            </div>
          )}
          <div className="mt-4">{children}</div>
        </div>
      )}
    </dialog>
  )
}

/** Fila de botones al pie de un diálogo o formulario. */
export function PieAcciones({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex flex-wrap justify-end gap-2">{children}</div>
}

/** Fila horizontal con scroll y degradado al borde derecho. */
export function FilaConScroll({
  children,
  'aria-label': ariaLabel,
  role,
}: {
  children: ReactNode
  'aria-label'?: string
  role?: string
}) {
  return (
    <div className="relative -mx-4 min-w-0">
      <div
        role={role}
        aria-label={ariaLabel}
        className="flex gap-1.5 overflow-x-auto px-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent"
      />
    </div>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <p role="status" className="p-6 text-mut">
      {texto}
    </p>
  )
}
