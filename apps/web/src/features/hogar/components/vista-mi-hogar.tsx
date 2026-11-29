'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'
import { guardarSesion, useSesion, useCerrarSesion } from '@/features/acceso/hooks/use-sesion'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { Vacio } from '@/shared/ui/vacio'
import { ListaSolicitudesCliente } from './lista-solicitudes-cliente'
import { hogarAPropiedad } from '../model/adaptadores'
import { TarjetaPropiedad } from './tarjeta-propiedad'

export function VistaMiHogar() {
  const enCliente = useEnCliente()
  if (!enCliente) {
    return <p className="p-6 text-mut">Cargando…</p>
  }
  return <Contenido />
}

function Contenido() {
  const sesion = useSesion()
  const clienteId = sesion?.tipo === 'cliente' ? sesion.id : ''
  const cliente = useConsulta(
    clienteId ? `cliente:${clienteId}` : 'cliente:sin-sesion',
    (r) => (clienteId ? r.obtenerCliente(clienteId) : Promise.resolve(null)),
  )

  if (!sesion || sesion.tipo !== 'cliente') {
    return <p className="p-6 text-mut">Cargando…</p>
  }

  if (cliente === undefined) {
    return <p className="p-6 text-mut">Cargando…</p>
  }

  if (!cliente) {
    return <p className="p-6 text-mut">No encontramos tu cuenta.</p>
  }

  return <MiHogar cliente={cliente} />
}

function MiHogar({ cliente }: { cliente: { id: string; nombre: string; telefono: string; correo: string | null } }) {
  const clienteId = cliente.id
  const propiedades = useConsulta(`propiedades:${clienteId}`, (r) => r.listarHogares(clienteId))
  const solicitudes = useConsulta(`solicitudes-cliente:${clienteId}`, (r) =>
    r.listarSolicitudesDeCliente(clienteId),
  )
  const servicios = useConsulta('servicios-hogar', (r) => r.listarServicios())
  const servicioBasico = servicios?.find((s) => s.id === 'limpieza-basica')
  const cerrar = useCerrarSesion()
  const router = useRouter()
  const menuId = useId()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const clientesDemo = useConsulta('clientes-demo-cambio', (r) => r.buscarClientes())

  if (!propiedades || !solicitudes || !servicioBasico) {
    return <p className="p-6 text-mut">Cargando tu hogar…</p>
  }

  const vacio = propiedades.length === 0 && solicitudes.length === 0
  const primerNombre = cliente.nombre.split(' ')[0] ?? cliente.nombre

  function salir() {
    cerrar()
    router.push('/ingresar')
  }

  function cambiarDemo(id: string) {
    guardarSesion({ tipo: 'cliente', id })
    setMenuAbierto(false)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[14px] text-mut">Hola, {primerNombre}</p>
          <h1 className="font-head text-[26px] font-bold text-ink">Mi hogar</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/solicitar"
            data-tour="mi-hogar-nueva"
            className={claseBoton('principal', 'min-h-11 px-4 text-[13px]')}
          >
            Nueva limpieza
          </Link>
          <div className="relative">
            <button
              type="button"
              aria-expanded={menuAbierto}
              aria-haspopup="menu"
              aria-controls={menuId}
              onClick={() => setMenuAbierto((v) => !v)}
              className="min-h-11 rounded-full border border-line bg-white px-4 text-[13px] font-semibold text-ink"
            >
              Menú
            </button>
            {menuAbierto && (
              <ul
                id={menuId}
                role="menu"
                className="absolute right-0 z-20 mt-1 min-w-[12rem] rounded-card border border-line bg-white py-1 shadow-[var(--float)]"
              >
                <li role="none">
                  <p className="px-4 py-2 text-[12px] text-mut" role="presentation">
                    Mis datos: {cliente.nombre}
                    <br />
                    Tel. {cliente.telefono}
                  </p>
                </li>
                <li role="none">
                  <button type="button" role="menuitem" onClick={salir} className="w-full px-4 py-2 text-left text-[13px] hover:bg-soft">
                    Cerrar sesión
                  </button>
                </li>
                {clientesDemo && clientesDemo.length > 1 && (
                  <li role="none" className="border-t border-line">
                    <p className="px-4 pt-2 text-[11px] text-mut">Demo: cambiar de cliente</p>
                    {clientesDemo.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        role="menuitem"
                        disabled={c.id === clienteId}
                        onClick={() => cambiarDemo(c.id)}
                        className="w-full px-4 py-1.5 text-left text-[12px] hover:bg-soft disabled:opacity-40"
                      >
                        {c.nombre}
                      </button>
                    ))}
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      </header>

      {vacio && (
        <Vacio titulo="Agrega tu primera propiedad" texto="Así podemos cotizar más rápido cuando pidas una limpieza.">
          <ol className="mt-4 max-w-sm space-y-2 text-left text-[14px] text-mut">
            <li>1. Registra el lugar donde quieres el servicio.</li>
            <li>2. Pide tu primera limpieza desde aquí o desde Nueva limpieza.</li>
            <li>3. Sigue el estado en Tus solicitudes.</li>
          </ol>
          <Link href="/mi-hogar/propiedad/nueva" className={`mt-6 ${claseBoton('secundario', 'min-h-11 px-5 text-[13px]')}`}>
            Agregar propiedad
          </Link>
        </Vacio>
      )}

      <section data-tour="mi-hogar-propiedades" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-ui text-[18px] font-semibold">Tus propiedades</h2>
          {!vacio && (
            <Link href="/mi-hogar/propiedad/nueva" className={claseBoton('secundario', 'min-h-11 px-4 text-[13px]')}>
              Agregar propiedad
            </Link>
          )}
        </div>
        {propiedades.length === 0 && !vacio ? (
          <Vacio titulo="Aún no hay propiedades" texto="Registra el lugar donde quieres la limpieza." />
        ) : propiedades.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {propiedades.map((p) => (
              <TarjetaPropiedad key={p.id} propiedad={hogarAPropiedad(p)} servicio={servicioBasico} />
            ))}
          </div>
        ) : null}
      </section>

      <div data-tour="mi-hogar-solicitudes">
        <ListaSolicitudesCliente solicitudes={solicitudes} ocultarNueva />
      </div>
    </div>
  )
}