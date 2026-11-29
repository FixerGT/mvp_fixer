'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { personalDemo, usePersonalDemo } from '@/shared/lib/sesion'
import { resolverIdentidad } from '../model/servicios'
import { MisServicios } from './mis-servicios'
import { QuienEres } from './quien-eres'

export function CargandoPersonal() {
  return (
    <p role="status" className="mx-auto max-w-xl px-4 py-10 text-[18px] text-mut">
      Cargando tus servicios…
    </p>
  )
}

/**
 * Vista del personal. En la demo, la persona elige quién es (o llega con `?como=<id>`
 * desde el recorrido). En la fase 2 entra con su teléfono y un código.
 */
export function VistaPersonal() {
  const enCliente = useEnCliente()
  const como = useSearchParams().get('como')
  const guardado = usePersonalDemo()
  const proveedores = useConsulta('proveedores', (r) => r.listarProveedores())
  const router = useRouter()

  const identidad =
    proveedores && guardado !== undefined
      ? resolverIdentidad(proveedores, como, guardado)
      : undefined
  const fijarDesdeEnlace =
    identidad?.tipo === 'elegida' && identidad.desdeEnlace && guardado !== identidad.proveedor.id
      ? identidad.proveedor.id
      : null

  // El enlace del recorrido fija a la persona y la recuerda en este navegador.
  useEffect(() => {
    if (fijarDesdeEnlace) personalDemo.guardar(fijarDesdeEnlace)
  }, [fijarDesdeEnlace])

  if (!enCliente || !identidad || !proveedores) return <CargandoPersonal />

  if (identidad.tipo === 'preguntar') {
    return (
      <QuienEres
        proveedores={proveedores.filter((p) => p.activo)}
        enlaceInvalido={identidad.enlaceInvalido}
        alElegir={(id) => personalDemo.guardar(id)}
      />
    )
  }

  return (
    <MisServicios
      key={identidad.proveedor.id}
      proveedor={identidad.proveedor}
      alCambiar={() => {
        personalDemo.borrar()
        if (como) router.replace('/personal')
      }}
    />
  )
}
