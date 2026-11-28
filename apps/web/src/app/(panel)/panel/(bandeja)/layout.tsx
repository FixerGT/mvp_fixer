import { VistaBandeja } from '@/features/bandeja/components/vista-bandeja'

export default function BandejaLayout({ children }: { children: React.ReactNode }) {
  return <VistaBandeja>{children}</VistaBandeja>
}
