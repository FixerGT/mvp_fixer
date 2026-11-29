import type { CSSProperties } from 'react'
import { OFICIOS } from '@fixer/domain'
import { DESCRIPCION_OFICIO, ENLACES, OFICIOS_TEXTO, BOTONES } from '../content/textos'
import { IconoOficio } from './ilustraciones/iconos-oficio'
import { Inclinacion3D } from './inclinacion-3d'

/** Fichas de oficios: Limpieza disponible; el resto, pronto. */
export function Oficios() {
  const [principal, ...proximos] = OFICIOS
  return (
    <section id="oficios" aria-labelledby="oficios-titulo" className="bg-soft py-24 md:py-36">
      <div className="mx-auto max-w-[1200px] px-4 md:px-8">
        <h2 id="oficios-titulo" className="max-w-[16ch] text-[clamp(2.25rem,6vw,4.5rem)] text-ink">
          {OFICIOS_TEXTO.titulo}
        </h2>
        <p className="mt-5 text-lg text-mut md:text-xl">{OFICIOS_TEXTO.texto}</p>

        <Inclinacion3D className="mt-14 md:mt-20">
          <ul className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4 lg:grid-rows-2">
            <li className="col-span-2 lg:row-span-2">
              <article
                data-ficha
                className="oficio-ficha relative flex h-full min-h-[300px] flex-col justify-between overflow-hidden rounded-[28px] bg-anil p-7 text-white shadow-[0_30px_60px_-30px_rgb(23_21_94/0.6)] md:min-h-[420px] md:p-10"
              >
                <span
                  className="oficio-capa inline-flex items-center gap-2 self-start rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-anil"
                  style={{ '--z': '50px' } as CSSProperties}
                >
                  <span aria-hidden className="h-2 w-2 rounded-full bg-ok" />
                  {OFICIOS_TEXTO.estado.disponible}
                </span>
                <IconoOficio
                  oficio="limpieza"
                  className="oficio-capa absolute top-6 right-6 h-28 w-28 text-sol md:h-44 md:w-44"
                />
                <div className="oficio-capa" style={{ '--z': '30px' } as CSSProperties}>
                  <h3 className="text-[clamp(2.5rem,6vw,4rem)]">{principal.nombre}</h3>
                  <p className="mt-2 max-w-[24ch] text-lg text-white/85">{DESCRIPCION_OFICIO[principal.id]}</p>
                </div>
              </article>
            </li>
            {proximos.map((o) => (
              <li key={o.id}>
                <article
                  data-ficha
                  className="oficio-ficha flex h-full min-h-[200px] flex-col justify-between gap-6 rounded-[24px] border-2 border-line bg-white p-5 md:p-7"
                >
                  <div className="flex items-start justify-between gap-2">
                    <IconoOficio oficio={o.id} className="oficio-capa h-12 w-12 text-anil md:h-14 md:w-14" />
                    <span
                      className="oficio-capa rounded-full bg-sol-l px-3 py-1 text-sm font-bold text-sol-d"
                      style={{ '--z': '40px' } as CSSProperties}
                    >
                      {OFICIOS_TEXTO.estado.pronto}
                    </span>
                  </div>
                  <div className="oficio-capa" style={{ '--z': '24px' } as CSSProperties}>
                    <h3 className="text-2xl text-ink md:text-[1.75rem]">{o.nombre}</h3>
                    <p className="mt-1 text-base text-mut">{DESCRIPCION_OFICIO[o.id]}</p>
                  </div>
                </article>
              </li>
            ))}
            <li>
              <article
                data-ficha
                className="oficio-ficha flex h-full min-h-[200px] flex-col justify-between gap-6 rounded-[24px] border-2 border-dashed border-anil/40 p-5 md:p-7"
              >
                <IconoOficio oficio="otro" className="oficio-capa h-12 w-12 text-anil/70 md:h-14 md:w-14" />
                <div className="oficio-capa" style={{ '--z': '24px' } as CSSProperties}>
                  <h3 className="text-2xl text-ink md:text-[1.75rem]">{OFICIOS_TEXTO.otro}</h3>
                  <a
                    href={ENLACES.oportunidades}
                    target="_blank"
                    rel="noopener"
                    className="mt-1 inline-block rounded font-bold text-anil underline decoration-anil/30 decoration-2 underline-offset-4 hover:decoration-anil"
                  >
                    {OFICIOS_TEXTO.otroEnlace}
                    <span className="sr-only"> {BOTONES.otraPestana}</span>
                  </a>
                </div>
              </article>
            </li>
          </ul>
        </Inclinacion3D>
      </div>
    </section>
  )
}
