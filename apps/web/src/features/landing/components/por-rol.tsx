'use client'

import { Fragment, type ReactNode } from 'react'
import type { Rol } from '../content/textos'
import { useLanding } from '../model/rol'

const ROLES: Rol[] = ['cliente', 'oficio']

/** Marca que lleva cada variante mientras se hidrata; el CSS de `landing.css` deja ver solo una. */
export type MarcaRol = { 'data-solo-rol'?: Rol }

/**
 * Pinta el contenido del rol elegido. Antes de hidratar el servidor no sabe qué rol eligió la
 * persona: pinta las dos variantes marcadas y el script en línea decide cuál se ve. Después solo
 * queda la del rol elegido, sin volver a montar lo que ya se veía.
 */
export function PorRol({ children }: { children: (rol: Rol, marca: MarcaRol) => ReactNode }) {
  const { rol } = useLanding()
  return (
    <>
      {ROLES.map((r) =>
        rol === null || rol === r ? (
          <Fragment key={r}>{children(r, rol === null ? { 'data-solo-rol': r } : {})}</Fragment>
        ) : null,
      )}
    </>
  )
}
