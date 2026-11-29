'use client'

import {
  FIXO_CONFIG,
  puede,
  type AccionInput,
  type Proveedor,
  type Solicitud,
} from '@fixer/domain'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { useSesion, claveDeCuenta } from '@/features/acceso/hooks/use-sesion'
import { crearObtenerUbicacion } from '@/shared/lib/ubicacion'
import { procesarFotoServicio } from '@/shared/lib/fotos'
import { repositorio, useConsulta, useEnCliente } from '@/shared/lib/repositorio'
import { Alerta } from '@/shared/ui/alerta'
import { Boton } from '@/shared/ui/boton'
import { drenarCola, encolar, type AccionEnCola } from '../model/cola'

export function VistaServicioProveedor() {
  const { id } = useParams<{ id: string }>()
  const enCliente = useEnCliente()
  const sesion = useSesion()
  const proveedorId = sesion?.tipo === 'proveedor' ? sesion.id : ''
  const solicitud = useConsulta(`proveedor-sol:${id}`, (r) =>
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
      <main className="px-4 py-10 text-center">
        <p className="text-[16px]">No encontramos este servicio.</p>
        <Link href="/proveedor" className="mt-4 inline-block text-anil font-semibold underline">
          Volver
        </Link>
      </main>
    )
  }

  return <Wizard solicitud={solicitud} proveedor={proveedor} />
}

