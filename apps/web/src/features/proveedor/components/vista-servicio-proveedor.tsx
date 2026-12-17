'use client'

import { NovedadesServicio } from './novedades-servicio'
import {
  FIXO_CONFIG,
  etiquetaTurno,
  formatoFechaServicio,
  formatoHora,
  puede,
  type AccionInput,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { useSesion, claveDeCuenta } from '@/features/acceso/hooks/use-sesion'
import { useEnLinea } from '@/shared/lib/en-linea'
import { crearObtenerUbicacion } from '@/shared/lib/ubicacion'
import { mensajeAlSubir } from '@/features/archivos/hooks/use-subir-archivo'
import { blobDeDataUrl, procesarFotoServicio } from '@/shared/lib/fotos'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { ChatServicio } from '@/features/chat/components/chat-servicio'
import { drenarCola, encolar, type AccionEnCola } from '../model/cola'
import { VoyEnCamino } from '@/features/en-camino/components/voy-en-camino'
import { ConfirmarLlegada, type ResultadoEnvio } from './confirmar-llegada'

const MAX_FOTO_BYTES = 2 * 1024 * 1024

/**
 * Sube la foto antes de la acción. En el momento se prefiere el JPEG completo; si no cabe,
 * o si la acción venía de la cola, se usa la miniatura. La miniatura se queda en la acción
 * para poder verla en la demo. Si ya hay archivoId, no se sube otra vez.
 */
async function asegurarFoto(
  solicitudId: string,
  accion: AccionInput,
  fotoCompleta?: string,
): Promise<{ ok: true; accion: AccionInput } | { ok: false; mensaje: string }> {
  if (accion.tipo !== 'registrar_llegada' && accion.tipo !== 'subir_foto') return { ok: true, accion }
  if (accion.foto.archivoId) return { ok: true, accion }
  const completa = fotoCompleta?.startsWith('data:') ? blobDeDataUrl(fotoCompleta) : null
  const cabe =
    completa != null &&
    completa.size > 0 &&
    completa.size <= MAX_FOTO_BYTES &&
    (completa.type === 'image/jpeg' || completa.type === 'image/webp')
  const blob = cabe ? completa : blobDeDataUrl(accion.foto.miniatura)
  if (!blob || blob.size <= 0) {
    return { ok: false, mensaje: 'No pudimos leer la foto. Tómala otra vez.' }
  }
  const extension = blob.type === 'image/jpeg' ? 'jpg' : 'webp'
  const subido = await repositorio().subirArchivo({
    proposito: 'foto_servicio',
    archivo: blob,
    nombre: `${accion.foto.momento}-${accion.foto.id}.${extension}`,
    solicitudId,
  })
  if (!subido.ok) return { ok: false, mensaje: mensajeAlSubir(subido.error) }
  return {
    ok: true,
    accion: { ...accion, foto: { ...accion.foto, archivoId: subido.valor.archivoId } },
  }
}

export function VistaServicioProveedor() {
  const { id } = useParams<{ id: string }>()
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const proveedorId = sesion?.tipo === 'proveedor' ? sesion.id : ''
  const solicitud = useConsulta(`proveedor-sol:${id}:${proveedorId}`, (r) =>
    proveedorId ? r.obtenerServicioParaProveedor(id, proveedorId) : Promise.resolve(null),
  )
  const proveedor = useConsulta(
    proveedorId ? `proveedor:${proveedorId}` : 'sin-prov',
    async (r) => {
      const todos = await r.listarProveedores()
      return todos.find((p) => p.id === proveedorId) ?? null
    },
  )

  if (!enCliente || !proveedorId || solicitud === undefined || proveedor === undefined) {
    return <p className="py-8 text-center text-[16px] text-mut">Cargando…</p>
  }

  if (!solicitud || !proveedor) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-[16px]">No encontramos este servicio.</p>
        <Link href="/proveedor" className="mt-4 inline-flex min-h-11 items-center font-semibold text-anil underline">
          Volver
        </Link>
      </div>
    )
  }

  return <Wizard solicitud={solicitud} proveedor={proveedor} />
}

