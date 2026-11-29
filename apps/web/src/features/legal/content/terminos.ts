import type { DocumentoLegal } from './tipos'

/** Texto literal de docs/legal/terminos-fixer-gt.md */
export const TERMINOS_FIXER: DocumentoLegal = {
  titulo: 'Términos y condiciones',
  fechaActualizacion: '23 de noviembre de 2026',
  introduccion:
    'Estos términos explican cómo funciona el sitio de FIXER, qué puedes esperar al solicitar un servicio o al postularte para trabajar con nosotros, y qué esperamos de ti. Al usar los formularios de este sitio aceptas estos términos.',
  secciones: [
    {
      id: 'quienes-somos',
      titulo: '1. Quiénes somos',
      bloques: [
        {
          tipo: 'p',
          texto:
            'FIXER es un servicio de limpieza doméstica en Guatemala. La empresa responsable es FIXER, representada legalmente por Edgar Patzan. Puedes contactarnos por WhatsApp al 3000-3380 o al correo edgar.43400@gmail.com [confirmar].',
        },
      ],
    },
    {
      id: 'el-servicio',
      titulo: '2. El servicio',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Actualmente FIXER ofrece únicamente limpieza doméstica en casas y apartamentos del área de Guatemala indicada en el formulario. Este sitio sirve para solicitar una cotización y para que personas interesadas compartan su perfil con FIXER.',
        },
      ],
    },
    {
      id: 'cotizacion',
      titulo: '3. Solicitar una cotización no confirma el servicio',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Al enviar el formulario de cotización registramos tu solicitud y abrimos WhatsApp con un resumen que tú revisas y envías. Ese envío no es una reserva ni confirma el servicio. FIXER validará la disponibilidad, el alcance y el precio final contigo antes de confirmar.',
        },
      ],
    },
    {
      id: 'precios',
      titulo: '4. Precios',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Los precios que ves en el formulario son precios iniciales ("desde"). La tarifa final se confirma según el área, el estado del lugar, la ubicación y los insumos de limpieza elegidos. No cobramos cargos que no hayamos acordado contigo antes del servicio.',
        },
      ],
    },
    {
      id: 'pago',
      titulo: '5. Pago',
      bloques: [
        {
          tipo: 'ul',
          items: [
            'El pago se realiza por transferencia bancaria a la cuenta de FIXER, cuando se confirma el precio. Los datos de la cuenta se muestran en el paso de pago del formulario.',
            'Para validar la transferencia pedimos el comprobante de pago y el DPI de la persona titular de la cuenta. El DPI se elimina automáticamente a los 30 días.',
            'FIXER no recibe pagos en efectivo ni te pide números de tarjeta por este sitio ni por WhatsApp.',
            'El pago con tarjeta no está disponible por ahora.',
          ],
        },
      ],
    },
    {
      id: 'esperamos',
      titulo: '6. Lo que esperamos de ti',
      bloques: [
        {
          tipo: 'ul',
          items: [
            'Darnos información verdadera y completa: dirección, referencias, descripción y datos de contacto.',
            'Facilitar el acceso al lugar en la fecha y horario acordados y avisarnos de cualquier condición importante.',
            'Tener autorización para compartir los documentos que nos envías, en especial el DPI.',
          ],
        },
      ],
    },
    {
      id: 'cancelaciones',
      titulo: '7. Cancelaciones y reprogramaciones',
      bloques: [
        {
          tipo: 'p',
          texto: '[política de cancelación y reprogramación, por definir con el cliente]',
        },
      ],
    },
    {
      id: 'calidad',
      titulo: '8. Calidad y reclamos',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Si el servicio no cumple lo acordado, escríbenos lo antes posible por WhatsApp o correo para revisarlo contigo. [plazo para reclamos y forma de resolverlos, por definir con el cliente]',
        },
      ],
    },
    {
      id: 'postulacion',
      titulo: '9. Si te postulas para trabajar con FIXER',
      bloques: [
        {
          tipo: 'ul',
          items: [
            'Enviar tu postulación no garantiza que te contratemos ni que tengas servicios asignados.',
            'Revisamos las postulaciones y te contactaremos si hay una oportunidad que coincida con tu perfil, disponibilidad y zona.',
            'La información de tu postulación y tu CV debe ser verdadera.',
            '[confirmar: postularse no tiene costo]',
          ],
        },
      ],
    },
    {
      id: 'uso-sitio',
      titulo: '10. Uso del sitio',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Te pedimos usar el sitio de forma lícita y de buena fe: no enviar información falsa, ni archivos dañinos, ni intentar interferir con su funcionamiento. Los archivos permitidos son JPG, PNG, WEBP o PDF (y DOC o DOCX para CV), de hasta 5 MB cada uno.',
        },
      ],
    },
    {
      id: 'propiedad',
      titulo: '11. Propiedad intelectual',
      bloques: [
        {
          tipo: 'p',
          texto:
            'El nombre FIXER, su logotipo, los textos y el diseño de este sitio pertenecen a FIXER o a sus licenciantes. No puedes copiarlos ni usarlos sin autorización.',
        },
      ],
    },
    {
      id: 'responsabilidad',
      titulo: '12. Límites de responsabilidad',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Trabajamos para prestar un servicio cuidadoso y responsable. FIXER no es responsable por información incorrecta o incompleta que se nos proporcione, ni por situaciones fuera de su control razonable. [alcance de la responsabilidad ante daños, por revisar con el cliente]',
        },
      ],
    },
    {
      id: 'datos',
      titulo: '13. Tus datos',
      bloques: [
        {
          tipo: 'p',
          texto: 'Cómo usamos y protegemos tus datos personales se explica en nuestra Política de privacidad (/privacidad).',
        },
      ],
    },
    {
      id: 'cambios',
      titulo: '14. Cambios en estos términos',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Podemos actualizar estos términos. La versión vigente es siempre la publicada en esta página, con su fecha de actualización.',
        },
      ],
    },
    {
      id: 'ley',
      titulo: '15. Ley aplicable',
      bloques: [
        {
          tipo: 'p',
          texto:
            'Estos términos se rigen por las leyes de la República de Guatemala. [jurisdicción o tribunales competentes, por confirmar]',
        },
      ],
    },
    {
      id: 'contacto',
      titulo: '16. Contacto',
      bloques: [
        {
          tipo: 'p',
          texto: 'WhatsApp: 3000-3380 · Correo: edgar.43400@gmail.com [confirmar]',
        },
      ],
    },
  ],
}