function Wizard({ solicitud: s, proveedor }: { solicitud: Solicitud; proveedor: Proveedor }) {
  const sesion = useSesion()
  const claveCola = claveDeCuenta('fixer-proveedor-cola', sesion)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [codigoIngresado, setCodigoIngresado] = useState('')
  const [cobro, setCobro] = useState('')
  const [guardadoOffline, setGuardadoOffline] = useState(false)
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

  const proveedorId = proveedor.id
  const proveedorNombre = proveedor.nombre

  const ejecutarRemoto = useCallback(
    async (solicitudId: string, accion: AccionInput) => {
      const r = await repositorio().ejecutar(solicitudId, accion, {
        tipo: 'proveedor',
        id: proveedorId,
        nombre: proveedorNombre,
      })
      return { ok: r.ok }
    },
    [proveedorId, proveedorNombre],
  )

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    void drenarCola(claveCola, ejecutarRemoto, navigator.onLine)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [claveCola, ejecutarRemoto])

  async function enviar(accion: AccionInput, idempotencyKey: string) {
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
      return
    }
    const r = await repositorio().ejecutar(s.id, accion, {
      tipo: 'proveedor',
      id: proveedorId,
      nombre: proveedorNombre,
    })
    setEnviando(false)
    if (!r.ok) {
      if (r.error.codigo === 'CODIGO_INCORRECTO') {
        setError('El código no coincide.')
        return
      }
      setError(r.error.mensaje)
      return
    }
  }

  const fotosAntes = s.verificacion.fotos.filter((f) => f.momento === 'antes').length
  const fotosDespues = s.verificacion.fotos.filter((f) => f.momento === 'despues').length
  const puedeLlegada = puede(s, 'registrar_llegada', 'proveedor', FIXO_CONFIG).ok
  const puedeSalida = puede(s, 'registrar_salida', 'proveedor', FIXO_CONFIG).ok
  const enCurso = s.estado === 'en_curso'

  async function onLlegada() {
    const ahora = new Date().toISOString()
    const input = document.getElementById('foto-fachada') as HTMLInputElement | null
    const file = input?.files?.[0]
    if (!file) {
      setError('Toma la foto de la fachada.')
      return
    }
    try {
      const foto = await procesarFotoServicio(file, ahora)
      const ubicacion = await crearObtenerUbicacion()()
      const accion: AccionInput = {
        tipo: 'registrar_llegada',
        en: ahora,
        foto: {
          id: crypto.randomUUID(),
          momento: 'fachada',
          tomadaEn: foto.tomadaEn,
          tipoMime: foto.tipoMime,
          miniatura: foto.miniatura,
        },
        ubicacion: ubicacion ?? undefined,
        codigoIngresado: codigoIngresado.length === 4 ? codigoIngresado : undefined,
      }
      await enviar(accion, `llegada:${s.id}:${ahora}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos procesar la foto.')
    }
  }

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
        await enviar(accion, `foto:${s.id}:${momento}:${foto.tomadaEn}:${i}`)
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
    <main className="mx-auto max-w-md space-y-6 px-4 py-6 font-ui text-[16px]">
      <Link href="/proveedor" className="text-[15px] font-semibold text-anil underline">
        ← Mis servicios
      </Link>
      <h1 className="font-head text-[26px] font-bold text-ink">Servicio {s.codigo}</h1>
      <Alerta mensaje={error} />
      {guardadoOffline && (
        <p className="rounded-card bg-soft p-3 text-[15px] text-ink">
          Guardado. Se enviará cuando tengas señal.
        </p>
      )}
      {!online && (
        <p className="text-[15px] text-mut">Sin conexión. Tus acciones se guardan en el teléfono.</p>
      )}

      {puedeLlegada && (
        <section className="space-y-4 rounded-card border border-line bg-white p-4">
          <h2 className="font-semibold text-ink">Llegué</h2>
          <label className="block space-y-1">
            <span className="text-[14px] text-mut">Foto de la fachada</span>
            <input
              id="foto-fachada"
              type="file"
              accept="image/*"
              capture="environment"
              className="w-full text-[15px]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[14px] text-mut">Código (si hay alguien en casa)</span>
            <input
              value={codigoIngresado}
              onChange={(e) => setCodigoIngresado(e.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              maxLength={4}
              className="min-h-12 w-full rounded-control border border-line px-3 tracking-[0.3em]"
            />
          </label>
          <Boton type="button" disabled={enviando} onClick={() => void onLlegada()} className="w-full">
            Confirmar llegada
          </Boton>
        </section>
      )}

      {enCurso && fotosAntes < 3 && (
        <section className="space-y-4 rounded-card border border-line bg-white p-4">
          <h2 className="font-semibold text-ink">Fotos antes</h2>
          <p className="text-[15px] text-mut">Mínimo 3. Llevas {fotosAntes}.</p>
          <input id="fotos-antes" type="file" accept="image/*" capture="environment" multiple className="w-full" />
          <div className="grid grid-cols-3 gap-2">
            {s.verificacion.fotos
              .filter((f) => f.momento === 'antes')
              .map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={f.id} src={f.miniatura} alt="" className="aspect-square rounded-control object-cover" />
              ))}
          </div>
          <Boton type="button" disabled={enviando} onClick={() => void onFotos('antes')} className="w-full">
            Subir fotos antes
          </Boton>
        </section>
      )}

      {enCurso && fotosAntes >= 3 && fotosDespues < 3 && (
        <section className="space-y-4 rounded-card border border-line bg-white p-4">
          <h2 className="font-semibold text-ink">Trabajo en curso</h2>
          {s.verificacion.llegada && (
            <p className="text-[15px] text-mut">
              Desde {new Date(s.verificacion.llegada.en).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
          <input id="fotos-despues" type="file" accept="image/*" capture="environment" multiple className="w-full" />
          <div className="grid grid-cols-3 gap-2">
            {s.verificacion.fotos
              .filter((f) => f.momento === 'despues')
              .map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={f.id} src={f.miniatura} alt="" className="aspect-square rounded-control object-cover" />
              ))}
          </div>
          <Boton type="button" variante="secundario" disabled={enviando} onClick={() => void onFotos('despues')} className="w-full">
            Agregar fotos después
          </Boton>
        </section>
      )}

      {puedeSalida && fotosDespues >= 3 && (
        <section className="space-y-4 rounded-card border border-line bg-white p-4">
          <h2 className="font-semibold text-ink">Terminé</h2>
          {s.metodoPago === 'efectivo' && (
            <label className="block space-y-1">
              <span className="text-[14px] text-mut">¿Cuánto cobraste?</span>
              <input
                value={cobro}
                onChange={(e) => setCobro(e.target.value)}
                inputMode="decimal"
                className="min-h-12 w-full rounded-control border border-line px-3"
              />
            </label>
          )}
          <Boton type="button" disabled={enviando} onClick={() => void onSalida()} className="w-full">
            Marcar salida
          </Boton>
        </section>
      )}

      {s.estado === 'finalizada' && (
        <p className="text-[16px] text-mut">Esperamos la confirmación del cliente.</p>
      )}
    </main>
  )
}