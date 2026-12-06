'use client'

import { ETIQUETA_FRECUENCIA, FIXO_CONFIG, type Frecuencia } from '@fixer/domain'
import { DETALLES_TEXTO } from '../content/textos'
import { idCampo, type Borrador, type Errores } from '../model/borrador'
import { Campo, Segmento, claseEntrada } from './controles'

/** Paso 3 del cliente: si la limpieza se repite y las notas para quien llega. */
export function DetallesVisita({
  borrador,
  errores,
  actualizar,
}: {
  borrador: Borrador
  errores: Errores
  actualizar: (cambio: (b: Borrador) => Borrador) => void
}) {
  const opciones = [
    { valor: '' as const, etiqueta: DETALLES_TEXTO.soloUnaVez },
    ...FIXO_CONFIG.recurrencia.frecuencias.map((f) => ({ valor: f, etiqueta: ETIQUETA_FRECUENCIA[f] })),
  ]
  return (
    <div className="mt-8 grid gap-6">
      {FIXO_CONFIG.recurrencia.frecuencias.length > 0 && (
        <div>
          <Segmento<Frecuencia | ''>
            id={idCampo('frecuencia')}
            leyenda={DETALLES_TEXTO.repetir}
            nombre="frecuencia"
            opciones={opciones}
            valor={borrador.frecuencia}
            onCambiar={(v) => actualizar((b) => ({ ...b, frecuencia: v }))}
          />
          {borrador.frecuencia && (
            <p className="mt-2 text-sm text-mut">
              {borrador.frecuencia === 'diaria' ? DETALLES_TEXTO.repetirDiaria : DETALLES_TEXTO.repetirAyuda}
            </p>
          )}
        </div>
      )}
      <Campo
        id={idCampo('notas')}
        etiqueta={DETALLES_TEXTO.notas}
        ayuda={DETALLES_TEXTO.notasAyuda}
        error={errores.notas}
        opcional
      >
        {(p) => (
          <textarea
            {...p}
            rows={3}
            maxLength={300}
            value={borrador.notas}
            onChange={(e) => actualizar((b) => ({ ...b, notas: e.target.value }))}
            className={claseEntrada}
          />
        )}
      </Campo>
    </div>
  )
}
