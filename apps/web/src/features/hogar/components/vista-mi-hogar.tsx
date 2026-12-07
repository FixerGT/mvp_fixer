'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSesion } from '@/features/acceso/hooks/use-sesion'
import { Favoritas } from '@/features/pedido-rapido/components/favoritas'
import { LimpiezasFijas } from '@/features/pedido-rapido/components/limpiezas-fijas'
import { RepetirUltima } from '@/features/pedido-rapido/components/repetir-ultima'
import { BotonInstalar } from '@/features/pwa/components/boton-instalar'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { claseBoton } from '@/shared/ui/boton'
import { Vacio } from '@/shared/ui/vacio'
import { ListaSolicitudesCliente } from './lista-solicitudes-cliente'
import { TarjetaCasa } from './tarjeta-casa'
import { proximaSolicitudCliente } from '../model/proxima-solicitud'
import { ProximoServicio, AlertaLlegadaDudosa } from './proximo-servicio'
import { ultimaParaRepetir, type Actor, type Hogar, type PersonaConfianza } from '@fixer/domain'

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

function MiHogar({ cliente }: { cliente: { id: string; nombre: string } }) {
  const clienteId = cliente.id
  const hogares = useConsulta(`hogares:${clienteId}`, (r) => r.listarHogares(clienteId))
  const solicitudes = useConsulta(`solicitudes-cliente:${clienteId}`, (r) =>
    r.listarSolicitudesDeCliente(clienteId),
  )
  const proveedores = useConsulta('proveedores-mi-hogar', (r) => r.listarProveedores())
  const servicios = useConsulta('servicios', (r) => r.listarServicios())
  const recurrencias = useConsulta(`recurrencias:${clienteId}`, (r) => r.listarRecurrencias(clienteId))
  const favoritas = useConsulta(`favoritas:${clienteId}`, (r) => r.listarFavoritas(clienteId))
  const router = useRouter()
  const actor: Actor = { tipo: 'cliente', id: clienteId, nombre: cliente.nombre }

  if (!hogares || !solicitudes || !proveedores || !servicios) {
    return <p className="p-6 text-mut">Cargando tu hogar…</p>
  }

  const primerNombre = cliente.nombre.split(' ')[0] ?? cliente.nombre
  const proxima = proximaSolicitudCliente(solicitudes)
  const proveedorProximo = proxima?.proveedorId
    ? proveedores.find((p) => p.id === proxima.proveedorId)
    : undefined
  const personas = personasDeConfianza(hogares)
  const ultima = ultimaParaRepetir(solicitudes)
  const vacioTotal = hogares.length === 0 && solicitudes.length === 0
  const solicitudAlerta = solicitudes.find(
    (s) => s.verificacion.llegada?.confianza === 'baja' && s.estado !== 'cerrada' && s.estado !== 'cancelada',
  )

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
      <div className="md:grid md:grid-cols-[1fr_340px] md:gap-8">
        <h1 className="font-head text-[28px] font-bold text-ink md:text-[32px]">Hola, {primerNombre}</h1>
        <span className="hidden md:block" aria-hidden />
      </div>

      <div className="mt-6 md:grid md:grid-cols-[1fr_340px] md:items-start md:gap-8">
        <div className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/solicitar" data-tour="mi-hogar-nueva" className={claseBoton('principal', 'w-full sm:w-auto')}>
              Pide una limpieza
            </Link>
            {ultima && (
              <RepetirUltima
                ultima={ultima}
                hogares={hogares}
                servicios={servicios}
                proveedores={proveedores}
                actor={actor}
              />
            )}
          </div>

          {solicitudAlerta && (
            <div className="mt-6">
              <AlertaLlegadaDudosa
                solicitud={solicitudAlerta}
                proveedor={
                  solicitudAlerta.proveedorId
                    ? proveedores.find((p) => p.id === solicitudAlerta.proveedorId)
                    : undefined
                }
                onReclamar={() => router.push(`/mi-hogar/servicios/${solicitudAlerta.id}`)}
              />
            </div>
          )}

          {proxima && (
            <div className="mt-8">
              <ProximoServicio solicitud={proxima} proveedor={proveedorProximo} />
            </div>
          )}

          {recurrencias && recurrencias.length > 0 && (
            <div className="mt-8">
              <LimpiezasFijas recurrencias={recurrencias} hogares={hogares} servicios={servicios} actor={actor} />
            </div>
          )}

          {vacioTotal && (
            <div className="mt-8">
            <Vacio titulo="Tu hogar empieza aquí" texto="Agrega tu casa y pide tu primera limpieza.">
              <Link href="/mi-hogar/casas/nueva" className={claseBoton('secundario', 'mt-6')}>
                Agregar casa
              </Link>
            </Vacio>
            </div>
          )}

          <div className="mt-12" data-tour="mi-hogar-solicitudes">
            <ListaSolicitudesCliente solicitudes={solicitudes} ocultarNueva titulo="Tus servicios" />
          </div>
        </div>

        <aside className="mt-12 space-y-8 md:mt-0" data-tour="mi-hogar-propiedades">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-ui text-[18px] font-semibold">Tus casas</h2>
              <Link
                href="/mi-hogar/casas/nueva"
                className="inline-flex min-h-11 items-center text-[14px] font-semibold text-anil underline underline-offset-4"
              >
                Agregar casa
              </Link>
            </div>
            {hogares.length === 0 ? (
              <p className="text-[15px] text-mut">Aún no tienes casas guardadas.</p>
            ) : (
              <ul className="space-y-3">
                {hogares.map((h) => (
                  <li key={h.id}>
                    <TarjetaCasa hogar={h} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {personas.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-ui text-[18px] font-semibold">Quién abre</h2>
              <ul className="space-y-2 text-[15px] text-mut">
                {personas.map((p) => (
                  <li key={p.id}>
                    <span className="font-medium text-ink">{p.nombre}</span> · {p.telefono}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {favoritas && <Favoritas favoritas={favoritas} actor={actor} />}

          <BotonInstalar />
        </aside>
      </div>

    </div>
  )
}

function personasDeConfianza(hogares: Hogar[]): PersonaConfianza[] {
  const map = new Map<string, PersonaConfianza>()
  for (const h of hogares) {
    for (const p of h.privado.personasDeConfianza) {
      if (!map.has(p.id)) map.set(p.id, p)
    }
  }
  return [...map.values()]
}