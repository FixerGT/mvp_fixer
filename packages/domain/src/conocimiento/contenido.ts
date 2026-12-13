import { TARIFARIO_VIGENTE, type Adicional, type Tarifario } from '../catalogo/tarifario'
import { POLITICAS_CLIENTE, type PoliticasCliente } from '../config/politicas'
import { formatoQ } from '../util/dinero'

/**
 * Lo que Fixer dice de sí mismo: la fuente única del sitio, de `llms.txt` y de Sofía.
 * Los precios, plazos y zonas salen del tarifario y de las políticas: aquí no se escribe ninguna cifra a mano.
 * Está en tú (el cliente) y sin las palabras que AGENTS.md prohíbe.
 */

export const CORREO_ATENCION = 'atencion@fixer.gt'
export const RAZON_SOCIAL = 'Manos Expertas, S.A.'
export const SITIO = 'fixer.gt'

const q = formatoQ

function adicionalesDe(t: Tarifario) {
  return Object.fromEntries(t.adicionales.map((a) => [a.id, a])) as Record<Adicional['id'], Adicional>
}

function paquetes(t: Tarifario) {
  return Object.fromEntries(t.paquetes.map((p) => [p.id, p])) as Record<'cocina-banos' | 'express' | 'esencial', Tarifario['paquetes'][number]>
}

export const NECESITAMOS_DE_TI: readonly string[] = [
  'Acceso a la hora acordada, con un adulto presente o acceso autorizado por escrito.',
  'Agua y luz funcionando.',
  'Guardar dinero, joyas, documentos, relojes, aparatos pequeños y medicamentos.',
  'Avisarnos de superficies delicadas y productos que no deben usarse.',
  'Mascotas resguardadas.',
  'Si tu casa está en un estado o tamaño muy distinto a lo descrito, recotizamos o limpiamos lo que alcance en el tiempo contratado, empezando por lo que tú priorices.',
]

export interface Pregunta {
  pregunta: string
  respuesta: string
}

export function zonasTexto(t: Tarifario = TARIFARIO_VIGENTE): string {
  const z = t.zonas.zonas
  return z.length > 1 ? `${z.slice(0, -1).join(', ')} y ${z.at(-1)}` : String(z[0] ?? '')
}

export function horariosTexto(): string {
  return 'Lunes a sábado: mañana de 8:00 a 12:00 o tarde de 13:00 a 17:00. El Esencial en jornada completa va de 8:00 a 17:00. Domingo con tarifa dominical, reservando con 48 horas de anticipación.'
}

