import type { Direccion } from '@fixer/domain'
import { textoInmueble, textoLugar, textoVerificacion } from '../model/direccion'

/** Alias, dirección, casa y si está verificada. Para listas y para elegir al pedir. */
export function ResumenDireccion({ direccion: d }: { direccion: Direccion }) {
  return (
    <div className="min-w-0">
      <p className="text-[17px] font-bold text-ink">{d.alias}</p>
      <p className="mt-0.5 text-[15px] text-ink">{d.direccion}</p>
      <p className="text-sm text-mut">
        {textoLugar(d)}
        {d.referencias && ` · ${d.referencias}`}
      </p>
      <p className="mt-1 text-sm text-mut">{textoInmueble(d.inmueble)}</p>
      <EstadoVerificacion direccion={d} className="mt-3" />
    </div>
  )
}

export function EstadoVerificacion({
  direccion: d,
  className,
}: {
  direccion: Direccion
  className?: string
}) {
  const verificada = Boolean(d.verificacion)
  return (
    <p
      className={`flex items-start gap-1.5 rounded-control px-2.5 py-1.5 text-sm font-medium ${verificada ? 'bg-ok-l text-ok' : 'bg-sol-l text-sol-d'} ${className ?? ''}`}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="mt-0.5 h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {verificada ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        ) : (
          <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </>
        )}
      </svg>
      <span>{textoVerificacion(d.verificacion)}</span>
    </p>
  )
}
