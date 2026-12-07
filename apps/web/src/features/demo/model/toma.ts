import { CLAVES_RECORRIDO_VISTO } from '@/features/recorrido/model/recorrido'

/**
 * La toma de /demo. No escribe en los formularios: espera la pantalla, hace el atajo
 * que ya existe, deja leer y pasa. Estos pasos se prueban sin navegador.
 */

/** Unos segundos para que la pantalla se lea antes de pasar. */
export const LECTURA_MS = 5000

export type PasoToma = 'esperar' | 'hacer' | 'leer' | 'avanzar' | 'pausa' | 'fin'

export interface EstadoToma {
  /** La pantalla de esta escena, ya recargada después del atajo, está lista. */
  lista: boolean
  tieneAtajo: boolean
  /** El atajo de esta escena ya salió bien, también si el paso ya estaba hecho. */
  atajoHecho: boolean
  haciendo: boolean
  /** El atajo de esta escena falló: no se salta. */
  fallo: boolean
  /** Ya pasó el tiempo de lectura de esta pantalla. */
  lecturaLista: boolean
  haySiguiente: boolean
  /** La persona pulsó Pausa. */
  pausada: boolean
}

/**
 * Qué toca ahora. Con menos movimiento el paso no cambia: quien llama no actúa solo.
 * Un atajo ya hecho no se vuelve a pedir, ni mientras la pantalla recarga.
 */
export function pasoDeToma(e: EstadoToma): PasoToma {
  if (e.fallo || e.pausada) return 'pausa'
  if (e.haciendo) return 'hacer'
  if (!e.lista) return 'esperar'
  if (e.tieneAtajo && !e.atajoHecho) return 'hacer'
  if (!e.lecturaLista) return 'leer'
  if (!e.haySiguiente) return 'fin'
  return 'avanzar'
}

/** Solo «hacer» y «avanzar» corren solos, y nunca si pidieron menos movimiento. */
export function actuaSolo(paso: PasoToma, reducido: boolean): boolean {
  if (reducido) return false
  return paso === 'hacer' || paso === 'avanzar'
}

/**
 * Una línea: quién y qué pasa. Si el título ya empieza por el nombre, no se repite.
 */
export function lineaDeToma(quien: string, titulo: string): string {
  const texto = titulo.trim()
  const nombre = quien.trim()
  if (nombre && texto.toLocaleLowerCase('es').startsWith(nombre.toLocaleLowerCase('es'))) return texto
  return nombre ? `${nombre} · ${texto}` : texto
}

/** La guía del ? comparte el almacenamiento con la pantalla enmarcada: se marca vista antes de cargarla. */
export function callarGuia(almacen: Pick<Storage, 'setItem'> = almacenSeguro()): void {
  for (const clave of CLAVES_RECORRIDO_VISTO) {
    try {
      almacen.setItem(clave, '1')
    } catch {
      /* sin almacenamiento: la guía puede asomarse, pero la toma sigue */
    }
  }
}

function almacenSeguro(): Pick<Storage, 'setItem'> {
  if (typeof window === 'undefined') return { setItem() {} }
  try {
    return window.localStorage
  } catch {
    return { setItem() {} }
  }
}
