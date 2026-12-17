'use client'

import { FECHA_RE, TURNOS_BASE, formatoFechaServicio, type Hogar, type TurnoId } from '@fixer/domain'
import { EnlaceLegal } from '@/features/legal/components/cuadro-legal'
import { PRIVACIDAD } from '../content/textos'
import { esJornada, fechaMinima, idCampo, type Borrador, type Errores } from '../model/borrador'
import { Campo, MensajeError, TarjetaRadio, claseEntrada } from './controles'

export function PasoCuando({
  borrador,
  errores,
  hoy,
  hogar,
  actualizar,
  mostrarQuienAbre = true,
}: {
  borrador: Borrador
  errores: Errores
  hoy: string
  hogar: Hogar | null
  actualizar: (cambio: (b: Borrador) => Borrador) => void
  /** «Quién abre» le habla al cliente; el equipo lo coordina en la llamada. */
  mostrarQuienAbre?: boolean
}) {
  const idTurno = idCampo('turno')
  const minima = fechaMinima(hoy)
  const fechaValida = FECHA_RE.test(borrador.fecha) && borrador.fecha >= minima

  return (
    <div className="grid gap-8">
      <section className="grid gap-5" aria-labelledby="titulo-cuando">
        <h2 id="titulo-cuando" className="font-ui text-lg font-bold tracking-tight">
          Fecha y turno
        </h2>
        <Campo id={idCampo('fecha')} etiqueta="Fecha preferida" ayuda="Desde mañana." error={errores.fecha}>
          {(p) => (
            <>
              <input
                {...p}
                type="date"
                min={minima}
                value={borrador.fecha}
                onChange={(e) => actualizar((b) => ({ ...b, fecha: e.target.value }))}
                className={claseEntrada}
              />
              {fechaValida && (
                <p className="mt-2 text-sm font-medium text-anil first-letter:uppercase">
                  {formatoFechaServicio(borrador.fecha)}
                </p>
              )}
            </>
          )}
        </Campo>
        {esJornada(borrador) ? (
          <p className="rounded-card bg-soft p-4 text-[15px] text-mut">Jornada completa, de 8:00 a 17:00.</p>
        ) : (
        <fieldset>
          <legend className="mb-1.5 text-[15px] font-semibold text-ink">Turno</legend>
          <div className="grid grid-cols-2 gap-3">
            {TURNOS_BASE.map((t, i) => (
              <TarjetaRadio
                key={t.id}
                id={i === 0 ? idTurno : undefined}
                nombre="turno"
                valor={t.id}
                marcada={borrador.turno === t.id}
                onElegir={(v) => actualizar((b) => ({ ...b, turno: v as TurnoId }))}
                error={errores.turno}
                errorId={`${idTurno}-error`}
                compacta
              >
                <span className="block font-bold">{t.nombre}</span>
                <span className="text-[13px] text-mut">
                  {t.inicio}–{t.fin}
                </span>
              </TarjetaRadio>
            ))}
          </div>
        </fieldset>
        )}
      </section>

      {borrador.items.some((i) => i.servicioId === 'esencial') && (
        <fieldset>
          <legend className="mb-3 text-[15px] font-semibold text-ink">¿Cómo quieres el Esencial?</legend>
          <div className="grid gap-2">
            {(
              [
                ['una_persona', '1 persona, jornada completa (8:00–17:00)'],
                ['dos_personas', '2 personas, medio turno (según disponibilidad)'],
              ] as const
            ).map(([valor, etiqueta]) => (
              <TarjetaRadio
                key={valor}
                nombre="modalidad"
                valor={valor}
                marcada={(borrador.modalidad || 'una_persona') === valor}
                onElegir={() =>
                  actualizar((b) => ({
                    ...b,
                    modalidad: valor,
                    turno: valor === 'una_persona' ? 'jornada' : b.turno === 'jornada' ? '' : b.turno,
                  }))
                }
                errorId="modalidad-error"
              >
                <span className="font-semibold">{etiqueta}</span>
              </TarjetaRadio>
            ))}
          </div>
        </fieldset>
      )}

      {mostrarQuienAbre && (
      <section className="grid gap-4" aria-labelledby="quien-abre">
        <h2 id="quien-abre" className="font-ui text-lg font-bold tracking-tight">
          Quién abre
        </h2>
        {(
          [
            ['yo', 'Yo'],
            ['confianza', 'Alguien de confianza'],
            ['nadie', 'Nadie estará: usen las instrucciones de entrada'],
          ] as const
        )
          // Sin nadie de confianza registrado en la casa, esa opción no lleva a ningún lado.
          .filter(([valor]) => valor !== 'confianza' || (hogar?.privado.personasDeConfianza.length ?? 0) > 0)
          .map(([valor, etiqueta]) => (
          <TarjetaRadio
            key={valor}
            nombre="quien-abre"
            valor={valor}
            marcada={borrador.quienAbre === valor}
            onElegir={() => actualizar((b) => ({ ...b, quienAbre: valor }))}
            errorId={`${idCampo('quien-abre')}-error`}
          >
            <span className="font-semibold">{etiqueta}</span>
          </TarjetaRadio>
        ))}
        {borrador.quienAbre === 'confianza' && hogar && hogar.privado.personasDeConfianza.length > 0 && (
          <select
            value={borrador.personaConfianzaId}
            onChange={(e) => actualizar((b) => ({ ...b, personaConfianzaId: e.target.value }))}
            className={claseEntrada}
          >
            <option value="">Elige quién abre</option>
            {hogar.privado.personasDeConfianza.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        )}
        {borrador.quienAbre === 'nadie' && hogar && (
          <p className="rounded-card bg-soft p-4 text-[14px] text-mut">
            {hogar.privado.acceso.instrucciones || 'Agrega instrucciones de acceso en Mi hogar.'}
          </p>
        )}
      </section>
      )}

      <p className="rounded-card bg-soft p-4 text-[15px] text-mut">
        Pagas con tarjeta, sin recargo. Te mandamos el enlace de pago y tu reserva queda confirmada al pagar.
      </p>
    </div>
  )
}

export function PasoRevisa({
  borrador,
  errores,
  actualizar,
}: {
  borrador: Borrador
  errores: Errores
  actualizar: (cambio: (b: Borrador) => Borrador) => void
}) {
  const idPrivacidad = idCampo('aceptaPrivacidad')
  return (
    <div className="space-y-4 rounded-card border border-line bg-white p-5">
      <p className="text-[15px] text-mut">
        Revisa el resumen y el precio. Si todo está bien, acepta el aviso de privacidad y envía.
      </p>
      <label htmlFor={idPrivacidad} className="flex min-h-12 cursor-pointer items-start gap-3">
        <input
          id={idPrivacidad}
          type="checkbox"
          checked={borrador.aceptaPrivacidad}
          onChange={(e) => actualizar((b) => ({ ...b, aceptaPrivacidad: e.target.checked }))}
          className="mt-1 size-4 rounded border-line"
        />
        <span className="text-[15px]">{PRIVACIDAD.etiqueta}</span>
      </label>
      <div className="text-[15px]">
        <EnlaceLegal cual="privacidad">{PRIVACIDAD.enlace}</EnlaceLegal>
      </div>
      <MensajeError id={idPrivacidad} error={errores.aceptaPrivacidad} />
    </div>
  )
}