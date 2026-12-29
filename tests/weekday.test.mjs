import assert from 'node:assert/strict';
import test from 'node:test';
import { aggregateWeekdays } from '../src/lib/weekday.ts';

test('agrega lunes a domingo promediando cada ocurrencia y pondera ticket por tickets', () => {
  const days = aggregateWeekdays([
    { date: '2026-12-28', sales: 300, purchases: 90, tickets: 3 },
    { date: '2026-12-28', sales: 100, purchases: 30, tickets: 1 },
    { date: '2026-12-21', sales: 200, purchases: 60, tickets: 2 },
  ]);
  assert.deepEqual(
    days.map((day) => day.label),
    ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
  );
  assert.equal(days[0].occurrences, 2);
  assert.equal(days[0].averageSales, 300);
  assert.equal(days[0].averagePurchases, 90);
  assert.equal(days[0].averageTicket, 100);
});

test('representa días sin datos en cero', () => {
  const days = aggregateWeekdays([
    { date: '2026-12-28', sales: 0, purchases: 0, tickets: 0 },
  ]);
  assert.equal(days[1].occurrences, 0);
  assert.equal(days[1].averageSales, 0);
  assert.equal(days[1].averagePurchases, 0);
  assert.equal(days[1].averageTicket, 0);
});
