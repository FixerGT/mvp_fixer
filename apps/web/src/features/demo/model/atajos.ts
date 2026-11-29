import type { FixerRepository, ResultadoRepo } from '@fixer/data'
import {
  FIXO_CONFIG,
  comprobanteActual,
  cotizacionVigente,
  formatoQ,
  hoyEnGuatemala,
  puede,
  sumarDias,
  type AccionInput,
  type Solicitud,
  type TipoAccion,
  type TipoActor,
} from '@fixer/domain'
import { CLIENTA_DEMO, EQUIPO_DEMO, ROSA, solicitudNueva, visitaDeHoy } from './contexto'
import type { AtajoId } from './guion'

/**
 * "Hacerlo por mí": cada atajo hace lo que haría la persona en su pantalla,
 * por el mismo repositorio y con las mismas reglas. Si el estado no lo permite,
 * devuelve el motivo que da el dominio y no cambia nada.
 */
export interface DepsAtajo {
  repo: FixerRepository
  sesion: { leer(): string | null; guardar(token: string): void }
  personal: { guardar(proveedorId: string): void }
  /** Fecha de hoy en Guatemala; se inyecta en pruebas. */
  hoy?: string
}

export type ResultadoAtajo = { ok: boolean; mensaje: string }

const listo = (mensaje: string): ResultadoAtajo => ({ ok: true, mensaje })
const fallo = (mensaje: string): ResultadoAtajo => ({ ok: false, mensaje })
const YA_HECHO = listo('Este paso ya estaba hecho.')

const MONTO_DEMO = 250_00
const ARCHIVO_DEMO = {
  nombre: 'transferencia-gabriela.jpg',
  tipoMime: 'image/jpeg' as const,
  tamanoBytes: 160_000,
}

type Quien = 'cliente' | 'equipo' | 'personal'
const TIPO_ACTOR: Record<Quien, TipoActor> = {
  cliente: 'cliente',
  equipo: 'agente',
  personal: 'personal',
}

interface Movimiento {
  tipo: TipoAccion
  quien: Quien
  /** Condición del guion: ¿todavía falta hacerlo? (no es una regla del negocio). */
  falta: (s: Solicitud) => boolean
  /** Datos de la acción, o un mensaje si no se puede armar. */
  datos: (s: Solicitud, repo: FixerRepository) => Promise<AccionInput | string>
}

/**
 * Hace los movimientos en orden sobre la solicitud. Antes de cada uno pregunta al
 * dominio (`puede`) si se puede; lo que ya está hecho se salta.
 */
async function mover(
  repo: FixerRepository,
  id: string,
  movimientos: Movimiento[],
  exito: string,
): Promise<ResultadoAtajo> {
  let hechos = 0
  let motivo: string | null = null
  for (const m of movimientos) {
    const s = await repo.obtenerSolicitud(id)
    if (!s) return fallo('No encontramos la solicitud.')
    if (!m.falta(s)) continue
    const permiso = puede(s, m.tipo, TIPO_ACTOR[m.quien], FIXO_CONFIG)
    if (!permiso.ok) {
      motivo ??= permiso.error.mensaje
      continue
    }
    const accion = await m.datos(s, repo)
    if (typeof accion === 'string') return fallo(accion)
    let r: ResultadoRepo<unknown>
    if (m.quien === 'equipo') r = await repo.ejecutar(id, accion, EQUIPO_DEMO)
    else if (m.quien === 'cliente') r = await repo.ejecutarPorToken(s.token, accion)
    else r = await repo.ejecutarComoPersonal(id, accion, ROSA)
    if (!r.ok) return fallo(r.error.mensaje)
    hechos++
  }
  if (hechos > 0) return listo(exito)
  return motivo ? fallo(motivo) : YA_HECHO
}

