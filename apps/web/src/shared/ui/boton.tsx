import type { ButtonHTMLAttributes, Ref } from 'react'

type Variante = 'principal' | 'secundario' | 'sol' | 'fantasma' | 'peligro'

const base =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 font-bold whitespace-nowrap ' +
  'transition-[transform,box-shadow,background-color] duration-150 disabled:cursor-not-allowed disabled:opacity-50'

/** "El clic": el botón principal se hunde al presionarlo. */
const variantes: Record<Variante, string> = {
  principal:
    'bg-anil text-white shadow-[0_4px_0_var(--anil-d)] hover:-translate-y-px active:translate-y-[3px] active:shadow-[0_1px_0_var(--anil-d)]',
  sol: 'bg-sol text-ink shadow-[0_4px_0_var(--sol-d)] hover:-translate-y-px active:translate-y-[3px] active:shadow-[0_1px_0_var(--sol-d)]',
  secundario: 'border-2 border-anil text-anil bg-transparent hover:bg-anil-l',
  fantasma: 'text-anil hover:bg-anil-l',
  peligro: 'border-2 border-coral-d text-coral-d bg-transparent hover:bg-coral-l',
}

export interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
  ref?: Ref<HTMLButtonElement>
}

export function Boton({
  variante = 'principal',
  className,
  type = 'button',
  ref,
  ...props
}: BotonProps) {
  return (
    <button ref={ref} type={type} className={`${base} ${variantes[variante]} ${className ?? ''}`} {...props} />
  )
}

/** Clases para usar el mismo estilo en un <a> o <Link>. */
export function claseBoton(variante: Variante = 'principal', extra = '') {
  return `${base} ${variantes[variante]} ${extra}`
}
