import assert from 'node:assert/strict';
import test from 'node:test';
import { alertsOf, goalsOf } from '../src/lib/goals.ts';

const ALL = ['resumen', 'ventas', 'compras', 'salon', 'ganancia', 'caja'];
/** Local que cumple todo; cada prueba estropea una cosa. */
const venue = (slug, changes = {}, money = {}) => ({
  slug,
  sales: 1000,
  purchases: 300,
  goals: { sales: 1000, purchasesPer100: 30, staffPer100: 25 },
  finance: {
    expenses: [{ category: 'personal', amount: money.staff ?? 250 }],
    accounts: [{ name: 'Banco', balance: money.balance ?? 500 }],
    upcoming: [
      {
        concept: 'Sueldos',
        category: 'personal',
        amount: 400,
        dueDate: '2026-12-05',
      },
    ],
  },
  ...changes,
});
const kinds = (venues, panels = ALL) =>
  alertsOf(venues, panels, 'noviembre').shown.map(
    (alert) => `${alert.venue.slug} ${alert.kind}`,
  );

test('un local que cumple no genera avisos', () => {
  assert.deepEqual(alertsOf([venue('a')], ALL, 'noviembre'), {
    shown: [],
    hidden: 0,
  });
});

test('cada aviso explica el motivo con sus cifras', () => {
  const texts = (item) =>
    alertsOf([item], ALL, 'noviembre').shown.map(({ what, why, panel }) => [
      panel,
      what.replace(/\s/g, ' '),
      why.replace(/\s/g, ' '),
    ]);
  assert.deepEqual(texts(venue('a', {}, { balance: 100 })), [
    [
      'caja',
      'No llega a pagar lo que vence el 5 de diciembre',
      'Tiene $ 100 y debe $ 400: le faltan $ 300.',
    ],
  ]);
  assert.deepEqual(texts(venue('a', { goals: undefined }, { staff: 800 })), [
    [
      'ganancia',
      'Perdió $ 100 en noviembre',
      'Vendió $ 1.000 y gastó $ 1.100.',
    ],
  ]);
  assert.deepEqual(texts(venue('a', {}, { staff: 330 })), [
    [
      'ganancia',
      'El personal pasa de su tope',
      'Se lleva $ 33 de cada $ 100 vendidos y el tope es $ 25.',
    ],
  ]);
  assert.deepEqual(texts(venue('a', { purchases: 350 })), [
    [
      'compras',
      'Las compras pasan de su tope',
      'Se llevan $ 35 de cada $ 100 vendidos y el tope es $ 30.',
    ],
  ]);
  assert.deepEqual(
    texts(
      venue('a', {
        goals: { sales: 1250, purchasesPer100: 30, staffPer100: 25 },
      }),
    ),
    [
      [
        'ventas',
        'Vendió menos de lo que se propuso',
        'Llegó a $ 1.000 de $ 1.250, un 20 % menos.',
      ],
    ],
  );
});

test('una diferencia pequeña no avisa', () => {
  const goals = { sales: 1050, purchasesPer100: 30, staffPer100: 25 };
  assert.deepEqual(kinds([venue('a', { goals })]), []);
  assert.deepEqual(kinds([venue('a', { purchases: 304 })]), []);
});

test('con varios locales sale lo más grave de cada uno, tres como mucho', () => {
  const bad = venue('b', { purchases: 500 }, { balance: 0, staff: 600 });
  assert.deepEqual(kinds([bad]), ['b pagos', 'b perdida', 'b personal']);
  assert.equal(alertsOf([bad], ALL, 'noviembre').hidden, 1);
  const venues = [
    venue('a', { purchases: 400 }),
    bad,
    venue('c', { purchases: 400 }),
    venue('d', { purchases: 400 }),
  ];
  assert.deepEqual(kinds(venues), ['b pagos', 'a compras', 'c compras']);
  assert.equal(alertsOf(venues, ALL, 'noviembre').hidden, 4);
});

test('solo avisa de los paneles que se ven', () => {
  const bad = venue(
    'b',
    { purchases: 500, goals: { sales: 2000, purchasesPer100: 30 } },
    { balance: 0 },
  );
  assert.deepEqual(kinds([bad], ['resumen', 'ventas', 'salon']), ['b ventas']);
  assert.deepEqual(kinds([bad], ['resumen', 'compras']), ['b compras']);
});

test('sin ventas ni objetivos no inventa porcentajes', () => {
  const empty = venue('a', { sales: 0, purchases: 0, goals: undefined });
  const [row] = goalsOf([empty], ALL).rows;
  assert.equal(row.goals, null);
  const [idle] = goalsOf([venue('a', { sales: 0 })], ALL).rows;
  assert.deepEqual(idle.goals, {
    sales: { value: 0, met: false },
    purchases: { value: null, limit: 30, met: true },
    staff: { value: null, limit: 25, met: true },
  });
});

test('los objetivos se comparan por local y las ventas también en conjunto', () => {
  const { rows, sales } = goalsOf(
    [
      venue('a', { sales: 1100 }),
      venue('b', { purchases: 340 }, { staff: 250 }),
    ],
    ALL,
  );
  assert.deepEqual(rows[0].goals.sales, { value: 110, met: true });
  assert.deepEqual(rows[1].goals.purchases, {
    value: 34,
    limit: 30,
    met: false,
  });
  assert.deepEqual(rows[1].goals.staff, { value: 25, limit: 25, met: true });
  assert.deepEqual(sales, { value: 2100, goal: 2000 });
  // Si a un local le falta el objetivo, la suma no sería comparable.
  assert.equal(
    goalsOf([venue('a'), venue('b', { goals: undefined })], ALL).sales,
    null,
  );
});

test('la vista de ventas no muestra los topes de gasto', () => {
  const [row] = goalsOf([venue('a')], ['resumen', 'ventas', 'salon']).rows;
  assert.deepEqual(Object.keys(row.goals), ['sales']);
});

test('sin costos, los topes de compras y personal no se dan por medidos', () => {
  const bare = venue('a', { purchases: 0, missing: ['costos'] }, { staff: 0 });
  const [row] = goalsOf([bare], ALL).rows;
  assert.deepEqual(row.goals.purchases, { value: null, limit: 30, met: true });
  assert.deepEqual(row.goals.staff, { value: null, limit: 25, met: true });
});

test('no avisa de pagos si falta algo de lo que necesita el panel Caja', () => {
  for (const data of ['saldos', 'costos'])
    assert.deepEqual(
      kinds([venue('a', { missing: [data] }, { balance: 0 })]),
      [],
    );
});
