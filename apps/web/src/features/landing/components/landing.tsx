import '../landing.css'
import { ProveedorLanding } from '../model/dialogo'
import { AsiFunciona } from './asi-funciona'
import { BarraMovil } from './barra-movil'
import { Confianza } from './confianza'
import { CtaFinal } from './cta-final'
import { Equipo } from './equipo'
import { Hero } from './hero'
import { Historia } from './historia'
import { LoaderMarca } from './loader-marca'
import { Nav } from './nav'
import { Oficios } from './oficios'
import { Pie } from './pie'
import { Preguntas } from './preguntas'
import { QueEsFixer } from './que-es-fixer'
import { DialogoIngresar } from './dialogo-ingresar'

/** Landing de Fixer. Las secciones animadas son componentes cliente; el resto, de servidor. */
export function Landing() {
  return (
    <ProveedorLanding>
      <LoaderMarca />
      <div className="landing font-body">
        <a
          href="#contenido"
          className="sr-only z-50 rounded-full bg-ink px-5 py-3 font-bold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Saltar al contenido
        </a>
        <Nav />
        <main id="contenido">
          <Hero />
          <Historia />
          <AsiFunciona />
          <Equipo />
          <Confianza />
          <Oficios />
          <QueEsFixer />
          <Preguntas />
          <CtaFinal />
        </main>
        <Pie />
        <BarraMovil />
        <DialogoIngresar />
      </div>
    </ProveedorLanding>
  )
}
