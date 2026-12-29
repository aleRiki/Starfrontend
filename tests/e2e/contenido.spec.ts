import { expect, test, type Page } from '@playwright/test';
import { full } from './fake-data.mjs';
import { goTo, openAs, ready } from './helpers';

// Lo esperado se calcula aquí a mano, sin usar las funciones de la web.
const money = (value: number) =>
  `$ ${Math.round(value).toLocaleString('es-UY')}`;
const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);
type Row = { date: string; sales: number; purchases: number; tickets: number };
const venues = full.venues as Array<{
  name: string;
  sales: number;
  purchases: number;
  tickets: number;
  shifts: Array<{ name: string; startsAt: string; sales: number }>;
  daily: Row[];
}>;
const [centro, cordon] = venues;
const LABELS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
function weekday(index: number, rows = venues.flatMap((venue) => venue.daily)) {
  const own = rows.filter(
    ({ date }) => new Date(`${date}T00:00:00Z`).getUTCDay() === index,
  );
  const days = new Set(own.map(({ date }) => date)).size;
  const sales = sum(own.map((row) => row.sales));
  return {
    label: LABELS[index],
    sales: sales / days,
    purchases: sum(own.map((row) => row.purchases)) / days,
    ticket: sales / sum(own.map((row) => row.tickets)),
  };
}
const week = LABELS.map((_, index) => weekday(index));
/** Texto visible, con los espacios especiales de los importes igualados. */
const text = async (page: Page, selector: string) =>
  (await page.locator(selector).innerText()).replace(/\s+/g, ' ');

async function open(page: Page, path: string) {
  await openAs(page, 'ok', path);
  await ready(page);
}

test('Resumen: total, mejor día y dato de cada tarjeta', async ({ page }) => {
  await open(page, '/');
  const totalSales = sum(venues.map(({ sales }) => sales));
  expect(await text(page, '[data-testid="cifra"]')).toBe(money(totalSales));
  const byDate = centro.daily.map((day, index) => ({
    day: index + 1,
    sales: day.sales + cordon.daily[index].sales,
    tickets: day.tickets + cordon.daily[index].tickets,
  }));
  const best = byDate.reduce((top, day) => (day.sales > top.sales ? day : top));
  expect(await text(page, '.frase')).toContain(
    `${best.day} de noviembre, con ${money(best.sales)}`,
  );
  expect(await text(page, '.fichas li:nth-child(1)')).toContain(
    `${Math.round(totalSales / 3000)} % del objetivo de ventas`,
  );
  expect(await text(page, '.fichas li:nth-child(2)')).toContain(
    `${money((100 * sum(venues.map(({ purchases }) => purchases))) / totalSales)} en compras de cada $ 100 vendidos`,
  );
  expect(await text(page, '.fichas li:nth-child(3)')).toContain(
    '29 mesas 24 dentro y 5 en terraza',
  );
  await page.locator('.mes button').nth(4).click();
  expect(await text(page, '[data-testid="detalle"]')).toBe(
    `Jueves 5 de noviembre: ${money(byDate[4].sales)} y ${byDate[4].tickets} tickets`,
  );
});

test('Resumen: el aro de cada indicador se llena según el dato y el local', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/');
  const rings = () =>
    page
      .locator('.fichas .aro circle:last-child')
      .evaluateAll((nodes) =>
        nodes.map((node) => parseFloat(getComputedStyle(node).strokeDasharray)),
      );
  const check = async (chosen: typeof venues, goal: number, inside: number) => {
    const sales = sum(chosen.map((venue) => venue.sales));
    const bought = sum(chosen.map((venue) => venue.purchases));
    const [sold, purchases, tables] = await rings();
    expect(sold).toBeCloseTo(Math.min(100, (100 * sales) / goal), 1);
    expect(purchases).toBeCloseTo((100 * bought) / sales, 1);
    expect(tables).toBeCloseTo(inside, 1);
  };
  await check(venues, 300_000, (100 * 24) / 29);
  await page.getByRole('button', { name: 'Cordón', exact: true }).click();
  await expect(page.locator('.fichas li:nth-child(3)')).toContainText(
    '10 mesas',
  );
  await check([cordon], 150_000, 100);
});

