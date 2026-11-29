'use client'

import { useEffect, useState } from 'react'
import { TEXTOS_PERSONAL as T } from '../content/textos'
import { useCamaraQr } from '../hooks/use-camara-qr'
import { MENSAJE_QR, interpretarQr } from '../model/llegada'

/**
 * Cámara para leer el QR del cliente. Solo envía un QR de Fixer de este servicio:
 * un QR equivocado se avisa sin gastar intentos. La cámara se apaga al pausar o salir.
 */
export function EscanerQr({
  codigoServicio,
  pausado,
  revisando,
  alLeer,
  alNoPoder,
}: {
  codigoServicio: string
  pausado: boolean
  revisando: boolean
  alLeer: (qrToken: string) => void
  alNoPoder: (motivo: 'no_disponible' | 'sin_permiso') => void
}) {
  const [aviso, setAviso] = useState<string | null>(null)

  const { video, estado } = useCamaraQr({
    activo: !pausado,
    alLeer: (texto) => {
      const r = interpretarQr(texto, codigoServicio)
      if (r.ok) {
        setAviso(null)
        alLeer(r.qrToken)
      } else {
        setAviso(MENSAJE_QR[r.motivo])
      }
    },
  })

  useEffect(() => {
    if (estado === 'no_disponible' || estado === 'sin_permiso') alNoPoder(estado)
  }, [estado, alNoPoder])

  const texto = pausado
    ? revisando
      ? T.revisando
      : ''
    : estado === 'buscando'
      ? (aviso ?? T.apuntaQr)
      : T.abriendoCamara

  return (
    <div className="mt-5">
      <div className="relative aspect-square w-full overflow-hidden rounded-card bg-ink">
        <video
          ref={video}
          muted
          playsInline
          aria-hidden
          className={`h-full w-full object-cover ${pausado ? 'opacity-30' : ''}`}
        />
        {/* Marco para apuntar: decorativo. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-[18%] rounded-card border-4 border-white/90"
        />
      </div>
      <p
        role="status"
        aria-live="polite"
        className={`mt-3 text-[18px] font-semibold ${aviso && !pausado ? 'text-coral-d' : ''}`}
      >
        {texto}
      </p>
    </div>
  )
}
