'use client'

import { useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { useAvisos } from '@/features/panel-shell/hooks/use-avisos'
import { BotonPanel, Dialogo, PieAcciones, Seccion } from '@/features/panel-shell/components/ui'

/** Solo admin: vacía clientes, solicitudes y postulaciones del navegador. */
export function BorrarDatosPrueba() {
  const [abierto, setAbierto] = useState(false)
  const avisar = useAvisos()

  return (
    <Seccion id="datos-prueba" titulo="Datos de prueba">
      <p className="mb-3 text-mut">
        Borra cuentas, solicitudes y postulaciones que creaste en este navegador. El catálogo y el equipo
        siguen igual.
      </p>
      <BotonPanel variante="peligro" onClick={() => setAbierto(true)}>
        Borrar datos de prueba
      </BotonPanel>
      <Dialogo
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="¿Borrar los datos de prueba?"
        descripcion="No se puede deshacer. Los proveedores aprobados del catálogo se quedan."
      >
        <PieAcciones>
          <BotonPanel onClick={() => setAbierto(false)}>Cancelar</BotonPanel>
          <BotonPanel
            variante="peligro"
            onClick={() => {
              repositorio().reiniciar()
              setAbierto(false)
              avisar('ok', 'Listo. Volviste a empezar con datos vacíos.')
            }}
          >
            Borrar
          </BotonPanel>
        </PieAcciones>
      </Dialogo>
    </Seccion>
  )
}