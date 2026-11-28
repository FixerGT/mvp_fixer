/**
 * Logo de Fixer: la casa del logo oficial de FIXO, vectorizada y recoloreada a la paleta.
 * Se exporta como datos (no como componente) para usarlo en web (SVG) y en Expo (react-native-svg).
 */
import { color } from './tokens'

/** Estrella de cuatro puntas centrada en (cx, cy). */
function destello(cx: number, cy: number, r: number): string {
  return `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`
}

export const LOGO = {
  viewBox: '40 0 670 320',
  trazo: 22,
  techo: 'M65 255L408 15L683 245',
  chimenea: 'M250 125V62H312V96',
  ventana: [
    { x: 348, y: 193, w: 49, h: 49, r: 7 },
    { x: 404, y: 193, w: 49, h: 49, r: 7 },
    { x: 348, y: 249, w: 49, h: 49, r: 7 },
    { x: 404, y: 249, w: 49, h: 49, r: 7 },
  ],
  destellos: [
    { d: destello(541, 150, 46), color: color.coral, rol: 'principal' },
    { d: destello(481, 200, 20), color: color.sol, rol: 'chico' },
    { d: destello(643, 186, 22), color: color.sol, rol: 'techo' },
  ],
  color: { casa: color.anil, ventana: color.anil },
} as const

/** SVG completo como texto (favicon, correos, OG image). */
export function logoSvg(opciones: { casa?: string; ventana?: string } = {}): string {
  const casa = opciones.casa ?? LOGO.color.casa
  const ventana = opciones.ventana ?? LOGO.color.ventana
  const rects = LOGO.ventana
    .map((v) => `<rect x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" rx="${v.r}" fill="${ventana}"/>`)
    .join('')
  const estrellas = LOGO.destellos.map((d) => `<path d="${d.d}" fill="${d.color}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO.viewBox}"><g fill="none" stroke="${casa}" stroke-width="${LOGO.trazo}" stroke-linecap="round" stroke-linejoin="round"><path d="${LOGO.techo}"/><path d="${LOGO.chimenea}"/></g>${rects}${estrellas}</svg>`
}
