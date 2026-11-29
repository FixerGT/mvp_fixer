/** Solo rutas internas absolutas (`/…`), sin `//` ni esquemas externos. */
export function rutaSiguienteValida(siguiente: string | null | undefined, fallback: string): string {
  const s = siguiente?.trim()
  if (!s || !s.startsWith('/') || s.startsWith('//')) return fallback
  return s
}