import { color } from '@fixer/brand'
import type { Metadata, Viewport } from 'next'
import { Figtree, Gabarito, Onest } from 'next/font/google'
import { RegistrarServiceWorker } from '@/features/pwa/components/registrar-service-worker'
import './globals.css'

const gabarito = Gabarito({ variable: '--font-gabarito', subsets: ['latin'], display: 'swap' })
const figtree = Figtree({ variable: '--font-figtree', subsets: ['latin'], display: 'swap' })
const onest = Onest({ variable: '--font-onest', subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Fixer · Limpieza de casas en Guatemala', template: '%s · Fixer' },
  description:
    'Pide la limpieza de tu casa en Guatemala. Te confirmamos el precio antes, llega personal verificado y nuestro equipo da seguimiento hasta que quede lista.',
  applicationName: 'Fixer',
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
    <html lang="es-GT" className={`${gabarito.variable} ${figtree.variable} ${onest.variable}`}>
      <body>
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  )
}
