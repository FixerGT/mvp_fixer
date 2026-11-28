'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

type TipoAviso = 'ok' | 'error'
interface Aviso {
  id: number
  tipo: TipoAviso
  texto: string
}

const AvisosContexto = createContext<(tipo: TipoAviso, texto: string) => void>(() => {})

/** Avisos breves de éxito o error. Se anuncian a lectores de pantalla (aria-live). */
export function AvisosProvider({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const avisar = useCallback((tipo: TipoAviso, texto: string) => {
    setAviso({ id: Date.now(), tipo, texto })
  }, [])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), aviso.tipo === 'error' ? 6000 : 3500)
    return () => clearTimeout(t)
  }, [aviso])

  const valor = useMemo(() => avisar, [avisar])
  const clase =
    'pointer-events-auto max-w-[min(420px,calc(100vw-32px))] rounded-control px-4 py-2.5 text-[13.5px] font-medium shadow-float'

  return (
    <AvisosContexto.Provider value={valor}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
        <div role="status" aria-live="polite" aria-atomic="true">
          {aviso?.tipo === 'ok' && (
            <p key={aviso.id} className={`${clase} bg-ink text-white`}>
              {aviso.texto}
            </p>
          )}
        </div>
        <div role="alert" aria-live="assertive" aria-atomic="true">
          {aviso?.tipo === 'error' && (
            <p key={aviso.id} className={`${clase} bg-coral-d text-white`}>
              {aviso.texto}
            </p>
          )}
        </div>
      </div>
    </AvisosContexto.Provider>
  )
}

export function useAvisos() {
  return useContext(AvisosContexto)
}
