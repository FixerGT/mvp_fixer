'use client'

import {
  SERVICIOS_INICIALES,
  hoyEnGuatemala,
  nombreDePila,
  type Actor,
  type Proveedor,
  type ServicioParaPersonal,
} from '@fixer/domain'
import { useMemo, useState } from 'react'
import { useConsulta } from '@/shared/lib/repositorio'
import { TEXTOS_PERSONAL as T } from '../content/textos'
import { agruparServicios, servicioPrincipal } from '../model/servicios'
import { ConfirmarLlegada, LlegadaRegistrada } from './confirmar-llegada'
import { AvisoQuienEres, LlamarFixer, useFocoAlMontar } from './piezas'
import { TarjetaServicio } from './tarjeta-servicio'

type Pantalla =
  | { tipo: 'lista' }
  | { tipo: 'llegada'; servicio: ServicioParaPersonal }
  | { tipo: 'listo'; registradaEn: string }

/** Servicios de la persona: hoy y próximos. "Llegué" y "Terminé" desde aquí. */
export function MisServicios({
  proveedor,
  alCambiar,
}: {
  proveedor: Proveedor
  alCambiar: () => void
}) {
  const [pantalla, setPantalla] = useState<Pantalla>({ tipo: 'lista' })
  // Al volver de otra pantalla, el foco va al título. Al abrir la página, no (p. ej. dentro de /demo).
  const [volvio, setVolvio] = useState(false)
  const volver = () => {
    setVolvio(true)
    setPantalla({ tipo: 'lista' })
  }
  const actor = useMemo<Actor>(
    () => ({ tipo: 'personal', id: proveedor.id, nombre: proveedor.nombre }),
    [proveedor.id, proveedor.nombre],
  )

  if (pantalla.tipo === 'llegada')
    return (
      <ConfirmarLlegada
        servicio={pantalla.servicio}
        actor={actor}
        alVolver={volver}
        alRegistrar={(registradaEn) => setPantalla({ tipo: 'listo', registradaEn })}
      />
    )
  if (pantalla.tipo === 'listo')
    return <LlegadaRegistrada registradaEn={pantalla.registradaEn} alVolver={volver} />
  return (
    <ListaServicios
      proveedor={proveedor}
      actor={actor}
      enfocar={volvio}
      alCambiar={alCambiar}
      alLlegar={(servicio) => setPantalla({ tipo: 'llegada', servicio })}
    />
  )
}

function ListaServicios({
  proveedor,
  actor,
  enfocar,
  alCambiar,
  alLlegar,
}: {
  proveedor: Proveedor
  actor: Actor
  enfocar: boolean
  alCambiar: () => void
  alLlegar: (s: ServicioParaPersonal) => void
}) {
  const servicios = useConsulta(`personal:${proveedor.id}`, (r) =>
    r.serviciosDePersonal(proveedor.id),
  )
  const catalogo = useConsulta('servicios', (r) => r.listarServicios()) ?? SERVICIOS_INICIALES
  const titulo = useFocoAlMontar<HTMLHeadingElement>(enfocar)
  const hoy = hoyEnGuatemala()
  const grupos = servicios ? agruparServicios(servicios, hoy) : null
  const principal = grupos ? servicioPrincipal(grupos.hoy, hoy) : null
  const nombreServicio = (id: string) => catalogo.find((c) => c.id === id)?.nombre ?? id

  const tarjetas = (lista: ServicioParaPersonal[]) => (
    <ul className="mt-3 space-y-4">
      {lista.map((s) => (
        <li key={s.id}>
          <TarjetaServicio
            s={s}
            nombreServicio={nombreServicio(s.servicioId)}
            hoy={hoy}
            principal={s.id === principal}
            actor={actor}
            alLlegar={() => alLlegar(s)}
          />
        </li>
      ))}
    </ul>
  )

  return (
    <div className="mx-auto max-w-xl px-4 pt-6 pb-12">
      <h1 ref={titulo} tabIndex={-1} className="text-[32px] outline-none">
        {T.saludo(nombreDePila(proveedor.nombre))}
      </h1>

      {!grupos ? (
        <p role="status" className="mt-6 text-[18px] text-mut">
          Cargando tus servicios…
        </p>
      ) : (
        <>
          <section aria-labelledby="titulo-hoy" className="mt-6">
            <h2 id="titulo-hoy" className="text-[26px]">
              {T.hoy}
            </h2>
            {grupos.hoy.length === 0 ? (
              <p className="mt-2 text-[18px] text-mut">{T.sinHoy}</p>
            ) : (
              tarjetas(grupos.hoy)
            )}
          </section>
          <section aria-labelledby="titulo-proximos" className="mt-8">
            <h2 id="titulo-proximos" className="text-[26px]">
              {T.proximos}
            </h2>
            {grupos.proximos.length === 0 ? (
              <p className="mt-2 text-[18px] text-mut">{T.sinProximos}</p>
            ) : (
              tarjetas(grupos.proximos)
            )}
          </section>
        </>
      )}

      <div className="mt-10 space-y-4 border-t border-line pt-6">
        <LlamarFixer />
        <AvisoQuienEres />
        <button
          type="button"
          onClick={alCambiar}
          className="min-h-11 rounded-control px-1 text-[16px] font-semibold text-anil underline underline-offset-4"
        >
          {T.cambiarPersona}
        </button>
      </div>
    </div>
  )
}
