import type {
  DashboardOverview,
  DashboardVenue,
  MissingData,
} from './dashboard';
import { NEEDS, type PanelId } from './panels.ts';
import { WEEKDAYS } from './weekday.ts';

export type Period = DashboardOverview['period'];
export interface DaySummary {
  date: string;
  day: number;
  /** 0 = lunes */ weekday: number;
  sales: number;
  purchases: number;
  tickets: number;
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const DAY_MS = 86_400_000;

export const mondayFirst = (date: string) =>
  (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

export function periodDates({ start, end }: Period): string[] {
  const first = Date.parse(`${start}T00:00:00Z`);
  const count = Math.max(
    0,
    Math.round((Date.parse(`${end}T00:00:00Z`) - first) / DAY_MS) + 1,
  );
  return Array.from({ length: count }, (_, index) =>
    new Date(first + index * DAY_MS).toISOString().slice(0, 10),
  );
}

/** «Sábado 21 de noviembre». */
export const longDate = ({ date, day, weekday }: DaySummary) =>
  `${WEEKDAYS[weekday].label} ${day} de ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

export const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];

/** «5 de diciembre». */
export const dayAndMonth = (date: string) =>
  `${Number(date.slice(8))} de ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

export function shortDate(date: string): string {
  return `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3)}`;
}

export function periodName({ start, end }: Period): string {
  return start.slice(0, 7) === end.slice(0, 7)
    ? MONTHS[Number(start.slice(5, 7)) - 1]
    : `${shortDate(start)} al ${shortDate(end)}`;
}

/** Suma los locales por fecha; los días del período que la API no trae valen 0. */
export function dailySeries(
  venues: DashboardVenue[],
  period: Period,
): DaySummary[] {
  const days = new Map(
    periodDates(period).map((date) => [
      date,
      {
        date,
        day: Number(date.slice(8)),
        weekday: mondayFirst(date),
        sales: 0,
        purchases: 0,
        tickets: 0,
      },
    ]),
  );
  for (const row of venues.flatMap((venue) => venue.daily)) {
    const day = days.get(row.date);
    if (!day) continue;
    day.sales += row.sales;
    day.purchases += row.purchases ?? 0;
    day.tickets += row.tickets;
  }
  return [...days.values()];
}

/** El filtro solo reduce lo que la API ya autorizó; un local desconocido equivale a todos. */
export function selectVenues(
  venues: DashboardVenue[],
  slug: string | null,
): DashboardVenue[] {
  const selected = venues.filter((venue) => venue.slug === slug);
  return selected.length ? selected : venues;
}

/** Los locales de los que ya llegó todo eso: los demás no suman un 0 falso. */
export const withData = (
  venues: DashboardVenue[],
  ...needed: readonly MissingData[]
) =>
  venues.filter(
    ({ missing }) => !needed.some((data) => missing?.includes(data)),
  );

/** Los locales con los que un panel puede dar sus cifras. */
export const venuesFor = (venues: DashboardVenue[], panel?: PanelId) =>
  withData(venues, ...((panel && NEEDS[panel]) ?? []));

export function totalsOf(venues: DashboardVenue[]) {
  const sum = (key: 'sales' | 'purchases' | 'tickets') =>
    venues.reduce((total, venue) => total + (venue[key] ?? 0), 0);
  const sales = sum('sales');
  const tickets = sum('tickets');
  return {
    sales,
    purchases: sum('purchases'),
    tickets,
    averageTicket: tickets ? sales / tickets : 0,
  };
}

export function purchasesPer100(
  sales: number,
  purchases: number,
): number | null {
  return sales > 0 ? (purchases / sales) * 100 : null;
}

/** Turnos por hora de inicio; lo que empieza después de medianoche va al final. */
export function salesByShift(
  venues: DashboardVenue[],
): DashboardVenue['shifts'] {
  const shifts = new Map<string, DashboardVenue['shifts'][number]>();
  const order = (time: string) => (time < '06:00' ? `1${time}` : `0${time}`);
  for (const shift of venues.flatMap((venue) => venue.shifts)) {
    const known = shifts.get(shift.name) ?? { ...shift, sales: 0 };
    known.sales += shift.sales;
    if (order(shift.startsAt) < order(known.startsAt))
      known.startsAt = shift.startsAt;
    shifts.set(shift.name, known);
  }
  return [...shifts.values()].sort((left, right) =>
    order(left.startsAt).localeCompare(order(right.startsAt)),
  );
}

/** Lo vendido menos compras y gastos del período. Un resultado negativo es pérdida. */
export function profitOf(venues: DashboardVenue[]) {
  const { sales, purchases } = totalsOf(venues);
  const costs = { personal: 0, local: 0, comisiones: 0, otros: 0 };
  for (const { category, amount } of venues.flatMap(
    (venue) => venue.finance?.expenses ?? [],
  ))
    costs[category] += amount;
  const spent =
    purchases + costs.personal + costs.local + costs.comisiones + costs.otros;
  return { sales, purchases, ...costs, spent, result: sales - spent };
}

/** Dinero disponible y lo que vence después del período, sin contar ventas futuras. */
export function cashOf(venues: DashboardVenue[]) {
  const accounts = new Map<string, number>();
  const dues = new Map<
    string,
    { concept: string; dueDate: string; amount: number }
  >();
  for (const { finance } of venues) {
    for (const { name, balance } of finance?.accounts ?? [])
      accounts.set(name, (accounts.get(name) ?? 0) + balance);
    for (const { concept, dueDate, amount } of finance?.upcoming ?? []) {
      const key = `${dueDate} ${concept}`;
      const known = dues.get(key) ?? { concept, dueDate, amount: 0 };
      known.amount += amount;
      dues.set(key, known);
    }
  }
  const upcoming = [...dues.values()].sort((left, right) =>
    left.dueDate.localeCompare(right.dueDate),
  );
  const available = [...accounts.values()].reduce(
    (total, value) => total + value,
    0,
  );
  let left = available;
  let shortOn: string | null = null;
  for (const { amount, dueDate } of upcoming) {
    left -= amount;
    if (left < 0) shortOn ??= dueDate;
  }
  return {
    accounts: [...accounts].map(([name, balance]) => ({ name, balance })),
    upcoming,
    available,
    due: available - left,
    left,
    /** Primer vencimiento que no se podría pagar. */
    shortOn,
  };
}

/** Casilla de cada fecha en un calendario que empieza en lunes. */
export function monthLayout(dates: string[]): {
  rows: number;
  cells: Array<{ column: number; row: number }>;
} {
  const offset = dates.length ? mondayFirst(dates[0]) : 0;
  const cells = dates.map((date, index) => ({
    column: mondayFirst(date),
    row: Math.floor((index + offset) / 7),
  }));
  return { rows: (cells.at(-1)?.row ?? 0) + 1, cells };
}
