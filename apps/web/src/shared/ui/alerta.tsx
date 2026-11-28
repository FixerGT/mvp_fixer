/** Aviso de error accesible: los lectores de pantalla lo anuncian al aparecer. */
export function Alerta({ mensaje, className }: { mensaje: string | null; className?: string }) {
  return (
    <div role="alert" className={className}>
      {mensaje && (
        <p className="font-ui flex items-start gap-2 rounded-control border border-coral-d/30 bg-coral-l px-4 py-3 text-[15px] font-medium text-coral-d">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="mt-0.5 h-5 w-5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5M12 16.5v.01" />
          </svg>
          <span>{mensaje}</span>
        </p>
      )}
    </div>
  )
}
