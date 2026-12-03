'use client'

import type { ArchivoSubido, ErrorRepo, SubirArchivoInput } from '@fixer/data'
import { useState } from 'react'
import { repositorio } from '@/shared/lib/repositorio'

/** Mensaje corto para la persona a partir del error al subir. */
export function mensajeAlSubir(error: ErrorRepo): string {
  if (error.codigo === 'DATOS_INVALIDOS') return Object.values(error.campos)[0] ?? error.mensaje
  if (error.codigo === 'ERROR_SERVIDOR')
    return 'No pudimos enviar el archivo. Revisa tu conexión e intenta de nuevo.'
  return error.mensaje
}

/**
 * Sube un archivo (comprobante o CV) antes de mandar la acción. La pantalla manda después solo
 * la referencia (`archivoId`). Con la API, el archivo se guarda de verdad; en la demo solo se
 * revisa el tipo y el tamaño.
 */
export function useSubirArchivo() {
  const [subiendo, setSubiendo] = useState(false)

  async function subir(
    input: SubirArchivoInput,
  ): Promise<{ ok: true; archivo: ArchivoSubido } | { ok: false; mensaje: string }> {
    setSubiendo(true)
    try {
      const r = await repositorio().subirArchivo(input)
      return r.ok ? { ok: true, archivo: r.valor } : { ok: false, mensaje: mensajeAlSubir(r.error) }
    } catch {
      return { ok: false, mensaje: 'No pudimos enviar el archivo. Intenta de nuevo.' }
    } finally {
      setSubiendo(false)
    }
  }

  return { subir, subiendo }
}
