// Prueba de carga de Fixer con k6. Solo contra staging (datos falsos): necesita que la API deje ver el
// código de entrada (FIXER_CODIGO_EN_PANTALLA) y que no limite por IP (compose.staging.yml lo pone).
//
//   docker run --rm -i -e BASE=http://host.docker.internal:8080 grafana/k6 run - < infra/k6/escenarios.js
//   (o con k6 instalado:  k6 run -e BASE=http://localhost:8080 infra/k6/escenarios.js)
//
// 50 clientes virtuales durante 10 minutos. Cada uno entra, mira el tarifario, pide un servicio, mira
// su lista y el seguimiento, y abre la conexión de eventos. Meta: p95 < 500 ms y 0 % de errores.
import http from 'k6/http'
import { check, group, sleep } from 'k6'
import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js'

const BASE = __ENV.BASE || 'http://localhost:8080'
const CORRIDA = String(Math.floor(Math.random() * 100)).padStart(2, '0')
const JSON_H = { headers: { 'Content-Type': 'application/json', Origin: BASE } }

export const options = {
  scenarios: {
    clientes: { executor: 'constant-vus', vus: Number(__ENV.VUS || 50), duration: __ENV.DURACION || '10m' },
  },
  thresholds: {
    http_req_failed: ['rate<0.001'],
    // Sin el grupo «eventos»: esa conexión se queda abierta a propósito y k6 la corta a los 2 s.
    'http_req_duration{grupo:entrar}': ['p(95)<500'],
    'http_req_duration{grupo:tarifario}': ['p(95)<500'],
    'http_req_duration{grupo:pedir}': ['p(95)<500'],
    'http_req_duration{grupo:seguimiento}': ['p(95)<500'],
  },
}

/** Una fecha de servicio válida: de lunes a sábado, con 3 a 4 días de anticipación (hora de Guatemala). */
function fechaDeServicio() {
  const d = new Date(Date.now() - 6 * 3600 * 1000 + 3 * 24 * 3600 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

const hogar = () => ({
  alias: 'Casa',
  tipo: 'casa',
  habitaciones: 3,
  banos: 2,
  niveles: 1,
  mascotas: false,
  ubicacion: { municipioId: 'mixco', zona: 7 },
  privado: {
    direccion: '5a avenida 10-20, Las Charcas',
    referencias: 'Portón negro',
    acceso: { tipo: 'directo', instrucciones: '' },
    coordenadas: { lat: 14.6331, lng: -90.6062 },
    personasDeConfianza: [],
  },
})

function entrar(telefono) {
  const cod = http.post(`${BASE}/v1/acceso/codigo`, JSON.stringify({ tipo: 'cliente', telefono }), { ...JSON_H, tags: { grupo: 'entrar' } })
  const codigo = cod.json('valor.codigoDemo')
  if (!check(cod, { 'código pedido': (r) => r.status === 200 && !!codigo })) return null
  const ver = http.post(`${BASE}/v1/acceso/verificar`, JSON.stringify({ tipo: 'cliente', telefono, codigo }), { ...JSON_H, tags: { grupo: 'entrar' } })
  const permiso = ver.json('valor.permisoAlta')
  if (!check(ver, { 'código verificado': (r) => r.status === 200 })) return null
  if (permiso) {
    const alta = http.post(`${BASE}/v1/acceso/alta`, JSON.stringify({ permisoAlta: permiso, nombre: `Cliente ${telefono}`, primerHogar: hogar() }), { ...JSON_H, tags: { grupo: 'entrar' } })
    if (!check(alta, { 'cuenta creada': (r) => r.status === 200 })) return null
  }
  return true
}

export default function () {
  // Un teléfono de prueba distinto por vuelta y por cliente virtual: 5 + corrida (2) + cliente (2) + vuelta (3).
  // Si se repitiera uno, el límite de códigos por hora de la API lo frenaría (y eso es lo correcto).
  const telefono = `5${CORRIDA}${String(__VU % 100).padStart(2, '0')}${String(__ITER % 1000).padStart(3, '0')}`

  group('entrar', () => {
    if (!entrar(telefono)) return
  })

  group('tarifario', () => {
    const r = http.get(`${BASE}/v1/tarifario`, { tags: { grupo: 'tarifario' } })
    check(r, { 'tarifario ok': (x) => x.status === 200 })
  })

  let token = null
  group('pedir', () => {
    const sesion = http.get(`${BASE}/v1/acceso/sesion`, { tags: { grupo: 'pedir' } })
    const clienteId = sesion.json('valor.cuenta.id')
    if (!clienteId) return
    const hogares = http.get(`${BASE}/v1/clientes/${clienteId}/hogares`, { tags: { grupo: 'pedir' } })
    const hogarId = hogares.json('valor.0.id')
    if (!hogarId) return
    const r = http.post(
      `${BASE}/v1/solicitudes`,
      JSON.stringify({
        idempotencyKey: uuidv4(),
        hogarId,
        items: [{ servicioId: 'express', cantidad: 1 }],
        fecha: fechaDeServicio(),
        turno: 'manana',
        metodoPago: 'tarjeta',
        aceptaPrivacidad: true,
      }),
      { ...JSON_H, tags: { grupo: 'pedir' } },
    )
    check(r, { 'servicio pedido': (x) => x.status === 200 })
    token = r.json('valor.token')
    check(http.get(`${BASE}/v1/solicitudes`, { tags: { grupo: 'pedir' } }), { 'lista ok': (x) => x.status === 200 })
  })

  group('seguimiento', () => {
    if (!token) return
    const r = http.get(`${BASE}/v1/seguimiento/${token}`, { tags: { grupo: 'seguimiento' } })
    check(r, { 'seguimiento ok': (x) => x.status === 200 })
  })

  // Conexión de eventos (SSE): k6 no sostiene el flujo, así que solo se comprueba que abre y responde.
  group('eventos', () => {
    // Cortar a los 2 s da estado 0: es lo esperado, no un fallo.
    const r = http.get(`${BASE}/v1/eventos`, {
      timeout: '2s',
      tags: { grupo: 'eventos' },
      responseType: 'none',
      responseCallback: http.expectedStatuses(200, 0),
    })
    check(r, { 'eventos abre': (x) => x.status === 200 || x.status === 0 })
  })

  sleep(1)
}