/** Abre sesión como Gabriela si no la hay. Devuelve el token o un mensaje de error. */
async function asegurarSesion(
  deps: DepsAtajo,
): Promise<{ token: string; codigo: string | null } | string> {
  const actual = deps.sesion.leer()
  if (actual) {
    const c = await deps.repo.clienteDeSesion(actual)
    if (c?.id === CLIENTA_DEMO.id) return { token: actual, codigo: null }
  }
  const pedido = await deps.repo.solicitarCodigo(CLIENTA_DEMO.telefono)
  if (!pedido.ok) return pedido.error.mensaje
  const codigo = pedido.valor.codigoDemo
  if (!codigo) return 'El código llega por WhatsApp: escríbelo en la pantalla del cliente.'
  const v = await deps.repo.verificarCodigo(CLIENTA_DEMO.telefono, codigo)
  if (!v.ok) return v.error.mensaje
  deps.sesion.guardar(v.valor.sesion.token)
  return { token: v.valor.sesion.token, codigo }
}

const SIN_NUEVA = 'Primero Gabriela tiene que pedir el servicio (paso 3).'
const SIN_VISITA = 'No encontramos la visita de hoy. Empieza de nuevo para recuperarla.'

export async function ejecutarAtajo(atajo: AtajoId, deps: DepsAtajo): Promise<ResultadoAtajo> {
  const { repo } = deps
  const todas = () => repo.listarSolicitudes()

  switch (atajo) {
    case 'entrar': {
      const r = await asegurarSesion(deps)
      if (typeof r === 'string') return fallo(r)
      return r.codigo
        ? listo(`Listo: Gabriela entró con el código ${r.codigo}.`)
        : listo('Gabriela ya había entrado.')
    }

    case 'solicitar': {
      if (solicitudNueva(await todas())) return listo('Gabriela ya pidió este servicio.')
      const sesion = await asegurarSesion(deps)
      if (typeof sesion === 'string') return fallo(sesion)
      const c = await repo.clienteDeSesion(sesion.token)
      if (!c) return fallo('La sesión de Gabriela venció. Vuelve al paso 1.')
      // La oficina: es la dirección que todavía no está verificada.
      const d = c.direcciones.find((x) => !x.verificacion) ?? c.direcciones[0]
      if (!d) return fallo('Gabriela no tiene direcciones guardadas.')
      const r = await repo.crearSolicitud(
        {
          idempotencyKey: crypto.randomUUID(),
          servicioId: 'limpieza-basica',
          municipioId: d.municipioId,
          zona: d.zona,
          direccion: d.direccion,
          referencias: d.referencias,
          inmueble: d.inmueble,
          fecha: sumarDias(deps.hoy ?? hoyEnGuatemala(), 2),
          turno: 'manana',
          cliente: { nombre: c.nombre, telefono: c.telefono },
          direccionId: d.id,
          aceptaPrivacidad: true,
        },
        sesion.token,
      )
      if (!r.ok) return fallo(r.error.mensaje)
      return listo(`Listo: Gabriela pidió ${r.valor.codigo} para «${d.alias}».`)
    }

    case 'cotizar':
    case 'aceptar_y_pagar':
    case 'verificar':
    case 'asignar': {
      const s = solicitudNueva(await todas())
      if (!s) return fallo(SIN_NUEVA)
      return mover(repo, s.id, MOVIMIENTOS[atajo], EXITO[atajo])
    }

    case 'entrar_personal':
      deps.personal.guardar(ROSA.id)
      return listo('Listo: la pantalla del personal es la de Rosa.')

    case 'llegada':
    case 'cierre': {
      const s = visitaDeHoy(await todas())
      if (!s) return fallo(SIN_VISITA)
      return mover(repo, s.id, MOVIMIENTOS[atajo], EXITO[atajo])
    }
  }
}

const MOVIMIENTOS: Record<
  Exclude<AtajoId, 'entrar' | 'solicitar' | 'entrar_personal'>,
  Movimiento[]
