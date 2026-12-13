import { color } from '@fixer/brand'
import type { Metadata, Viewport } from 'next'
import { Figtree, Gabarito, Onest } from 'next/font/google'
import { RegistrarServiceWorker } from '@/features/pwa/components/registrar-service-worker'
import { SITIO_URL } from '@/shared/seo/sitio'
import './globals.css'

const gabarito = Gabarito({ variable: '--font-gabarito', subsets: ['latin'], display: 'swap' })
const figtree = Figtree({ variable: '--font-figtree', subsets: ['latin'], display: 'swap' })
const onest = Onest({ variable: '--font-onest', subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITIO_URL),
  title: { default: 'Fixer · Limpieza de casas en Guatemala', template: '%s · Fixer' },
  description:
    'Pide la limpieza de tu casa en Guatemala. Te confirmamos el precio antes, llega personal verificado y nuestro equipo da seguimiento hasta que quede lista.',
  applicationName: 'Fixer',
  openGraph: { type: 'website', locale: 'es_GT', siteName: 'Fixer' },
  twitter: { card: 'summary_large_image' },
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Fixer', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  themeColor: color.anil,
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // suppressHydrationWarning (solo en <html> y <body>, no en sus hijos): algunas extensiones del
    // navegador (correctores, gestores de contraseñas, selectores de color) les agregan atributos
    // antes de que React hidrate, y React avisaba «some attributes of the server rendered HTML
    // didn't match». data-scroll-behavior: la portada usa scroll suave; Next lo apaga al cambiar
    // de pantalla para que la nueva empiece arriba sin animar.
    <html
      lang="es-GT"
      className={`${gabarito.variable} ${figtree.variable} ${onest.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  )
}
