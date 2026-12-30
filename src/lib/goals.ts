import { formatUYU, type DashboardVenue } from './dashboard.ts';
import { cashOf, dayAndMonth, profitOf, venuesFor } from './metrics.ts';
import type { PanelId } from './panels.ts';

/** Por debajo de este margen, vender menos que el objetivo no genera aviso. */
const SALES_MARGIN = 5;
const MAX_ALERTS = 3;

const share = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : null;

/** Cómo va cada local frente a lo que se propuso, según los paneles visibles. */
export function goalsOf(venues: DashboardVenue[], panels: readonly PanelId[]) {
  const limit = (value: number | null, max: number) => ({
    value,
    limit: max,
    met: value === null || value <= max,
  });
  const rows = venues.map((venue) => {
    const { goals } = venue;
    if (!goals) return { venue, goals: null };
    const { sales, purchases, personal } = profitOf([venue]);
    const known = !venue.missing?.includes('costos');
    return {
      venue,
      goals: {
        sales: {
          value: share(sales, goals.sales) ?? 100,
          met: sales >= goals.sales,
        },
        ...(goals.purchasesPer100 !== undefined &&
          panels.includes('compras') && {
            purchases: limit(
              known ? share(purchases, sales) : null,
              goals.purchasesPer100,
            ),
          }),
        ...(goals.staffPer100 !== undefined &&
          panels.includes('ganancia') && {
            staff: limit(
              known ? share(personal, sales) : null,
              goals.staffPer100,
            ),
          }),
      },
    };
  });
  return {
    rows,
    /** Total frente al objetivo común; solo si todos los locales tienen uno. */
    sales: venues.every(({ goals }) => goals)
      ? {
          value: venues.reduce((total, venue) => total + venue.sales, 0),
          goal: venues.reduce((total, venue) => total + venue.goals!.sales, 0),
        }
      : null,
  };
}

/** Lo que conviene revisar de un local, de más a menos grave. */
function venueAlerts(venue: DashboardVenue, month: string) {
  const cash = cashOf([venue]);
  const { sales, purchases, personal, spent, result } = profitOf([venue]);
  const { goals } = venue;
  const alerts: Array<{
    kind: 'pagos' | 'perdida' | 'personal' | 'compras' | 'ventas';
    panel: PanelId;
    what: string;
    why: string;
  }> = [];
  if (cash.shortOn)
    alerts.push({
      kind: 'pagos',
      panel: 'caja',
      what: `No llega a pagar lo que vence el ${dayAndMonth(cash.shortOn)}`,
      why: `Tiene ${formatUYU(cash.available)} y debe ${formatUYU(cash.due)}: le faltan ${formatUYU(-cash.left)}.`,
    });
  if (result < 0)
    alerts.push({
      kind: 'perdida',
      panel: 'ganancia',
      what: `Perdió ${formatUYU(-result)} en ${month}`,
      why: `Vendió ${formatUYU(sales)} y gastó ${formatUYU(spent)}.`,
    });
  const staff = share(personal, sales);
  if (goals?.staffPer100 !== undefined && (staff ?? 0) > goals.staffPer100)
    alerts.push({
      kind: 'personal',
      panel: 'ganancia',
      what: 'El personal pasa de su tope',
      why: `Se lleva ${formatUYU(staff!)} de cada $ 100 vendidos y el tope es ${formatUYU(goals.staffPer100)}.`,
    });
  const bought = share(purchases, sales);
  if (
    goals?.purchasesPer100 !== undefined &&
    (bought ?? 0) > goals.purchasesPer100
  )
    alerts.push({
      kind: 'compras',
      panel: 'compras',
      what: 'Las compras pasan de su tope',
      why: `Se llevan ${formatUYU(bought!)} de cada $ 100 vendidos y el tope es ${formatUYU(goals.purchasesPer100)}.`,
    });
  const below = goals ? 100 - (share(sales, goals.sales) ?? 100) : 0;
  if (goals && below > SALES_MARGIN)
    alerts.push({
      kind: 'ventas',
      panel: 'ventas',
      what: 'Vendió menos de lo que se propuso',
      why: `Llegó a ${formatUYU(sales)} de ${formatUYU(goals.sales)}, un ${below} % menos.`,
    });
  // Un panel sin los datos del local no puede respaldar su aviso.
  return alerts
    .filter(({ panel }) => venuesFor([venue], panel).length)
    .map((alert) => ({ ...alert, venue }));
}

const SEVERITY = ['pagos', 'perdida', 'personal', 'compras', 'ventas'];

/**
 * Tres avisos como mucho. Con varios locales sale solo el más grave de cada
 * uno, para que un local con muchos problemas no tape a los demás.
 */
export function alertsOf(
  venues: DashboardVenue[],
  panels: readonly PanelId[],
  month: string,
) {
  const all = venues.map((venue) =>
    venueAlerts(venue, month).filter(({ panel }) => panels.includes(panel)),
  );
  const shown = all
    .flatMap((alerts) => (venues.length > 1 ? alerts.slice(0, 1) : alerts))
    .sort(
      (left, right) =>
        SEVERITY.indexOf(left.kind) - SEVERITY.indexOf(right.kind),
    )
    .slice(0, MAX_ALERTS);
  return { shown, hidden: all.flat().length - shown.length };
}
