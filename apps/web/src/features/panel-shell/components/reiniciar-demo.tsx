'use client'

import { useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { useAvisos } from '../hooks/use-avisos'
import { IconoReiniciar } from './iconos'
import { BotonPanel, Dialogo, PieAcciones } from './ui'

/** Vuelve a los datos de ejemplo. Pide confirmación porque borra lo que se hizo. */
export function ReiniciarDemo({ compacto = false }: { compacto?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const avisar = useAvisos()

  return (
    <>
      <BotonPanel
        variante="fantasma"
        onClick={() => setAbierto(true)}
        aria-label={compacto ? 'Reiniciar demo' : undefined}
        title={compacto ? 'Reiniciar demo' : undefined}
        forma={compacto ? 'icono' : 'bloque'}
      >
        <IconoReiniciar />
        {!compacto && 'Reiniciar demo'}
      </BotonPanel>
      <Dialogo
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="¿Reiniciar la demo?"
        descripcion="Se borran los cambios que hiciste y vuelven las solicitudes de ejemplo."
      >
        <PieAcciones>
          <BotonPanel onClick={() => setAbierto(false)}>Cancelar</BotonPanel>
          <BotonPanel
            variante="peligro"
            onClick={() => {
              repositorio().reiniciar()
              setAbierto(false)
              avisar('ok', 'Listo: la demo volvió a los datos de ejemplo.')
            }}
          >
            Reiniciar
          </BotonPanel>
        </PieAcciones>
      </Dialogo>
    </>
  )
}
