import {
  CORREO_ATENCION,
  FIXO_CONFIG,
  NECESITAMOS_DE_TI,
  POLITICAS_CLIENTE,
  RAZON_SOCIAL,
  TARIFARIO_VIGENTE,
  VERSION_TERMINOS,
  formatoQ,
  garantiaTexto,
  politicasCliente,
  zonasTexto,
} from '@fixer/domain'
import type { BloqueLegal, DocumentoLegal } from './tipos'

/**
 * Términos y condiciones. Los plazos, porcentajes y montos salen de las mismas políticas y del
 * mismo tarifario que usan el sitio, el pedido y Sofía (`@fixer/domain`): si cambia una política,
 * cambia aquí sin tocar el texto. Lo que la base de conocimiento no resuelve queda marcado
 * «Pendiente de confirmar con FIXER» y lo revisa un abogado antes de salir (docs/revision-manual.md).
 */

const numero = FIXO_CONFIG.whatsapp.numeroAtencion
const WHATSAPP = `${numero.slice(0, 4)}-${numero.slice(4)}`
const g = POLITICAS_CLIENTE.garantia
const t = TARIFARIO_VIGENTE

const lista = (puntos: string[]): BloqueLegal => ({ tipo: 'ul', items: puntos })
const parrafo = (texto: string): BloqueLegal => ({ tipo: 'p', texto })

const politicas = politicasCliente()
const garantia = garantiaTexto()
const punto = (titulo: string) => politicas.find((p) => p.titulo === titulo)?.puntos ?? []

export const VIGENTE_DESDE = '15 de diciembre de 2026'

