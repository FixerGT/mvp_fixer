import type { Hogar } from '@fixer/domain'
import { nombreMunicipio } from '@fixer/domain'

export function resumenHogar(h: Hogar): string {
  const cuartos = `${h.habitaciones} ${h.habitaciones === 1 ? 'cuarto' : 'cuartos'}`
  const banos = `${h.banos} ${h.banos === 1 ? 'baño' : 'baños'}`
  const zona = h.ubicacion.zona ? `Zona ${h.ubicacion.zona}` : nombreMunicipio(h.ubicacion.municipioId)
  return `${cuartos} · ${banos} · ${zona}`
}

export function direccionCortaHogar(h: Hogar): string {
  const mun = nombreMunicipio(h.ubicacion.municipioId)
  const zona = h.ubicacion.zona ? `, z. ${h.ubicacion.zona}` : ''
  return `${h.alias} · ${mun}${zona}`
}