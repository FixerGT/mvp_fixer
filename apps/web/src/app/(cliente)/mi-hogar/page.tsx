import type { Metadata } from 'next'
import { VistaMiHogar } from '@/features/hogar/components/vista-mi-hogar'

export const metadata: Metadata = { title: 'Mi hogar' }

export default function PaginaMiHogar() {
  return <VistaMiHogar />
}