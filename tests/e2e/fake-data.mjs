// Cifras inventadas que sirve la API falsa; las pruebas calculan con ellas lo esperado.
const weekdayWeight = [1.1, 0.6, 0.7, 0.8, 1, 1.4, 1.6];
const weekWeight = [1, 0.86, 1.12, 0.94, 1.05];
const dailyOf = (scale, closedWeekday) =>
  Array.from({ length: 30 }, (_, index) => {
    const date = `2026-11-${String(index + 1).padStart(2, '0')}`;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weight =
      weekday === closedWeekday
        ? 0
        : scale *
          weekdayWeight[weekday] *
          weekWeight[Math.floor(index / 7)] *
          (1 + ((index * 7) % 5) / 25);
    const tickets = Math.round(10 * weight);
    const sales = tickets * (480 + ((index * 13) % 9) * 10);
    return {
      date,
      sales,
      purchases: Math.round(1_800 * weight),
      tickets,
      averageTicket: tickets ? sales / tickets : 0,
    };
  });
const CATEGORIES = ['personal', 'local', 'comisiones', 'otros'];
const finance = (sales, shares, [cash, bank], [wages, rent]) => ({
  expenses: CATEGORIES.map((category, index) => ({
    category,
    amount: Math.round(sales * shares[index]),
  })),
  accounts: [
    { name: 'Caja', balance: cash },
    { name: 'Banco', balance: bank },
  ],
  upcoming: [
    {
      concept: 'Sueldos',
      category: 'personal',
      amount: wages,
      dueDate: '2026-12-05',
    },
    {
      concept: 'Alquiler',
      category: 'local',
      amount: rent,
      dueDate: '2026-12-10',
    },
  ],
});
const venue = (id, name, slug, hasTerrace, daily, extra = {}) => {
  const sum = (key) => daily.reduce((total, day) => total + day[key], 0);
  const sales = sum('sales');
  const lunch = Math.round(sales * 0.37);
  return {
    id,
    name,
    slug,
    sales,
    purchases: sum('purchases'),
    tickets: sum('tickets'),
    averageTicket: sales / sum('tickets'),
    capacity: {
      hasTerrace,
      interiorTables: hasTerrace ? 14 : 10,
      interiorChairs: hasTerrace ? 56 : 40,
      terraceTables: hasTerrace ? 5 : 0,
      terraceChairs: hasTerrace ? 20 : 0,
    },
    shifts: [
      { name: 'Almuerzo', startsAt: '12:00', sales: lunch },
      { name: 'Cena', startsAt: '20:00', sales: sales - lunch },
    ],
    daily,
    type: 'restaurante',
    goals: { sales: 150_000, purchasesPer100: 40, staffPer100: 30 },
    finance: finance(
      sales,
      [0.25, 0.15, 0.03, 0.04],
      [10_000, 80_000],
      [30_000, 20_000],
    ),
    ...extra,
  };
};
export const overview = (venues) => {
  const total = (key) => venues.reduce((value, item) => value + item[key], 0);
  const tickets = total('tickets');
  return {
    dataMode: 'demo',
    currency: 'UYU',
    period: { start: '2026-11-01', end: '2026-11-30' },
    panels: ['resumen', 'ventas', 'compras', 'salon', 'ganancia', 'caja'],
    canEditGoals: true,
    totals: {
      sales: total('sales'),
      purchases: total('purchases'),
      tickets,
      averageTicket: tickets ? total('sales') / tickets : 0,
    },
    venues,
  };
};
export const full = overview([
  venue(1, 'APIWord Centro', 'centro', true, dailyOf(1)),
  // Pierde dinero y no llega a pagar los sueldos.
  venue(2, 'APIWord Cordón', 'cordon', false, dailyOf(0.9, 1), {
    type: 'pizzeria',
    finance: finance(
      150_000,
      [0.4, 0.25, 0.03, 0.04],
      [5_000, 20_000],
      [28_000, 12_000],
    ),
  }),
]);
/** Un local de cada tipo, con turnos que pasan de medianoche. */
export const six = overview([
  ...full.venues,
  ...[
    ['Ciudad Vieja', 'bar'],
    ['Pocitos', 'cafeteria'],
    ['Parque Rodó', 'ocio nocturno'],
    ['Tres Cruces', 'fast casual'],
  ].map(([name, type], index) =>
    venue(
      index + 3,
      `APIWord ${name}`,
      type.replace(' ', '-'),
      index % 2 === 0,
      dailyOf(0.7 + index / 10),
      {
        type,
        shifts: [
          { name: 'Madrugada', startsAt: '02:00', sales: 1_000 },
          { name: 'Noche', startsAt: '23:00', sales: 2_000 },
        ],
      },
    ),
  ),
]);
/** Como la API: lo que el rol no ve, no viaja. */
export const asRole = (panels) => {
  const strip = (item) => {
    const copy = { ...item };
    if (!panels.includes('compras')) delete copy.purchases;
    if (!panels.includes('caja')) delete copy.finance;
    if (copy.goals) {
      const { sales, purchasesPer100, staffPer100 } = copy.goals;
      copy.goals = {
        sales,
        ...(panels.includes('compras') && { purchasesPer100 }),
        ...(panels.includes('caja') && { staffPer100 }),
      };
    }
    return copy;
  };
  return {
    ...full,
    panels,
    canEditGoals: false,
    totals: strip(full.totals),
    venues: full.venues.map((item) => ({
      ...strip(item),
      daily: item.daily.map(strip),
    })),
  };
};

/** Cordón solo ha enviado ventas; Bar Nuevo, nada; y hay algo en dólares. */
export const incomplete = (() => {
  const [centro, cordon] = full.venues;
  const { purchases, finance: _finance, daily, ...rest } = cordon;
  void purchases;
  void _finance;
  return {
    ...full,
    withoutSales: ['Bar Nuevo'],
    otherCurrencies: ['USD'],
    venues: [
      centro,
      {
        ...rest,
        daily: daily.map((day) => ({ ...day, purchases: undefined })),
        finance: { expenses: [], accounts: [], upcoming: [] },
        missing: ['costos', 'saldos'],
      },
    ],
  };
})();
