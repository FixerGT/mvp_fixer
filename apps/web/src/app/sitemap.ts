import type { MetadataRoute } from 'next'
import { PAGINAS_PUBLICAS, SITIO_URL } from '@/shared/seo/sitio'

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGINAS_PUBLICAS.map((p) => ({
    url: `${SITIO_URL}${p.ruta === '/' ? '' : p.ruta}`,
    changeFrequency: p.ruta === '/precios' ? 'weekly' : 'monthly',
    priority: p.ruta === '/' ? 1 : p.ruta === '/precios' ? 0.9 : 0.6,
  }))
}
