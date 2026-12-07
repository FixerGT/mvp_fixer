'use client'

import type { Actor } from '@fixer/domain'
import { MenuCuenta } from '@/features/cuenta/components/menu-cuenta'
import { RUTAS } from '@/shared/lib/rutas'
import { ETIQUETA_ROL } from '../model/actor'

/** Menú de quien entró al panel: sus datos y, al final, cerrar sesión. */
export function MenuUsuario({ actor }: { actor: Actor }) {
  return (
    <MenuCuenta
      nombre={actor.nombre}
      detalle={ETIQUETA_ROL[actor.tipo] ?? actor.tipo}
      destinoSalida={RUTAS.entrarEquipo}
      enlaces={[{ href: RUTAS.cuentaPanel, texto: 'Mis datos' }]}
      marca="menu-usuario"
    />
  )
}