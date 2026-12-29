'use client';

import { formatUYU } from '@/lib/dashboard';
import { spendingOf } from '@/lib/indicators';
import { cashOf, dayAndMonth, monthOf, shortDate } from '@/lib/metrics';
import { Pie } from '../charts';
import { Cascade, Figures, Money } from '../controls';
import { Cover, shortName, usePanel } from '../panel-shell';

export function CashPanel() {
  const { venues, month, period } = usePanel();
  const cash = cashOf(venues);
  const short = venues.filter((venue) => cashOf([venue]).shortOn);
  const last = cash.upcoming.at(-1);
  const lead = !last
    ? 'No hay pagos pendientes.'
    : cash.shortOn
      ? `No alcanza para todo lo que vence: el ${dayAndMonth(cash.shortOn)} empezaría a faltar dinero.`
      : `Alcanza para todo lo que vence en ${monthOf(last.dueDate)}.${
          short.length
            ? ` Por separado, no alcanza en: ${short.map(shortName).join(', ')}.`
            : ''
        }`;

  return (
    <>
      <Cover
        panel="caja"
        title="Caja y gastos"
        figure={<Money value={cash.available} />}
        caption={`disponibles al ${dayAndMonth(period.end)}`}
        lead={lead}
      >
        <Cascade
          label="Del dinero disponible a lo que quedaría después de pagar"
          start={['Disponible', cash.available]}
          steps={cash.upcoming.map(({ concept, dueDate, amount }) => [
            `${shortDate(dueDate)}, ${concept}`,
            amount,
          ])}
          end={cash.left < 0 ? 'Faltaría' : 'Quedaría'}
        />
        <p className="lee">
          Solo cuenta el dinero que ya está. No suma lo que se venda después del{' '}
          {dayAndMonth(period.end)}.
        </p>
      </Cover>
      <div className="resto tres">
        <section>
          <h2>Gastos de {month}</h2>
          <p className="sub">Pagados o por pagar</p>
          <Pie
            empty="Sin gastos"
            rows={spendingOf(venues).filter(([name]) => name !== 'Queda')}
          />
        </section>
        <section>
          <h2>Por local</h2>
          <p className="sub">Dinero que hay y pagos que vienen</p>
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">
                  <span className="solo">Local</span>
                </th>
                <th scope="col">Hay</th>
                <th scope="col">Se debe</th>
                <th scope="col">Quedaría</th>
              </tr>
            </thead>
            <tbody>
              {venues.map((venue) => {
                const own = cashOf([venue]);
                return (
                  <tr key={venue.id}>
                    <th scope="row">{shortName(venue)}</th>
                    <td>{formatUYU(own.available)}</td>
                    <td>{formatUYU(own.due)}</td>
                    <td className={own.left < 0 ? 'pierde' : undefined}>
                      {formatUYU(own.left)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section>
          <h2>Dónde está el dinero</h2>
          <p className="sub">Al {dayAndMonth(period.end)}</p>
          <Figures
            items={cash.accounts.map(({ name, balance }) => [
              name.toLowerCase(),
              formatUYU(balance),
            ])}
          />
        </section>
      </div>
    </>
  );
}
