import type { TipoRegistro } from '../components/tipo-registro'

export type AcentoSeccion = 'anil' | 'sol' | 'neutro'

export interface MetaSeccion {
  titulo: string
  migas: { texto: string; href?: string }[]
  acento: AcentoSeccion
  registro?: TipoRegistro
}

const MAPA: { prueba: (ruta: string) => boolean; meta: MetaSeccion }[] = [
  {
    prueba: (r) => r.startsWith('/panel/solicitudes/nueva'),
    meta: {
      titulo: 'Nueva solicitud',
      migas: [{ texto: 'Clientes' }, { texto: 'Solicitudes', href: '/panel' }, { texto: 'Nueva' }],
      acento: 'anil',
    },
  },
  {
    prueba: (r) => r === '/panel' || r.startsWith('/panel/solicitud'),
    meta: {
      titulo: 'Solicitudes',
      migas: [{ texto: 'Clientes' }, { texto: 'Solicitudes' }],
      acento: 'anil',
      registro: 'solicitud',
    },
  },
  {
    prueba: (r) => r.startsWith('/panel/calendario'),
    meta: { titulo: 'Calendario', migas: [{ texto: 'Clientes' }, { texto: 'Calendario' }], acento: 'anil' },
  },
  {
    prueba: (r) => r.startsWith('/panel/clientes/'),
    meta: {
      titulo: 'Ficha del cliente',
      migas: [{ texto: 'Clientes' }, { texto: 'Directorio', href: '/panel/clientes' }, { texto: 'Ficha' }],
      acento: 'anil',
    },
  },
  {
    prueba: (r) => r === '/panel/clientes',
    meta: { titulo: 'Clientes', migas: [{ texto: 'Clientes' }, { texto: 'Directorio' }], acento: 'anil' },
  },
  {
    prueba: (r) => r.startsWith('/panel/reportes'),
    meta: { titulo: 'Reportes', migas: [{ texto: 'General' }, { texto: 'Reportes' }], acento: 'neutro' },
  },
  {
    prueba: (r) => r.startsWith('/panel/equipo'),
    meta: { titulo: 'Agenda', migas: [{ texto: 'Clientes' }, { texto: 'Agenda' }], acento: 'anil' },
  },
  {
    prueba: (r) => r.startsWith('/panel/postulaciones'),
    meta: {
      titulo: 'Postulaciones',
      migas: [{ texto: 'Personal' }, { texto: 'Postulaciones' }],
      acento: 'sol',
      registro: 'postulacion',
    },
  },
  {
    prueba: (r) => r.startsWith('/panel/proveedores'),
    meta: {
      titulo: 'Personal',
      migas: [{ texto: 'Personal' }, { texto: 'Directorio' }],
      acento: 'sol',
    },
  },
  { prueba: (r) => r.startsWith('/panel/tarifario'), meta: { titulo: 'Tarifario', migas: [{ texto: 'Operación' }, { texto: 'Tarifario' }], acento: 'neutro' } },
  { prueba: (r) => r.startsWith('/panel/cobertura'), meta: { titulo: 'Cobertura', migas: [{ texto: 'Operación' }, { texto: 'Cobertura' }], acento: 'neutro' } },
  { prueba: (r) => r.startsWith('/panel/conversaciones'), meta: { titulo: 'Conversaciones', migas: [{ texto: 'Operación' }, { texto: 'Conversaciones' }], acento: 'anil' } },
  { prueba: (r) => r.startsWith('/panel/quejas'), meta: { titulo: 'Quejas', migas: [{ texto: 'Operación' }, { texto: 'Quejas' }], acento: 'anil' } },
  { prueba: (r) => r.startsWith('/panel/facturas'), meta: { titulo: 'Facturas', migas: [{ texto: 'Operación' }, { texto: 'Facturas' }], acento: 'neutro' } },
  { prueba: (r) => r.startsWith('/panel/liquidaciones'), meta: { titulo: 'Liquidaciones', migas: [{ texto: 'Personal' }, { texto: 'Liquidaciones' }], acento: 'sol' } },
  {
    prueba: (r) => r.startsWith('/panel/resumen'),
    meta: { titulo: 'Resumen', migas: [{ texto: 'General' }, { texto: 'Resumen' }], acento: 'neutro' },
  },
  {
    prueba: (r) => r.startsWith('/panel/bitacora'),
    meta: { titulo: 'Bitácora', migas: [{ texto: 'General' }, { texto: 'Bitácora' }], acento: 'neutro' },
  },
  {
    prueba: (r) => r.startsWith('/panel/cuenta'),
    meta: { titulo: 'Mis datos', migas: [{ texto: 'General' }, { texto: 'Mis datos' }], acento: 'neutro' },
  },
  {
    prueba: (r) => r.startsWith('/panel/ajustes'),
    meta: { titulo: 'Ajustes', migas: [{ texto: 'General' }, { texto: 'Ajustes' }], acento: 'neutro' },
  },
  {
    prueba: (r) => r.startsWith('/panel/ayuda'),
    meta: { titulo: 'Ayuda', migas: [{ texto: 'General' }, { texto: 'Ayuda' }], acento: 'neutro' },
  },
]

export function metaSeccion(ruta: string): MetaSeccion {
  const hit = MAPA.find((m) => m.prueba(ruta))
  return (
    hit?.meta ?? {
      titulo: 'Panel',
      migas: [{ texto: 'Panel' }],
      acento: 'neutro',
    }
  )
}

export function claseAcentoBorde(acento: AcentoSeccion): string {
  if (acento === 'anil') return 'border-t-anil'
  if (acento === 'sol') return 'border-t-sol'
  return 'border-t-transparent'
}