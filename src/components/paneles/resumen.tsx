'use client';

import Link from 'next/link';
import { useState, ViewTransition } from 'react';
import { formatUYU, type DashboardVenue } from '@/lib/dashboard';
import { alertsOf } from '@/lib/goals';
import { spendingOf, unbroken } from '@/lib/indicators';
import {
  cashOf,
  longDate,
  profitOf,
  salesByShift,
  withData,
  type DaySummary,
} from '@/lib/metrics';
import { NEEDS, PANELS, type PanelId } from '@/lib/panels';
import { Analysis, useAnalysis } from '../analysis';
import { Candles, Pie, Ring } from '../charts';
import { Money, useMarks } from '../controls';
import { GoalsDialog } from '../goals-dialog';
import {
  Cover,
  shortName,
  usePanel,
  usePanelHref,
  ViewPicker,
} from '../panel-shell';

const detail = (day: DaySummary) =>
  `${longDate(day)}: ${day.sales ? `${formatUYU(day.sales)} y ${day.tickets} tickets` : 'sin ventas'}`;

/** Lo más urgente, con el motivo y el panel donde mirarlo. */
function Alerts() {
  const { venues, panels, month } = usePanel();
  const hrefFor = usePanelHref();
  const { shown, hidden } = alertsOf(
    venues,
    panels.map(({ id }) => id),
    month,
  );
  return (
    <section>
      <h2>Qué revisar</h2>
      <p className="sub">
        {shown.length === 0
          ? `Nada que avisar en ${month}.`
          : venues.length === 1
            ? 'De más a menos urgente'
            : `Lo más urgente de cada local.${hidden ? ' Elige un local para ver todos sus avisos.' : ''}`}
      </p>
      {shown.length > 0 && (
        <ul className="avisos">
          {shown.map(({ venue, kind, panel, what, why }) => {
            const { href, name } = PANELS.find(({ id }) => id === panel)!;
            return (
              <li key={`${venue.id}-${kind}`} data-p={panel}>
                <Link href={hrefFor(href, { local: venue.slug })}>
                  <strong>
                    {shortName(venue)}: {what[0].toLowerCase() + what.slice(1)}
                  </strong>{' '}
                  {why} <u>Ver {name}</u>
                  <span className="solo"> de {shortName(venue)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <GoalsDialog />
    </section>
  );
}

/** Indicador de cada panel: aro, dato y qué significa. */
function cardsOf(
  venues: DashboardVenue[],
  days: DaySummary[],
): Partial<Record<PanelId, [ring: number, value: string, label: string]>> {
  const capacity = venues.map((venue) => venue.capacity);
  const interior = capacity.reduce((sum, item) => sum + item.interiorTables, 0);
  const terrace = capacity.reduce((sum, item) => sum + item.terraceTables, 0);
  const totals = profitOf(venues);
  const costed = profitOf(withData(venues, 'costos'));
  const { purchases, result } = costed;
  const cash = cashOf(withData(venues, 'saldos'));
  const goal = venues.every(({ goals }) => goals)
    ? venues.reduce((sum, { goals }) => sum + goals!.sales, 0)
    : 0;
  const share = (amount: number) => (costed.sales ? amount / costed.sales : 0);
  const per100 = (amount: number) =>
    costed.sales ? formatUYU(share(amount) * 100) : 'Sin ventas';
  const open = days.filter((day) => day.sales).length;
  const cards: ReturnType<typeof cardsOf> = {
    ventas: goal
      ? [
          totals.sales / goal,
          `${Math.round((totals.sales / goal) * 100)} %`,
          'del objetivo de ventas',
        ]
      : [open / days.length, `${open} días`, 'con ventas en el período'],
    compras: [
      share(purchases),
      per100(purchases),
      'en compras de cada $ 100 vendidos',
    ],
    salon: [
      interior / Math.max(1, interior + terrace),
      `${interior + terrace} mesas`,
      terrace ? `${interior} dentro y ${terrace} en terraza` : 'todas dentro',
    ],
    ganancia: [
      share(result),
      per100(Math.abs(result)),
      result < 0
        ? 'faltan por cada $ 100 vendidos'
        : 'quedan de cada $ 100 vendidos',
    ],
    caja: [
      cash.available > 0 ? cash.due / cash.available : cash.due ? 1 : 0,
      formatUYU(cash.available),
      cash.available > 0
        ? `disponibles; se debe el ${Math.round((cash.due / cash.available) * 100)} %`
        : 'disponibles',
    ],
  };
  for (const id of Object.keys(NEEDS) as PanelId[])
    if (!withData(venues, ...NEEDS[id]!).length)
      cards[id] = [0, 'Sin datos', 'todavía no han llegado'];
  return cards;
}

export function OverviewPanel() {
  const { days, totals, venues, month, panels } = usePanel();
  const hrefFor = usePanelHref();
  const [leavingTo, setLeavingTo] = useState<PanelId | null>(null);
  const { selected, mark, group } = useMarks(days.length);
  const max = Math.max(1, ...days.map((day) => day.sales));
  const best = days.find((day) => day.sales === max);
  const analysis = useAnalysis();
  const cards = cardsOf(venues, days);
  const costed = withData(venues, 'costos');
  const seesMoney =
    costed.length > 0 && panels.some(({ id }) => id === 'ganancia');
  const profit = profitOf(costed);

  // Días por fila según el ancho, para que cada barra se pueda tocar con el dedo.
  const columns = {
    '--una': Math.min(days.length, 31),
    '--dos': Math.min(Math.ceil(days.length / 2), 16),
    '--tres': Math.min(Math.ceil(days.length / 3), 11),
  } as React.CSSProperties;

  return (
    <>
      <Cover
        panel="resumen"
        title="Resumen"
        leaving={leavingTo !== null}
        figure={<Money value={totals.sales} />}
        caption={`ingresos brutos de ${month}`}
        lead={
          best
            ? `El mejor día fue el ${longDate(best).toLowerCase()}, con ${formatUYU(best.sales)}.`
            : 'No hay ventas en este período.'
        }
        tools={<ViewPicker />}
      >
        <div
          {...group}
          className="mes"
          aria-label="Ingresos de cada día. Usa las flechas para recorrerlos."
          style={columns}
        >
          {days.map((day, index) => (
            <button key={day.date} {...mark(index)} aria-label={detail(day)}>
              <i
                style={
                  {
                    '--v': day.sales / max,
                    '--n': index,
                  } as React.CSSProperties
                }
              />
              <small>{day.day}</small>
            </button>
          ))}
        </div>
        <p className="lee" data-testid="detalle">
          {selected === null || !days[selected]
            ? 'Elige un día para ver su detalle.'
            : detail(days[selected])}
        </p>
        <Analysis {...analysis} />
      </Cover>
      <div className="resto tres">
        <section className="ancha">
          <h2 className="solo">Indicadores</h2>
          <ul className="fichas">
            {panels.map(
              ({ id, name, href }) =>
                cards[id] && (
                  <li
                    key={id}
                    data-p={id}
                    data-activa={
                      analysis.reading?.panel === id ? '' : undefined
                    }
                  >
                    <ViewTransition
                      name={leavingTo === id ? 'portada' : `ficha-${id}`}
                      share="portada"
                      default="none"
                    >
                      <Link
                        className="ficha"
                        href={hrefFor(href)}
                        onClick={(event) => {
                          if (
                            !event.altKey &&
                            !event.ctrlKey &&
                            !event.metaKey &&
                            !event.shiftKey
                          )
                            setLeavingTo(id);
                        }}
                      >
                        <strong>{name}</strong>
                        <Ring value={cards[id][0]} />
                        <span>
                          <b>{cards[id][1]}</b>
                          {unbroken(cards[id][2])}
                        </span>
                      </Link>
                    </ViewTransition>
                  </li>
                ),
            )}
          </ul>
        </section>
        <Alerts />
        <section>
          <h2>Qué días crecen</h2>
          <p className="sub">Del primero al último de {month}</p>
          <Candles days={days} />
        </section>
        <section>
          {seesMoney ? (
            <>
              <h2>En qué se va lo vendido</h2>
              <p className="sub">
                {profit.result < 0
                  ? `Se gastó ${formatUYU(-profit.result)} más de lo vendido`
                  : `De ${formatUYU(profit.sales)}`}
              </p>
              <Pie rows={spendingOf(costed)} empty="Sin gastos" />
            </>
          ) : (
            <>
              <h2>De dónde vienen las ventas</h2>
              <p className="sub">
                {venues.length > 1 ? 'Por local' : 'Por turno'}
              </p>
              <Pie
                rows={
                  venues.length > 1
                    ? venues.map((venue) => [shortName(venue), venue.sales])
                    : salesByShift(venues).map(({ name, sales }) => [
                        name,
                        sales,
                      ])
                }
                empty="Sin ventas"
              />
            </>
          )}
        </section>
      </div>
    </>
  );
}
