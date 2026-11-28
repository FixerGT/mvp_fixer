/** Dónde guarda la demo su estado. En el navegador, localStorage; en pruebas, memoria. */
export interface Almacen {
  leer(): string | null
  escribir(valor: string): void
  borrar(): void
  /** Escucha cambios hechos desde otra pestaña. */
  escuchar?(cb: () => void): () => void
}

export function almacenEnMemoria(): Almacen {
  let valor: string | null = null
  return {
    leer: () => valor,
    escribir: (v) => {
      valor = v
    },
    borrar: () => {
      valor = null
    },
  }
}

export function almacenLocal(clave: string): Almacen {
  const ls = () => {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null
    } catch {
      return null
    }
  }
  const respaldo = almacenEnMemoria()
  return {
    leer: () => {
      try {
        return ls()?.getItem(clave) ?? respaldo.leer()
      } catch {
        return respaldo.leer()
      }
    },
    escribir: (v) => {
      respaldo.escribir(v)
      try {
        ls()?.setItem(clave, v)
      } catch {
        /* sin almacenamiento: la demo sigue en memoria */
      }
    },
    borrar: () => {
      respaldo.borrar()
      try {
        ls()?.removeItem(clave)
      } catch {
        /* nada */
      }
    },
    escuchar: (cb) => {
      if (typeof window === 'undefined') return () => {}
      const h = (e: StorageEvent) => {
        if (e.key === clave) cb()
      }
      window.addEventListener('storage', h)
      return () => window.removeEventListener('storage', h)
    },
  }
}
