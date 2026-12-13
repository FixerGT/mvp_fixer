import { RUTAS } from '@/shared/lib/rutas'
import type { Destino } from './guion'
import type { PersonaId } from './personas'

/** Una pantalla de Fixer en la lista «Todas las pantallas». */
export interface Pantalla {
  /** Ruta tal como se ve en el código (`[id]` para las que llevan un dato). */
  ruta: string
  /** A dónde lleva el enlace. Las rutas con dato usan el servicio o la casa del recorrido. */
  destino: Destino
  /** Qué es, en una línea. */
  que: string
  /** Con qué cuenta se abre en el recorrido. Sin `quien`, se abre sin cambiar de sesión. */
  quien?: PersonaId
}

export interface GrupoPantallas {
  id: 'publico' | 'cliente' | 'personal' | 'equipo' | 'demo'
  titulo: string
  pantallas: Pantalla[]
}

const conDato = (ruta: string, siFalta: string): Destino => ({ ruta, siFalta })

export const TODAS_LAS_PANTALLAS: readonly GrupoPantallas[] = [
  {
    id: 'publico',
    titulo: 'Sin cuenta',
    pantallas: [
      { ruta: '/', destino: RUTAS.inicio, que: 'Inicio de Fixer para quien busca limpieza.' },
      { ruta: '/trabaja', destino: RUTAS.trabaja, que: 'Postulación para trabajar con Fixer.' },
      {
        ruta: '/trabaja/estado',
        destino: RUTAS.estadoPostulacion,
        que: 'Cómo va la postulación, con el teléfono y el código. Aún sin cuenta.',
      },
      { ruta: '/precios', destino: '/precios', que: 'Precios de cada servicio y adicional.' },
      { ruta: '/preguntas', destino: '/preguntas', que: 'Preguntas frecuentes.' },
      { ruta: '/garantia', destino: '/garantia', que: 'Garantía, daños y quejas.' },
      { ruta: '/politicas', destino: '/politicas', que: 'Cancelar, reprogramar y qué necesitamos de ti.' },
      { ruta: '/cobertura', destino: '/cobertura', que: 'Zonas que cubrimos y lista de espera.' },
      { ruta: '/nosotros', destino: '/nosotros', que: 'Quiénes somos y cómo verificamos al personal.' },
      { ruta: '/terminos', destino: '/terminos', que: 'Términos del servicio.' },
      { ruta: '/privacidad', destino: '/privacidad', que: 'Aviso de privacidad.' },
      {
        ruta: '/sin-conexion',
        destino: '/sin-conexion',
        que: 'Lo que se ve si el teléfono se queda sin internet.',
      },
      {
        ruta: '/abrir',
        destino: '/abrir',
        que: 'Inicio al abrir Fixer instalado: lleva a cada quien a lo suyo.',
      },
    ],
  },
  {
    id: 'cliente',
    titulo: 'Cliente',
    pantallas: [
      { ruta: '/ingresar', destino: RUTAS.ingresar, que: 'Entrada con teléfono y código.' },
      {
        ruta: '/crear-cuenta',
        destino: RUTAS.crearCuenta,
        que: 'Cuenta nueva: teléfono, código, nombre y casa.',
      },
      {
        ruta: RUTAS.crearCuenta,
        destino: RUTAS.crearCuenta,
        que: 'Cuenta nueva: nombre y primera casa con su pin.',
      },
      {
        ruta: '/mi-hogar',
        destino: RUTAS.miHogar,
        que: 'Sus casas y su próximo servicio.',
        quien: 'gabriela',
      },
      {
        ruta: '/solicitar',
        destino: RUTAS.solicitar,
        que: 'Pedir una limpieza con «Tu solicitud».',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/servicios/[id]',
        destino: conDato('/mi-hogar/servicios/{servicio.id}', RUTAS.miHogar),
        que: 'Seguimiento: precio, pago, quién llega, chat, código de llegada y confirmación.',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/servicios/[id]/recibo',
        destino: conDato('/mi-hogar/servicios/{servicio.id}/recibo', RUTAS.historial),
        que: 'Recibo imprimible con desglose, propina y método de pago. No es factura.',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/historial',
        destino: RUTAS.historial,
        que: 'Historial por casa con filtros y sus recibos.',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/avisos',
        destino: RUTAS.avisos,
        que: 'Avisos de cada paso de sus servicios, con los no leídos.',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/casas/nueva',
        destino: '/mi-hogar/casas/nueva',
        que: 'Agregar otra casa.',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/casas/[id]',
        destino: conDato('/mi-hogar/casas/{casa.id}', RUTAS.miHogar),
        que: 'Editar una casa y su pin.',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/saldo',
        destino: '/mi-hogar/saldo',
        que: 'Saldo a favor, datos de factura y quejas.',
        quien: 'gabriela',
      },
      {
        ruta: '/mi-hogar/datos',
        destino: RUTAS.misDatos,
        que: 'Mis datos: qué guardamos, para qué y cuánto tiempo.',
        quien: 'gabriela',
      },
      {
        ruta: '/s/[token]',
        destino: conDato('/s/{servicio.token}', RUTAS.miHogar),
        que: 'Seguimiento por enlace, sin sesión y sin la dirección.',
      },
    ],
  },
  {
    id: 'personal',
    titulo: 'Personal',
    pantallas: [
      {
        ruta: '/proveedor/entrar',
        destino: RUTAS.entrarPersonal,
        que: 'Entrada del personal aprobado.',
      },
      {
        ruta: '/proveedor',
        destino: RUTAS.personal,
        que: 'Su día: lo que Fixer le ofrece con el tiempo para responder, hoy, próximos y accesos.',
        quien: 'rosa',
      },
      {
        ruta: '/proveedor/agenda',
        destino: RUTAS.agendaPersonal,
        que: 'Agenda de hoy y los próximos días por turno, con días libres y pausa.',
        quien: 'rosa',
      },
      {
        ruta: '/proveedor/ganancias',
        destino: RUTAS.ganancias,
        que: 'Ganancias de la semana y del mes, con propinas y la lista por servicio.',
        quien: 'rosa',
      },
      {
        ruta: '/proveedor/calificaciones',
        destino: RUTAS.calificaciones,
        que: 'Promedio, etiquetas que más se repiten y últimos comentarios.',
        quien: 'rosa',
      },
      {
        ruta: '/proveedor/disponibilidad',
        destino: RUTAS.disponibilidad,
        que: 'Días, turnos, municipios, días libres y «Pausar trabajos».',
        quien: 'rosa',
      },
      {
        ruta: '/proveedor/trabajos',
        destino: RUTAS.trabajosCerca,
        que: 'Trabajos cerca: limpiezas «Con ofertas» de sus zonas, sin dirección.',
        quien: 'rosa',
      },
      {
        ruta: '/proveedor/datos',
        destino: RUTAS.datosPersonal,
        que: 'Nombre, teléfono y municipios.',
        quien: 'rosa',
      },
      {
        ruta: '/proveedor/servicio/[id]',
        destino: conDato('/proveedor/servicio/{servicio.id}', RUTAS.personal),
        que: '«Voy en camino», llegada, fotos, chat y salida.',
        quien: 'rosa',
      },
    ],
  },
  {
    id: 'equipo',
    titulo: 'Equipo',
    pantallas: [
      {
        ruta: '/equipo/entrar',
        destino: RUTAS.entrarEquipo,
        que: 'Entrada del equipo. No tiene enlace en el inicio.',
      },
      {
        ruta: '/panel',
        destino: RUTAS.panel,
        que: 'Bandeja de solicitudes, por confirmar y reclamos.',
        quien: 'lucia',
      },
      {
        ruta: '/panel/resumen',
        destino: RUTAS.panelResumen,
        que: 'Resumen del día y los números.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/solicitud/[id]',
        destino: conDato('/panel/solicitud/{servicio.id}', RUTAS.panel),
        que: 'Detalle: cotizar, verificar pago y casa, asignar, evidencia y reclamos.',
        quien: 'lucia',
      },
      {
        ruta: '/panel/solicitudes/nueva',
        destino: RUTAS.nuevaPorTelefono,
        que: 'Pedir a nombre de un cliente que llamó.',
        quien: 'lucia',
      },
      {
        ruta: '/panel/postulaciones',
        destino: '/panel/postulaciones',
        que: 'Postulaciones de personal.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/proveedores',
        destino: '/panel/proveedores',
        que: 'Personal aprobado y sus zonas.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/calendario',
        destino: RUTAS.calendario,
        que: 'Calendario de despacho: quién trabaja en cada turno y qué falta por asignar.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/clientes',
        destino: RUTAS.clientes,
        que: 'Clientes con búsqueda.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/clientes/[id]',
        destino: RUTAS.clientes,
        que: 'Ficha del cliente: casas, historial, gasto, calificaciones y reclamos.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/tarifario',
        destino: '/panel/tarifario',
        que: 'Precios vigentes y versiones nuevas.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/cobertura',
        destino: '/panel/cobertura',
        que: 'Zonas cubiertas y lista de espera.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/conversaciones',
        destino: '/panel/conversaciones',
        que: 'Lo que escriben por WhatsApp y cuándo entra una persona.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/quejas',
        destino: '/panel/quejas',
        que: 'Quejas con plazos de acuse y respuesta.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/facturas',
        destino: '/panel/facturas',
        que: 'Facturas por emitir y emitidas.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/liquidaciones',
        destino: '/panel/liquidaciones',
        que: 'Pagos semanales al personal.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/reportes',
        destino: RUTAS.reportes,
        que: 'Ingresos, servicios, cancelaciones, reclamos y tiempos.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/equipo',
        destino: '/panel/equipo',
        que: 'Personas del equipo y su rol.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/bitacora',
        destino: RUTAS.bitacora,
        que: 'Quién hizo qué y cuándo.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/ayuda',
        destino: '/panel/ayuda',
        que: 'Recorrido guiado del panel.',
        quien: 'lucia',
      },
      {
        ruta: '/panel/ajustes',
        destino: '/panel/ajustes',
        que: 'Ajustes y borrar datos de prueba.',
        quien: 'andrea',
      },
      {
        ruta: '/panel/cuenta',
        destino: RUTAS.cuentaPanel,
        que: 'Nombre de quien entra y cerrar sesión.',
        quien: 'andrea',
      },
    ],
  },
  {
    id: 'demo',
    titulo: 'Recorrido',
    pantallas: [
      {
        ruta: '/demo',
        destino: RUTAS.demo,
        que: 'Esta página: el recorrido completo, para grabar las tres puertas.',
      },
    ],
  },
]
