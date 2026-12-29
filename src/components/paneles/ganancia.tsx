'use client';

import { formatUYU } from '@/lib/dashboard';
import { goalsOf } from '@/lib/goals';
import { spendingOf } from '@/lib/indicators';
import { longDate, profitOf } from '@/lib/metrics';
import { DayChart, Pie } from '../charts';
import { Cascade, Money } from '../controls';
import { Board, BoardAlerts, Card, shortName, usePanel } from '../panel-shell';

export function ProfitPanel() {
  const { venues, days, month } = usePanel();
  const total = profitOf(venues);
  const losing = venues.filter((venue) => profitOf([venue]).result < 0);
  const margin = total.sales - total.purchases;
  const expenses = total.spent - total.purchases;
  const lost = total.result < 0;
  const share = (amount: number, sales = total.sales) =>
    sales ? `${Math.round((amount / sales) * 100)} %` : 'Sin ventas';
  const per100 = (amount: number) =>
    total.sales ? formatUYU((amount / total.sales) * 100) : 'Sin ventas';
  const ofEach100 = (amount: number) =>
    total.sales ? `${per100(amount)} de cada $ 100` : 'Sin ventas';
  const goal = goalsOf(venues, []).sales;
  const answer = !total.sales
    ? 'No hay ventas en este período.'
    : lost
      ? `No: se gastó ${formatUYU(-total.result)} más de lo que se vendió.`
      : `Sí: de cada $ 100 vendidos quedan ${per100(total.result)}.`;

  return (
    <Board
      panel="ganancia"
      title="Ganancia"
      status={
        total.sales
          ? { text: lost ? 'Con pérdida' : 'Con ganancia', good: !lost }
          : undefined
      }
      lead={
        total.sales && !lost && losing.length > 0
          ? `${answer} Pierde dinero: ${losing.map(shortName).join(', ')}.`
          : answer
      }
      kpis={[
        {
          name: 'Vendido',
          value: <Money value={total.sales} />,
          note: goal ? `${share(goal.value, goal.goal)} del objetivo` : month,
          icon: 'ventas',
          tone: 'entra',
        },
        {
          name: 'Compras',
          value: <Money value={total.purchases} />,
          note: ofEach100(total.purchases),
          icon: 'compras',
          tone: 'sale',
        },
        {
          name: 'Margen bruto',
          value: <Money value={margin} />,
          note: 'vendido menos compras',
          icon: 'monedas',
          tone: margin < 0 ? 'sale' : 'entra',
        },
        {
          name: 'Gastos',
          value: <Money value={expenses} />,
          note: ofEach100(expenses),
          icon: 'billetera',
          tone: 'sale',
        },
        {
          name: 'Ganancia',
          value: <Money value={total.result} />,
          note: lost ? `de pérdida en ${month}` : `quedan de ${month}`,
          icon: 'sol',
          main: true,
        },
        {
          name: 'Margen final',
          value: share(total.result),
          note: 'ganancia sobre lo vendido',
          icon: 'parte',
          tone: lost ? 'sale' : 'entra',
        },
      ]}
      side={
        <>
          <Card title="De lo vendido a lo que queda">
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
              end={lost ? 'Falta' : 'Queda'}
            />
          </Card>
          <BoardAlerts about={['ganancia', 'compras']} />
        </>
      }
      foot={
        <Card title="Por local" sub="Del período completo" wide>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">
                  <span className="solo">Local</span>
                </th>
                <th scope="col">Vendido</th>
                <th scope="col">Gastado</th>
                <th scope="col">Queda</th>
                <th scope="col" className="desde-tableta">
                  Margen
                </th>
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
                    <td className={result < 0 ? 'pierde' : 'gana'}>
                      {formatUYU(result)}
                    </td>
                    <td className="desde-tableta">{share(result, sales)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      }
      note="La ganancia es lo que queda antes del impuesto a la renta, sin contar préstamos ni inversiones. Las compras son lo comprado en el mes, no lo consumido: todavía no hay inventario."
    >
      <Card title="Ventas y compras" sub="Cada día del período" wide>
        <DayChart
          label="Ventas y compras por día. Usa las flechas para recorrerlas."
          days={days}
          series={[
            {
              name: 'Ventas',
              kind: 'area',
              values: days.map(({ sales }) => sales),
            },
            {
              name: 'Compras',
              kind: 'punteada',
              values: days.map(({ purchases }) => purchases),
            },
          ]}
          describe={(index) =>
            `${longDate(days[index])}: se vendió ${formatUYU(days[index].sales)} y se compró ${formatUYU(days[index].purchases)}.`
          }
          hint="Pasa por la gráfica para ver cada día."
        />
      </Card>
      <Card
        title="En qué se va lo vendido"
        sub={lost ? 'Reparto de lo gastado' : 'Y lo que queda'}
      >
        <Pie
          rows={spendingOf(venues)}
          empty="Sin gastos"
          centre={
            lost
              ? [formatUYU(total.spent), 'gastado']
              : [formatUYU(total.sales), 'vendido']
          }
        />
      </Card>
      <Card title="Margen bruto por día" sub="Vendido menos compras">
        <DayChart
          label="Margen bruto por día. Usa las flechas para recorrerlo."
          days={days}
          series={[
            {
              name: 'Margen bruto',
              kind: 'barras',
              values: days.map(({ sales, purchases }) => sales - purchases),
            },
          ]}
          describe={(index) =>
            `${longDate(days[index])}: quedan ${formatUYU(days[index].sales - days[index].purchases)} después de compras.`
          }
          hint="Falta restar los gastos, que son del mes entero."
        />
      </Card>
    </Board>
  );
}
