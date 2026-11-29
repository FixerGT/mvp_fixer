import type { Cliente, Propiedad, ServicioCatalogo, Solicitud } from '@fixer/domain'
import { SERVICIOS_INICIALES } from '@fixer/domain'

/**
 * Precios de EJEMPLO solo para la demo de Mi hogar.
 * No son tarifario real; en producción FIXO confirma los montos.
 */
export const PRECIOS_EJEMPLO_SERVICIOS: Record<string, number> = {
  'limpieza-basica': 28_000,
  'limpieza-recurrente': 26_000,
  'limpieza-profunda': 42_000,
  'limpieza-mudanza': 48_000,
}

export function serviciosConPreciosEjemplo(): ServicioCatalogo[] {
  return SERVICIOS_INICIALES.map((s) => ({
    ...s,
    precioDesdeCentavos: PRECIOS_EJEMPLO_SERVICIOS[s.id] ?? s.precioDesdeCentavos,
  }))
}

const TELEFONOS_DEMO = ['41230011', '52340022', '30220033', '33450066'] as const

/** Hash SHA-256 de la contraseña demo `fixer2026` (ver `CONTRASENA_DEMO_CLIENTES`). */
export const HASH_DEMO_CLIENTES = '6d1aba4e833557fe0071ee449d512dea36d3ec5369cb1bad9d78a37ce723217e'

function clienteDesdeSolicitud(s: Solicitud, id: string, correo: string | null): Cliente {
  return {
    id,
    nombre: s.cliente.nombre,
    telefono: s.cliente.telefono,
    correo,
    contrasenaHash: HASH_DEMO_CLIENTES,
  }
}

/** Clientes y propiedades de EJEMPLO alineados con solicitudes de la semilla. */
export function semillaHogar(
  hoy: string,
  solicitudes: Solicitud[],
): { clientes: Cliente[]; propiedades: Propiedad[] } {
  const iso = `${hoy}T12:00:00.000Z`
  const porTelefono = new Map<string, Solicitud>()
  for (const s of solicitudes) {
    if (!porTelefono.has(s.cliente.telefono)) porTelefono.set(s.cliente.telefono, s)
  }

  const clientes: Cliente[] = []
  const propiedades: Propiedad[] = []

  const defs: Array<{
    id: string
    telefono: (typeof TELEFONOS_DEMO)[number]
    correo: string | null
    lugares: Array<{
      id: string
      alias: string
      extras?: Partial<Propiedad>
    }>
  }> = [
    {
      id: 'cli-gabriela',
      telefono: '41230011',
      correo: 'gabriela.ejemplo@correo.demo',
      lugares: [
        {
          id: 'prop-gabriela-casa',
          alias: 'Casa principal',
          extras: {
            inmueble: {
              tipo: 'casa',
              habitaciones: 3,
              banos: 2,
              niveles: 2,
              mascotas: true,
              notas: 'Un perro tranquilo',
            },
            metrosCuadrados: 155,
            municipioId: 'guatemala',
            zona: 15,
            direccion: '13 calle 5-40, Vista Hermosa I',
            referencias: 'Portón negro',
          },
        },
        {
          id: 'prop-gabriela-terraza',
          alias: 'Terraza en zona 10',
          extras: {
            inmueble: {
              tipo: 'apartamento',
              habitaciones: 2,
              banos: 2,
              niveles: 1,
              mascotas: false,
              notas: '',
            },
            metrosCuadrados: 88,
            municipioId: 'guatemala',
            zona: 10,
            direccion: 'Diagonal 6, edificio Acrópolis, apto 502',
            referencias: 'Entrada por el lobby norte',
          },
        },
      ],
    },
    {
      id: 'cli-alejandro',
      telefono: '52340022',
      correo: null,
      lugares: [
        {
          id: 'prop-alejandro',
          alias: 'Casa San José',
          extras: {
            inmueble: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, notas: '' },
            metrosCuadrados: 95,
            municipioId: 'mixco',
            zona: 4,
            direccion: 'Residenciales San José, casa 12',
            referencias: 'Frente al parque',
          },
        },
      ],
    },
    {
      id: 'cli-sofia',
      telefono: '30220033',
      correo: 'sofia.ejemplo@correo.demo',
      lugares: [
        {
          id: 'prop-sofia-apto',
          alias: 'Apartamento Torre Sol',
          extras: {
            inmueble: { tipo: 'apartamento', habitaciones: 2, banos: 2, niveles: 1, mascotas: false, notas: '' },
            metrosCuadrados: 72,
            municipioId: 'guatemala',
            zona: 10,
            direccion: '4a avenida 12-59, edificio Torre Sol, apto 803',
            referencias: 'Avisar en garita',
          },
        },
        {
          id: 'prop-sofia-oficina',
          alias: 'Penthouse (demo)',
          extras: {
            inmueble: { tipo: 'apartamento', habitaciones: 3, banos: 3, niveles: 1, mascotas: true, notas: 'Gato' },
            metrosCuadrados: 120,
            municipioId: 'guatemala',
            zona: 14,
            direccion: 'Avenida Las Américas 9-50, apto 12A',
            referencias: 'Vista al boulevard',
          },
        },
      ],
    },
    {
      id: 'cli-luis',
      telefono: '33450066',
      correo: 'luis.ejemplo@correo.demo',
      lugares: [
        {
          id: 'prop-luis',
          alias: 'Casa El Milagro',
          extras: {
            inmueble: { tipo: 'casa', habitaciones: 2, banos: 1, niveles: 1, mascotas: false, notas: '' },
            metrosCuadrados: null,
            municipioId: 'mixco',
            zona: 2,
            direccion: '2a calle 3-15, colonia El Milagro',
            referencias: 'Casa celeste',
          },
        },
        {
          id: 'prop-luis-renta',
          alias: 'Casa que rento',
          extras: {
            inmueble: { tipo: 'casa', habitaciones: 3, banos: 2, niveles: 1, mascotas: false, notas: '' },
            metrosCuadrados: 110,
            municipioId: 'villa-nueva',
            zona: null,
            direccion: 'Colonia El Faro, lote 8',
            referencias: '',
          },
        },
        {
          id: 'prop-luis-mamá',
          alias: 'Casa de mamá',
          extras: {
            inmueble: { tipo: 'casa', habitaciones: 4, banos: 2, niveles: 2, mascotas: true, notas: '' },
            metrosCuadrados: 145,
            municipioId: 'guatemala',
            zona: 7,
            direccion: '12 calle 8-22, zona 7',
            referencias: 'Portón verde',
          },
        },
      ],
    },
  ]

  for (const d of defs) {
    const ref = porTelefono.get(d.telefono)
    if (!ref) continue
    clientes.push(clienteDesdeSolicitud(ref, d.id, d.correo))
    for (const lugar of d.lugares) {
      const ex = lugar.extras ?? {}
      const base: Propiedad = {
        id: lugar.id,
        clienteId: d.id,
        alias: lugar.alias,
        inmueble: ex.inmueble ?? ref.inmueble,
        metrosCuadrados: ex.metrosCuadrados ?? null,
        municipioId: ex.municipioId ?? ref.municipioId,
        zona: ex.zona !== undefined ? ex.zona : ref.zona,
        direccion: ex.direccion ?? ref.direccion,
        referencias: ex.referencias ?? ref.referencias,
        creadaEn: iso,
        actualizadaEn: iso,
      }
      propiedades.push(base)
    }
  }

  return { clientes, propiedades }
}