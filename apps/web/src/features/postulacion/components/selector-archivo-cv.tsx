'use client'

import { useId, useRef } from 'react'
import { useSubirArchivo } from '@/features/archivos/hooks/use-subir-archivo'
import { Boton } from '@/shared/ui/boton'
import { MensajeError } from '@/features/solicitud/components/controles'
import { formatoTamano } from '@/features/seguimiento/model/seguimiento'
import type { NuevaPostulacionInput } from '@fixer/domain'

const ACEPTA =
  '.jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function SelectorArchivoCv({
  id,
  valor,
  error,
  alCambiar,
  alError,
}: {
  id: string
  valor: NuevaPostulacionInput['cv']
  error?: string
  alCambiar: (cv: NuevaPostulacionInput['cv']) => void
  alError: (mensaje: string | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { subir, subiendo } = useSubirArchivo()
  const idAyuda = useId()
  const descritoPor = error ? `${idAyuda} ${id}-error` : idAyuda

  function elegir() {
    inputRef.current?.click()
  }

  function quitar() {
    alError(null)
    alCambiar(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function alArchivo(file: File | null) {
    if (!file) return
    const tipos = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ])
    if (!tipos.has(file.type)) {
      alError('Tipo de archivo no permitido.')
      alCambiar(null)
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      alError('El archivo no puede pesar más de 5 MB.')
      alCambiar(null)
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    alError(null)
    // Se sube al elegirlo; la postulación lleva solo la referencia. Si lo cambias, el anterior
    // se borra solo al día siguiente porque no quedó en ninguna postulación.
    const subido = await subir({ proposito: 'cv', archivo: file, nombre: file.name })
    if (!subido.ok) {
      alError(subido.mensaje)
      alCambiar(null)
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    alCambiar({
      nombreArchivo: file.name,
      tipoMime: file.type as NonNullable<NuevaPostulacionInput['cv']>['tipoMime'],
      tamanoBytes: file.size,
      archivoId: subido.archivo.archivoId,
    })
  }

  return (
    <div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ACEPTA}
        tabIndex={-1}
        className="sr-only"
        aria-describedby={descritoPor}
        onChange={(e) => void alArchivo(e.target.files?.[0] ?? null)}
      />
      {!valor ? (
        <Boton
          type="button"
          variante="secundario"
          onClick={elegir}
          disabled={subiendo}
          aria-busy={subiendo}
          className="w-full sm:w-auto"
        >
          {subiendo ? 'Subiendo…' : 'Elegir archivo'}
        </Boton>
      ) : (
        <div className="flex flex-col gap-2 rounded-control border border-line bg-soft/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm text-ink">
            <span className="font-semibold">{valor.nombreArchivo}</span>
            <span className="text-mut"> · {formatoTamano(valor.tamanoBytes)}</span>
          </p>
          <div className="flex shrink-0 gap-2">
            <Boton type="button" variante="secundario" onClick={elegir}>
              Cambiar
            </Boton>
            <Boton type="button" variante="secundario" onClick={quitar}>
              Quitar
            </Boton>
          </div>
        </div>
      )}
      <p id={idAyuda} className="sr-only">
        Archivo opcional. JPG, PNG, WEBP, PDF, DOC o DOCX. Máximo 5 MB.
      </p>
      <MensajeError id={`${id}-error`} error={error} />
    </div>
  )
}