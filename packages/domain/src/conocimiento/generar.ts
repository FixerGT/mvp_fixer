import { NO_INCLUYE_NINGUNO, TARIFARIO_VIGENTE, type Tarifario } from '../catalogo/tarifario'
import { POLITICAS_CLIENTE, type PoliticasCliente } from '../config/politicas'
import { formatoQ } from '../util/dinero'
import {
  CORREO_ATENCION,
  NOSOTROS,
  RAZON_SOCIAL,
  SITIO,
  garantiaTexto,
  horariosTexto,
  politicasCliente,
  preguntasFrecuentes,
  zonasTexto,
} from './contenido'

/**
 * Textos para asistentes y buscadores, armados desde el tarifario y las políticas: nunca se desfasan
 * de lo que cobra Fixer. Los usan `/llms.txt`, `/llms-full.txt` y Sofía.
 */

function tablaPrecios(t: Tarifario): string {
  const filas = [
    '| Servicio | Lunes a sábado | Domingo | Tamaño |',
    '|---|---|---|---|',
    ...t.paquetes.map((p) => `| ${p.nombre} | ${formatoQ(p.precio.semana)} | ${formatoQ(p.precio.domingo)} | ${p.tamano} |`),
  ]
  return filas.join('\n')
}

function tablaAdicionales(t: Tarifario): string {
  return [
    '| Adicional | Lunes a sábado | Domingo | Qué incluye |',
    '|---|---|---|---|',
    ...t.adicionales.map((a) => `| ${a.nombre} | +${formatoQ(a.precio.semana)} | +${formatoQ(a.precio.domingo)} | ${a.incluye} |`),
  ].join('\n')
}

export function generarLlmsTxt(sitio: string, t: Tarifario = TARIFARIO_VIGENTE): string {
  const base = sitio.replace(/\/$/, '')
  const [cocina, express, esencial] = t.paquetes
  return [
    '# Fixer',
    '',
    `> Limpieza de casas y apartamentos a domicilio en la ciudad de Guatemala. Precio fijo con IVA incluido, pago solo con tarjeta, personal verificado y garantía de repaso. Operado por ${RAZON_SOCIAL}.`,
    '',
    `- Zonas: ${zonasTexto(t)} de la ciudad de Guatemala.`,
    `- Servicios (lunes a sábado): ${cocina?.nombre} ${formatoQ(cocina?.precio.semana ?? 0)}, ${express?.nombre} ${formatoQ(express?.precio.semana ?? 0)}, ${esencial?.nombre} ${formatoQ(esencial?.precio.semana ?? 0)}.`,
    `- Pago: solo tarjeta por el enlace oficial. Sin recargo. Factura electrónica (FEL).`,
    `- Contacto: ${CORREO_ATENCION}`,
    '',
    '## Páginas',
    '',
    `- [Precios](${base}/precios): tarifas de lunes a sábado y domingo, adicionales y qué incluye cada servicio.`,
    `- [Preguntas frecuentes](${base}/preguntas): pago, factura, horarios, zonas y más.`,
    `- [Garantía](${base}/garantia): repaso sin costo, daños y quejas.`,
    `- [Políticas](${base}/politicas): cancelar, reprogramar y qué necesitamos de ti.`,
    `- [Cobertura](${base}/cobertura): zonas y lista de espera.`,
    `- [Nosotros](${base}/nosotros): quiénes somos y cómo verificamos al personal.`,
    `- [Todo en un solo documento](${base}/llms-full.txt)`,
    '',
  ].join('\n')
}

export function generarLlmsFullTxt(sitio: string, t: Tarifario = TARIFARIO_VIGENTE, p: PoliticasCliente = POLITICAS_CLIENTE): string {
  const base = sitio.replace(/\/$/, '')
  const bloques = (titulo: string, items: { titulo: string; puntos: string[] }[]) => [
    `## ${titulo}`,
    '',
    ...items.flatMap((i) => [`### ${i.titulo}`, ...i.puntos.map((x) => `- ${x}`), '']),
  ]
  return [
    '# Fixer: información completa',
    '',
    `Fixer (${SITIO}) es de ${RAZON_SOCIAL}. ${NOSOTROS.quienes}`,
    '',
    '## Horarios y zonas',
    '',
    `- ${horariosTexto()}`,
    `- Zonas cubiertas: ${zonasTexto(t)} de la ciudad de Guatemala.`,
    `- Los precios aplican a apartamentos y casas de un solo nivel. Todos incluyen IVA y factura electrónica (FEL).`,
    '',
    '## Servicios y precios',
    '',
    tablaPrecios(t),
    '',
    ...t.paquetes.flatMap((x) => [
      `### ${x.nombre}`,
      `- Incluye: ${x.incluye.join('; ')}.`,
      `- No incluye: ${x.noIncluye.join('; ')}.`,
      `- Productos: ${x.insumos}`,
      '',
    ]),
    '## Adicionales',
    '',
    tablaAdicionales(t),
    '',
    `Áreas mayores o trabajos especiales se cotizan. Referencia: ${formatoQ(t.horaExtraCentavos.semana)} por hora adicional.`,
    '',
    '## Casas de dos niveles',
    '',
    `Se cotizan de forma personalizada y el servicio base es siempre ${t.paquetes[2]?.nombre}. Cocina y baños limpios y Express no se ofrecen en casas de dos niveles.`,
    '',
    '## Ningún servicio incluye',
    '',
    ...NO_INCLUYE_NINGUNO.map((x) => `- ${x}`),
    '- Quien te atiende puede negarse a cualquier tarea de riesgo.',
    '',
    '## Pago',
    '',
    '- Solo tarjeta de crédito o débito, por el enlace de pago oficial. Se paga el total al reservar.',
    '- Sin recargo: el precio publicado es el final. No se aceptan efectivo, depósitos ni transferencias.',
    '- El precio confirmado se respeta aunque el tarifario cambie después.',
    '',
    ...bloques('Políticas', politicasCliente(p)),
    ...bloques('Garantía y reclamos', garantiaTexto(p)),
    '## Preguntas frecuentes',
    '',
    ...preguntasFrecuentes(t, p).flatMap((x) => [`### ${x.pregunta}`, x.respuesta, '']),
    `Más información en ${base}.`,
    '',
  ].join('\n')
}

/**
 * Los montos que el tarifario publica tal cual (paquetes, adicionales y hora extra), en centavos.
 * Son datos, no cálculos: Sofía puede citarlos sin herramienta. Un total armado (dos cuartos más
 * patio, por ejemplo) solo sale de `cotizar()`.
 */
export function preciosPublicados(t: Tarifario = TARIFARIO_VIGENTE): number[] {
  const montos = new Set<number>()
  for (const p of t.paquetes) {
    montos.add(p.precio.semana)
    montos.add(p.precio.domingo)
  }
  for (const a of t.adicionales) {
    montos.add(a.precio.semana)
    montos.add(a.precio.domingo)
  }
  montos.add(t.horaExtraCentavos.semana)
  montos.add(t.horaExtraCentavos.domingo)
  return [...montos]
}
