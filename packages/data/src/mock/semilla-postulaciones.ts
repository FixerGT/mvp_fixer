import {
  aleatorioReferencia,
  referenciaPostulacion,
  sumarDias,
} from '@fixer/domain'
import type { Postulacion } from '@fixer/domain'

/** Postulaciones de EJEMPLO (nombres y teléfonos ficticios). Lo llena el frente "postulaciones". */
export function semillaPostulaciones(hoy: string): Postulacion[] {
  const actor = (tipo: 'agente' | 'admin', nombre: string) => ({
    tipo,
    id: `u-${nombre.toLowerCase().replace(' ', '-')}`,
    nombre,
  })
  const lucia = actor('agente', 'lucia')
  const andrea = actor('admin', 'andrea')

  // Fechas relativas a hoy
  const hace = (dias: number) => `${sumarDias(hoy, -dias)}T12:00:00.000Z`

  function base(
    id: string,
    dias: number,
    nombre: string,
    telefono: string,
    municipioId: Postulacion['municipioId'],
    experiencia: Postulacion['experiencia'],
    disponibilidad: string[],
    sobreTi: string,
    cv: Postulacion['cv'],
    etapa: Postulacion['etapa'],
    extra: Partial<Postulacion> = {},
  ): Postulacion {
    const creadaEn = hace(dias)
    const ref = referenciaPostulacion(sumarDias(hoy, -dias), aleatorioReferencia())
    return {
      id,
      referencia: ref,
      creadaEn,
      actualizadaEn: creadaEn,
      etapa,
      nombre,
      telefono,
      correo: null,
      municipioId,
      experiencia,
      disponibilidad,
      sobreTi,
      cv,
      privacidadAceptadaEn: creadaEn,
      notas: [],
      historial: [{ etapa: 'nueva', en: creadaEn, por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } }],
      motivoRechazo: null,
      proveedorId: null,
      ...extra,
    }
  }

  const p1 = base(
    'po-01', 9,
    'Francisca Tahay Soc', '54110011',
    'mixco', 'Más de 5 años',
    ['Mañana 8:00–12:00', 'Fin de semana'],
    'Llevo seis años haciendo limpieza en casas y apartamentos del área de Mixco. Me gusta dejar los baños impecables.',
    null,
    'nueva',
  )

  const p2 = base(
    'po-02', 8,
    'Reyna Chávez López', '55220022',
    'guatemala', '3 a 5 años',
    ['Tarde 12:00–17:00'],
    'Trabajo limpiando casas en zona 15 y zona 16 desde hace cuatro años. Tengo referencias de familias.',
    { nombreArchivo: 'cv-reyna.pdf', tipoMime: 'application/pdf', tamanoBytes: 180_000 },
    'nueva',
  )

  const p3 = base(
    'po-03', 7,
    'Lucrecia Ajú Tut', '58330033',
    'villa-nueva', '1 a 3 años',
    ['Mañana 8:00–12:00', 'Tarde 12:00–17:00'],
    'He trabajado en limpieza de apartamentos en Villa Nueva. Soy puntual y muy cuidadosa con los objetos del hogar.',
    null,
    'en_revision',
    {
      actualizadaEn: hace(6),
      historial: [
        { etapa: 'nueva', en: hace(7), por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } },
        { etapa: 'en_revision', en: hace(6), por: lucia },
      ],
      notas: [{ texto: 'Perfil interesante para zona sur.', por: lucia, en: hace(6) }],
    },
  )

  const p4 = base(
    'po-04', 6,
    'Dolores Cuxum Pérez', '56440044',
    'guatemala', 'Más de 5 años',
    ['Mañana 8:00–12:00'],
    'Más de ocho años haciendo limpiezas generales y post-mudanza. Cuento con mis propios insumos para trabajar.',
    { nombreArchivo: 'hoja-de-vida-dolores.docx', tipoMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', tamanoBytes: 85_000 },
    'en_revision',
    {
      actualizadaEn: hace(5),
      historial: [
        { etapa: 'nueva', en: hace(6), por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } },
        { etapa: 'en_revision', en: hace(5), por: lucia },
      ],
    },
  )

  const p5 = base(
    'po-05', 5,
    'Sandra Morales Yat', '53550055',
    'mixco', '1 a 3 años',
    ['Tarde 12:00–17:00', 'Fin de semana'],
    'Tengo dos años limpiando casas en Mixco. Puedo adaptarme al horario que necesiten.',
    null,
    'entrevista',
    {
      actualizadaEn: hace(3),
      historial: [
        { etapa: 'nueva', en: hace(5), por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } },
        { etapa: 'en_revision', en: hace(4), por: lucia },
        { etapa: 'entrevista', en: hace(3), por: lucia },
      ],
      notas: [
        { texto: 'Llamar jueves a las 10 a. m.', por: lucia, en: hace(4) },
        { texto: 'Entrevista agendada para el viernes.', por: andrea, en: hace(3) },
      ],
    },
  )

  const p6 = base(
    'po-06', 4,
    'Petrona Xicará Tzoc', '51660066',
    'san-miguel-petapa', '3 a 5 años',
    ['Mañana 8:00–12:00', 'Fin de semana'],
    'Llevo cuatro años trabajando en el sur de Guatemala. Me especializo en limpieza profunda y de mudanza.',
    { nombreArchivo: 'cv-petrona.jpg', tipoMime: 'image/jpeg', tamanoBytes: 220_000 },
    'entrevista',
    {
      actualizadaEn: hace(2),
      historial: [
        { etapa: 'nueva', en: hace(4), por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } },
        { etapa: 'en_revision', en: hace(3), por: andrea },
        { etapa: 'entrevista', en: hace(2), por: andrea },
      ],
    },
  )

  const p7 = base(
    'po-07', 10,
    'Hilda Tzul Cumes', '57770077',
    'guatemala', 'Más de 5 años',
    ['Mañana 8:00–12:00', 'Tarde 12:00–17:00'],
    'Regresé de México el año pasado y busco trabajo estable cerca de mi casa en zona 7. Tengo buenas referencias.',
    null,
    'aprobada',
    {
      actualizadaEn: hace(2),
      proveedorId: 'p-hilda',
      historial: [
        { etapa: 'nueva', en: hace(10), por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } },
        { etapa: 'en_revision', en: hace(8), por: lucia },
        { etapa: 'entrevista', en: hace(6), por: lucia },
        { etapa: 'aprobada', en: hace(2), por: andrea },
      ],
      notas: [
        { texto: 'Excelente referencia de su empleadora anterior.', por: lucia, en: hace(7) },
        { texto: 'Aprobada. Se crea su perfil de proveedora.', por: andrea, en: hace(2) },
      ],
    },
  )

  const p8 = base(
    'po-08', 8,
    'Blanca Yax Sicán', '52880088',
    'fraijanes', 'Menos de 1 año',
    ['Fin de semana'],
    'Estoy empezando y quiero aprender bien. Los fines de semana tengo disponibilidad completa.',
    null,
    'rechazada',
    {
      actualizadaEn: hace(5),
      motivoRechazo: 'Por ahora no tenemos demanda en Fraijanes los fines de semana. Se le invita a repostularse cuando ampliemos cobertura.',
      historial: [
        { etapa: 'nueva', en: hace(8), por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } },
        { etapa: 'en_revision', en: hace(7), por: lucia },
        { etapa: 'rechazada', en: hace(5), por: lucia },
      ],
    },
  )

  const p9 = base(
    'po-09', 3,
    'Rosa Tzep Toj', '59990099',
    'chinautla', '1 a 3 años',
    ['Mañana 8:00–12:00'],
    'Trabajo limpiando en Chinautla. Puedo trabajar de lunes a sábado en la mañana.',
    null,
    'rechazada',
    {
      actualizadaEn: hace(1),
      motivoRechazo: 'Zona sin cobertura activa por ahora.',
      historial: [
        { etapa: 'nueva', en: hace(3), por: { tipo: 'cliente', id: 'cliente-web', nombre: 'Cliente' } },
        { etapa: 'rechazada', en: hace(1), por: andrea },
      ],
    },
  )

  const p10 = base(
    'po-10', 1,
    'Micaela Soc Ramos', '58100010',
    'villa-canales', '3 a 5 años',
    ['Tarde 12:00–17:00', 'Fin de semana'],
    'Llevo tres años haciendo limpieza en casas de Villa Canales. También hice post-mudanza en un par de ocasiones.',
    { nombreArchivo: 'micaela-cv.png', tipoMime: 'image/png', tamanoBytes: 310_000 },
    'nueva',
  )

  return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10]
}
