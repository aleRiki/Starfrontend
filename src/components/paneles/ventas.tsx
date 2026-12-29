'use client';

import { useMemo } from 'react';
import { formatUYU } from '@/lib/dashboard';
import { goalsOf } from '@/lib/goals';
import { weekBefore } from '@/lib/indicators';
import {
  longDate,
  monthLayout,
  salesByShift,
  type DaySummary,
} from '@/lib/metrics';
import { aggregateWeekdays, WEEKDAYS } from '@/lib/weekday';
import { useAppDispatch, useAppSelector } from '@/store';
import { salesViewChosen } from '@/store/preferences';
import { Candles, DayChart, Pie } from '../charts';
import { Bars, ButtonGroup, Money, useMarks } from '../controls';
import { Board, BoardAlerts, Card, shortName, usePanel } from '../panel-shell';

const detail = (day: DaySummary) =>
  `${longDate(day)}: ${day.sales ? `${formatUYU(day.sales)}, ${day.tickets} tickets, ticket medio ${formatUYU(day.tickets ? day.sales / day.tickets : 0)}` : 'sin ventas'}`;

function DayLabel({ name }: { name: string }) {
  return (
    <>
      <span className="largo">{name}</span>
      <span className="corto">{name.slice(0, 3)}</span>
    </>
  );
}

