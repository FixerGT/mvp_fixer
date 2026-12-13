import {
  CORREO_ATENCION,
  DATOS_QUE_NO_PEDIMOS,
  FIXO_CONFIG,
  INVENTARIO_DATOS,
  RAZON_SOCIAL,
  VERSION_TERMINOS,
} from '@fixer/domain'
import type { DocumentoLegal } from './tipos'
import { VIGENTE_DESDE } from './terminos'

/**
 * Aviso de privacidad. La lista de datos sale de `INVENTARIO_DATOS`, la misma que muestra la pantalla
 * «Mis datos» de la cuenta: qué guardamos, para qué, quién lo ve y por cuánto tiempo. Así los dos
 * dicen siempre lo mismo. Lo que sigue abierto queda marcado «Pendiente de confirmar con FIXER».
 */

const numero = FIXO_CONFIG.whatsapp.numeroAtencion
const WHATSAPP = `${numero.slice(0, 4)}-${numero.slice(4)}`

export const PRIVACIDAD_FIXER: DocumentoLegal = {
  titulo: 'Política de privacidad',
  fechaActualizacion: `Vigente desde el ${VIGENTE_DESDE} · versión ${VERSION_TERMINOS}`,
  introduccion:
    'En Fixer cuidamos tus datos personales. Esta política explica qué información guardamos, para qué la usamos, quién la ve, cuánto tiempo la conservamos y cómo puedes pedirnos que la corrijamos, te la entreguemos o la eliminemos.',
  secciones: [
    {
      id: 'quienes-somos',
      titulo: '1. Quiénes somos',
      bloques: [
        {
          tipo: 'p',
          texto: `Fixer ofrece limpieza de casas en Guatemala y recibe postulaciones de personas que quieren trabajar con nosotros. El responsable de los datos es ${RAZON_SOCIAL} Puedes escribirnos por WhatsApp al ${WHATSAPP} o al correo ${CORREO_ATENCION}.`,
        },
      ],
    },
    {
      id: 'datos',
      titulo: '2. Qué datos guardamos',
      bloques: [
        {
          tipo: 'ul',
          items: INVENTARIO_DATOS.map(
            (d) => `${d.dato}. Para qué: ${d.paraQue} Quién lo ve: ${d.quienLoVe} Cuánto tiempo: ${d.cuantoTiempo}`,
          ),
        },
        { tipo: 'p', texto: `Lo que no pedimos: ${DATOS_QUE_NO_PEDIMOS.join(', ')}.` },
        {
          tipo: 'p',
          texto:
            'Para frenar envíos repetidos o abusivos guardamos durante una hora una versión codificada de tu dirección IP. No la usamos para identificarte.',
        },
        {
          tipo: 'p',
          texto:
            'No guardamos los datos de tu tarjeta: el pago se hace en el enlace de pago, con el proveedor de pagos, y a nosotros solo nos llega si quedó pagado.',
        },
      ],
    },
    {
      id: 'uso',
      titulo: '3. Para qué usamos tus datos',
      bloques: [
        {
          tipo: 'ul',
          items: [
            'Gestionar tu reserva, calcular el precio, coordinar el servicio y mandar a la persona indicada.',
            'Cobrar con tarjeta, emitir tu factura electrónica y atender garantías, daños y quejas.',
            'Avisarte de tu servicio por WhatsApp o por correo.',
            'Evaluar tu postulación, si te postulas para trabajar con nosotros.',
          ],
        },
        {
          tipo: 'p',
          texto:
            'No vendemos tus datos ni los usamos para otra cosa sin pedirte antes tu autorización. La base para usarlos es tu consentimiento, que nos das al crear tu cuenta o al enviar un formulario.',
        },
      ],
    },
    {
      id: 'conservacion',
      titulo: '4. Cuánto tiempo los conservamos',
      bloques: [
        {
          tipo: 'ul',
          items: [
            `DPI y documentos de verificación: se borran automáticamente a los ${FIXO_CONFIG.retencionDpiDias} días.`,
            'Chat de un servicio: se borra a los 90 días de cerrado.',
            'Cuenta y casas: mientras tengas tu cuenta. Si la borras, quitamos tu nombre, tu teléfono y tus casas.',
            'Montos y facturas de tus servicios: se conservan sin tus datos personales, porque la ley nos obliga a guardar los registros contables.',
            'Pendiente de confirmar con FIXER (con su abogado): el plazo exacto de conservación de las facturas y de los demás datos.',
          ],
        },
      ],
    },
    {
      id: 'almacenamiento',
      titulo: '5. Dónde y cómo los guardamos',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Los datos viven en una base de datos privada y los documentos y fotos, en un almacén privado sin dirección pública: solo se abren con enlaces que vencen en minutos y solo los ve quien tiene permiso. Nuestro equipo entra con un código de su teléfono y, en el caso de la administración, con un segundo paso.',
        },
      ],
    },
    {
      id: 'terceros',
      titulo: '6. Servicios de terceros',
      bloques: [
        {
          tipo: 'ul',
          items: [
            'WhatsApp (Meta): tus mensajes con nosotros pasan por WhatsApp y aplican sus condiciones. Nuestra asistente Sofía responde con ayuda de un modelo de inteligencia artificial: a ese servicio solo le llega tu nombre de pila y lo que escribes, nunca tu teléfono, tu dirección, tu DPI ni tu NIT.',
            'Pagos: el enlace de pago lo maneja el proveedor de pagos con tarjeta.',
            'Facturación: tu NIT y tu nombre llegan al certificador de facturas electrónicas (FEL).',
            'Correo: usamos un servicio de correo para avisarte y para el acuse de tus quejas.',
            'Mapas: si fijas tu casa en el mapa, se cargan mosaicos de OpenStreetMap, que puede recibir tu dirección IP.',
          ],
        },
      ],
    },
    {
      id: 'derechos',
      titulo: '7. Tus derechos',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Puedes ver los datos que tenemos de ti en «Mis datos», descargarlos en un archivo y borrar tu cuenta desde la misma pantalla. También puedes pedirnos, conforme a la legislación guatemalteca aplicable, que los corrijamos o dejemos de usarlos: escríbenos a los medios de contacto y te respondemos lo antes posible.',
        },
      ],
    },
    {
      id: 'seguridad',
      titulo: '8. Seguridad',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Aplicamos medidas técnicas y organizativas razonables: almacenamiento privado, acceso restringido por permisos, límites de intentos, copias de seguridad cifradas y eliminación automática de documentos sensibles. Ninguna medida es infalible, pero trabajamos para reducir los riesgos.',
        },
      ],
    },
    {
      id: 'menores',
      titulo: '9. Menores de edad',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Nuestros servicios y formularios son para personas adultas. No pedimos de forma intencional datos de menores de edad.',
        },
      ],
    },
    {
      id: 'cambios',
      titulo: '10. Cambios en esta política',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Si cambiamos esta política, publicaremos la nueva versión en esta página con su fecha y su número de versión.',
        },
      ],
    },
    {
      id: 'contacto',
      titulo: '11. Contacto',
      bloques: [{ tipo: 'p', texto: `WhatsApp: ${WHATSAPP} · Correo: ${CORREO_ATENCION}` }],
    },
  ],
}
