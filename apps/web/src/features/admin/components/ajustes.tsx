'use client'

import { FIXO_CONFIG } from '@fixer/domain'
import { Seccion } from '@/features/panel-shell/components/ui'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { decisionesPendientes } from '../model/decisiones'
import { PagoPersonal } from '@/features/gestion-bc/components/pago-personal'
import { BorrarDatosPrueba } from './borrar-datos-prueba'
import { Servicios } from './servicios'
import { Usuarios } from './usuarios'

/** Ajustes: solo para administradores. */
export function Ajustes() {
  const { esAdmin } = usePanel()

  if (!esAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 text-center">
        <h1 className="font-ui text-[20px] font-semibold tracking-normal">Solo administradores</h1>
        <p className="mt-1 text-mut">
          Los ajustes de usuarios y del catálogo los maneja un admin. Pídele el cambio que
          necesites.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-4 px-4 py-5 lg:px-6">
      <div>
        <h1 className="font-ui text-[20px] font-semibold tracking-normal">Ajustes</h1>
        <p className="mt-0.5 text-mut">Cada cambio queda en la bitácora a tu nombre.</p>
        <p className="mt-2 max-w-2xl text-[15px] text-ink">
          Cada solicitud se atiende de una de dos maneras: Fixer elige a la persona, o las personas cercanas ofrecen y
          quien pidió escoge. No hay un interruptor que cambie las dos a la vez.
        </p>
      </div>
      <Usuarios />
      <Servicios />
      <PagoPersonal />
      <BorrarDatosPrueba />
      <Seccion id="decisiones" titulo="Decisiones pendientes de FIXO">
        <p className="mb-3 text-mut">
          Valores que usa la demo mientras FIXO confirma. Se cambian en un solo lugar, sin tocar las
          pantallas.
        </p>
        <dl className="divide-y divide-line">
          {decisionesPendientes(FIXO_CONFIG).map((d) => (
            <div key={d.tema} className="grid gap-x-4 gap-y-0.5 py-2 sm:grid-cols-[200px_1fr]">
              <dt className="font-semibold">{d.tema}</dt>
              <dd>
                {d.valor}
                <span className="block text-[12.5px] text-mut">{d.nota}</span>
              </dd>
            </div>
          ))}
        </dl>
      </Seccion>
    </div>
  )
}
