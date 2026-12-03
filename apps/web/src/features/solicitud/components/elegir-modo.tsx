'use client'

import { ETIQUETA_MODO, FIXO_CONFIG, formatoQ, type ModoPedido, type PerfilPersonal } from '@fixer/domain'
import { PerfilPersona } from '@/shared/ui/perfil-persona'
import { DETALLES_TEXTO, MODOS_TEXTO } from '../content/textos'
import { idCampo, type Borrador, type Errores } from '../model/borrador'
import { Campo, MensajeError, TarjetaRadio, claseEntrada } from './controles'

/**
 * Paso 4 del cliente: cómo se elige a la persona («Fixer elige» o «Con ofertas»), la favorita o
 * el precio sugerido, y si se guarda como la limpieza de siempre. Solo muestra lo que Edgar
 * habilitó en `FIXO_CONFIG.modos`.
 */
export function ElegirModo({
  borrador,
  errores,
  favoritas,
  aliasCasa,
  actualizar,
}: {
  borrador: Borrador
  errores: Errores
  /** Favoritas que pueden ir a esta casa. */
  favoritas: PerfilPersonal[]
  aliasCasa: string | null
  actualizar: (cambio: (b: Borrador) => Borrador) => void
}) {
  const { disponibles, predeterminado, ofertas, rapido } = FIXO_CONFIG.modos
  const modo: ModoPedido = borrador.modo || predeterminado
  const idModo = idCampo('modo')

  return (
    <div className="mb-6 grid gap-6">
      {disponibles.length > 1 && (
        <fieldset>
          <legend className="mb-3 text-[15px] font-semibold text-ink">{MODOS_TEXTO.leyenda}</legend>
          <MensajeError id={idModo} error={errores.modo} />
          <div className="grid gap-3 sm:grid-cols-2">
            {disponibles.map((m, i) => (
              <TarjetaRadio
                key={m}
                id={i === 0 ? idModo : undefined}
                nombre="modo"
                valor={m}
                marcada={modo === m}
                onElegir={() => actualizar((b) => ({ ...b, modo: m }))}
                errorId={`${idModo}-error`}
              >
                <span className="block font-bold">{ETIQUETA_MODO[m]}</span>
                <span className="text-[14px] text-mut">{MODOS_TEXTO[m]}</span>
              </TarjetaRadio>
            ))}
          </div>
        </fieldset>
      )}

      {modo === 'rapido' && rapido.permitirFavorita && favoritas.length > 0 && (
        <fieldset>
          <legend className="mb-1 text-[15px] font-semibold text-ink">{MODOS_TEXTO.favorita}</legend>
          <p className="mb-3 text-sm text-mut">{MODOS_TEXTO.favoritaAyuda}</p>
          <div className="grid gap-2">
            <TarjetaRadio
              nombre="favorita"
              valor=""
              marcada={!borrador.personaPreferidaId}
              onElegir={() => actualizar((b) => ({ ...b, personaPreferidaId: '' }))}
              errorId="favorita-error"
            >
              <span className="font-semibold">{MODOS_TEXTO.cualquiera}</span>
            </TarjetaRadio>
            {favoritas.map((f) => (
              <TarjetaRadio
                key={f.id}
                nombre="favorita"
                valor={f.id}
                marcada={borrador.personaPreferidaId === f.id}
                onElegir={() => actualizar((b) => ({ ...b, personaPreferidaId: f.id }))}
                errorId="favorita-error"
              >
                <PerfilPersona perfil={f} tamano="compacto" />
              </TarjetaRadio>
            ))}
          </div>
        </fieldset>
      )}

      {modo === 'ofertas' && ofertas.permitirPrecioSugerido && (
        <Campo
          id={idCampo('precioSugerido')}
          etiqueta={MODOS_TEXTO.precio}
          ayuda={MODOS_TEXTO.precioAyuda(formatoQ(ofertas.precioMinimoCentavos), formatoQ(ofertas.precioMaximoCentavos))}
          error={errores.precioSugerido}
          opcional
        >
          {(p) => (
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-semibold text-mut">
                Q
              </span>
              <input
                {...p}
                inputMode="decimal"
                autoComplete="off"
                value={borrador.precioSugerido}
                onChange={(e) => actualizar((b) => ({ ...b, precioSugerido: e.target.value }))}
                className={`${claseEntrada} pl-9`}
              />
            </div>
          )}
        </Campo>
      )}

      {aliasCasa && (
        <label className="flex min-h-12 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={borrador.guardarComoSiempre}
            onChange={(e) => actualizar((b) => ({ ...b, guardarComoSiempre: e.target.checked }))}
            className="mt-1 size-4 rounded border-line"
          />
          <span className="text-[15px]">{DETALLES_TEXTO.guardar(aliasCasa)}</span>
        </label>
      )}
    </div>
  )
}
