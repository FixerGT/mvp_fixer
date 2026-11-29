'use client'

import { useParams } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { ListaBandeja } from './lista-bandeja'

/**
 * Como una bandeja de correo: en escritorio, lista a la izquierda y detalle a la derecha.
 * En móvil se apila: la lista, y al abrir una solicitud (marcada con data-detalle), solo el detalle.
 * El detalle se renderiza fuera del <Suspense> de la lista para no bloquear la navegación.
 */
export function VistaBandeja({ children }: { children: ReactNode }) {
  return (
    <div className="group/bandeja lg:grid lg:h-full lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
      <div className="lg:h-full lg:overflow-hidden lg:border-r lg:border-line max-lg:group-has-[[data-detalle]]/bandeja:hidden">
        <Suspense fallback={<p className="p-4 text-mut">Cargando bandeja…</p>}>
          <ListaConSeleccion />
        </Suspense>
      </div>
      <div className="min-w-0 lg:h-full lg:overflow-y-auto">{children}</div>
    </div>
  )
}

function ListaConSeleccion() {
  const { id } = useParams<{ id?: string }>()
  return <ListaBandeja seleccionada={id} esTitulo={!id} />
}

export function SinSeleccion() {
  return (
    <div className="grid h-full place-items-center p-8 text-center text-mut max-lg:hidden">
      <div>
        <p className="text-[15px] font-semibold text-ink">Elige una solicitud</p>
        <p className="mt-1">Su detalle, historial y siguiente paso aparecen aquí.</p>
      </div>
    </div>
  )
}
