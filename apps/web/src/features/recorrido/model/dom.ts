/** Comprueba si un nodo es visible en pantalla (no solo presente en el DOM). */
export function elementoVisible(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false
  const style = getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false
  }
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 && rect.height <= 0) return false
  if (el.offsetParent === null && style.position !== 'fixed') return false
  return true
}

export function primerAnclaVisible(selector: string): Element | null {
  const nodos = document.querySelectorAll(selector)
  for (const n of nodos) {
    if (elementoVisible(n)) return n
  }
  return null
}