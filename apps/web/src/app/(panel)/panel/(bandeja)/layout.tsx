import { VistaBandeja } from '@/features/bandeja/components/vista-bandeja'

export default function BandejaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col" data-tour="bandeja">
      <VistaBandeja>{children}</VistaBandeja>
    </div>
  )
}
