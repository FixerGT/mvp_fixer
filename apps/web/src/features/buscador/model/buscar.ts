import {
  ETIQUETA_ESTADO,
  type Cliente,
  type Estado,
  type Postulacion,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'

function normalizarBusqueda(texto: string): string {
  const t = texto.trim()
  return /^[\d\s-]+$/.test(t) ? t.replace(/\D/g, '') : t
}

export type TipoResultado = 'solicitud' | 'proveedor' | 'postulacion' | 'pagina' | 'ayuda'

export type RangoFecha = 'cualquiera' | 'hoy' | '7d' | '30d'

export interface PaginaPanel {
  id: string
  titulo: string
  href: string
  palabrasClave: string
}

export interface PreguntaAyuda {
  id: string
  pregunta: string
  respuesta: string
  palabrasClave: string
}

export interface ResultadoBusqueda {
  id: string
  tipo: TipoResultado
  titulo: string
  subtitulo?: string
  href: string
  estado?: Estado
  fecha?: string
  puntaje: number
}

export interface FiltrosBusqueda {
  texto: string
  tipos: Set<TipoResultado>
  estados: Set<Estado>
  rango: RangoFecha
  hoy: string
}

function sinAcentos(s: string) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

function coincide(haystack: string, needle: string) {
  const n = sinAcentos(normalizarBusqueda(needle))
  if (!n) return true
  return sinAcentos(haystack).includes(n)
}

function puntajeTexto(haystack: string, needle: string): number {
  const n = sinAcentos(normalizarBusqueda(needle))
  if (!n) return 1
  const h = sinAcentos(haystack)
  if (h === n) return 100
  if (h.startsWith(n)) return 80
  if (h.includes(n)) return 50
  return 0
}

function cumpleRango(fecha: string | undefined, rango: RangoFecha, hoy: string): boolean {
  if (rango === 'cualquiera' || !fecha) return true
  const tHoy = Date.parse(`${hoy}T00:00:00Z`)
  const t = Date.parse(`${fecha}T00:00:00Z`)
  const dias = (tHoy - t) / 86_400_000
  if (rango === 'hoy') return dias === 0
  if (rango === '7d') return dias >= 0 && dias <= 7
  if (rango === '30d') return dias >= 0 && dias <= 30
  return true
}

export function buscar(
  filtros: FiltrosBusqueda,
  datos: {
    solicitudes: readonly Solicitud[]
    clientes: readonly Cliente[]
    proveedores: readonly Proveedor[]
    postulaciones: readonly Postulacion[]
    paginas: readonly PaginaPanel[]
    ayuda: readonly PreguntaAyuda[]
  },
): ResultadoBusqueda[] {
  const resultados: ResultadoBusqueda[] = []
  const { texto, tipos, estados, rango, hoy } = filtros

  if (tipos.has('solicitud')) {
    for (const s of datos.solicitudes) {
      if (estados.size && !estados.has(s.estado)) continue
      if (!cumpleRango(s.fecha, rango, hoy)) continue
      const cliente =
        datos.clientes.find((c) => c.id === s.clienteId) ?? ({ nombre: 'Cliente', telefono: '' } as Cliente)
      const blob = [s.codigo, cliente.nombre, cliente.telefono, ETIQUETA_ESTADO[s.estado]].join(' ')
      if (!coincide(blob, texto)) continue
      const puntaje = Math.max(
        puntajeTexto(s.codigo, texto),
        puntajeTexto(cliente.nombre, texto),
        puntajeTexto(cliente.telefono, texto),
      )
      resultados.push({
        id: `sol-${s.id}`,
        tipo: 'solicitud',
        titulo: `${s.codigo} · ${cliente.nombre}`,
        subtitulo: ETIQUETA_ESTADO[s.estado],
        href: `/panel/solicitud/${s.id}`,
        estado: s.estado,
        fecha: s.fecha,
        puntaje,
      })
    }
  }

  if (tipos.has('proveedor')) {
    for (const p of datos.proveedores) {
      const blob = [p.nombre, p.telefono, p.municipios.join(' ')].join(' ')
      if (!coincide(blob, texto)) continue
      resultados.push({
        id: `prov-${p.id}`,
        tipo: 'proveedor',
        titulo: p.nombre,
        subtitulo: p.telefono,
        href: '/panel/proveedores',
        puntaje: puntajeTexto(p.nombre, texto),
      })
    }
  }

  if (tipos.has('postulacion')) {
    for (const p of datos.postulaciones) {
      const blob = [p.nombre, p.referencia ?? '', p.telefono].join(' ')
      if (!coincide(blob, texto)) continue
      resultados.push({
        id: `post-${p.id}`,
        tipo: 'postulacion',
        titulo: p.nombre,
        subtitulo: p.referencia ?? p.telefono,
        href: `/panel/postulaciones?elegida=${p.id}`,
        puntaje: puntajeTexto(p.nombre, texto),
      })
    }
  }

  if (tipos.has('pagina')) {
    for (const p of datos.paginas) {
      const blob = `${p.titulo} ${p.palabrasClave}`
      if (!coincide(blob, texto)) continue
      resultados.push({
        id: `pag-${p.id}`,
        tipo: 'pagina',
        titulo: p.titulo,
        href: p.href,
        puntaje: puntajeTexto(p.titulo, texto),
      })
    }
  }

  if (tipos.has('ayuda')) {
    for (const p of datos.ayuda) {
      const blob = `${p.pregunta} ${p.respuesta} ${p.palabrasClave}`
      if (!coincide(blob, texto)) continue
      resultados.push({
        id: `faq-${p.id}`,
        tipo: 'ayuda',
        titulo: p.pregunta,
        href: '/panel/ayuda',
        puntaje: puntajeTexto(p.pregunta, texto),
      })
    }
  }

  return resultados.sort((a, b) => b.puntaje - a.puntaje || a.titulo.localeCompare(b.titulo, 'es'))
}

export function resaltar(texto: string, consulta: string): string {
  const n = sinAcentos(normalizarBusqueda(consulta))
  if (!n) return texto
  const h = sinAcentos(texto)
  const i = h.indexOf(n)
  if (i < 0) return texto
  return `${texto.slice(0, i)}⟨${texto.slice(i, i + consulta.length)}⟩${texto.slice(i + consulta.length)}`
}