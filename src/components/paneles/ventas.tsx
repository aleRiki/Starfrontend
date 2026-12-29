'use client';

import { useMemo } from 'react';
import { formatUYU } from '@/lib/dashboard';
import {
  longDate,
  monthLayout,
  salesByShift,
  type DaySummary,
} from '@/lib/metrics';
import { aggregateWeekdays, WEEKDAYS } from '@/lib/weekday';
import { useAppDispatch, useAppSelector } from '@/store';
import { salesViewChosen } from '@/store/preferences';
import { Candles, Pie } from '../charts';
import { Bars, ButtonGroup, Figures, Money, useMarks } from '../controls';
import { Cover, shortName, usePanel } from '../panel-shell';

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

  return (
    <>
      <Cover
        panel="ventas"
        title="Ventas"
        figure={<Money value={totals.sales} />}
        caption={`ingresos brutos de ${month}`}
        lead={
          best.averageSales
            ? `El ${best.label.toLowerCase()} es el día más fuerte: ${formatUYU(best.averageSales)} en promedio.`
            : 'No hay ventas en este período.'
        }
        tools={
          <ButtonGroup
            label="Ordenar por"
            value={view}
            onChange={(value) => dispatch(salesViewChosen(value))}
            options={[
              ['mes', 'Mes'],
              ['semana', 'Día de la semana'],
            ]}
          />
        }
      >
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
      </Cover>
      <div className="resto tres">
        <section>
          <h2>Por turno</h2>
          <p className="sub">Ingresos del período</p>
          <Bars
            rows={shifts.map(({ name, sales }) => ({
              name,
              value: sales,
            }))}
          />
        </section>
        <section>
          <h2>Por local</h2>
          <p className="sub">Ingresos del período</p>
          <Pie
            rows={venues.map((venue) => [shortName(venue), venue.sales])}
            empty="Sin ventas"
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
        </section>
        <section>
          <h2>Qué días crecen</h2>
          <p className="sub">Del primero al último de {month}</p>
          <Candles days={days} />
        </section>
        <section className="ancha">
          <h2 className="solo">Tickets</h2>
          <Figures
            items={[
              ['tickets', totals.tickets.toLocaleString('es-UY')],
              [
                'ticket medio',
                totals.tickets ? formatUYU(totals.averageTicket) : 'Sin ventas',
              ],
            ]}
          />
        </section>
        <p className="nota ancha">
          Los ingresos brutos son lo vendido antes de restar compras y gastos.
          No son ganancia.
          {lateNight &&
            ' Lo vendido después de medianoche cuenta en la noche en que abrió el local.'}
        </p>
      </div>
    </>
  );
}
