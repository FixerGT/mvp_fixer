import { NO_INCLUYE_NINGUNO, TARIFARIO_VIGENTE, formatoQ } from '@fixer/domain'
import { Bloque, Lista } from './marco-publico'

/** Tarifas del día de semana y del domingo, qué incluye cada servicio y los adicionales. */
export function Precios() {
  const t = TARIFARIO_VIGENTE
  return (
    <>
      <Bloque titulo="Servicios">
        <div className="overflow-x-auto rounded-card border border-line bg-white">
          <table className="w-full min-w-[520px] text-left">
            <caption className="sr-only">Precios por servicio, con IVA incluido</caption>
            <thead>
              <tr className="border-b border-line text-mut">
                <th scope="col" className="p-3 font-semibold">Servicio</th>
                <th scope="col" className="p-3 font-semibold">Lunes a sábado</th>
                <th scope="col" className="p-3 font-semibold">Domingo</th>
              </tr>
            </thead>
            <tbody>
              {t.paquetes.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <th scope="row" className="p-3 font-bold">{p.nombre}</th>
                  <td className="p-3">{formatoQ(p.precio.semana)}</td>
                  <td className="p-3">{formatoQ(p.precio.domingo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-mut">
          IVA incluido, factura electrónica (FEL) y sin recargo por pagar con tarjeta. El domingo se reserva con {t.horasAnticipacionDomingo} horas de anticipación.
          Los precios aplican a apartamentos y casas de un solo nivel.
        </p>
      </Bloque>
      {t.paquetes.map((p) => (
        <Bloque key={p.id} titulo={`${p.nombre} · ${formatoQ(p.precio.semana)}`} id={p.id}>
          <p className="mb-3 text-mut">{p.tamano}.</p>
          <h3 className="font-bold">Incluye</h3>
          <Lista items={p.incluye} />
          <h3 className="mt-4 font-bold">No incluye</h3>
          <Lista items={p.noIncluye} />
          <p className="mt-4"><strong>Productos:</strong> {p.insumos}</p>
        </Bloque>
      ))}
      <Bloque titulo="Adicionales">
        <div className="overflow-x-auto rounded-card border border-line bg-white">
          <table className="w-full min-w-[520px] text-left">
            <caption className="sr-only">Precios de los adicionales</caption>
            <thead>
              <tr className="border-b border-line text-mut">
                <th scope="col" className="p-3 font-semibold">Adicional</th>
                <th scope="col" className="p-3 font-semibold">Lunes a sábado</th>
                <th scope="col" className="p-3 font-semibold">Domingo</th>
              </tr>
            </thead>
            <tbody>
              {t.adicionales.map((a) => (
                <tr key={a.id} className="border-b border-line last:border-0">
                  <th scope="row" className="p-3 font-bold">
                    {a.nombre}
                    <span className="block text-sm font-normal text-mut">{a.incluye}</span>
                  </th>
                  <td className="p-3">+{formatoQ(a.precio.semana)}</td>
                  <td className="p-3">+{formatoQ(a.precio.domingo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-mut">Áreas mayores o trabajos especiales se cotizan. Referencia: {formatoQ(t.horaExtraCentavos.semana)} por hora adicional.</p>
      </Bloque>
      <Bloque titulo="Casas de dos niveles">
        <p className="text-[17px]">
          Las cotizamos de forma personalizada y el servicio base es siempre {t.paquetes[2]?.nombre}. Cocina y baños limpios y Express no se ofrecen en casas de dos niveles.
        </p>
      </Bloque>
      <Bloque titulo="Ningún servicio incluye">
        <Lista items={[...NO_INCLUYE_NINGUNO, 'Quien te atiende puede negarse a cualquier tarea de riesgo.']} />
      </Bloque>
    </>
  )
}
