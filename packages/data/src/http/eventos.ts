/**
 * Eventos del servidor (SSE) para `HttpRepository`. La API manda `cambio` cuando algo cambió en un
 * servicio que le toca ver a esta sesión (chat, «en camino», estado); el aviso no trae datos, solo
 * dice «vuelve a leer». Si la conexión se corta, `EventSource` reintenta; si el servidor la cierra
 * (p. ej. sin sesión), se reintenta con espera creciente. Mientras no hay conexión, el repositorio
 * vuelve a las consultas periódicas.
 */

/** Lo que se usa de `EventSource` (así las pruebas pueden pasar uno falso). */
export interface FuenteEventos {
  readonly readyState: number
  onopen: ((ev: unknown) => void) | null
  onerror: ((ev: unknown) => void) | null
  addEventListener(tipo: string, cb: (ev: unknown) => void): void
  close(): void
}

export type CrearFuenteEventos = (url: string) => FuenteEventos

interface Avisos {
  alCambio(): void
  alConectar(): void
  alCortar(): void
}

/** `EventSource.CLOSED`. */
const CERRADO = 2
/** Errores seguidos antes de dejar de esperar al reintento automático del navegador. */
const MAX_FALLOS = 3
const ESPERA_MAXIMA_MS = 60_000

export class EventosServidor {
  /** null si no hay forma de conectar (sin `EventSource`) o si se apagaron. */
  static crear(
    url: string,
    opcion: boolean | CrearFuenteEventos,
    avisos: Avisos,
  ): EventosServidor | null {
    if (opcion === false) return null
    if (typeof opcion === 'function') return new EventosServidor(url, opcion, avisos)
    const ES = (globalThis as { EventSource?: new (u: string, o?: object) => FuenteEventos })
      .EventSource
    if (typeof ES !== 'function') return null
    return new EventosServidor(url, (u) => new ES(u, { withCredentials: true }), avisos)
  }

  conectado = false
  private fuente: FuenteEventos | null = null
  private quiereAbierto = false
  private reintento: ReturnType<typeof setTimeout> | null = null
  private fallos = 0
  private conexiones = 0

  private constructor(
    private readonly url: string,
    private readonly crearFuente: CrearFuenteEventos,
    private readonly avisos: Avisos,
  ) {}

  /** Alguien escucha: abrir si no está abierta. */
  abrir() {
    if (this.quiereAbierto) return
    this.quiereAbierto = true
    this.conectar()
  }

  /** Nadie escucha: cerrar. */
  cerrar() {
    this.quiereAbierto = false
    this.soltar()
  }

  /** Cambió la sesión (entró o salió alguien): la conexión nueva lleva la cookie nueva. */
  reconectar() {
    if (!this.quiereAbierto) return
    this.soltar()
    this.fallos = 0
    this.conectar()
  }

  private soltar() {
    if (this.reintento) clearTimeout(this.reintento)
    this.reintento = null
    this.fuente?.close()
    this.fuente = null
    if (this.conectado) {
      this.conectado = false
      this.avisos.alCortar()
    }
  }

  private conectar() {
    let f: FuenteEventos
    try {
      f = this.crearFuente(this.url)
    } catch {
      this.programarReintento()
      return
    }
    this.fuente = f
    f.onopen = () => {
      if (this.fuente !== f) return
      this.fallos = 0
      this.conectado = true
      this.avisos.alConectar()
      // Al volver después de un corte, se vuelve a leer por si se perdió algo.
      if (this.conexiones++ > 0) this.avisos.alCambio()
    }
    f.addEventListener('cambio', () => {
      if (this.fuente === f) this.avisos.alCambio()
    })
    f.onerror = () => {
      if (this.fuente !== f) return
      if (this.conectado) {
        this.conectado = false
        this.avisos.alCortar()
      }
      this.fallos++
      if (f.readyState === CERRADO || this.fallos >= MAX_FALLOS) {
        f.close()
        this.fuente = null
        this.programarReintento()
      }
    }
  }

  private programarReintento() {
    if (!this.quiereAbierto || this.reintento) return
    const espera = Math.min(ESPERA_MAXIMA_MS, 1_000 * 2 ** Math.min(this.fallos, 6))
    this.reintento = setTimeout(() => {
      this.reintento = null
      if (this.quiereAbierto && !this.fuente) this.conectar()
    }, espera)
  }
}