function Wizard({ solicitud: s, proveedor }: { solicitud: Solicitud; proveedor: Proveedor }) {
  const sesion = useSesion()
  const claveCola = claveDeCuenta('fixer-proveedor-cola', sesion)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Quien está abajo (fotos, salida) tiene que ver el aviso: se lleva la vista hasta él.
  useEffect(() => {
    if (error) document.getElementById('error-servicio')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [error])
  const [cobro, setCobro] = useState('')
  const [guardadoOffline, setGuardadoOffline] = useState(false)
  // Sin leer `navigator` al renderizar: al hidratar vale lo mismo que en el servidor.
  const online = useEnLinea()

  const proveedorId = proveedor.id
  const proveedorNombre = proveedor.nombre

  const ejecutarRemoto = useCallback(
    async (solicitudId: string, accion: AccionInput) => {
      const lista = await asegurarFoto(solicitudId, accion)
      if (!lista.ok) return { ok: false }
      const r = await repositorio().ejecutar(solicitudId, lista.accion, {
        tipo: 'proveedor',
        id: proveedorId,
        nombre: proveedorNombre,
      })
      return { ok: r.ok }
    },
    [proveedorId, proveedorNombre],
  )

  useEffect(() => {
    void drenarCola(claveCola, ejecutarRemoto, navigator.onLine)
  }, [claveCola, ejecutarRemoto])

  /**
   * Envía la acción (o la guarda en el teléfono si no hay señal).
   * Con `silencioso`, el error no se muestra arriba: lo muestra la sección que lo pidió.
   */
  async function enviar(
    accion: AccionInput,
    idempotencyKey: string,
    silencioso = false,
    fotoCompleta?: string,
  ): Promise<ResultadoEnvio> {
    setEnviando(true)
    setError(null)
    setGuardadoOffline(false)
    if (!navigator.onLine) {
      const item: AccionEnCola = {
        idempotencyKey,
        solicitudId: s.id,
        en: new Date().toISOString(),
        accion,
      }
      encolar(claveCola, item)
      setGuardadoOffline(true)
      setEnviando(false)
      return { ok: 'en_cola' }
    }
    const lista = await asegurarFoto(s.id, accion, fotoCompleta)
    if (!lista.ok) {
      setEnviando(false)
      if (!silencioso) setError(lista.mensaje)
      return {
        ok: false,
        error: { codigo: 'DATOS_INVALIDOS', mensaje: lista.mensaje, campos: { foto: lista.mensaje } },
      }
    }
    const r = await repositorio().ejecutar(s.id, lista.accion, {
      tipo: 'proveedor',
      id: proveedorId,
      nombre: proveedorNombre,
    })
    setEnviando(false)
    if (!r.ok) {
      if (!silencioso) setError(r.error.mensaje)
      return { ok: false, error: r.error }
    }
    return { ok: true }
  }

  const fotosAntes = s.verificacion.fotos.filter((f) => f.momento === 'antes').length
  const fotosDespues = s.verificacion.fotos.filter((f) => f.momento === 'despues').length
  const puedeLlegada = puede(s, 'registrar_llegada', 'proveedor', FIXO_CONFIG).ok
  const puedeSalida = puede(s, 'registrar_salida', 'proveedor', FIXO_CONFIG).ok
  const enCurso = s.estado === 'en_curso'

  async function onFotos(momento: 'antes' | 'despues') {
    const input = document.getElementById(`fotos-${momento}`) as HTMLInputElement | null
    const files = input?.files
    if (!files?.length) {
      setError('Elige al menos una foto.')
      return
    }
    const ahora = new Date().toISOString()
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (!file) continue
      try {
        const foto = await procesarFotoServicio(file, ahora)
        const accion: AccionInput = {
          tipo: 'subir_foto',
          momento,
          foto: {
            id: crypto.randomUUID(),
            momento,
            tomadaEn: foto.tomadaEn,
            tipoMime: foto.tipoMime,
            miniatura: foto.miniatura,
          },
        }
        await enviar(accion, `foto:${s.id}:${momento}:${foto.tomadaEn}:${i}`, false, foto.dataUrl)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No pudimos subir una foto.')
        return
      }
    }
    if (input) input.value = ''
  }

  async function onSalida() {
    const ahora = new Date().toISOString()
    let cobroCentavos: number | undefined
    if (s.metodoPago === 'efectivo') {
      const n = Math.round(parseFloat(cobro.replace(',', '.')) * 100)
      if (!n || Number.isNaN(n)) {
        setError('Escribe cuánto cobraste.')
        return
      }
      cobroCentavos = n
    }
    const ubicacion = await crearObtenerUbicacion()()
    await enviar(
      {
        tipo: 'registrar_salida',
        en: ahora,
        ubicacion: ubicacion ?? undefined,
        cobroEfectivoCentavos: cobroCentavos,
      },
      `salida:${s.id}:${ahora}`,
    )
  }

  return (
    <div className="space-y-6 font-ui text-[16px] lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-3 lg:col-span-2">
        <Link href="/proveedor" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-anil underline">
          ← Mis servicios
        </Link>
        <h1 className="font-head text-[26px] font-bold text-ink">Servicio {s.codigo}</h1>
        <div id="error-servicio">
          <Alerta mensaje={error} />
        </div>
        {guardadoOffline && (
          <p className="rounded-card bg-soft p-3 text-[15px] text-ink">
            Guardado. Se enviará cuando tengas señal.
          </p>
        )}
        {!online && (
          <p className="text-[15px] text-mut">
            Sin conexión. Tus acciones se guardan en el teléfono.
          </p>
        )}
      </div>

      <DondeYQueHacer s={s} proveedorId={proveedorId} />

      <VoyEnCamino solicitud={s} actor={{ tipo: 'proveedor', id: proveedorId, nombre: proveedorNombre }} />
      <NovedadesServicio solicitud={s} actor={{ tipo: 'proveedor', id: proveedorId, nombre: proveedorNombre }} />

      {puedeLlegada && (
        <ConfirmarLlegada
          solicitud={s}
          enviar={(accion, clave, fotoCompleta) => enviar(accion, clave, true, fotoCompleta)}
        />
      )}

      {enCurso && fotosAntes < 3 && (
        <section className="space-y-4 rounded-card border border-line bg-white p-4">
          <h2 className="font-semibold text-ink">Fotos antes</h2>
          <p className="text-[15px] text-mut">
            Toma 3 fotos antes de empezar: la cocina, el baño y la sala. Llevas {fotosAntes} de 3.
          </p>
          <input
            id="fotos-antes"
            aria-label="Tomar o elegir fotos de antes"
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="w-full"
          />
          <div className="grid grid-cols-3 gap-2">
            {s.verificacion.fotos
              .filter((f) => f.momento === 'antes')
              .map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={f.id}
                  src={f.miniatura}
                  alt=""
                  className="aspect-square rounded-control object-cover"
                />
              ))}
          </div>
          <Boton
            type="button"
            disabled={enviando}
            onClick={() => void onFotos('antes')}
            className="w-full"
          >
            Enviar fotos
          </Boton>
        </section>
      )}

      {enCurso && fotosAntes >= 3 && fotosDespues < 3 && (
        <section className="space-y-4 rounded-card border border-line bg-white p-4">
          <h2 className="font-semibold text-ink">Trabajo en curso</h2>
          {s.verificacion.llegada && (
            <p className="text-[15px] text-mut">Desde {formatoHora(s.verificacion.llegada.en)}</p>
          )}
          <p className="text-[15px] text-mut">
            Toma 3 fotos de cómo quedó. Llevas {fotosDespues} de 3.
          </p>
          <input
            id="fotos-despues"
            aria-label="Tomar o elegir fotos de después"
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="w-full"
          />
          <div className="grid grid-cols-3 gap-2">
            {s.verificacion.fotos
              .filter((f) => f.momento === 'despues')
              .map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={f.id}
                  src={f.miniatura}
                  alt=""
                  className="aspect-square rounded-control object-cover"
                />
              ))}
          </div>
          <Boton
            type="button"
            variante="secundario"
            disabled={enviando}
            onClick={() => void onFotos('despues')}
            className="w-full"
          >
            Enviar fotos
          </Boton>
        </section>
      )}

      {puedeSalida && fotosDespues >= 3 && (
        <section className="space-y-4 rounded-card border border-line bg-white p-4">
          <h2 className="font-semibold text-ink">Ya terminé</h2>
          {s.metodoPago === 'efectivo' && (
            <label className="block space-y-1">
              <span className="text-[14px] text-mut">¿Cuánto cobraste?</span>
              <input
                value={cobro}
                onChange={(e) => setCobro(e.target.value)}
                inputMode="decimal"
                placeholder="Por ejemplo, 300"
                className="min-h-12 w-full rounded-control border border-line px-3 text-[16px]"
              />
            </label>
          )}
          <Boton
            type="button"
            disabled={enviando}
            onClick={() => void onSalida()}
            className="w-full"
          >
            Ya terminé
          </Boton>
        </section>
      )}

      {s.estado === 'finalizada' && (
        <p className="text-[16px] text-mut">Esperamos la confirmación del cliente.</p>
      )}

      <div className="lg:col-span-2">
        <ChatServicio
          solicitudId={s.id}
          actor={{ tipo: 'proveedor', id: proveedorId, nombre: proveedorNombre }}
        />
      </div>
    </div>
  )
}

