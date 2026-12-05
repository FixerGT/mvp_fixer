'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/* BarcodeDetector todavía no viene en los tipos de TypeScript: lo mínimo que usamos. */
interface CodigoDetectado {
  rawValue: string
}
interface DetectorCodigos {
  detect(fuente: HTMLVideoElement): Promise<CodigoDetectado[]>
}
interface ClaseDetector {
  new (opciones: { formats: string[] }): DetectorCodigos
  getSupportedFormats?: () => Promise<string[]>
}

export type EstadoCamara = 'iniciando' | 'buscando' | 'no_disponible' | 'sin_permiso'

const CADA_MS = 250

function claseDetector(): ClaseDetector | null {
  const d = (window as unknown as { BarcodeDetector?: ClaseDetector }).BarcodeDetector
  return d ?? null
}

/**
 * Lee QR con la cámara trasera. Si no hay lector de códigos o no dan permiso,
 * avisa con `no_disponible` o `sin_permiso` para pasar al código de 4 dígitos.
 * Apaga la cámara al pausar o al salir de la pantalla.
 */
export function useCamaraQr({
  activo,
  alLeer,
}: {
  activo: boolean
  alLeer: (texto: string) => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [estado, setEstado] = useState<EstadoCamara>('iniciando')
  const alLeerRef = useRef(alLeer)
  useEffect(() => {
    alLeerRef.current = alLeer
  })

  useEffect(() => {
    if (!activo) return
    let vivo = true
    let stream: MediaStream | null = null
    let temporizador: ReturnType<typeof setTimeout> | undefined

    const apagar = () => {
      clearTimeout(temporizador)
      stream?.getTracks().forEach((t) => t.stop())
      stream = null
      if (video.current) video.current.srcObject = null
    }

    async function iniciar() {
      const Detector = claseDetector()
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        setEstado('no_disponible')
        return
      }
      try {
        const formatos = (await Detector.getSupportedFormats?.()) ?? ['qr_code']
        if (!formatos.includes('qr_code')) {
          if (vivo) setEstado('no_disponible')
          return
        }
      } catch {
        if (vivo) setEstado('no_disponible')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        })
      } catch (e) {
        if (!vivo) return
        const nombre = e instanceof DOMException ? e.name : ''
        setEstado(
          nombre === 'NotFoundError' || nombre === 'OverconstrainedError'
            ? 'no_disponible'
            : 'sin_permiso',
        )
        return
      }
      if (!vivo) {
        apagar()
        return
      }
      const v = video.current
      if (!v) {
        apagar()
        return
      }
      v.srcObject = stream
      try {
        await v.play()
      } catch {
        /* algunos navegadores reproducen solos al tener la fuente */
      }
      if (!vivo) return
      setEstado('buscando')
      const detector = new Detector({ formats: ['qr_code'] })

      const buscar = async () => {
        if (!vivo) return
        try {
          if (v.readyState >= 2) {
            const [codigo] = await detector.detect(v)
            if (vivo && codigo?.rawValue) alLeerRef.current(codigo.rawValue)
          }
        } catch {
          /* cuadro ilegible: se intenta con el siguiente */
        }
        if (vivo) temporizador = setTimeout(buscar, CADA_MS)
      }
      void buscar()
    }

    void iniciar()
    return () => {
      vivo = false
      apagar()
    }
  }, [activo])

  return { video, estado }
}

/**
 * ¿Este teléfono puede leer QR con la cámara? (lector de códigos y acceso a la cámara).
 * En el servidor y al hidratar responde false, para que ambos coincidan.
 */
export function usePuedeLeerQr(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () =>
      typeof window !== 'undefined' &&
      'BarcodeDetector' in window &&
      typeof navigator.mediaDevices?.getUserMedia === 'function',
    () => false,
  )
}
