'use client'

import {
  formatoTelefono,
  MUNICIPIOS,
  type Actor,
  type GuardarMisDatosInput,
  type MisDatos,
  type MunicipioId,
} from '@fixer/domain'
import { useId, useState, type FormEvent } from 'react'
import { Campo, MensajeError, claseEntrada } from '@/features/solicitud/components/controles'
import { ETIQUETA_ROL } from '@/features/panel-shell/model/actor'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { EDITAR } from '../content/textos'

/** Nombre y, si es del personal, teléfono y municipios. Un solo botón para guardar. */
export function FormularioMisDatos({ datos, actor }: { datos: MisDatos; actor: Actor }) {
  const [nombre, setNombre] = useState(datos.nombre)
  const [telefono, setTelefono] = useState(
    datos.tipo === 'proveedor' ? formatoTelefono(datos.telefono) : datos.telefono,
  )
  const [municipios, setMunicipios] = useState<MunicipioId[]>(
    datos.tipo === 'proveedor' ? [...datos.municipios] : [],
  )
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [listo, setListo] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const idNombre = useId()
  const idTel = useId()
  const idMun = useId()

  function tocar() {
    setListo(false)
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    setErrores({})
    setListo(false)
    const input: GuardarMisDatosInput =
      datos.tipo === 'proveedor'
        ? { tipo: 'proveedor', nombre, telefono, municipios }
        : datos.tipo === 'cliente'
          ? { tipo: 'cliente', nombre }
          : { tipo: 'equipo', nombre }
    const r = await repositorio().guardarMisDatos(input, actor)
    setEnviando(false)
    if (!r.ok) {
      if (r.error.codigo === 'DATOS_INVALIDOS' && 'campos' in r.error) {
        setErrores(r.error.campos)
        if (Object.keys(r.error.campos).length === 0) setError(r.error.mensaje)
      } else setError(r.error.mensaje)
      return
    }
    setNombre(r.valor.nombre)
    if (r.valor.tipo === 'proveedor') {
      setTelefono(formatoTelefono(r.valor.telefono))
      setMunicipios([...r.valor.municipios])
    }
    setListo(true)
  }

  const telefonoSoloLectura = datos.tipo !== 'proveedor'

  return (
    <form onSubmit={enviar} noValidate className="mt-3 grid gap-4">
      <Alerta mensaje={error} />
      <Campo id={idNombre} etiqueta={EDITAR.nombre} error={errores.nombre}>
        {(props) => (
          <input
            {...props}
            value={nombre}
            onChange={(ev) => {
              tocar()
              setNombre(ev.target.value)
            }}
            autoComplete="name"
            maxLength={80}
            required
            className={claseEntrada}
          />
        )}
      </Campo>
      <Campo
        id={idTel}
        etiqueta={EDITAR.telefono}
        error={errores.telefono}
        ayuda={datos.tipo === 'proveedor' ? EDITAR.telefonoAyuda : undefined}
      >
        {(props) => (
          <input
            {...props}
            value={telefonoSoloLectura ? `+502 ${formatoTelefono(datos.telefono)}` : telefono}
            onChange={(ev) => {
              tocar()
              setTelefono(ev.target.value)
            }}
            readOnly={telefonoSoloLectura}
            inputMode="numeric"
            autoComplete="tel"
            className={`${claseEntrada} tabular-nums ${telefonoSoloLectura ? 'bg-soft text-mut' : ''}`}
          />
        )}
      </Campo>
      {datos.tipo === 'proveedor' && (
        <fieldset aria-describedby={errores.municipios ? `${idMun}-error` : undefined}>
          <legend className="mb-1.5 text-[15px] font-semibold text-ink">{EDITAR.municipios}</legend>
          <div className="grid gap-1 sm:grid-cols-2">
            {MUNICIPIOS.map((m) => (
              <label key={m.id} className="flex min-h-11 items-center gap-2 text-[15px] text-ink">
                <input
                  type="checkbox"
                  checked={municipios.includes(m.id)}
                  onChange={(ev) => {
                    tocar()
                    setMunicipios((prev) =>
                      ev.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id),
                    )
                  }}
                  className="h-5 w-5 accent-anil"
                />
                {m.nombre}
              </label>
            ))}
          </div>
          <MensajeError id={idMun} error={errores.municipios} />
        </fieldset>
      )}
      {datos.tipo === 'equipo' && (
        <p className="text-[15px] text-mut">
          <span className="font-semibold text-ink">{EDITAR.rol}. </span>
          {ETIQUETA_ROL[datos.rol] ?? datos.rol}
        </p>
      )}
      {listo && (
        <p role="status" className="text-[15px] font-semibold text-ok">
          {EDITAR.listo}
        </p>
      )}
      <div>
        <Boton type="submit" disabled={enviando} aria-busy={enviando} className="w-full sm:w-auto">
          {enviando ? EDITAR.guardando : EDITAR.guardar}
        </Boton>
      </div>
    </form>
  )
}
