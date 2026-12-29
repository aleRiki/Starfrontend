import assert from 'node:assert/strict';
import test from 'node:test';
import { viewsFor } from '../src/lib/panels.ts';
import {
  cashOf,
  dailySeries,
  monthLayout,
  periodDates,
  periodName,
  profitOf,
  purchasesPer100,
  salesByShift,
  selectVenues,
  totalsOf,
} from '../src/lib/metrics.ts';

const venue = (slug, daily, extra = {}) => ({
  id: 1,
  name: slug,
  slug,
  sales: 0,
  purchases: 0,
  tickets: 0,
  averageTicket: 0,
  capacity: {
    hasTerrace: false,
    interiorTables: 0,
    interiorChairs: 0,
    terraceTables: 0,
    terraceChairs: 0,
  },
  shifts: [],
  daily,
  ...extra,
});
const row = (date, sales, purchases = 0, tickets = 0) => ({
  date,
  sales,
  purchases,
  tickets,
  averageTicket: 0,
});

test('el período incluye el primer y el último día, también al cambiar de mes', () => {
  assert.deepEqual(periodDates({ start: '2026-02-27', end: '2026-03-02' }), [
    '2026-02-27',
    '2026-02-28',
    '2026-03-01',
    '2026-03-02',
  ]);
  assert.equal(
    periodName({ start: '2026-11-01', end: '2026-11-30' }),
    'noviembre',
  );
  assert.equal(
    periodName({ start: '2026-10-20', end: '2026-11-05' }),
    '20 oct al 5 nov',
  );
});

test('suma los locales por día y pone 0 en los días que la API no trae', () => {
  const days = dailySeries(
    [
      venue('a', [row('2026-11-01', 10, 4, 1)]),
      venue('b', [row('2026-11-01', 5, 1, 1), row('2026-11-03', 7)]),
    ],
    { start: '2026-11-01', end: '2026-11-03' },
  );
  assert.deepEqual(
    days.map(({ day, weekday, sales, purchases, tickets }) => [
      day,
      weekday,
      sales,
      purchases,
      tickets,
    ]),
    [
      [1, 6, 15, 5, 2],
      [2, 0, 0, 0, 0],
      [3, 1, 7, 0, 0],
    ],
  );
});

test('el filtro solo acepta locales que devolvió la API', () => {
  const venues = [venue('a', []), venue('b', [])];
  assert.deepEqual(
    selectVenues(venues, 'b').map((item) => item.slug),
    ['b'],
  );
  assert.equal(selectVenues(venues, 'ajeno').length, 2);
  assert.equal(selectVenues(venues, null).length, 2);
});

test('sin ventas no se divide', () => {
  assert.equal(purchasesPer100(0, 50), null);
  assert.equal(purchasesPer100(300_000, 105_000), 35);
  assert.equal(
    totalsOf([venue('a', [], { sales: 10, tickets: 0 })]).averageTicket,
    0,
  );
});

test('los turnos con el mismo nombre se suman entre locales', () => {
  const venues = [
    venue('a', [], { shifts: [{ name: 'Cena', sales: 5 }] }),
    venue('b', [], {
      shifts: [
        { name: 'Almuerzo', sales: 2 },
        { name: 'Cena', sales: 3 },
      ],
    }),
  ];
  assert.deepEqual(salesByShift(venues), [
    { name: 'Cena', sales: 8 },
    { name: 'Almuerzo', sales: 2 },
  ]);
});

test('cada día ocupa una casilla distinta del mes, en la columna de su día de la semana', () => {
  const { rows, cells } = monthLayout(
    periodDates({ start: '2026-11-01', end: '2026-11-30' }),
  );
  assert.equal(rows, 6);
  assert.deepEqual(cells[0], { column: 6, row: 0 });
  assert.deepEqual(cells[29], { column: 0, row: 5 });
  assert.equal(
    new Set(cells.map(({ column, row: line }) => `${column}-${line}`)).size,
    30,
  );
});

const money = (
  slug,
  { sales, purchases = 0, expenses = [], accounts = [], upcoming = [] },
) =>
  venue(slug, [], {
    sales,
    purchases,
    finance: { expenses, accounts, upcoming },
  });
const due = (concept, amount, dueDate) => ({
  concept,
  category: 'personal',
  amount,
  dueDate,
});

test('la ganancia resta compras y gastos, y puede ser pérdida', () => {
  const one = money('a', {
    sales: 1000,
    purchases: 300,
    expenses: [
      { category: 'personal', amount: 250 },
      { category: 'local', amount: 150 },
    ],
  });
  const two = money('b', {
    sales: 500,
    purchases: 200,
    expenses: [{ category: 'personal', amount: 400 }],
  });
  assert.deepEqual(profitOf([one]), {
    sales: 1000,
    purchases: 300,
    personal: 250,
    local: 150,
    comisiones: 0,
    otros: 0,
    spent: 700,
    result: 300,
  });
  assert.equal(profitOf([two]).result, -100);
  assert.equal(profitOf([one, two]).result, 200);
  assert.equal(profitOf([one, two]).personal, 650);
});

test('la caja junta vencimientos iguales y dice cuándo deja de alcanzar', () => {
  const one = money('a', {
    sales: 0,
    accounts: [
      { name: 'Caja', balance: 100 },
      { name: 'Banco', balance: 500 },
    ],
    upcoming: [
      due('Alquiler', 200, '2026-12-10'),
      due('Sueldos', 150, '2026-12-05'),
    ],
  });
  const two = money('b', {
    sales: 0,
    accounts: [{ name: 'Caja', balance: 100 }],
    upcoming: [
      due('Sueldos', 90, '2026-12-05'),
      due('Alquiler', 60, '2026-12-10'),
    ],
  });
  const both = cashOf([one, two]);
  assert.deepEqual(both.accounts, [
    { name: 'Caja', balance: 200 },
    { name: 'Banco', balance: 500 },
  ]);
  assert.deepEqual(both.upcoming, [
    { concept: 'Sueldos', dueDate: '2026-12-05', amount: 240 },
    { concept: 'Alquiler', dueDate: '2026-12-10', amount: 260 },
  ]);
  assert.equal(both.available, 700);
  assert.equal(both.due, 500);
  assert.equal(both.left, 200);
  assert.equal(both.shortOn, null);
  assert.equal(cashOf([two]).shortOn, '2026-12-10');
  assert.equal(cashOf([two]).left, -50);
});

test('los turnos van por hora y la madrugada queda al final', () => {
  const shift = (name, startsAt, sales) => ({ name, startsAt, sales });
  assert.deepEqual(
    salesByShift([
      venue('a', [], {
        shifts: [shift('Noche', '23:00', 5), shift('Madrugada', '02:00', 9)],
      }),
      venue('b', [], {
        shifts: [shift('Almuerzo', '12:00', 3), shift('Noche', '20:00', 4)],
      }),
    ]).map(({ name, sales }) => [name, sales]),
    [
      ['Almuerzo', 3],
      ['Noche', 9],
      ['Madrugada', 9],
    ],
  );
});

test('cada cuenta puede mirar solo las vistas que la API le autoriza', () => {
  const names = (panels) => viewsFor(panels).map(({ id }) => id);
  assert.deepEqual(
    names(['resumen', 'ventas', 'compras', 'salon', 'ganancia', 'caja']),
    ['ceo', 'ventas', 'finanzas'],
  );
  assert.deepEqual(names(['resumen', 'ventas', 'salon']), []);
  assert.deepEqual(names(['resumen', 'compras', 'ganancia', 'caja']), []);
  assert.deepEqual(names(['resumen', 'ventas', 'compras', 'salon']), []);
});