test('Ventas: promedio y ticket de cada día de la semana, turnos y locales', async ({
  page,
}) => {
  await open(page, '/ventas');
  const best = week.reduce((top, day) => (day.sales > top.sales ? day : top));
  expect(await text(page, '.frase')).toBe(
    `El ${best.label.toLowerCase()} es el día más fuerte: ${money(best.sales)} en promedio.`,
  );
  await page.getByRole('button', { name: 'Día de la semana' }).click();
  for (const [row, index] of [1, 2, 3, 4, 5, 6, 0].entries()) {
    const line = await text(page, `.linea >> nth=${row}`);
    expect(line).toContain(LABELS[index].slice(0, 3));
    expect(line).toContain(money(week[index].sales));
    expect(line).toContain(`ticket ${money(week[index].ticket)}`);
  }
  await page.getByRole('button', { name: 'Mes', exact: true }).click();
  await expect(page.locator('.linea')).toHaveCount(0);
  await expect(page.locator('.col')).toHaveCount(7);

  const shifts = await text(page, '.resto section:nth-child(1)');
  for (const index of [0, 1])
    expect(shifts).toContain(
      `${centro.shifts[index].name} ${money(sum(venues.map((venue) => venue.shifts[index].sales)))}`,
    );
  await page.getByText('Ver los turnos de cada local').click();
  const local = await text(page, '.resto section:nth-child(2)');
  for (const { name, sales } of venues)
    expect(local).toContain(
      `${name.replace('APIWord ', '')} ${Math.round((100 * sales) / sum(venues.map((venue) => venue.sales)))} % ${money(sales)}`,
    );
  for (const venue of venues)
    expect(local).toContain(
      `${venue.name.replace('APIWord ', '')} ${venue.shifts.map(({ name, startsAt, sales }) => `${name} ${startsAt} ${money(sales)}`).join(' ')}`,
    );
  const tickets = sum(venues.map((venue) => venue.tickets));
  const totals = await text(page, '.resto section:nth-child(4)');
  expect(totals).toContain(`${tickets}`);
  expect(totals).toContain(
    money(sum(venues.map(({ sales }) => sales)) / tickets),
  );
});

test('Compras: proporción sobre las ventas y promedio por día', async ({
  page,
}) => {
  await open(page, '/compras');
  const ratio =
    (100 * sum(venues.map(({ purchases }) => purchases))) /
    sum(venues.map(({ sales }) => sales));
  expect(await text(page, '.frase')).toBe(
    `De cada $ 100 vendidos, ${money(ratio)} se van en compras.`,
  );
  for (const [row, venue] of venues.entries())
    expect(
      await text(page, `.resto section:nth-child(2) .cifras div >> nth=${row}`),
    ).toContain(money((100 * venue.purchases) / venue.sales));
  await page.locator('.cajones button').nth(5).click();
  expect(await text(page, '[data-testid="detalle"]')).toContain(
    `Sábado: ${money(week[6].purchases)} de promedio`,
  );
  await page.getByRole('button', { name: 'Cordón', exact: true }).click();
  await page.locator('.cajones button').nth(0).click();
  expect(await text(page, '[data-testid="detalle"]')).toBe(
    'Lunes: sin compras.',
  );
});

test('Salón: dibuja cada mesa y dice cuántas sillas hay', async ({ page }) => {
  await open(page, '/salon');
  expect(await text(page, '.frase')).toContain('116 personas sentadas');
  await expect(page.locator('.mesa')).toHaveCount(29);
  await expect(page.locator('.terraza .mesa')).toHaveCount(5);
  expect(await text(page, '.sala section:nth-child(1)')).toContain(
    '14 mesas y 56 sillas',
  );
  expect(await text(page, '.sala section:nth-child(2)')).toContain(
    'Sin terraza',
  );
  const capacity = await text(page, '.resto .cifras');
  for (const figure of [
    'mesas de interior 24',
    'sillas de interior 96',
    'mesas de terraza 5',
    'sillas de terraza 20',
  ])
    expect(capacity).toContain(figure);
});

test('las flechas siguen lo que se ve: el calendario o las filas de la semana', async ({
  page,
}) => {
  await open(page, '/ventas');
  const days = page.locator('.parrilla button');
  const press = async (key: string, expected: number) => {
    await page.keyboard.press(key);
    await expect(days.nth(expected)).toBeFocused();
  };
  await days.nth(9).focus();
  await press('ArrowDown', 16);
  await press('ArrowUp', 9);
  await press('ArrowRight', 10);
  await press('ArrowLeft', 9);
  await page.getByRole('button', { name: 'Día de la semana' }).click();
  await days.nth(9).focus();
  await press('ArrowRight', 16);
  await press('ArrowLeft', 9);
  await press('ArrowDown', 10);
  await press('ArrowUp', 9);
});

test('con movimiento reducido las cifras no cuentan: saltan al valor', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/compras');
  await page.getByTestId('cifra').evaluate((node) => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => seen.push(node.textContent!)).observe(node, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  });
  await page.getByRole('button', { name: 'Cordón', exact: true }).click();
  await expect
    .poll(() => text(page, '[data-testid="cifra"]'))
    .toBe(money(cordon.purchases));
  expect(
    await page.evaluate(
      () => new Set((window as unknown as { seen: string[] }).seen).size,
    ),
  ).toBe(1);
});

test('atrás vuelve a la misma altura de la página', async ({ page }) => {
  await open(page, '/');
  await page.evaluate(() => scrollTo(0, 80));
  await goTo(page, 'Ventas');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Ventas' }),
  ).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Resumen' }),
  ).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(80);
});
