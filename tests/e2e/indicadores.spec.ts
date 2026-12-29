import { expect, test, type Page } from '@playwright/test';
import { full } from './fake-data.mjs';
import { expectUsable, openAs, ready } from './helpers';

// Lo esperado se calcula aquí a mano, sin usar las funciones de la web.
const money = (value: number) =>
  `$ ${Math.round(value).toLocaleString('es-UY')}`;
const clean = (value: string) => value.replace(/\s+/g, ' ').trim();
type Row = { date: string; sales: number };
const venues = full.venues as Array<{
  id: number;
  sales: number;
  daily: Row[];
}>;
const total = new Map<string, number>();
for (const { daily } of venues)
  for (const { date, sales } of daily)
    total.set(date, (total.get(date) ?? 0) + sales);
/** Ventas de cada lunes, martes… en orden; el lunes es el 0. */
const byWeekday = Array.from({ length: 7 }, (_, index) =>
  [...total]
    .sort(([left], [right]) => left.localeCompare(right))
    .filter(
      ([date, sales]) =>
        sales > 0 &&
        (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 === index,
    )
    .map(([, sales]) => sales),
);
const reading = (page: Page) => page.locator('.analisis p');

test('cada vela va del primer al último día y su línea, del mejor al peor', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAs(page, 'ok');
  await ready(page);
  const candles = page.locator('.velas button');
  await expect(candles).toHaveCount(7);
  const all = byWeekday.flat();
  const top = Math.max(...all);
  const span = top - Math.min(...all);
  for (const [index, sales] of byWeekday.entries()) {
    const boxes = await candles.nth(index).evaluate((node) => {
      const plot = node.querySelector('span')!.getBoundingClientRect();
      const box = (selector: string) => {
        const { top, bottom } = node
          .querySelector(selector)!
          .getBoundingClientRect();
        return {
          top: (top - plot.top) / plot.height,
          bottom: (bottom - plot.top) / plot.height,
        };
      };
      return { wick: box('.mecha'), body: box('.cuerpo') };
    });
    const at = (value: number) => (top - value) / span;
    const [open, close] = [sales[0], sales.at(-1)!];
    expect(boxes.wick.top).toBeCloseTo(at(Math.max(...sales)), 1);
    expect(boxes.wick.bottom).toBeCloseTo(at(Math.min(...sales)), 1);
    expect(boxes.body.top).toBeCloseTo(at(Math.max(open, close)), 1);
    expect(boxes.body.bottom).toBeGreaterThanOrEqual(
      at(Math.min(open, close)) - 0.02,
    );
  }
  await candles.nth(5).click();
  const sales = byWeekday[5];
  expect(clean(await page.getByTestId('vela').innerText())).toContain(
    `de ${money(sales[0])} a ${money(sales.at(-1)!)}. Mejor día ${money(Math.max(...sales))}, peor ${money(Math.min(...sales))}.`,
  );
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('vela')).toContainText('Domingo');
});

test('el pastel reparte el 100 % y cada parte lleva su nombre', async ({
  page,
}) => {
  for (const [role, heading] of [
    ['ok', 'En qué se va lo vendido'],
    ['ventas', 'De dónde vienen las ventas'],
  ]) {
    await openAs(page, role);
    await ready(page);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    const parts = await page.locator('.pastel dl b').allInnerTexts();
    expect(
      parts.reduce((sum, share) => sum + parseInt(share, 10), 0),
      role,
    ).toBe(100);
    await expect(page.locator('.pastel svg path')).toHaveCount(parts.length);
    const colours = await page
      .locator('.pastel path')
      .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).fill));
    expect(new Set(colours).size).toBe(parts.length);
  }
});

test('el análisis avanza solo, señala su panel y se puede pausar', async ({
  page,
}) => {
  await page.clock.install();
  await openAs(page, 'ok');
  await ready(page);
  await expect(page.locator('.fichas li[data-activa]')).toHaveCount(1);
  const first = await reading(page).innerText();
  await page.clock.runFor(6_100);
  await expect(reading(page)).not.toHaveText(first);
  await page.getByRole('button', { name: 'Pausar' }).click();
  const paused = await reading(page).innerText();
  await page.clock.runFor(20_000);
  await expect(reading(page)).toHaveText(paused);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(reading(page)).not.toHaveText(paused);
  // Llega a una lectura de compras y el indicador señalado es el de Compras.
  for (let turn = 0; turn < 12; turn += 1) {
    if ((await reading(page).innerText()).includes('se van en compras')) break;
    await page.getByRole('button', { name: 'Siguiente' }).click();
  }
  await expect(page.locator('.fichas li[data-activa]')).toContainText(
    'Compras',
  );
});

test('con movimiento reducido el análisis solo cambia a mano', async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAs(page, 'ok');
  await ready(page);
  const first = await reading(page).innerText();
  await page.clock.runFor(20_000);
  await expect(reading(page)).toHaveText(first);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(reading(page)).not.toHaveText(first);
});

