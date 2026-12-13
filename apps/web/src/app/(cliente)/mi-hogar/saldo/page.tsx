import type { Metadata } from 'next'
import { MiSaldo } from '@/features/cuenta/components/mi-saldo'

export const metadata: Metadata = { title: 'Saldo, factura y quejas' }

export default function PaginaMiSaldo() {
  return <MiSaldo />
}
