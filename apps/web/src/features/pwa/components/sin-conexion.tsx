import { claseBoton } from '@/shared/ui/boton'
import { Logo } from '@/shared/ui/logo'
import { SIN_CONEXION } from '../content/textos'

/**
 * Lo que se ve cuando no hay señal. La guarda el service worker y funciona sin JavaScript:
 * «Intentar otra vez» es un enlace normal que vuelve a pedir la pantalla.
 */
export function SinConexion() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4 font-ui">
      <div className="w-full max-w-sm text-center">
        <span className="inline-flex text-[28px]">
          <Logo />
        </span>
        <h1 className="mt-8 font-head text-[28px] font-bold text-ink">{SIN_CONEXION.titulo}</h1>
        <p className="mt-3 text-[17px] text-mut">{SIN_CONEXION.texto}</p>
        <a href="/abrir" className={claseBoton('principal', 'mt-8 w-full')}>
          {SIN_CONEXION.reintentar}
        </a>
      </div>
    </main>
  )
}
