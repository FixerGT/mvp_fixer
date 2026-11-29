'use client'

import { useParams, useSearchParams } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { Vacio } from '@/shared/ui/vacio'
import { FILTROS, type Filtro } from '../model/bandeja'
import { ListaBandeja } from './lista-bandeja'

/**
 * Como una bandeja de correo: en escritorio, lista a la izquierda y detalle a la derecha.
 * En móvil se apila: la lista, y al abrir una solicitud (marcada con data-detalle), solo el detalle.
 * El detalle se renderiza fuera del <Suspense> de la lista para no bloquear la navegación.
 */
export function VistaBandeja({ children }: { children: ReactNode }) {
  return (
    <div className="group/bandeja flex h-full min-h-0 flex-col overflow-hidden">
      <div className="h-1 shrink-0 bg-anil" aria-hidden />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
        <div className="flex min-h-0 min-w-0 flex-col lg:h-full lg:overflow-hidden lg:border-r lg:border-line max-lg:group-has-[[data-detalle]]/bandeja:hidden">
          <Suspense fallback={<p className="p-4 text-mut">Cargando bandeja…</p>}>
            <ListaConSeleccion />
          </Suspense>
        </div>
        <div
          className="min-h-0 min-w-0 lg:h-full lg:overflow-y-auto"
          data-tour="detalle-solicitud"
        >
          {children}
        </div>
      </div>
    </div>
  )
}

function ListaConSeleccion() {
  const { id } = useParams<{ id?: string }>()
  const estado = useSearchParams().get('estado')
  const filtroUrl = FILTROS.find((f): f is Filtro => f === estado)
  return <ListaBandeja seleccionada={id} esTitulo={!id} filtroUrl={filtroUrl} />
}

export function SinSeleccion() {
  return (
    <div className="grid h-full place-items-center max-lg:hidden">
      <Vacio
        titulo="Elige una solicitud"
        texto="Su detalle, historial y siguiente paso aparecen aquí."
      />
    </div>
  )
}
