import assert from 'node:assert/strict';
import test from 'node:test';
import {
  axisOf,
  candlesOf,
  readingsOf,
  sharesOf,
  spendingOf,
  weekBefore,
} from '../src/lib/indicators.ts';
import { dailySeries } from '../src/lib/metrics.ts';

const period = { start: '2026-11-01', end: '2026-11-30' };
const ALL = ['resumen', 'ventas', 'compras', 'salon', 'ganancia', 'caja'];
const venue = (name, daily, extra = {}) => {
  const sum = (key) => daily.reduce((total, day) => total + (day[key] ?? 0), 0);
  return {
    name: `APIWord ${name}`,
    slug: name,
    sales: sum('sales'),
    purchases: sum('purchases'),
    tickets: sum('tickets'),
    daily,
    ...extra,
  };
};
const day = (number, sales, more = {}) => ({
  date: `2026-11-${String(number).padStart(2, '0')}`,
  sales,
  purchases: 0,
  tickets: 1,
  ...more,
});
const clean = (text) => text.replace(/\s/g, ' ');

test('cada vela va del primer al último día abierto y marca los extremos', () => {
  // Sábados 7, 14, 21 y 28; el lunes 2 es el único abierto.
  const days = dailySeries(
    [
      venue('a', [
        day(7, 100),
        day(14, 180),
        day(21, 60),
        day(28, 120),
        day(2, 50),
      ]),
    ],
    period,
  );
  const candles = candlesOf(days);
  assert.equal(candles.length, 7);
  assert.deepEqual(candles[5], {
    weekday: 5,
    open: 100,
    close: 120,
    high: 180,
    low: 60,
    change: 20,
  });
  // Con un solo día no hay evolución que contar; sin ventas, tampoco.
  assert.equal(candles[0], null);
  assert.equal(candles[1], null);
});

test('las partes suman 100 y las pequeñas se juntan', () => {
  const shares = sharesOf([
    ['a', 1],
    ['b', 1],
    ['c', 1],
    ['nada', 0],
  ]);
  assert.deepEqual(
    shares.map(({ name, share }) => [name, share]),
    [
      ['a', 34],
      ['b', 33],
      ['c', 33],
    ],
  );
  const many = sharesOf(
    Array.from({ length: 9 }, (_, index) => [`l${index}`, index + 1]),
  );
  assert.equal(many.length, 6);
  assert.deepEqual(many.at(-1).name, 'Los demás');
  assert.equal(
    many.reduce((total, { value }) => total + value, 0),
    45,
  );
  assert.equal(
    many.reduce((total, { share }) => total + share, 0),
    100,
  );
  assert.deepEqual(sharesOf([['a', 0]]), []);
});

test('el pastel de gastos incluye lo que queda, salvo si se pierde', () => {
  const money = (personal) =>
    venue('a', [day(1, 100, { purchases: 40 })], {
      finance: {
        expenses: [{ category: 'personal', amount: personal }],
        accounts: [],
        upcoming: [],
      },
    });
  const names = (item) => sharesOf(spendingOf([item])).map((part) => part.name);
  assert.deepEqual(names(money(30)), ['Compras', 'Personal', 'Queda']);
  assert.deepEqual(names(money(90)), ['Compras', 'Personal']);
});

test('las lecturas salen de los datos y de los paneles que se ven', () => {
  const daily = [
    // Semana del 17 al 23 y del 24 al 30: 700 y 770.
    ...Array.from({ length: 7 }, (_, index) => day(17 + index, 100)),
    ...Array.from({ length: 7 }, (_, index) => day(24 + index, 110)),
  ];
  const one = venue('Uno', daily, {
    goals: { sales: 2000, purchasesPer100: 30, staffPer100: 30 },
    finance: {
      expenses: [{ category: 'personal', amount: 294 }],
      accounts: [{ name: 'Banco', balance: 1000 }],
      upcoming: [
        {
          concept: 'Sueldos',
          category: 'personal',
          amount: 400,
          dueDate: '2026-12-05',
        },
      ],
    },
  });
  const read = (venues, panels) =>
    readingsOf(venues, dailySeries(venues, period), panels).map(
      ({ panel, text }) => [panel, clean(text)],
    );
  assert.deepEqual(read([one], ALL), [
    ['ventas', 'Las ventas llegaron al 74 % del objetivo.'],
    ['ventas', 'La última semana se vendió un 10 % más que la anterior.'],
    [
      'ventas',
      'El lunes es el día que más crece: 10 % más entre el primero y el último.',
    ],
    ['compras', 'De cada $ 100 vendidos, $ 0 se van en compras.'],
    ['ganancia', 'De cada $ 100 vendidos quedan $ 80.'],
    ['ganancia', 'El personal se lleva $ 20 de cada $ 100 vendidos.'],
    ['caja', 'Los pagos que vienen usan el 40 % del dinero disponible.'],
  ]);
  const two = venue('Dos', [day(24, 30, { tickets: 1 })]);
  assert.deepEqual(read([one, two], ['resumen', 'ventas', 'salon']).slice(-2), [
    ['ventas', 'Uno trae $ 98 de cada $ 100 vendidos.'],
    ['ventas', 'Uno tiene el ticket medio más alto: $ 105.'],
  ]);
});

test('sin ventas no hay lecturas inventadas', () => {
  const empty = venue('a', []);
  assert.deepEqual(readingsOf([empty], dailySeries([empty], period), ALL), []);
});

test('el eje de una gráfica usa números redondos, incluye el cero y no corta nada', () => {
  assert.deepEqual(axisOf([0, 18_300]), [0, 5_000, 10_000, 15_000, 20_000]);
  assert.deepEqual(
    axisOf([-900, 3_100]),
    [-1_000, 0, 1_000, 2_000, 3_000, 4_000],
  );
  assert.deepEqual(axisOf([0, 0]), [0, 1]);
  for (const top of [7, 99, 1_234, 52_800, 987_654]) {
    const ticks = axisOf([top]);
    assert.equal(ticks[0], 0);
    assert.ok(ticks.at(-1) >= top && ticks.length <= 6, `${top}: ${ticks}`);
  }
});

test('la semana anterior compara cada día con el mismo de siete días antes', () => {
  const days = dailySeries([venue('a', [day(1, 100), day(8, 300)])], period);
  const before = weekBefore(days);
  assert.deepEqual(before.slice(0, 7), Array(7).fill(null));
  assert.equal(before[7], 100);
  assert.equal(before[14], 300);
  assert.equal(before.length, days.length);
});

test('si a un local le faltan datos, no hay lecturas que los necesiten', () => {
  const money = {
    expenses: [{ category: 'personal', amount: 30 }],
    accounts: [{ name: 'Banco', balance: 1000 }],
    upcoming: [
      {
        concept: 'Sueldos',
        category: 'personal',
        amount: 400,
        dueDate: '2026-12-05',
      },
    ],
  };
  const panelsRead = (missing) => {
    const venues = [
      venue('Uno', [day(1, 100, { purchases: 40 })], { finance: money }),
      venue('Dos', [day(1, 100)], { finance: money, missing }),
    ];
    const readings = readingsOf(venues, dailySeries(venues, period), ALL);
    return [...new Set(readings.map(({ panel }) => panel))];
  };
  assert.deepEqual(panelsRead(undefined), [
    'ventas',
    'compras',
    'ganancia',
    'caja',
  ]);
  assert.deepEqual(panelsRead(['costos']), ['ventas']);
  assert.deepEqual(panelsRead(['saldos']), ['ventas', 'compras', 'ganancia']);
});
