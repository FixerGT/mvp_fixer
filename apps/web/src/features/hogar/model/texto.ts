import type { Inmueble, Propiedad } from '@fixer/domain'
import { estimarServicio, formatoQ, nombreMunicipio, type ServicioCatalogo } from '@fixer/domain'

export function resumenInmueble(inmueble: Inmueble, metros: number | null): string {
  const m2 = metros ? ` · ${metros} m²` : ''
  return `${inmueble.habitaciones} hab · ${inmueble.banos} baños${m2}`
}

export function direccionCorta(p: Propiedad): string {
  const mun = nombreMunicipio(p.municipioId)
  const zona = p.zona ? `, z. ${p.zona}` : ''
  return `${mun}${zona} · ${p.direccion}`
}

export function textoEstimacion(
  inmueble: Inmueble,
  _metros: number | null,
  servicio: ServicioCatalogo,
): { lineaHoras: string; lineaPrecio: string } {
  const e = estimarServicio(
    {
      tipo: inmueble.tipo,
      habitaciones: inmueble.habitaciones,
      banos: inmueble.banos,
      niveles: inmueble.niveles,
      mascotas: inmueble.mascotas,
      municipioId: 'guatemala',
      zona: null,
    },
    servicio,
  )
  const lineaHoras = `${e.horas.min}–${e.horas.max} h · ${e.personas} ${e.personas === 1 ? 'persona' : 'personas'}`
  const lineaPrecio = e.montoDesdeCentavos != null ? `Desde ${formatoQ(e.montoDesdeCentavos)}` : 'Precio por confirmar con FIXER'
  return { lineaHoras, lineaPrecio }
}