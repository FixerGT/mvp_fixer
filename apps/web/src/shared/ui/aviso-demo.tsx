/** Etiqueta siempre visible en la demo: nada de lo que se ve es real. */
export function AvisoDemo({ className }: { className?: string }) {
  return (
    <p
      role="note"
      className={`font-ui inline-flex items-center gap-2 rounded-full bg-sol-l px-3 py-1 text-[13px] font-semibold text-sol-d ${className ?? ''}`}
    >
      <span aria-hidden className="h-2 w-2 rounded-full bg-sol" />
      Datos de ejemplo
    </p>
  )
}
