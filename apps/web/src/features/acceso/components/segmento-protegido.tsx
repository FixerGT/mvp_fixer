'use client'

import type { ReactNode } from 'react'

/**
 * Pieza común de las pantallas que exigen sesión.
 *
 * La sesión vive en el navegador, así que en el servidor nunca hay sesión. Si en ese momento no
 * se renderizara la página, Next la daría por «descartada» y no podría revisar que la
 * navegación sea instantánea (aviso `instant-unrendered-segment`). Por eso, antes de hidratar,
 * la página se renderiza oculta (sus componentes muestran su propio estado de carga) junto al
 * aviso de carga. Ya en el navegador:
 * - con sesión válida, se muestra la misma página, sin volver a montarla;
 * - sin sesión, la página se quita y queda `aviso` (carga o redirección).
 */
export function SegmentoProtegido({
  enCliente,
  listo,
  aviso,
  children,
}: {
  /** `useEnCliente()`: false en el servidor y al hidratar. */
  enCliente: boolean
  /** Hay sesión válida y la página se puede mostrar. */
  listo: boolean
  /** Lo que se ve mientras no está lista: carga, redirección u otra sesión. */
  aviso: ReactNode
  children: ReactNode
}) {
  const mostrar = enCliente && listo
  return (
    <>
      {!mostrar && aviso}
      {(mostrar || !enCliente) && (
        <div className={mostrar ? 'contents' : 'hidden'} aria-hidden={mostrar ? undefined : true}>
          {children}
        </div>
      )}
    </>
  )
}