/** Qué día y a qué hora, dónde es y cómo se entra. La dirección aparece desde el día anterior. */
function DondeYQueHacer({ s, proveedorId }: { s: Solicitud; proveedorId: string }) {
  const hogar = useConsulta(`hogar-proveedor:${s.id}`, (repo) =>
    repo.obtenerHogarPara(s.hogarId, s.id, { tipo: 'proveedor', id: proveedorId }),
  )
  const i = s.hogarSnapshot
  const p = hogar?.privado
  const direccion = p?.direccion
  return (
    <section aria-labelledby="donde-hacer" className="space-y-2 rounded-card border border-line bg-white p-4 lg:col-span-2">
      <h2 id="donde-hacer" className="font-semibold text-ink">
        Dónde y qué hacer
      </h2>
      <p className="text-[16px]">
        {formatoFechaServicio(s.fecha)} · {etiquetaTurno(s.turno)}
      </p>
      <p className="text-[15px] text-mut">
        {i.zona ? `Zona ${i.zona} · ` : ''}
        {i.habitaciones} {i.habitaciones === 1 ? 'cuarto' : 'cuartos'} · {i.banos} {i.banos === 1 ? 'baño' : 'baños'}
        {i.mascotas ? ' · Hay mascotas' : ''}
      </p>
      {hogar === undefined ? (
        <p className="text-[15px] text-mut">Cargando…</p>
      ) : direccion ? (
        <>
          <p className="text-[16px] font-semibold text-ink">{direccion}</p>
          {p?.referencias && <p className="text-[15px] text-mut">Para llegar: {p.referencias}</p>}
          {p?.acceso?.instrucciones && <p className="text-[15px] text-mut">Para entrar: {p.acceso.instrucciones}</p>}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${direccion}, Guatemala`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-[15px] font-semibold text-anil underline"
          >
            Abrir en mapas
          </a>
        </>
      ) : (
        <p className="text-[15px] text-mut">La dirección aparece el día anterior al servicio.</p>
      )}
      {s.notas && <p className="text-[15px] text-ink">Notas del cliente: {s.notas}</p>}
    </section>
  )
}
