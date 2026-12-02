import { textoReputacion, type PerfilPersonal } from '@fixer/domain'

/**
 * Foto, nombre de pila y calificación de alguien del personal. Lo usan el seguimiento del
 * cliente, las ofertas y el panel: nunca muestra apellido ni teléfono.
 */
export function PerfilPersona({
  perfil,
  tamano = 'normal',
  distintivo,
}: {
  perfil: PerfilPersonal
  tamano?: 'normal' | 'compacto'
  /** Texto corto junto al nombre, p. ej. «Tu favorita». */
  distintivo?: string
}) {
  const foto = tamano === 'compacto' ? 'h-10 w-10 text-base' : 'h-14 w-14 text-lg'
  const r = perfil.reputacion
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden
        className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-sol-l font-bold text-sol-d ${foto}`}
      >
        {perfil.foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={perfil.foto} alt="" className="h-full w-full object-cover" />
        ) : (
          perfil.nombrePila.charAt(0)
        )}
      </span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className={`font-semibold text-ink ${tamano === 'compacto' ? 'text-[15px]' : 'text-[17px]'}`}>
            {perfil.nombrePila}
          </span>
          {distintivo && (
            <span className="rounded-full bg-coral-l px-2 py-0.5 text-[12px] font-semibold text-coral-d">
              {distintivo}
            </span>
          )}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-mut">
          <span>
            {r.promedio != null && (
              <span aria-hidden className="mr-0.5 text-sol-d">
                ★
              </span>
            )}
            <span className="sr-only">Calificación: </span>
            {textoReputacion(r)}
          </span>
          {perfil.identidadVerificada && <span className="font-medium text-ok">Identidad verificada</span>}
        </p>
      </div>
    </div>
  )
}
