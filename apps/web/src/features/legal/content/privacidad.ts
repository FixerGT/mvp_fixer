import type { DocumentoLegal } from './tipos'

/** Texto literal de docs/legal/privacidad-fixer-gt.md */
export const PRIVACIDAD_FIXER: DocumentoLegal = {
  titulo: 'Política de privacidad',
  fechaActualizacion: '23 de noviembre de 2026',
  introduccion:
    'En FIXER cuidamos tus datos personales. Esta política explica qué información pedimos en este sitio, para qué la usamos, cómo la protegemos y cómo puedes pedirnos que la corrijamos o la eliminemos.',
  secciones: [
    {
      id: 'quienes-somos',
      titulo: '1. Quiénes somos',
      bloques: [
        {
          tipo: 'p',
          texto:
            'FIXER ofrece servicios de limpieza doméstica en Guatemala y recibe postulaciones de personas que desean colaborar con nosotros. El responsable de los datos es FIXER, representada legalmente por Edgar Patzan. Puedes escribirnos por WhatsApp al 3000-3380 o al correo edgar.43400@gmail.com [confirmar contacto de privacidad].',
        },
      ],
    },
    {
      id: 'datos',
      titulo: '2. Qué datos recopilamos',
      bloques: [
        { tipo: 'p', texto: 'Si solicitas una cotización:' },
        {
          tipo: 'ul',
          items: [
            'Nombre, teléfono o WhatsApp y, si quieres, correo electrónico.',
            'Dirección, referencias para ubicar el lugar y, solo si tú lo autorizas, tu ubicación GPS.',
            'Descripción de lo que necesitas, fotos opcionales, fecha y horario preferidos.',
            'Si pagas por transferencia bancaria: el comprobante de pago y el DPI de la persona titular de la cuenta.',
          ],
        },
        { tipo: 'p', texto: 'Si te postulas para trabajar con FIXER:' },
        {
          tipo: 'ul',
          items: [
            'Nombre, teléfono o WhatsApp, correo electrónico opcional y municipio donde resides.',
            'Experiencia, disponibilidad, una breve descripción sobre ti y tu CV.',
          ],
        },
        {
          tipo: 'p',
          texto:
            'Datos técnicos: para evitar envíos repetidos o abusivos guardamos durante una hora una versión codificada de tu dirección IP. No usamos esa información para identificarte.',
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
            'Gestionar tu solicitud, confirmar disponibilidad, alcance y precio, y coordinar el servicio.',
            'Validar el pago por transferencia.',
            'Evaluar tu postulación y contactarte si hay una oportunidad.',
          ],
        },
        {
          tipo: 'p',
          texto:
            'No vendemos tus datos ni los usamos para fines distintos a los indicados aquí sin pedirte antes tu autorización. La base para usarlos es tu consentimiento, que nos das al marcar la casilla de autorización en cada formulario.',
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
            'DPI: se elimina automáticamente a los 30 días de recibido.',
            'Demás datos de solicitudes y postulaciones: los conservamos [plazo por definir con el cliente] o mientras sean necesarios para las finalidades descritas. Puedes pedir su eliminación en cualquier momento.',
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
            'Los datos y los documentos que envías se guardan en un espacio privado del servidor, al que solo accede el equipo autorizado de FIXER. Los documentos no tienen dirección pública en internet. Cuando recibimos una solicitud o una postulación, el equipo de FIXER recibe un aviso por correo electrónico, y en el caso de las postulaciones el CV va adjunto.',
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
            'WhatsApp: al final de la solicitud se abre WhatsApp con un resumen que tú revisas y envías. Desde ese momento aplican las condiciones y la política de privacidad de WhatsApp.',
            'Hosting y correo: el sitio y el correo funcionan sobre servicios de SiteGround.',
            'Tipografías: el sitio carga sus fuentes desde Google Fonts, por lo que Google puede recibir tu dirección IP al mostrarlas.',
            'Mapas: si compartes tu ubicación, el equipo de FIXER puede abrirla en Google Maps.',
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
            'Puedes pedirnos, conforme a la legislación guatemalteca aplicable, que te mostremos los datos que tenemos de ti, los corrijamos, los eliminemos o dejemos de usarlos. Escríbenos por los medios de contacto indicados y te responderemos lo antes posible.',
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
            'Aplicamos medidas técnicas y organizativas razonables para proteger tu información: almacenamiento privado de documentos, acceso restringido, límites de tamaño y tipo de archivo y eliminación automática del DPI. Ningún sistema es completamente infalible, pero trabajamos para reducir los riesgos.',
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
            'Nuestros servicios y formularios están dirigidos a personas adultas. No pedimos de forma intencional datos de menores de edad.',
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
            'Si cambiamos esta política, publicaremos la nueva versión en esta página con su fecha de actualización.',
        },
      ],
    },
    {
      id: 'contacto',
      titulo: '11. Contacto',
      bloques: [
        {
          tipo: 'p',
          texto: 'WhatsApp: 3000-3380 · Correo: edgar.43400@gmail.com [confirmar]',
        },
      ],
    },
  ],
}