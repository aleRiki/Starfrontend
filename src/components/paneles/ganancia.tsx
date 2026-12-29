'use client';

import { formatUYU } from '@/lib/dashboard';
import { spendingOf } from '@/lib/indicators';
import { profitOf } from '@/lib/metrics';
import { Pie } from '../charts';
import { Cascade, Money } from '../controls';
import { Cover, shortName, usePanel } from '../panel-shell';

export function ProfitPanel() {
  const { venues, month } = usePanel();
  const total = profitOf(venues);
  const losing = venues.filter((venue) => profitOf([venue]).result < 0);
  const per100 = (amount: number) =>
    total.sales ? formatUYU((amount / total.sales) * 100) : 'Sin ventas';
  const answer = !total.sales
    ? 'No hay ventas en este período.'
    : total.result < 0
      ? `No: se gastó ${formatUYU(-total.result)} más de lo que se vendió.`
      : `Sí: de cada $ 100 vendidos quedan ${per100(total.result)}.`;

  return (
    <>
      <Cover
        panel="ganancia"
        title="Ganancia"
        figure={<Money value={total.result} />}
        caption={
          total.result < 0 ? `de pérdida en ${month}` : `quedan de ${month}`
        }
        lead={
          total.result >= 0 && losing.length > 0
            ? `${answer} Pierde dinero: ${losing.map(shortName).join(', ')}.`
            : answer
        }
      >
        <Cascade
          label="De lo vendido a lo que queda"
          start={['Vendido', total.sales]}
          steps={[
            ['Compras', total.purchases],
            ['Personal', total.personal],
            ['Alquiler y servicios', total.local],
            ['Tarjetas y apps', total.comisiones],
            ['Otros gastos', total.otros],
          ]}
          end={total.result < 0 ? 'Falta' : 'Queda'}
        />
      </Cover>
      <div className="resto">
        <section>
          <h2>Por local</h2>
          <p className="sub">Del período completo</p>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">
                  <span className="solo">Local</span>
                </th>
                <th scope="col">Vendido</th>
                <th scope="col">Gastado</th>
                <th scope="col">Queda</th>
              </tr>
            </thead>
            <tbody>
              {venues.map((venue) => {
                const { sales, spent, result } = profitOf([venue]);
                return (
                  <tr key={venue.id}>
                    <th scope="row">{shortName(venue)}</th>
                    <td>{formatUYU(sales)}</td>
                    <td>{formatUYU(spent)}</td>
                    <td className={result < 0 ? 'pierde' : undefined}>
                      {formatUYU(result)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section>
          <h2>En qué se va lo vendido</h2>
          <p className="sub">
            {total.result < 0 ? 'Reparto de lo gastado' : 'Y lo que queda'}
          </p>
          <Pie rows={spendingOf(venues)} empty="Sin gastos" />
        </section>
        <p className="nota ancha">
          Es lo que queda antes del impuesto a la renta, sin contar préstamos ni
          inversiones. Las compras son lo comprado en el mes, no lo consumido:
          todavía no hay inventario.
        </p>
      </div>
    </>
  );
}
