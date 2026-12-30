import { formatUYU, type DashboardVenue } from './dashboard.ts';
import {
  cashOf,
  profitOf,
  totalsOf,
  withData,
  type DaySummary,
} from './metrics.ts';
import { NEEDS, type PanelId } from './panels.ts';
import { WEEKDAYS } from './weekday.ts';

export interface Candle {
  weekday: number;
  open: number;
  close: number;
  high: number;
  low: number;
  /** Variación del primero al último, en %. */
  change: number;
}

/**
 * Una vela por día de la semana: compara sábados con sábados, así el fin de
 * semana no tapa la tendencia. Hacen falta dos días abiertos para tener vela.
 */
export function candlesOf(days: DaySummary[]): Array<Candle | null> {
  return WEEKDAYS.map((_, weekday) => {
    const sales = days
      .filter((day) => day.weekday === weekday && day.sales > 0)
      .map((day) => day.sales);
    if (sales.length < 2) return null;
    const [open] = sales;
    const close = sales[sales.length - 1];
    return {
      weekday,
      open,
      close,
      high: Math.max(...sales),
      low: Math.min(...sales),
      change: Math.round((close / open - 1) * 100),
    };
  });
}

const MAX_PARTS = 6;

/** Partes de un pastel en % enteros que suman 100; las que sobran se juntan. */
export function sharesOf(
  rows: ReadonlyArray<readonly [name: string, value: number]>,
) {
  let parts = rows
    .filter(([, value]) => value > 0)
    .map(([name, value]) => ({ name, value }));
  if (parts.length > MAX_PARTS) {
    const big = [...parts]
      .sort((left, right) => right.value - left.value)
      .slice(0, MAX_PARTS - 1);
    const rest = parts.filter((part) => !big.includes(part));
    parts = [
      ...parts.filter((part) => big.includes(part)),
      {
        name: 'Los demás',
        value: rest.reduce((total, { value }) => total + value, 0),
      },
    ];
  }
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  const exact = parts.map(({ value }) => (value / total) * 100);
  const share = exact.map(Math.floor);
  const missing = 100 - share.reduce((sum, value) => sum + value, 0);
  if (parts.length)
    exact
      .map((value, index) => ({ index, rest: value - share[index] }))
      .sort((left, right) => right.rest - left.rest || left.index - right.index)
      .slice(0, missing)
      .forEach(({ index }) => (share[index] += 1));
  return parts.map((part, index) => ({
    ...part,
    share: share[index],
    exact: exact[index],
  }));
}

/** En qué se va lo vendido. Si se pierde dinero, solo hay gastos que repartir. */
export function spendingOf(venues: DashboardVenue[]) {
  const costs = profitOf(venues);
  return [
    ['Compras', costs.purchases],
    ['Personal', costs.personal],
    ['Alquiler y servicios', costs.local],
    ['Tarjetas y apps', costs.comisiones],
    ['Otros gastos', costs.otros],
    ['Queda', costs.result],
  ] as const;
}

const moreOrLess = (change: number) =>
  `${Math.abs(change)} % ${change < 0 ? 'menos' : 'más'}`;

/** Mantiene juntos «$ 100» y «61 %» al partir la línea. */
export const unbroken = (text: string) =>
  text.replace(/\$ (?=\d)|(?<=\d) (?=%)/g, (gap) => gap.replace(' ', '\u00a0'));