export function preguntasFrecuentes(t: Tarifario = TARIFARIO_VIGENTE, p: PoliticasCliente = POLITICAS_CLIENTE): Pregunta[] {
  const pk = paquetes(t)
  const ad = adicionalesDe(t)
  const c = p.cancelacion
  return [
    {
      pregunta: '¿Cuánto cuesta una limpieza?',
      respuesta: `Depende del tamaño. Cocina y baños limpios ${q(pk['cocina-banos'].precio.semana)}, Express ${q(pk.express.precio.semana)} (hasta 3 habitaciones y 2 baños) y Esencial ${q(pk.esencial.precio.semana)} (limpieza a fondo, hasta 5 habitaciones y 2 baños). Todo con IVA incluido.`,
    },
    {
      pregunta: '¿Puedo pagar con transferencia o depósito?',
      respuesta:
        'Por seguridad, solo recibimos pago con tarjeta de crédito o débito por nuestro enlace de pago oficial. No aceptamos transferencias, depósitos ni efectivo, y nunca te pediremos datos de tu tarjeta por WhatsApp.',
    },
    {
      pregunta: '¿Le pago a la persona al terminar?',
      respuesta: 'No, el servicio se paga completo con tarjeta al reservar. Quien te atiende no cobra ni recibe pagos. Si quieres dar propina, es voluntaria y llega completa a la persona.',
    },
    { pregunta: '¿Cobran recargo por tarjeta?', respuesta: 'No, el precio que ves es el precio final.' },
    {
      pregunta: '¿Dan factura?',
      respuesta: 'Sí, factura electrónica (FEL) por el monto pagado. Solo necesitamos tu NIT y el nombre para la factura.',
    },
    {
      pregunta: '¿Llevan los productos?',
      respuesta:
        'En Express y Esencial llevamos todos los productos y utensilios. En Cocina y baños limpios llevamos los del baño y tú pones los de cocina (lavatrastos y desengrasante).',
    },
    { pregunta: '¿Qué zonas cubren?', respuesta: `Por ahora, zonas ${zonasTexto(t)} de la ciudad de Guatemala. Si tu zona no está, déjanos tu número y te avisamos.` },
    { pregunta: '¿Qué horarios tienen?', respuesta: horariosTexto() },
    {
      pregunta: '¿Cuánto cuesta en domingo?',
      respuesta: `Cocina y baños limpios ${q(pk['cocina-banos'].precio.domingo)}, Express ${q(pk.express.precio.domingo)} y Esencial ${q(pk.esencial.precio.domingo)}. Los adicionales en domingo: cuarto o baño ${q(ad.cuarto.precio.domingo)}, patio ${q(ad.patio.precio.domingo)} y área de mascotas ${q(ad.mascotas.precio.domingo)}.`,
    },
    {
      pregunta: 'Mi casa es de dos niveles, ¿cuánto sale?',
      respuesta: `Las casas de dos niveles se cotizan de forma personalizada, con el Esencial (${q(pk.esencial.precio.semana)}) como base más adicionales. Te confirmamos el precio antes de cobrar.`,
    },
    {
      pregunta: 'Tengo más cuartos o baños de los incluidos.',
      respuesta: `Cada cuarto o baño adicional cuesta ${q(ad.cuarto.precio.semana)}. Patio hasta 20 m² ${q(ad.patio.precio.semana)} y área de mascotas ${q(ad.mascotas.precio.semana)}.`,
    },
    {
      pregunta: '¿Necesito estar en casa?',
      respuesta: 'Debe haber un adulto presente o un acceso autorizado por escrito. Si no estás al terminar, te enviamos fotos del resultado.',
    },
    {
      pregunta: '¿Quienes limpian son de confianza?',
      respuesta: 'Cada persona pasa verificación de DPI, antecedentes penales y policíacos, referencias y una prueba práctica. Llega identificada con su gafete Fixer.',
    },
    {
      pregunta: '¿Lavan ropa, cocinan o cuidan a los niños?',
      respuesta: 'No, nos enfocamos solo en limpieza. Lavado y planchado, cocina, mandados y cuidado de personas o mascotas no están incluidos.',
    },
    { pregunta: '¿Limpian después de una construcción o mudanza?', respuesta: 'Ese tipo de limpieza no está en nuestros servicios por ahora.' },
    {
      pregunta: '¿Puedo cancelar?',
      respuesta: `Sí. Con ${c.horasSinCargo} horas o más de aviso, sin costo. Con menos de ${c.horasSinCargo} horas puedes reprogramar una vez sin costo; si cancelas definitivamente se retiene el ${c.cargoTardio.tipo === 'porcentaje' ? c.cargoTardio.valor : 25} %.`,
    },
    {
      pregunta: 'No quedé satisfecho, se rompió algo o tengo una queja.',
      respuesta: `Lamentamos lo ocurrido. Tienes ${p.garantia.horasVentana} horas para pedir un repaso o reportar un daño, desde Fixer o escribiendo a ${CORREO_ATENCION} con tu nombre, la fecha del servicio, la dirección y fotos. Te confirmamos la recepción en ${p.garantia.diasHabilesAcuse} día hábil.`,
    },
    { pregunta: '¿Cuándo queda confirmada mi reserva?', respuesta: 'Cuando pagas el total con el enlace de pago y recibes nuestro mensaje de confirmación.' },
    { pregunta: '¿Me pueden hacer descuento?', respuesta: 'Nuestros precios ya incluyen IVA y no tienen recargo por tarjeta. Por ahora no manejamos descuentos.' },
  ]
}

