'use client'

import { avisoParaReenviar, puedeReenviarAviso, type Solicitud } from '@fixer/domain'
import Link from 'next/link'
import { useState } from 'react'
import { ACCIONES } from '@/features/operacion/content/textos'
import { BotonPanel, claseBotonPanel } from '@/features/panel-shell/components/ui'
import { useAvisos } from '@/features/panel-shell/hooks/use-avisos'
import { usePanel } from '@/features/panel-shell/hooks/use-panel'
import { mensajeError } from '@/features/panel-shell/model/errores'
import { repositorio } from '@/shared/lib/repositorio'
import { clicAtajo, useAtajos } from '../hooks/use-atajos'
import { ATAJOS_DETALLE } from '../model/atajos'
import { AyudaAtajos, BotonAtajos } from './ayuda-atajos'

/**
 * Acciones rápidas del detalle: reenviar el aviso al cliente, abrir su ficha y los atajos de
 * teclado. Cada atajo activa el botón visible que lo anuncia (`aria-keyshortcuts`), así sigue
 * las mismas reglas del dominio que el clic.
 */
export function AccionesDetalle({ s }: { s: Solicitud }) {
  const { actor } = usePanel()
  const avisar = useAvisos()
  const [ayuda, setAyuda] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const reenviable = puedeReenviarAviso(actor) && avisoParaReenviar(s, null) !== null

  useAtajos({
    a: () => clicAtajo('A'),
    p: () => clicAtajo('P'),
    r: () => clicAtajo('R'),
    l: () => clicAtajo('L'),
    f: () => clicAtajo('F'),
    '?': () => setAyuda(true),
  })

  async function reenviar() {
    setOcupado(true)
    const r = await repositorio().reenviarAviso(s.id, actor)
    setOcupado(false)
    if (r.ok) avisar('ok', ACCIONES.reenviado)
    else avisar('error', mensajeError(r.error))
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={ACCIONES.titulo}>
      {s.clienteId && (
        <Link href={`/panel/clientes/${s.clienteId}`} className={claseBotonPanel('fantasma')} aria-keyshortcuts="F">
          {ACCIONES.ficha}
        </Link>
      )}
      {reenviable && (
        <BotonPanel variante="fantasma" onClick={() => void reenviar()} disabled={ocupado} aria-keyshortcuts="R">
          {ACCIONES.reenviar}
        </BotonPanel>
      )}
      <BotonAtajos onClick={() => setAyuda(true)} />
      <AyudaAtajos atajos={ATAJOS_DETALLE} abierto={ayuda} alCerrar={() => setAyuda(false)} />
    </div>
  )
}
