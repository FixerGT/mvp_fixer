'use client'

import { useState, type FormEvent } from 'react'
import { repositorio } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'

const claseEntrada =
  'mt-1.5 block w-full rounded-control border border-line bg-white px-4 py-3 text-base focus:border-anil'

/** «Avísame cuando lleguen a mi zona»: sin cuenta, con nombre, teléfono y zona. */
export function ListaEspera() {
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [zona, setZona] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [listo, setListo] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    const z = Number(zona)
    const r = await repositorio().anotarListaEspera(
      { nombre, telefono, municipioId: 'guatemala', zona: Number.isInteger(z) && z > 0 ? z : null, origen: 'web' },
      null,
    )
    setEnviando(false)
    if (!r.ok) return setError(r.error.mensaje)
    setListo(true)
  }

  if (listo) {
    return (
      <p role="status" className="rounded-card bg-ok-l p-4 text-lg font-semibold text-ok">
        Listo, te avisamos apenas lleguemos a tu zona.
      </p>
    )
  }
  return (
    <form onSubmit={enviar} noValidate className="grid max-w-md gap-4 rounded-card border border-line bg-white p-5">
      <div>
        <label htmlFor="le-nombre" className="font-semibold">Tu nombre</label>
        <input id="le-nombre" autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} className={claseEntrada} />
      </div>
      <div>
        <label htmlFor="le-tel" className="font-semibold">Tu teléfono</label>
        <input id="le-tel" inputMode="tel" autoComplete="tel-national" value={telefono} onChange={(e) => setTelefono(e.target.value)} className={claseEntrada} />
      </div>
      <div>
        <label htmlFor="le-zona" className="font-semibold">Tu zona</label>
        <input id="le-zona" inputMode="numeric" value={zona} onChange={(e) => setZona(e.target.value)} className={claseEntrada} />
      </div>
      <Alerta mensaje={error} />
      <Boton type="submit" disabled={enviando}>
        {enviando ? 'Enviando…' : 'Avísame'}
      </Boton>
    </form>
  )
}