export interface Politica {
  titulo: string
  puntos: string[]
}

export function politicasCliente(p: PoliticasCliente = POLITICAS_CLIENTE): Politica[] {
  const c = p.cancelacion
  const cargo = c.cargoTardio.tipo === 'porcentaje' ? c.cargoTardio.valor : 25
  return [
    {
      titulo: 'Cancelar y reprogramar',
      puntos: [
        `${c.horasSinCargo} horas o más de aviso: sin costo, con reembolso del 100 % o saldo a favor.`,
        `Menos de ${c.horasSinCargo} horas: reprogramas sin costo una vez, dentro de ${p.reprogramacion.sinAnticipacion.diasMaximos} días. Si cancelas definitivamente, retenemos el ${cargo} %.`,
        'Lluvia fuerte, bloqueos, cortes de agua o luz: reprogramamos sin cargo.',
        `Derecho de retracto: ${p.retracto.diasHabiles} días hábiles después de contratar, si el servicio aún no se ha prestado.`,
      ],
    },
    {
      titulo: 'Si nadie abre',
      puntos: [
        `Esperamos ${p.sinAcceso.minutosEspera} minutos y tratamos de contactarte. Si nadie da acceso, retenemos el ${p.sinAcceso.retencionPorcentaje} % y el otro ${p.sinAcceso.creditoPorcentaje} % queda como saldo a favor por ${p.sinAcceso.diasCredito} días.`,
      ],
    },
    {
      titulo: 'Si Fixer falla',
      puntos: [
        `Si cancelamos nosotros, o quien te atiende llega más de ${p.compensacion.minutosTardanza} minutos tarde sin avisar, eliges entre reembolso total o ${p.compensacion.descuentoPorcentaje} % de descuento en ese servicio.`,
      ],
    },
    { titulo: 'Qué necesitamos de ti', puntos: [...NECESITAMOS_DE_TI] },
  ]
}

export function garantiaTexto(p: PoliticasCliente = POLITICAS_CLIENTE): Politica[] {
  const g = p.garantia
  return [
    {
      titulo: 'Repaso sin costo',
      puntos: [
        `Hasta ${g.horasVentana} horas después del servicio, con ${g.fotosRepaso.minimo} a ${g.fotosRepaso.maximo} fotos.`,
        `Respondemos en máximo ${g.horasRespuestaRepaso} horas hábiles y, si procede, el repaso se hace dentro de ${g.horasParaRepasar} horas.`,
      ],
    },
    {
      titulo: 'Daños',
      puntos: [`Repórtalos dentro de ${g.horasVentana} horas con fotos. Reparamos, reponemos o pagamos hasta ${q(g.topeDanosCentavos)} por servicio.`],
    },
    { titulo: 'Objetos perdidos', puntos: [`Escríbenos de inmediato a ${CORREO_ATENCION} o desde tu cuenta.`] },
    {
      titulo: 'Quejas',
      puntos: [`Confirmamos la recepción en ${g.diasHabilesAcuse} día hábil y las resolvemos en máximo ${g.diasHabilesResolucion} días hábiles.`],
    },
  ]
}

export const NOSOTROS = {
  quienes: `Fixer es de ${RAZON_SOCIAL}. Conectamos tu casa con profesionales de limpieza independientes: verificamos a cada persona, coordinamos tu reserva, cobramos el servicio y respondemos por la garantía y por los daños.`,
  asiTrabajamos: [
    'Verificamos DPI, antecedentes penales y policíacos, referencias y una prueba práctica.',
    'Cada persona firma un contrato civil y llega con su gafete Fixer.',
    'Pagas con tarjeta en nuestro enlace oficial: quien te atiende nunca cobra.',
    `Si algo no queda bien, tienes ${POLITICAS_CLIENTE.garantia.horasVentana} horas para pedir un repaso.`,
  ],
} as const