export const TERMINOS_FIXER: DocumentoLegal = {
  titulo: 'Términos y condiciones',
  fechaActualizacion: `Vigentes desde el ${VIGENTE_DESDE} · versión ${VERSION_TERMINOS}`,
  introduccion:
    'Estos términos explican cómo funciona Fixer, qué puedes esperar al reservar una limpieza o al postularte para trabajar con nosotros, y qué esperamos de ti. Al reservar o usar los formularios de este sitio los aceptas.',
  secciones: [
    {
      id: 'quienes-somos',
      titulo: '1. Quiénes somos',
      bloques: [
        parrafo(
          `Fixer es un servicio de limpieza de casas y apartamentos en Guatemala, operado por ${RAZON_SOCIAL} Puedes escribirnos por WhatsApp al ${WHATSAPP} o al correo ${CORREO_ATENCION}.`,
        ),
      ],
    },
    {
      id: 'el-servicio',
      titulo: '2. El servicio',
      bloques: [
        parrafo(
          `Fixer ofrece limpieza de casas y apartamentos. Hoy llegamos a ${zonasTexto(t)}. Trabajamos de lunes a sábado; los domingos se reservan con al menos ${t.horasAnticipacionDomingo} horas de anticipación y tienen su propia tarifa.`,
        ),
        parrafo(
          'Las limpiezas las hacen profesionales independientes, con contrato civil. Fixer verifica a cada persona, coordina tu reserva, cobra el servicio y responde por la garantía y por los daños, como se explica más abajo.',
        ),
      ],
    },
    {
      id: 'reserva',
      titulo: '3. Cómo se reserva',
      bloques: [
        parrafo(
          'Eliges el paquete, la fecha y el turno, y ves el total antes de confirmar. Tu reserva queda confirmada cuando pagas. Antes de eso dice «Falta el pago» y no tiene a nadie asignado.',
        ),
        parrafo(
          'Si tu casa tiene dos niveles o el trabajo no cabe en el turno, nuestro equipo te confirma el precio antes de cerrar la reserva. Hasta que lo aceptes no se cobra nada.',
        ),
      ],
    },
    {
      id: 'precios',
      titulo: '4. Precios y factura',
      bloques: [
        lista([
          `Los precios son por servicio e incluyen el IVA (${t.ivaPorcentaje} %). No tienen recargo por pagar con tarjeta.`,
          'El precio que aceptas es el que pagas: no cambia después, aunque actualicemos nuestra lista de precios.',
          `Una hora adicional de trabajo, cuando el equipo la agrega en una cotización, cuesta ${formatoQ(t.horaExtraCentavos.semana)}.`,
          'Por ahora no manejamos descuentos.',
          'Emitimos factura electrónica (FEL) a nombre del NIT que nos des, o a consumidor final.',
        ]),
      ],
    },
    {
      id: 'pago',
      titulo: '5. Pago',
      bloques: [
        lista([
          'Solo se paga con tarjeta, con un enlace de pago que te mandamos. No recibimos transferencias, depósitos ni efectivo.',
          'Nunca te pedimos el número de tu tarjeta por WhatsApp, por correo ni en este sitio. Si alguien lo hace a nombre de Fixer, no es Fixer.',
          'Si tienes saldo a favor, puedes usarlo para pagar; el enlace se arma solo por la diferencia.',
          'La propina es opcional y va completa para la persona que te atendió; se paga con otro enlace.',
        ]),
      ],
    },
    {
      id: 'esperamos',
      titulo: '6. Lo que esperamos de ti',
      bloques: [
        lista([...NECESITAMOS_DE_TI]),
        parrafo('Darnos información verdadera y completa: dirección, referencias, descripción de tu casa y datos de contacto.'),
      ],
    },
    {
      id: 'cancelaciones',
      titulo: '7. Cancelaciones, reprogramaciones y retracto',
      bloques: [
        lista(punto('Cancelar y reprogramar')),
        parrafo('Si nadie abre:'),
        lista(punto('Si nadie abre')),
        parrafo('Si Fixer falla:'),
        lista(punto('Si Fixer falla')),
        parrafo(
          'Pendiente de confirmar con FIXER (con su abogado): cuál regla manda cuando el retracto y la cancelación con menos de 24 horas coinciden. Mientras tanto, aplica la que más te favorece.',
        ),
      ],
    },
    {
      id: 'garantia',
      titulo: '8. Garantía, daños y quejas',
      bloques: [
        ...garantia.flatMap((p): BloqueLegal[] => [parrafo(`${p.titulo}:`), lista(p.puntos)]),
        parrafo(`Para cualquier reclamo puedes escribir a ${CORREO_ATENCION} o hacerlo desde tu cuenta.`),
      ],
    },
    {
      id: 'postulacion',
      titulo: '9. Si te postulas para trabajar con Fixer',
      bloques: [
        lista([
          'Enviar tu postulación no garantiza que te contratemos ni que tengas servicios asignados.',
          'Para entrar verificamos tu DPI, tus antecedentes penales y policíacos, dos referencias y una prueba práctica, y firmas un contrato civil. Postularte no tiene costo.',
          'La información de tu postulación y tu CV debe ser verdadera.',
          'Puedes negarte a cualquier tarea que consideres riesgosa.',
        ]),
      ],
    },
    {
      id: 'uso-sitio',
      titulo: '10. Uso del sitio',
      bloques: [
        parrafo(
          'Te pedimos usar el sitio de forma lícita y de buena fe: no enviar información falsa, ni archivos dañinos, ni intentar interferir con su funcionamiento. Los archivos permitidos son JPG, PNG, WEBP o PDF (y DOC o DOCX para CV), de hasta 5 MB cada uno.',
        ),
      ],
    },
    {
      id: 'propiedad',
      titulo: '11. Propiedad intelectual',
      bloques: [
        parrafo(
          'El nombre Fixer, su logotipo, los textos y el diseño de este sitio pertenecen a Fixer o a sus licenciantes. No puedes copiarlos ni usarlos sin autorización.',
        ),
      ],
    },
    {
      id: 'responsabilidad',
      titulo: '12. Límites de responsabilidad',
      bloques: [
        parrafo(
          `Por los daños que ocurran durante un servicio, Fixer repara, repone o paga hasta ${formatoQ(g.topeDanosCentavos)} por servicio, si los reportas dentro de ${g.horasVentana} horas y con fotos. Fixer no es responsable por información incorrecta o incompleta que se nos dé, ni por situaciones fuera de su control razonable.`,
        ),
        parrafo('Pendiente de confirmar con FIXER (con su abogado): el alcance de la responsabilidad más allá de ese tope.'),
      ],
    },
    {
      id: 'datos',
      titulo: '13. Tus datos',
      bloques: [parrafo('Cómo usamos y protegemos tus datos personales se explica en nuestra Política de privacidad (/privacidad).')],
    },
    {
      id: 'cambios',
      titulo: '14. Cambios en estos términos',
      bloques: [
        parrafo(
          'Podemos actualizar estos términos. La versión vigente es siempre la publicada en esta página, con su fecha y su número de versión. Guardamos la versión que aceptaste al crear tu cuenta.',
        ),
      ],
    },
    {
      id: 'ley',
      titulo: '15. Ley aplicable',
      bloques: [
        parrafo(
          'Estos términos se rigen por las leyes de la República de Guatemala. Pendiente de confirmar con FIXER: los tribunales competentes.',
        ),
      ],
    },
    {
      id: 'contacto',
      titulo: '16. Contacto',
      bloques: [parrafo(`WhatsApp: ${WHATSAPP} · Correo: ${CORREO_ATENCION}`)],
    },
  ],
}
