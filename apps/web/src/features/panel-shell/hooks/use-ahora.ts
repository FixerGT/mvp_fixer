'use client'

import { useEffect, useState } from 'react'

/** La hora actual, refrescada cada minuto (para "hace 3 h"). */
export function useAhora(cadaMs = 60_000): Date {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), cadaMs)
    return () => clearInterval(t)
  }, [cadaMs])
  return ahora
}