> = {
  cotizar: [
    {
      tipo: 'cotizar',
      quien: 'equipo',
      falta: (s) => s.cotizaciones.length === 0,
      datos: async () => ({
        tipo: 'cotizar',
        montoCentavos: MONTO_DEMO,
        detalle: 'Limpieza básica de oficina pequeña',
      }),
    },
  ],
  aceptar_y_pagar: [
    {
      tipo: 'aceptar_cotizacion',
      quien: 'cliente',
      falta: (s) => !cotizacionVigente(s)?.aceptadaEn,
      datos: async (s) => ({
        tipo: 'aceptar_cotizacion',
        version: cotizacionVigente(s)?.version ?? 1,
      }),
    },
    {
      tipo: 'subir_comprobante',
      quien: 'cliente',
      falta: (s) => !comprobanteActual(s),
      datos: async () => ({ tipo: 'subir_comprobante', archivo: ARCHIVO_DEMO }),
    },
  ],
  verificar: [
    {
      tipo: 'verificar_comprobante',
      quien: 'equipo',
      falta: (s) => comprobanteActual(s)?.estado !== 'verificado',
      datos: async () => ({ tipo: 'verificar_comprobante' }),
    },
    {
      tipo: 'verificar_direccion',
      quien: 'equipo',
      falta: (s) => !s.direccionVerificada,
      datos: async () => ({
        tipo: 'verificar_direccion',
        metodo: 'llamada',
        nota: 'Confirmó la oficina y que se registra en recepción.',
      }),
    },
  ],
  asignar: [
    {
      tipo: 'asignar',
      quien: 'equipo',
      falta: (s) => !s.proveedorId,
      datos: async () => ({ tipo: 'asignar', proveedorId: ROSA.id }),
    },
  ],
  llegada: [
    {
      tipo: 'registrar_llegada',
      quien: 'personal',
      falta: (s) => !s.llegada?.registradaEn,
      datos: async (s, repo) => {
        const codigos = await repo.codigosDeLlegada(s.token)
        return codigos
          ? { tipo: 'registrar_llegada', metodo: 'pin', codigo: codigos.pin }
          : 'El código de llegada solo existe el día del servicio. Empieza de nuevo para que la visita sea hoy.'
      },
    },
  ],
  cierre: [
    {
      tipo: 'finalizar',
      quien: 'personal',
      falta: (s) => !s.finalizadaPor,
      datos: async () => ({ tipo: 'finalizar' }),
    },
    {
      tipo: 'registrar_llamada',
      quien: 'equipo',
      falta: (s) => !s.llamadaCierre,
      datos: async () => ({
        tipo: 'registrar_llamada',
        resultado: 'conforme',
        nota: 'Gabriela confirmó que su mamá quedó contenta.',
      }),
    },
    {
      tipo: 'cerrar',
      quien: 'equipo',
      falta: (s) => s.estado !== 'cerrada',
      datos: async () => ({ tipo: 'cerrar' }),
    },
    {
      tipo: 'evaluar',
      quien: 'cliente',
      falta: (s) => !s.evaluacion,
      datos: async () => ({
        tipo: 'evaluar',
        estrellas: 5,
        comentario: 'Rosa fue puntual y muy amable.',
      }),
    },
  ],
}

const EXITO: Record<keyof typeof MOVIMIENTOS, string> = {
  cotizar: `Listo: el equipo cotizó ${formatoQ(MONTO_DEMO)}.`,
  aceptar_y_pagar: 'Listo: Gabriela aceptó el precio y subió su comprobante.',
  verificar: 'Listo: el pago y la dirección quedaron verificados.',
  asignar: 'Listo: Rosa quedó asignada. El día del servicio Gabriela verá su QR y su PIN.',
  llegada: 'Listo: Rosa confirmó su llegada con el PIN de Gabriela.',
  cierre: 'Listo: servicio terminado, cerrado y calificado con 5 estrellas.',
}
