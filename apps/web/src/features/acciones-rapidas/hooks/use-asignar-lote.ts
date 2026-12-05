'use client'

import type { Solicitud } from '@fixer/domain'
import { useCallback, useContext, useState } from 'react'
import { useAvisos } from '@/features/panel-shell/hooks/use-avisos'
import { PanelContexto } from '@/features/panel-shell/hooks/use-panel'
import { mensajeError } from '@/features/panel-shell/model/errores'
import { repositorio } from '@/shared/lib/repositorio'
import { resumenLote, type ResultadoLote } from '../model/lote'

/**
 * Asigna varias solicitudes, cada una a su persona sugerida (la primera apta del puntaje).
 * Una por una y con la acción `asignar` del dominio: si una regla no lo permite, esa queda
 * sin asignar con su motivo y las demás siguen.
 *
 * La bandeja se pinta también en el servidor, fuera de <ConPanel>: por eso el contexto se lee
 * sin exigirlo y la acción solo corre cuando ya se sabe quién usa el panel.
 */
export function useAsignarLote() {
  const panel = useContext(PanelContexto)
  const avisar = useAvisos()
  const [ocupado, setOcupado] = useState(false)

  const asignar = useCallback(
    async (solicitudes: readonly Pick<Solicitud, 'id' | 'codigo'>[]): Promise<ResultadoLote[]> => {
      if (!panel) return []
      const { actor } = panel
      setOcupado(true)
      const repo = repositorio()
      const resultados: ResultadoLote[] = []
      for (const s of solicitudes) {
        const sug = await repo.sugerenciasAsignacion(s.id, actor)
        const sugerida = sug.ok ? sug.valor.find((x) => x.apta) : undefined
        if (!sugerida) {
          resultados.push({
            codigo: s.codigo,
            ok: false,
            detalle: sug.ok ? 'nadie disponible' : mensajeError(sug.error),
          })
          continue
        }
        const r = await repo.ejecutar(s.id, { tipo: 'asignar', proveedorId: sugerida.proveedorId }, actor)
        resultados.push(
          r.ok
            ? { codigo: s.codigo, ok: true, detalle: sugerida.nombre }
            : { codigo: s.codigo, ok: false, detalle: mensajeError(r.error) },
        )
      }
      setOcupado(false)
      const resumen = resumenLote('asignar', resultados)
      avisar(resumen.tipo, resumen.texto)
      return resultados
    },
    [panel, avisar],
  )

  return { asignar, ocupado }
}
