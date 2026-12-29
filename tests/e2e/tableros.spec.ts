import { expect, test, type Page } from '@playwright/test';
import { full } from './fake-data.mjs';
import { expectUsable, openAs, ready } from './helpers';

// Lo esperado se calcula aquí a mano, sin usar las funciones de la web.
const money = (value: number) =>
  `${value < 0 ? '-' : ''}$ ${Math.abs(Math.round(value)).toLocaleString('es-UY')}`;
const clean = (value: string) =>
  value.replace(/\s+/g, ' ').replace(/[−‑]/g, '-').trim();
type Row = { date: string; sales: number; purchases: number; tickets: number };
const venues = full.venues as Array<{
  sales: number;
  purchases: number;
  tickets: number;
  daily: Row[];
  finance: { expenses: Array<{ amount: number }> };
}>;
const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);
const sales = sum(venues.map((venue) => venue.sales));
const purchases = sum(venues.map((venue) => venue.purchases));
const tickets = sum(venues.map((venue) => venue.tickets));
const costs = sum(
  venues.flatMap(({ finance }) => finance.expenses.map(({ amount }) => amount)),
);
/** Ventas y compras de cada fecha, del 1 al 30. */
const days = venues[0].daily.map(({ date }, index) => ({
  date,
  sales: sum(venues.map(({ daily }) => daily[index].sales)),
  purchases: sum(venues.map(({ daily }) => daily[index].purchases)),
}));
const figures = async (page: Page) =>
  Object.fromEntries(
    (await page.locator('.kpis > div').allInnerTexts()).map((item) => {
      const [name, ...rest] = item.split('\n').map(clean).filter(Boolean);
      return [name, rest];
    }),
  );

test('Ganancia: seis cifras que cuadran entre sí', async ({ page }) => {
  await openAs(page, 'ok', '/ganancia');
  await ready(page);
  const shown = await figures(page);
  expect(Object.keys(shown)).toEqual([
    'Vendido',
    'Compras',
    'Margen bruto',
    'Gastos',
    'Ganancia',
    'Margen final',
  ]);
  expect(shown.Vendido[0]).toBe(money(sales));
  expect(shown.Compras[0]).toBe(money(purchases));
  expect(shown['Margen bruto'][0]).toBe(money(sales - purchases));
  expect(shown.Gastos[0]).toBe(money(costs));
  expect(shown.Ganancia[0]).toBe(money(sales - purchases - costs));
  expect(shown['Margen final'][0]).toBe(
    `${Math.round((100 * (sales - purchases - costs)) / sales)} %`,
  );
  await expect(page.locator('.sello')).toHaveText('Con ganancia');
  await openAs(page, 'pierde', '/ganancia');
  await expect(page.locator('.sello')).toHaveText('Con pérdida');
});

test('Ventas: seis cifras, con la última semana frente a la anterior', async ({
  page,
}) => {
  await openAs(page, 'ok', '/ventas');
  await ready(page);
  const shown = await figures(page);
  const open = days.filter((day) => day.sales > 0);
  const last = sum(days.slice(-7).map((day) => day.sales));
  const before = sum(days.slice(-14, -7).map((day) => day.sales));
  const change = Math.round((last / before - 1) * 100);
  expect(shown['Ingresos brutos'][0]).toBe(money(sales));
  expect(shown['Por día abierto'][0]).toBe(money(sales / open.length));
  expect(shown.Tickets[0]).toBe(tickets.toLocaleString('es-UY'));
  expect(shown['Ticket medio'][0]).toBe(money(sales / tickets));
  expect(shown['Mejor día'][0]).toBe(
    money(Math.max(...days.map((day) => day.sales))),
  );
  expect(shown['Últimos 7 días']).toEqual([
    money(last),
    `${Math.abs(change)} % ${change < 0 ? 'menos' : 'más'} que los 7 anteriores`,
  ]);
  // Solo hay datos de un mes: no se promete una comparación que no existe.
  await expect(page.getByText(/mes anterior/i)).toHaveCount(0);
});

test('las gráficas por día se recorren con teclado y ratón', async ({
  page,
}) => {
  await openAs(page, 'ok', '/ventas');
  await ready(page);
  const line = page.getByRole('slider', { name: /Ventas por día/ });
  await line.focus();
  await page.keyboard.press('Home');
  await expect(line).toHaveAttribute('aria-valuetext', /^Domingo 1 de noviem/);
  await page.keyboard.press('ArrowLeft');
  await expect(line).toHaveAttribute('aria-valuenow', '1');
  await page.keyboard.press('End');
  const text = clean((await line.getAttribute('aria-valuetext'))!);
  expect(text).toBe(
    `Lunes 30 de noviembre: ${money(days[29].sales)}. Una semana antes, ${money(days[22].sales)}.`,
  );
  await expect(
    page.locator('.tarjeta').filter({ has: line }).locator('.lee'),
  ).toContainText('Lunes 30');
  const box = (await line.boundingBox())!;
  await line.click({ position: { x: 2, y: box.height / 2 } });
  await expect(line).toHaveAttribute('aria-valuenow', '1');

  await openAs(page, 'ok', '/ganancia');
  await ready(page);
  const bars = page.getByRole('slider', { name: /Margen bruto por día/ });
  await bars.focus();
  await page.keyboard.press('End');
  expect(clean((await bars.getAttribute('aria-valuetext'))!)).toBe(
    `Lunes 30 de noviembre: quedan ${money(days[29].sales - days[29].purchases)} después de compras.`,
  );
});

test('la línea dibuja cada día a su altura', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAs(page, 'ok', '/ventas');
  await ready(page);
  const line = page.getByRole('slider', { name: /Ventas por día/ });
  const points = await line
    .locator('path.linea-dia')
    .evaluate((node) =>
      [...node.getAttribute('d')!.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(
        ([, , y]) => Number(y),
      ),
    );
  expect(points).toHaveLength(30);
  const top = days.reduce((a, b) => (b.sales > a.sales ? b : a));
  const topIndex = days.indexOf(top);
  expect(points[topIndex]).toBe(Math.min(...points));
  // La altura es proporcional a las ventas y el cero está abajo.
  for (const [index, day] of days.entries())
    expect(100 - points[index]).toBeCloseTo(
      ((100 - points[topIndex]) * day.sales) / top.sales,
      0,
    );
});

test('los avisos llevan al local que hay que revisar', async ({ page }) => {
  await openAs(page, 'ok', '/ganancia');
  await ready(page);
  const alert = page.locator('.avisos-t a').first();
  await expect(alert).toContainText('Cordón');
  await alert.click();
  await expect(page).toHaveURL(/local=cordon/);
});

test('sin ventas, los tableros lo dicen y no rompen nada', async ({ page }) => {
  for (const path of ['/ventas', '/ganancia']) {
    await openAs(page, 'cero', path);
    await ready(page);
    await expect(page.locator('.frase')).toHaveText(
      'No hay ventas en este período.',
    );
    await expect(page.locator('main')).not.toContainText(/NaN|Infinity/);
    await expectUsable(page);
  }
});
