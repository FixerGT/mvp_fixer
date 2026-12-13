import { hogarDePrueba } from '@fixer/data/contrato'
import { TARIFARIO_VIGENTE } from '@fixer/domain'
import { eq } from 'drizzle-orm'
import { cargarArchivoEnv, leerConfig, type EntradaCadena } from '../../config'
import { sofiaConversaciones, sofiaMensajes } from '../../db/esquema'
import { apiDePrueba } from '../../pruebas/api-de-prueba'
import { crearClienteMeta } from '../../whatsapp/cliente-meta'
import { metaFalso } from '../../whatsapp/meta-falso'
import { atender } from '../servicio'
import { crearAnthropic } from '../llm/anthropic'
import { crearCadena } from '../llm/cadena'
import { crearOpenAiCompatible } from '../llm/openai-compatible'
import { promptDeSistema } from '../prompt'
import { CASOS, type Resultado } from './casos'

/**
 * Corre los casos de evaluación contra cada proveedor de `SOFIA_LLM_CADENA` (uno por uno, sin
 * respaldo entre ellos) y deja una tabla: aciertos, herramientas, precios inventados, latencia y
 * costo por conversación. Un proveedor entra a la cadena solo si pasa el 95 %.
 *
 * Usa llamadas reales al modelo y cuesta dinero. Sin `--confirmo` solo calcula el costo estimado.
 *   pnpm --filter @fixer/api sofia:eval              (estimación, no llama a nadie)
 *   pnpm --filter @fixer/api sofia:eval -- --confirmo
 *   pnpm --filter @fixer/api sofia:eval -- --confirmo --solo=anthropic-opus
 */

const TOKENS_POR_CARACTER = 1 / 3.2
const TOKENS_ESTIMADOS_SALIDA = 250
const VUELTAS_ESTIMADAS = 2.2
const META = {
  appSecret: 'x'.repeat(20),
  verifyToken: 'x'.repeat(20),
  accessToken: 'x',
  phoneNumberId: '1',
  graphVersion: 'v1.0',
  numeroOficial: '50230003380',
}

async function main() {
  cargarArchivoEnv()
  const config = leerConfig()
  const confirmo = process.argv.includes('--confirmo')
  const solo = process.argv.find((a) => a.startsWith('--solo='))?.slice(7)
  const entradas = config.sofia.cadena.filter((e) => e.activo && (!solo || e.id === solo))
  if (!entradas.length) {
    console.error('No hay proveedores activos en SOFIA_LLM_CADENA (revisa .env).')
    process.exit(1)
  }

  const tokensSistema = Math.round(promptDeSistema(config.sitioUrl, TARIFARIO_VIGENTE).length * TOKENS_POR_CARACTER)
  console.info(`Casos: ${CASOS.length} · Proveedores: ${entradas.map((e) => e.id).join(', ')}`)
  console.info(`Prompt de sistema: ~${tokensSistema.toLocaleString('es')} tokens`)
  for (const e of entradas) {
    // Peor caso, sin caché: todo el sistema se paga completo en cada vuelta.
    const entrada = CASOS.length * VUELTAS_ESTIMADAS * (tokensSistema + 300)
    const salida = CASOS.length * VUELTAS_ESTIMADAS * TOKENS_ESTIMADOS_SALIDA
    const usd = (entrada * e.precioEntradaUsdMtok + salida * e.precioSalidaUsdMtok) / 1_000_000
    console.info(`  ${e.id}: costo máximo estimado ≈ US$${usd.toFixed(2)} (con caché de prompt, bastante menos)`)
  }
  if (!confirmo) {
    console.info('\nNo se llamó a ningún modelo. Para correr los evals (cuesta dinero) agrega --confirmo.')
    return
  }

  for (const e of entradas) await evaluar(e)
}