test('los datos se vuelven a pedir solos cada minuto', async ({
  page,
  request,
}, info) => {
  const token = `ok-minuto-${info.project.name}-${info.retry}-${info.repeatEachIndex}`;
  const calls = async () =>
    (
      (await (
        await request.get(`http://127.0.0.1:3199/__calls/${token}`)
      ).json()) as { calls: number }
    ).calls;
  await page.clock.install();
  await openAs(page, token);
  await ready(page);
  expect(await calls()).toBe(1);
  await page.clock.runFor(61_000);
  await expect.poll(calls).toBe(2);
});

test('los indicadores se ven sin bajar en una portátil', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'escritorio', 'solo computadoras');
  await page.setViewportSize({ width: 1366, height: 768 });
  await openAs(page, 'ok');
  await ready(page);
  const cards = (await page.locator('.fichas').boundingBox())!;
  expect(cards.y + cards.height).toBeLessThanOrEqual(768);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
  ).toBeLessThanOrEqual(1500);
});

test('el nombre de un indicador nunca pisa su aro', async ({ page }) => {
  for (const width of [340, 700, 999, 1000, 1279, 1280, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await openAs(page, 'ok');
    await ready(page);
    const clashes = await page.locator('.ficha').evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const range = document.createRange();
          range.selectNodeContents(node.querySelector('strong')!);
          return (
            range.getBoundingClientRect().right >
            node.querySelector('.aro')!.getBoundingClientRect().left
          );
        })
        .map((node) => node.textContent),
    );
    expect(clashes, `a ${width} px`).toEqual([]);
  }
});

test('la dirección cambia un objetivo y lo ve al momento', async ({
  page,
}, info) => {
  await openAs(
    page,
    `ok-guardar-${info.project.name}-${info.retry}-${info.repeatEachIndex}`,
  );
  await ready(page);
  const opener = page.getByRole('button', { name: 'Ver y cambiar objetivos' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Objetivos' });
  await expectUsable(page);
  await dialog.getByRole('button', { name: /objetivos de Centro/ }).click();
  const sales = dialog.getByLabel('Ventas del mes, en pesos');
  await expect(sales).toBeFocused();
  await expect(sales).toHaveValue('150000');
  await expectUsable(page);
  // Un valor fuera de lugar no se envía.
  await sales.fill('0');
  await dialog.getByRole('button', { name: 'Guardar objetivos' }).click();
  await expect(sales).toBeVisible();
  await sales.fill(String(venues[0].sales * 2));
  await dialog.getByRole('button', { name: 'Guardar objetivos' }).click();
  await expect(dialog.getByRole('status')).toHaveText(
    'Objetivos de Centro guardados.',
  );
  await expect(
    dialog
      .getByRole('row', { name: /Centro/ })
      .locator('td')
      .first(),
  ).toContainText('50 %');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await page.reload();
  await ready(page);
  await opener.click();
  await expect(dialog.getByRole('row', { name: /Centro/ })).toContainText(
    '50 %',
  );
});

test('si no se puede guardar, lo dice y conserva lo escrito', async ({
  page,
}) => {
  await openAs(page, 'ok-falla');
  await ready(page);
  await page.getByRole('button', { name: 'Ver y cambiar objetivos' }).click();
  await page.getByRole('button', { name: /objetivos de Centro/ }).click();
  const sales = page.getByLabel('Ventas del mes, en pesos');
  await sales.fill('170000');
  await page.getByRole('button', { name: 'Guardar objetivos' }).click();
  await expect(page.locator('.ventana [role="alert"]')).toHaveText(
    'No se pudo guardar. Inténtalo de nuevo.',
  );
  await expect(sales).toHaveValue('170000');
  await expectUsable(page);
});

test('solo la dirección cambia objetivos, y nunca desde otra web', async ({
  page,
}) => {
  await openAs(page, 'ventas');
  await ready(page);
  await page.getByRole('button', { name: 'Ver objetivos' }).click();
  await expect(page.locator('.ventana table button')).toHaveCount(0);
  const goals = { sales: 1000, purchasesPer100: 30, staffPer100: 30 };
  const put = async (data: unknown, headers = {}) =>
    (await page.request.put('/api/goals', { data, headers })).status();
  expect(await put({ venueId: 1, ...goals })).toBe(403);
  expect(
    await put({ venueId: 1, ...goals }, { 'sec-fetch-site': 'cross-site' }),
  ).toBe(403);
  expect(await put({ ...goals, venueId: '1/../2' })).toBe(400);
  expect(await put('sales=1', { 'content-type': 'text/plain' })).toBe(415);
  await page.context().clearCookies();
  expect(await put({ venueId: 1, ...goals })).toBe(401);
});
