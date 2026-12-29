export const WEEKDAYS: ReadonlyArray<{ key: number; label: string }> = [
  { key: 1, label: 'Lunes' },
  { key: 2, label: 'Martes' },
  { key: 3, label: 'Miércoles' },
  { key: 4, label: 'Jueves' },
  { key: 5, label: 'Viernes' },
  { key: 6, label: 'Sábado' },
  { key: 0, label: 'Domingo' },
] as const;

export interface DailyMetric {
  date: string;
  sales: number;
  purchases?: number;
  tickets: number;
}
export interface WeekdayMetric {
  key: number;
  label: string;
  occurrences: number;
  sales: number;
  purchases: number;
  tickets: number;
  averageSales: number;
  averagePurchases: number;
  averageTicket: number;
}

export function aggregateWeekdays(rows: DailyMetric[]): WeekdayMetric[] {
  const totals = WEEKDAYS.map(({ key, label }) => ({
    key,
    label,
    occurrences: 0,
    sales: 0,
    purchases: 0,
    tickets: 0,
  }));
  const byKey = new Map(totals.map((day) => [day.key, day]));
  const byDate = new Map<
    string,
    { sales: number; purchases: number; tickets: number }
  >();
  for (const row of rows) {
    const date = byDate.get(row.date) ?? { sales: 0, purchases: 0, tickets: 0 };
    date.sales += row.sales;
    date.purchases += row.purchases ?? 0;
    date.tickets += row.tickets;
    byDate.set(row.date, date);
  }
  for (const [dateKey, date] of byDate) {
    const key = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
    const day = byKey.get(key);
    if (!day) continue;
    day.occurrences += 1;
    day.sales += date.sales;
    day.purchases += date.purchases;
    day.tickets += date.tickets;
  }
  return totals.map((day) => ({
    ...day,
    averageSales: day.occurrences ? day.sales / day.occurrences : 0,
    averagePurchases: day.occurrences ? day.purchases / day.occurrences : 0,
    averageTicket: day.tickets ? day.sales / day.tickets : 0,
  }));
}
