/** Datos estructurados para buscadores. Se arma en el servidor; el contenido sale del dominio. */
export function JsonLd({ datos }: { datos: Record<string, unknown> | Record<string, unknown>[] }) {
  // `<` escapado: un texto con «</script>» no puede cerrar la etiqueta.
  const json = JSON.stringify(datos).replace(/</g, '\\u003c')
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
