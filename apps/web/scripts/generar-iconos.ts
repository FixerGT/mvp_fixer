/**
 * Genera los íconos de Fixer para instalar en el teléfono (manifest y apple-touch-icon) a partir
 * del logo de `@fixer/brand`. Mismo logo, mismos colores: si cambia la marca, se regeneran.
 *
 *   pnpm --filter @fixer/web iconos
 *
 * Salida en `apps/web/public/`:
 *   iconos/icono-192.png, iconos/icono-512.png   fondo claro, logo con aire (purpose "any")
 *   iconos/icono-maskable-512.png                fondo añil, casa en blanco dentro de la zona segura
 *   apple-touch-icon.png                         180 px, fondo blanco (iOS redondea las esquinas)
 *   icon.svg                                     favicon
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { LOGO, color, logoSvg } from '@fixer/brand'

const PUBLICO = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

/** Ancho y alto del logo en su viewBox ("40 0 670 320"). */
const [, , ANCHO_LOGO, ALTO_LOGO] = LOGO.viewBox.split(' ').map(Number) as [number, number, number, number]

/**
 * Cuadrado de `lado` px con fondo y el logo centrado, ocupando `ancho` (0–1) del lado.
 * El logo es más ancho que alto, así que su ancho manda.
 */
function cuadrado(lado: number, opciones: { fondo: string; ancho: number; casa?: string; radio?: number }) {
  const w = lado * opciones.ancho
  const h = (w * ALTO_LOGO) / ANCHO_LOGO
  const x = (lado - w) / 2
  const y = (lado - h) / 2
  const logo = logoSvg({ casa: opciones.casa, ventana: opciones.casa }).replace(
    '<svg xmlns="http://www.w3.org/2000/svg"',
    `<svg x="${x}" y="${y}" width="${w}" height="${h}"`,
  )
  const r = opciones.radio ?? 0
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${lado} ${lado}"><rect width="${lado}" height="${lado}" rx="${r}" fill="${opciones.fondo}"/>${logo}</svg>`
}

function png(svg: string, lado: number): Buffer {
  return new Resvg(svg, { fitTo: { mode: 'width', value: lado } }).render().asPng()
}

function guardar(ruta: string, datos: Buffer | string) {
  const destino = join(PUBLICO, ruta)
  mkdirSync(dirname(destino), { recursive: true })
  writeFileSync(destino, datos)
  console.log(`✓ ${ruta}`)
}

// "any": fondo claro de la marca y el logo con aire alrededor.
for (const lado of [192, 512]) {
  guardar(`iconos/icono-${lado}.png`, png(cuadrado(lado, { fondo: color.blanco, ancho: 0.78 }), lado))
}

// "maskable": Android recorta en círculo o en gota; la zona segura es el 80 % central.
guardar(
  'iconos/icono-maskable-512.png',
  png(cuadrado(512, { fondo: color.anil, ancho: 0.62, casa: color.blanco }), 512),
)

guardar('apple-touch-icon.png', png(cuadrado(180, { fondo: color.blanco, ancho: 0.78 }), 180))

guardar('icon.svg', logoSvg())
