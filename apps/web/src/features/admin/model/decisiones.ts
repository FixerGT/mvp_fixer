import { formatoTelefono, type FixoConfig } from '@fixer/domain'

export interface Decision {
  tema: string
  valor: string
  nota: string
}

const CAMPOS_PROVEEDOR: Record<FixoConfig['camposProveedor'][number], string> = {
  nombre: 'nombre',
  telefono: 'teléfono',
  municipios: 'municipios',
  experiencia: 'experiencia',
  disponibilidad: 'disponibilidad',
}

/** Lo que FIXO aún tiene que confirmar, con el valor que usa la demo hoy. */
export function decisionesPendientes(c: FixoConfig): Decision[] {
  const cierre = c.requisitosCierre.map((r) =>
    r === 'llamada_cierre' ? 'llamada de cierre' : 'pago verificado',
  )
  return [
    {
      tema: 'Momento del pago',
      valor:
        c.momentoPago === 'antes_de_asignar'
          ? 'Antes de asignar al personal'
          : 'Después del servicio, antes de cerrar',
      nota: 'Define cuándo se pide el comprobante de transferencia.',
    },
    {
      tema: 'Requisitos para cerrar',
      valor: cierre.length
        ? `${cierre.join(' y ')}`.replace(/^./, (l) => l.toUpperCase())
        : 'Ninguno',
      nota: '"No contesta" en la llamada no permite cerrar.',
    },
    {
      tema: 'Cancelación',
      valor: c.cancelacion.motivoObligatorio
        ? 'Antes de que empiece el servicio, con motivo obligatorio'
        : 'Antes de que empiece el servicio',
      nota: 'Falta la política de cobro por cancelación.',
    },
    {
      tema: 'Acceso del cliente',
      valor:
        c.clienteAcceso === 'enlace'
          ? 'Enlace privado de seguimiento, sin cuenta'
          : 'Cuenta con teléfono y código, sin contraseña',
      nota: 'En la demo el código se muestra en pantalla; en producción llega por WhatsApp.',
    },
    {
      tema: 'WhatsApp',
      valor:
        c.whatsapp.modo === 'enlace'
          ? `Botón con mensaje listo (wa.me). Atención: ${formatoTelefono(c.whatsapp.numeroAtencion)}`
          : 'Mensajes automáticos (WhatsApp Business)',
      nota: 'Los mensajes automáticos requieren WhatsApp Business.',
    },
    {
      tema: 'Datos del personal',
      valor: c.camposProveedor
        .map((k) => CAMPOS_PROVEEDOR[k])
        .join(', ')
        .replace(/^./, (l) => l.toUpperCase()),
      nota: 'La demo solo guarda nombre, teléfono, municipios y si está activo.',
    },
    {
      tema: 'Borrado del DPI',
      valor: `A los ${c.retencionDpiDias} días`,
      nota: 'En la demo no se guarda ningún documento.',
    },
    {
      tema: 'Cuenta para transferencias',
      valor: c.transferencia.esEjemplo
        ? `${c.transferencia.banco} · ${c.transferencia.numero} (de ejemplo)`
        : `${c.transferencia.banco} · ${c.transferencia.numero}`,
      nota: 'Se recomienda mostrarla solo después de confirmar la cotización.',
    },
  ]
}
