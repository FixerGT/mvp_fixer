'use client'

import { LOGO } from '@fixer/brand'

/**
 * Loader de marca: la casa se dibuja y el destello coral hace "clic" (≈1.2 s en total).
 *
 * - Lo crea un script en línea que corre antes de la primera pintura, fuera del árbol de React.
 * - No bloquea el LCP: el título del hero ya está pintado debajo y el loader no recibe clics.
 * - Solo sale en la primera carga de la sesión; en navegaciones del lado del cliente el
 *   script no se ejecuta (React lo renderiza como `text/plain`).
 * - Si se pidió menos movimiento, no sale.
 */
const ventanas = LOGO.ventana
  .map(
    (v, i) =>
      `<rect data-ventana x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" rx="${v.r}" fill="${LOGO.color.casa}" style="animation-delay:${0.42 + i * 0.05}s"/>`,
  )
  .join('')

const destellos = LOGO.destellos
  .map(
    (d, i) =>
      `<path data-destello d="${d.d}" fill="${d.color}" style="animation-delay:${d.rol === 'principal' ? 0.62 : 0.74 + i * 0.04}s"/>`,
  )
  .join('')

const svg =
  `<svg viewBox="${LOGO.viewBox}" xmlns="http://www.w3.org/2000/svg">` +
  `<g fill="none" stroke="${LOGO.color.casa}" stroke-width="${LOGO.trazo}" stroke-linecap="round" stroke-linejoin="round">` +
  `<path data-trazo="techo" pathLength="1" d="${LOGO.techo}"/>` +
  `<path data-trazo="chimenea" pathLength="1" d="${LOGO.chimenea}"/></g>` +
  ventanas +
  destellos +
  `</svg>`

const script = `(function(){try{
if(sessionStorage.getItem('fx-intro'))return;sessionStorage.setItem('fx-intro','1');
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var el=document.createElement('div');el.className='fx-loader';el.setAttribute('aria-hidden','true');
el.innerHTML=${JSON.stringify(svg)};document.documentElement.appendChild(el);
setTimeout(function(){el.remove()},1250);
}catch(e){}})();`

export function LoaderMarca() {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  )
}
