import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Mi hogar' }

// Frente "hogar": panel del cliente.
export default function MiHogar() {
  return <main className="mx-auto max-w-5xl p-6">Mi hogar (en construcción)</main>
}