export function SalesPanel() {
  const { days, totals, venues, month } = usePanel();
  const dispatch = useAppDispatch();
  const view = useAppSelector((state) => state.preferences.salesView);
  const { selected, mark, group } = useMarks(
    days.length,
    // Por semana, cada fila es un día de la semana.
    view === 'mes' ? { vertical: 7 } : { horizontal: 7 },
  );
  const weekdays = useMemo(
    () => aggregateWeekdays(venues.flatMap((venue) => venue.daily)),
    [venues],
  );
  const { rows, cells } = useMemo(
    () => monthLayout(days.map((day) => day.date)),
    [days],
  );
  const shifts = salesByShift(venues);
  const lateNight = shifts.some(({ startsAt }) => startsAt < '06:00');
  const max = Math.max(1, ...days.map((day) => day.sales));
  const best = weekdays.reduce((top, day) =>
    day.averageSales > top.averageSales ? day : top,
  );

  const open = days.filter((day) => day.sales > 0).length;
  const bestDay = days.find((day) => day.sales === max);
  const goal = goalsOf(venues, []).sales;
  const reached = goal && Math.round((goal.value / goal.goal) * 100);
  const before = weekBefore(days);
  const week = (from: number, to?: number) =>
    days.slice(from, to).reduce((sum, day) => sum + day.sales, 0);
  const lastWeek = week(-7);
  const previous = week(-14, -7);
  const change = previous ? Math.round((lastWeek / previous - 1) * 100) : null;

  return (
    <Board
      panel="ventas"
      title="Ventas"
      status={
        goal
          ? {
              text:
                goal.value >= goal.goal
                  ? 'Objetivo cumplido'
                  : 'Por debajo del objetivo',
              good: goal.value >= goal.goal,
            }
          : undefined
      }
      lead={
        best.averageSales
          ? `El ${best.label.toLowerCase()} es el día más fuerte: ${formatUYU(best.averageSales)} en promedio.`
          : 'No hay ventas en este período.'
      }
      kpis={[
        {
          name: 'Ingresos brutos',
          value: <Money value={totals.sales} />,
          note: reached === null ? month : `${reached} % del objetivo`,
          icon: 'ventas',
          main: true,
        },
        {
          name: 'Por día abierto',
          value: <Money value={open ? totals.sales / open : 0} />,
          note: `${open} días con ventas`,
          icon: 'calendario',
        },
        {
          name: 'Tickets',
          value: totals.tickets.toLocaleString('es-UY'),
          note: open
            ? `${Math.round(totals.tickets / open)} por día abierto`
            : 'Sin ventas',
          icon: 'ticket',
        },
        {
          name: 'Ticket medio',
          value: totals.tickets
            ? formatUYU(totals.averageTicket)
            : 'Sin ventas',
          note: 'gasto por cuenta',
          icon: 'monedas',
        },
        {
          name: 'Mejor día',
          value: bestDay ? formatUYU(bestDay.sales) : 'Sin ventas',
          note: bestDay
            ? `${WEEKDAYS[bestDay.weekday].label.toLowerCase()} ${bestDay.day}`
            : month,
          icon: 'sol',
        },
        {
          name: `Últimos ${Math.min(7, days.length)} días`,
          value: <Money value={lastWeek} />,
          note:
            change === null
              ? 'sin semana anterior'
              : change
                ? `${Math.abs(change)} % ${change < 0 ? 'menos' : 'más'} que los 7 anteriores`
                : 'igual que los 7 anteriores',
          icon: 'ventas',
          tone: change ? (change < 0 ? 'sale' : 'entra') : undefined,
        },
      ]}
      side={
        <>
          <Card title="Por turno">
            <Bars
              rows={shifts.map(({ name, sales }) => ({ name, value: sales }))}
            />
          </Card>
          <Card
            title="Qué días crecen"
            sub={`Del primero al último de ${month}`}
          >
            <Candles days={days} />
          </Card>
          <BoardAlerts about={['ventas']} />
        </>
      }
      foot={
        <Card title="Por local" sub="Ingresos del período" wide>
          <Pie
            rows={venues.map((venue) => [shortName(venue), venue.sales])}
            empty="Sin ventas"
            centre={[formatUYU(totals.sales), 'vendido']}
          />
          <details>
            <summary>Ver los turnos de cada local</summary>
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="solo">Local</span>
                  </th>
                  <th scope="col">Turno</th>
                  <th scope="col">Desde</th>
                  <th scope="col">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                {venues.map((venue) =>
                  venue.shifts.map(({ name, startsAt, sales }, index) => (
                    <tr key={`${venue.id}-${name}`}>
                      {index === 0 && (
                        <th scope="rowgroup" rowSpan={venue.shifts.length}>
                          {shortName(venue)}
                        </th>
                      )}
                      <td>{name}</td>
                      <td>{startsAt}</td>
                      <td>{formatUYU(sales)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </details>
        </Card>
      }
      note={
        <>
          Los ingresos brutos son lo vendido antes de restar compras y gastos.
          No son ganancia.
          {lateNight &&
            ' Lo vendido después de medianoche cuenta en la noche en que abrió el local.'}
        </>
      }
    >
      <Card title="Ventas por día" sub="Frente a la semana anterior" wide>
        <DayChart
          label="Ventas por día. Usa las flechas para recorrerlas."
          days={days}
          series={[
            {
              name: 'Ventas',
              kind: 'area',
              values: days.map(({ sales }) => sales),
            },
            { name: 'Una semana antes', kind: 'punteada', values: before },
          ]}
          describe={(index) =>
            `${longDate(days[index])}: ${days[index].sales ? formatUYU(days[index].sales) : 'sin ventas'}.${before[index] ? ` Una semana antes, ${formatUYU(before[index])}.` : ''}`
          }
          hint="Pasa por la gráfica para ver cada día."
        />
      </Card>
      <Card title="El mes de un vistazo" wide>
        <ButtonGroup
          label="Ordenar por"
          value={view}
          onChange={(value) => dispatch(salesViewChosen(value))}
          options={[
            ['mes', 'Mes'],
            ['semana', 'Día de la semana'],
          ]}
        />
        <div
          className="parrilla"
          data-vista={view}
          style={{ '--filas': rows } as React.CSSProperties}
        >
          {view === 'mes'
            ? WEEKDAYS.map(({ key, label }, index) => (
                <span
                  key={key}
                  className="rot col"
                  style={{ '--dia': index } as React.CSSProperties}
                >
                  <DayLabel name={label} />
                </span>
              ))
            : weekdays.map((day, index) => (
                <div
                  key={day.key}
                  className="linea"
                  style={{ '--dia': index } as React.CSSProperties}
                >
                  <span className="rot">
                    <DayLabel name={day.label} />
                  </span>
                  <span className="rot val">
                    {day.averageSales ? (
                      <>
                        {formatUYU(day.averageSales)}
                        <small>ticket {formatUYU(day.averageTicket)}</small>
                      </>
                    ) : (
                      'Sin ventas'
                    )}
                  </span>
                </div>
              ))}
          <div
            {...group}
            aria-label="Ventas de cada día. Usa las flechas para recorrerlas."
          >
            {days.map((day, index) => (
              <button
                key={day.date}
                {...mark(index)}
                aria-label={detail(day)}
                data-nada={day.sales ? undefined : ''}
                style={
                  {
                    '--col': cells[index].column,
                    '--fila': cells[index].row,
                    '--dia': day.weekday,
                    '--x': day.sales / max,
                    '--t': day.sales ? Math.sqrt(day.sales / max) : 0.2,
                  } as React.CSSProperties
                }
              >
                <i />
              </button>
            ))}
          </div>
        </div>
        <p className="lee" data-testid="detalle">
          {selected === null || !days[selected]
            ? view === 'mes'
              ? 'Cuanto más grande la brasa, más se vendió. Elige un día para ver su detalle.'
              : 'Cada brasa es un día: cuanto más a la derecha, más se vendió. Al final de la fila, el promedio.'
            : detail(days[selected])}
        </p>
      </Card>
    </Board>
  );
}