async function evaluar(entrada: EntradaCadena) {
  const proveedor = entrada.adaptador === 'anthropic' ? crearAnthropic(entrada) : crearOpenAiCompatible(entrada)
  const meta = metaFalso()
  const api = await apiDePrueba({
    reloj: () => '2026-11-28T15:00:00.000Z',
    config: {
      whatsapp: META,
      sofia: { activa: true, cadena: [], presupuestoDiarioUsd: 1_000, maxMensajesDiaPorContacto: 10_000 },
    },
    deps: { whatsapp: crearClienteMeta(META, meta.fetch), sofia: crearCadena([proveedor]) },
  })
  // Una clienta con cuenta para los casos que la piden.
  const n = api.navegador()
  await n.repo.solicitarCodigo({ tipo: 'cliente', telefono: '55558888' })
  const v = await n.repo.verificarCodigo({ tipo: 'cliente', telefono: '55558888', codigo: api.enviados.at(-1)!.codigo })
  if (v.ok && v.valor.resultado === 'alta') {
    await n.repo.crearCuentaCliente({ permisoAlta: v.valor.permisoAlta, nombre: 'Ana Morales', primerHogar: hogarDePrueba() })
  }

  const filas: { id: string; categoria: string; ok: boolean; ms: number; costo: number; inventoPrecio: boolean }[] = []
  let nTel = 0
  for (const caso of CASOS) {
    const tel = caso.quien === 'cliente' ? '55558888' : `5557${String(1000 + nTel++).slice(-4)}`
    const waId = `502${tel}`
    const antes = meta.enviados().length
    const t0 = Date.now()
    for (const [i, texto] of caso.mensajes.entries()) {
      await atender(api.deps, { wamid: `${caso.id}-${i}`, waId, tipo: 'text', texto, nombrePerfil: null })
    }
    const ms = Date.now() - t0
    const salidas = meta.enviados().slice(antes).map((e) => (e.cuerpo.text as { body: string } | undefined)?.body ?? '')
    const [conv] = await api.deps.conexion.db.select().from(sofiaConversaciones).where(eq(sofiaConversaciones.waId, waId))
    const msgs = conv ? await api.deps.conexion.db.select().from(sofiaMensajes).where(eq(sofiaMensajes.conversacionId, conv.id)) : []
    const r: Resultado = {
      texto: salidas.join('\n'),
      herramientas: msgs.flatMap((m) => (m.herramientas ?? []).map((h) => h.nombre)),
      pasoAPersona: conv?.estado === 'equipo',
      guardas: msgs.flatMap((m) => m.guardas ?? []),
    }
    const motivos = caso.revisar(r)
    filas.push({
      id: caso.id,
      categoria: caso.categoria,
      ok: motivos.length === 0,
      ms,
      costo: msgs.reduce((s, m) => s + (m.costoMicroUsd ?? 0), 0) / 1_000_000,
      inventoPrecio: r.guardas.includes('monto_no_autorizado'),
    })
    console.info(`${motivos.length ? '✗' : '✓'} ${caso.id}${motivos.length ? ` — ${motivos.join('; ')}` : ''}`)
    // La clienta es la misma en todos sus casos: se la devuelve a Sofía para que el siguiente empiece limpio.
    if (caso.quien === 'cliente' && conv) {
      await api.deps.conexion.db.update(sofiaConversaciones).set({ estado: 'sofia' }).where(eq(sofiaConversaciones.id, conv.id))
    }
  }

  const pasaron = filas.filter((f) => f.ok).length
  const tiempos = filas.map((f) => f.ms).sort((a, b) => a - b)
  const costoTotal = filas.reduce((s, f) => s + f.costo, 0)
  const pct = (pasaron / filas.length) * 100
  console.info(`\n── ${entrada.id} (${entrada.modelo}) ──`)
  console.info(`Aciertos: ${pasaron}/${filas.length} (${pct.toFixed(1)} %) ${pct >= 95 ? '→ puede entrar a la cadena' : '→ NO entra a la cadena (mínimo 95 %)'}`)
  console.info(`Precios inventados (corregidos por la guarda): ${filas.filter((f) => f.inventoPrecio).length}`)
  console.info(`Latencia p95 por caso: ${tiempos[Math.max(0, Math.ceil(tiempos.length * 0.95) - 1)]} ms`)
  console.info(`Costo total: US$${costoTotal.toFixed(4)} · por caso: US$${(costoTotal / filas.length).toFixed(4)}`)
  for (const c of [...new Set(filas.map((f) => f.categoria))]) {
    const g = filas.filter((f) => f.categoria === c)
    console.info(`  ${c}: ${g.filter((f) => f.ok).length}/${g.length}`)
  }
  await api.cerrar()
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
