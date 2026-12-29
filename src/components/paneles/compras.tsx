'use client';

import { useMemo } from 'react';
import { formatUYU } from '@/lib/dashboard';
import { purchasesPer100 } from '@/lib/metrics';
import { aggregateWeekdays } from '@/lib/weekday';
import { Pie } from '../charts';
import { Figures, Money, useMarks } from '../controls';
import { Cover, shortName, usePanel } from '../panel-shell';

const per100 = (sales: number, purchases: number) => {
  const ratio = purchasesPer100(sales, purchases);
  return ratio === null ? 'Sin ventas' : formatUYU(ratio);
};

export function PurchasesPanel() {
  const { totals, venues, month } = usePanel();
  const weekdays = useMemo(
    () => aggregateWeekdays(venues.flatMap((venue) => venue.daily)),
    [venues],
  );
  const { selected, mark, group } = useMarks(weekdays.length);
  const max = Math.max(1, ...weekdays.map((day) => day.averagePurchases));
  const best = weekdays.reduce((top, day) =>
    day.averagePurchases > top.averagePurchases ? day : top,
  );
  const chosen = selected === null ? null : weekdays[selected];
  const ratio = purchasesPer100(totals.sales, totals.purchases);

  return (
    <>
      <Cover
        panel="compras"
        title="Compras"
        figure={<Money value={totals.purchases} />}
        caption={`en compras de ${month}`}
        lead={
          ratio === null
            ? 'No hay ventas con las que comparar las compras.'
            : `De cada $ 100 vendidos, ${formatUYU(ratio)} se van en compras.`
        }
      >
        <div
          {...group}
          className="cajones"
          aria-label="Promedio de compras por día de la semana. Usa las flechas para recorrerlo."
        >
          {weekdays.map((day, index) => (
            <button
              key={day.key}
              {...mark(index)}
              aria-label={`${day.label}: ${day.averagePurchases ? `${formatUYU(day.averagePurchases)} de promedio` : 'sin compras'}`}
              style={
                {
                  '--v': day.averagePurchases / max,
                  '--n': index,
                } as React.CSSProperties
              }
            >
              <i />
            </button>
          ))}
        </div>
        <div className="nombres" aria-hidden="true">
          {weekdays.map((day) => (
            <span key={day.key}>
              <span className="largo">{day.label}</span>
              <span className="corto">{day.label.slice(0, 3)}</span>
            </span>
          ))}
        </div>
        <p className="lee" data-testid="detalle">
          {chosen
            ? `${chosen.label}: ${chosen.averagePurchases ? `${formatUYU(chosen.averagePurchases)} de promedio y ${formatUYU(chosen.purchases)} en total` : 'sin compras'}.`
            : best.averagePurchases
              ? `Se compra más los ${best.label.toLowerCase().replace(/([^s])$/, '$1s')}: ${formatUYU(best.averagePurchases)} de promedio.`
              : 'No hay compras en este período.'}
        </p>
      </Cover>
      <div className="resto">
        <section>
          <h2>Por local</h2>
          <p className="sub">Compras del período</p>
          <Pie
            empty="Sin compras"
            rows={venues.map((venue) => [
              shortName(venue),
              venue.purchases ?? 0,
            ])}
          />
        </section>
        <section>
          <h2>Por cada $ 100 vendidos</h2>
          <p className="sub">Cuánto se fue en compras</p>
          <Figures
            items={venues.map((venue) => [
              shortName(venue),
              per100(venue.sales, venue.purchases ?? 0),
            ])}
          />
        </section>
      </div>
    </>
  );
}