/** Lecturas en una frase, cada una con el panel de donde sale. */
export function readingsOf(
  venues: DashboardVenue[],
  days: DaySummary[],
  panels: readonly PanelId[],
) {
  const readings: Array<{ panel: PanelId; text: string }> = [];
  const complete = (panel: PanelId) =>
    withData(venues, ...(NEEDS[panel] ?? [])).length === venues.length;
  const add = (panel: PanelId, text: string) => {
    // Con costos o saldos sin llegar, esas lecturas serían falsas.
    if (panels.includes(panel) && complete(panel))
      readings.push({ panel, text });
  };
  const { sales } = totalsOf(venues);
  if (!sales) return readings;
  const per100 = (amount: number) => formatUYU((amount / sales) * 100);

  if (venues.every(({ goals }) => goals)) {
    const goal = venues.reduce((total, item) => total + item.goals!.sales, 0);
    add(
      'ventas',
      `Las ventas llegaron al ${Math.round((sales / goal) * 100)} % del objetivo.`,
    );
  }
  const week = (from: number, to?: number) =>
    days.slice(from, to).reduce((total, day) => total + day.sales, 0);
  const before = week(-14, -7);
  if (before) {
    const change = Math.round((week(-7) / before - 1) * 100);
    add(
      'ventas',
      change
        ? `La última semana se vendió un ${moreOrLess(change)} que la anterior.`
        : 'La última semana se vendió lo mismo que la anterior.',
    );
  }
  const candles = candlesOf(days).filter((candle) => candle !== null);
  const label = (candle: Candle) =>
    WEEKDAYS[candle.weekday].label.toLowerCase();
  const byChange = [...candles].sort(
    (left, right) => right.change - left.change,
  );
  const best = byChange[0];
  const worst = byChange.at(-1);
  if (best?.change > 0)
    add(
      'ventas',
      `El ${label(best)} es el día que más crece: ${moreOrLess(best.change)} entre el primero y el último.`,
    );
  if (worst && worst.change < 0)
    add(
      'ventas',
      `El ${label(worst)} es el día que más cae: ${moreOrLess(worst.change)} entre el primero y el último.`,
    );
  if (venues.length > 1) {
    const name = (venue: DashboardVenue) => venue.name.replace(/^APIWord /, '');
    const top = venues.reduce((left, right) =>
      right.sales > left.sales ? right : left,
    );
    add(
      'ventas',
      `${name(top)} trae ${per100(top.sales)} de cada $ 100 vendidos.`,
    );
    const ticket = (venue: DashboardVenue) =>
      venue.tickets ? venue.sales / venue.tickets : 0;
    const dearest = venues.reduce((left, right) =>
      ticket(right) > ticket(left) ? right : left,
    );
    add(
      'ventas',
      `${name(dearest)} tiene el ticket medio más alto: ${formatUYU(ticket(dearest))}.`,
    );
  }
  const costs = profitOf(venues);
  add(
    'compras',
    `De cada $ 100 vendidos, ${per100(costs.purchases)} se van en compras.`,
  );
  add(
    'ganancia',
    costs.result < 0
      ? `Por cada $ 100 vendidos faltan ${per100(-costs.result)}.`
      : `De cada $ 100 vendidos quedan ${per100(costs.result)}.`,
  );
  if (costs.personal)
    add(
      'ganancia',
      `El personal se lleva ${per100(costs.personal)} de cada $ 100 vendidos.`,
    );
  const { available, due } = cashOf(venues);
  if (available > 0 && due)
    add(
      'caja',
      due > available
        ? 'Los pagos que vienen superan el dinero disponible.'
        : `Los pagos que vienen usan el ${Math.round((due / available) * 100)} % del dinero disponible.`,
    );
  return readings;
}

/** Marcas redondas de un eje que siempre incluye el cero. */
export function axisOf(values: readonly number[]): number[] {
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  if (top === bottom) return [0, 1];
  const rough = (top - bottom) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((n) => n * unit >= rough)! * unit;
  const first = Math.floor(bottom / step);
  const last = Math.ceil(top / step);
  // «+ 0» evita el cero negativo.
  return Array.from(
    { length: last - first + 1 },
    (_, index) => (first + index) * step + 0,
  );
}

/** Ventas de siete días antes; la primera semana no tiene con qué compararse. */
export const weekBefore = (days: DaySummary[]): Array<number | null> =>
  days.map((_, index) => (index < 7 ? null : days[index - 7].sales));
