'use client'

import {
  FECHA_RE,
  TURNOS,
  formatoFechaServicio,
  formatoTelefono,
  type TurnoId,
} from '@fixer/domain'
import Link from 'next/link'
import { PRIVACIDAD, TUS_DATOS_CUENTA } from '../content/textos'
import {
  fechaMinima,
  formatearTelefonoEntrada,
  idCampo,
  type Borrador,
  type Errores,
} from '../model/borrador'
import { Campo, MensajeError, TarjetaRadio, claseEntrada } from './controles'

export function PasoCuando({
  borrador,
  errores,
  hoy,
  actualizar,
  cuenta = null,
}: {
  borrador: Borrador
  errores: Errores
  /** Hoy en Guatemala, 'YYYY-MM-DD'. */
  hoy: string
  actualizar: (cambio: (b: Borrador) => Borrador) => void
  /** Con cuenta, el nombre y el teléfono salen de ella y no se vuelven a pedir. */
  cuenta?: { nombre: string; telefono: string } | null
}) {
  const idTurno = idCampo('turno')
  const idPrivacidad = idCampo('aceptaPrivacidad')
  const minima = fechaMinima(hoy)
  const fechaValida = FECHA_RE.test(borrador.fecha) && borrador.fecha >= minima

  return (
    <div className="grid gap-4">
      <section
        aria-labelledby="titulo-cuando"
        className="grid gap-5 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-cuando" className="font-ui text-lg font-bold tracking-tight">
          Fecha y turno
        </h2>

        <Campo
          id={idCampo('fecha')}
          etiqueta="Fecha preferida"
          ayuda="Desde mañana."
          error={errores.fecha}
        >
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

        <fieldset>
          <legend className="mb-1.5 text-[15px] font-semibold text-ink">Turno</legend>
          <div className="grid grid-cols-2 gap-3">
            {TURNOS.map((t, i) => (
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
                <span className="block text-[17px] font-bold text-ink">{t.nombre}</span>
                <span className="block text-[15px] whitespace-nowrap tabular-nums text-mut">
                  {t.inicio}–{t.fin}
                </span>
              </TarjetaRadio>
            ))}
          </div>
          <MensajeError id={idTurno} error={errores.turno} />
        </fieldset>
      </section>

      <section
        aria-labelledby="titulo-quien"
        className="grid gap-5 rounded-card border border-line bg-white p-5"
      >
        <h2 id="titulo-quien" className="font-ui text-lg font-bold tracking-tight">
          {cuenta ? TUS_DATOS_CUENTA.titulo : 'Tus datos'}
        </h2>

        {cuenta && (
          <p className="-mt-2 text-[15px] text-ink">
            {cuenta.nombre && <span className="font-semibold">{cuenta.nombre}. </span>}
            {TUS_DATOS_CUENTA.texto(formatoTelefono(cuenta.telefono))}
          </p>
        )}

        {(!cuenta || !cuenta.nombre) && (
          <Campo id={idCampo('cliente.nombre')} etiqueta="Nombre" error={errores['cliente.nombre']}>
            {(p) => (
              <input
                {...p}
                type="text"
                value={borrador.nombre}
                onChange={(e) => actualizar((b) => ({ ...b, nombre: e.target.value }))}
                autoComplete="name"
                maxLength={80}
                className={claseEntrada}
              />
            )}
          </Campo>
        )}

        {!cuenta && (
          <Campo
            id={idCampo('cliente.telefono')}
            etiqueta="WhatsApp"
            ayuda="8 dígitos. Te confirmamos el precio por aquí."
            error={errores['cliente.telefono']}
          >
            {(p) => (
              <div className="flex items-stretch">
                <span className="flex items-center rounded-l-control border border-r-0 border-line bg-soft px-3 text-base font-semibold text-mut">
                  +502
                </span>
                <input
                  {...p}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="5555 1234"
                  value={borrador.telefono}
                  onChange={(e) =>
                    actualizar((b) => ({
                      ...b,
                      telefono: formatearTelefonoEntrada(e.target.value),
                    }))
                  }
                  className={`${claseEntrada} rounded-l-none tabular-nums`}
                />
              </div>
            )}
          </Campo>
        )}

        <div>
          <div
            className={`flex gap-3 rounded-control border p-4 ${errores.aceptaPrivacidad ? 'border-coral-d/60 bg-coral-l/30' : 'border-line bg-soft'}`}
          >
            <input
              id={idPrivacidad}
              type="checkbox"
              checked={borrador.aceptaPrivacidad}
              onChange={(e) => actualizar((b) => ({ ...b, aceptaPrivacidad: e.target.checked }))}
              aria-invalid={Boolean(errores.aceptaPrivacidad)}
              aria-describedby={[
                `${idPrivacidad}-detalle`,
                errores.aceptaPrivacidad ? `${idPrivacidad}-error` : null,
              ]
                .filter(Boolean)
                .join(' ')}
              className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-anil"
            />
            <div className="text-[15px]">
              <label htmlFor={idPrivacidad} className="cursor-pointer font-semibold text-ink">
                {PRIVACIDAD.etiqueta}
              </label>
              <p id={`${idPrivacidad}-detalle`} className="mt-1 text-sm leading-snug text-mut">
                {PRIVACIDAD.detalle}{' '}
                <Link
                  href="/privacidad"
                  target="_blank"
                  className="inline-block py-1 font-semibold text-anil underline underline-offset-2"
                >
                  {PRIVACIDAD.enlace}
                </Link>
              </p>
            </div>
          </div>
          <MensajeError id={idPrivacidad} error={errores.aceptaPrivacidad} />
        </div>
      </section>
    </div>
  )
}
