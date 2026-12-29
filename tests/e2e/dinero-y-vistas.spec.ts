import { expect, test, type Page } from '@playwright/test';
import { full, six } from './fake-data.mjs';
import { expectUsable, goTo, openAs, PANELS, ready } from './helpers';

// Lo esperado se calcula aquí a mano, sin usar las funciones de la web.
const money = (value: number) =>
  `${value < 0 ? '-' : ''}$ ${Math.abs(Math.round(value)).toLocaleString('es-UY')}`;
const text = async (page: Page, selector: string) =>
  (await page.locator(selector).innerText())
    .replace(/\s+/g, ' ')
    .replace(/[−‑]/g, '-');
type Venue = {
  name: string;
  sales: number;
  purchases: number;
  finance: { expenses: Array<{ category: string; amount: number }> };
};
const [centro, cordon] = full.venues as Venue[];
const cost = (venue: Venue, category: string) =>
  venue.finance.expenses.find((item) => item.category === category)!.amount;
const spent = (venue: Venue) =>
  venue.purchases +
  ['personal', 'local', 'comisiones', 'otros'].reduce(
    (total, category) => total + cost(venue, category),
    0,
  );
const result = (venue: Venue) => venue.sales - spent(venue);
const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });
const menuNames = async (page: Page) => {
  const menu = page.getByRole('button', { name: 'Paneles', exact: true });
  if (await menu.isVisible()) await menu.click();
  const names = await page
    .getByRole('navigation', { name: 'Paneles' })
    .getByRole('link')
    .allInnerTexts();
  if (await menu.isVisible()) await page.keyboard.press('Escape');
  return names;
};

test('Ganancia: responde si se gana, muestra cada resta y qué local pierde', async ({
  page,
}) => {
  await openAs(page, 'ok', '/ganancia');
  await ready(page);
  const sales = centro.sales + cordon.sales;
  const total = result(centro) + result(cordon);
  expect(total).toBeGreaterThan(0);
  expect(result(cordon)).toBeLessThan(0);
  expect(await text(page, '[data-testid="cifra"]')).toBe(money(total));
  expect(await text(page, '.frase')).toBe(
    `Sí: de cada $ 100 vendidos quedan ${money((100 * total) / sales)}. Pierde dinero: Cordón.`,
  );
  const both = (category: string) =>
    cost(centro, category) + cost(cordon, category);
  expect(await text(page, '.cascada')).toBe(
    [
      `Vendido ${money(sales)}`,
      `Compras ${money(-centro.purchases - cordon.purchases)}`,
      `Personal ${money(-both('personal'))}`,
      `Alquiler y servicios ${money(-both('local'))}`,
      `Tarjetas y apps ${money(-both('comisiones'))}`,
      `Otros gastos ${money(-both('otros'))}`,
      `Queda ${money(total)}`,
    ].join(' '),
  );
  const table = await text(page, '.tabla');
  for (const [name, venue] of [
    ['Centro', centro],
    ['Cordón', cordon],
  ] as const)
    expect(table).toContain(
      `${name} ${money(venue.sales)} ${money(spent(venue))} ${money(result(venue))}`,
    );
});

test('cada barra de la cascada empieza donde terminó la anterior', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const scenario of ['ok', 'pierde'])
    for (const path of ['/ganancia', '/caja']) {
      await openAs(page, scenario, path);
      await ready(page);
      const bars = await page.locator('.cascada').evaluate((node) => {
        const boxes = [...node.querySelectorAll('i')].map((bar) => {
          const { left, right } = bar.getBoundingClientRect();
          return { left, right };
        });
        const rail = node.querySelector('.riel-c')!.getBoundingClientRect();
        return { boxes, left: rail.left, right: rail.right };
      });
      const steps = bars.boxes.slice(0, -1);
      for (const [index, box] of steps.slice(1).entries())
        expect(Math.abs(box.right - steps[index].left)).toBeLessThanOrEqual(
          index === 0 ? Infinity : 2,
        );
      expect(
        Math.abs(steps[1].right - steps[0].right),
        'el primer gasto sale del extremo de lo que había',
      ).toBeLessThanOrEqual(2);
      for (const { left, right } of bars.boxes) {
        expect(left).toBeGreaterThanOrEqual(bars.left - 2);
        expect(right).toBeLessThanOrEqual(bars.right + 2);
      }
    }
});

test('un local que pierde lo dice sin rodeos', async ({ page }) => {
  await openAs(page, 'pierde', '/ganancia');
  await expect(title(page, 'Ganancia')).toBeVisible();
  expect(await text(page, '.frase')).toBe(
    `No: se gastó ${money(-result(cordon))} más de lo que se vendió.`,
  );
  expect(await text(page, '.cascada > div:last-child')).toBe(
    `Falta ${money(result(cordon))}`,
  );
  await expectUsable(page);
  await openAs(page, 'pierde', '/caja');
  await expect(title(page, 'Caja y gastos')).toBeVisible();
  expect(await text(page, '.frase')).toBe(
    'No alcanza para todo lo que vence: el 5 de diciembre empezaría a faltar dinero.',
  );
  await expectUsable(page);
});

test('Caja y gastos: lo que hay, lo que vence y en qué local no alcanza', async ({
  page,
}) => {
  await openAs(page, 'ok', '/caja');
  await ready(page);
  expect(await text(page, '[data-testid="cifra"]')).toBe('$ 115.000');
  expect(await text(page, '.frase')).toBe(
    'Alcanza para todo lo que vence en diciembre. Por separado, no alcanza en: Cordón.',
  );
  expect(await text(page, '.cascada')).toBe(
    'Disponible $ 115.000 5 dic, Sueldos -$ 58.000 10 dic, Alquiler -$ 32.000 Quedaría $ 25.000',
  );
  await expect(page.getByText(/No suma lo que se venda/)).toBeVisible();
  const table = await text(page, '.tabla');
  expect(table).toContain('Centro $ 90.000 $ 50.000 $ 40.000');
  expect(table).toContain('Cordón $ 25.000 $ 40.000 -$ 15.000');
  await page.getByRole('button', { name: 'Cordón', exact: true }).click();
  await expect.poll(() => text(page, '[data-testid="cifra"]')).toBe('$ 25.000');
});

for (const [role, names, hidden] of [
  ['ventas', ['Resumen', 'Ventas', 'Salón'], '/caja'],
  ['finanzas', ['Resumen', 'Compras', 'Ganancia', 'Caja y gastos'], '/ventas'],
] as const)
  test(`la cuenta de ${role} solo ve sus paneles`, async ({ page }) => {
    await openAs(page, role);
    await ready(page);
    expect(await menuNames(page)).toEqual(names);
    await expect(page.locator('.fichas li')).toHaveCount(names.length - 1);
    await expect(page.getByRole('group', { name: 'Ver como' })).toHaveCount(0);
    await expectUsable(page);
    await openAs(page, role, hidden);
    await expect(title(page, 'Este panel no está en tu vista')).toBeVisible();
    await expectUsable(page);
    await ready(page);
    await page.getByRole('link', { name: 'Ir a Resumen' }).click();
    await expect(title(page, 'Resumen')).toBeVisible();
  });

test('quien ve todo puede mirar como cada rol y la vista se conserva', async ({
  page,
}) => {
  await openAs(page, 'ok');
  await ready(page);
  expect(await menuNames(page)).toEqual(PANELS.map(([, name]) => name));
  const views = page.getByRole('group', { name: 'Ver como' });
  await views.getByRole('button', { name: 'Finanzas' }).click();
  await expect(page.locator('.fichas li')).toHaveCount(3);
  await page
    .getByRole('group', { name: 'Local' })
    .getByRole('button', { name: 'Cordón' })
    .click();
  await goTo(page, 'Caja y gastos');
  await expect(title(page, 'Caja y gastos')).toBeVisible();
  const url = new URL(page.url());
  expect(url.searchParams.get('vista')).toBe('finanzas');
  expect(url.searchParams.get('local')).toBe('cordon');
  await page.reload();
  await ready(page);
  expect(await menuNames(page)).toEqual([
    'Resumen',
    'Compras',
    'Ganancia',
    'Caja y gastos',
  ]);
});

test('con seis locales el filtro es una lista que dice el tipo, y todo cabe', async ({
  page,
}) => {
  for (const [path, name] of PANELS) {
    await openAs(page, 'seis', path);
    await expect(title(page, name)).toBeVisible();
    await expectUsable(page);
  }
  await openAs(page, 'seis', '/ventas');
  await ready(page);
  const list = page.getByLabel('Local', { exact: true });
  await expect(list.locator('option')).toHaveCount(7);
  await expect(page.getByText(/noche en que abrió el local/)).toBeVisible();
  const shifts = await page
    .locator('.tarjeta:has(h2:text-is("Por turno")) dt')
    .allInnerTexts();
  expect(shifts).toEqual(['Almuerzo', 'Cena', 'Noche', 'Madrugada']);
  await list.selectOption({ label: 'Parque Rodó (discoteca)' });
  const club = (six.venues as Array<Venue>)[4];
  await expect
    .poll(() => text(page, '[data-testid="cifra"]'))
    .toBe(money(club.sales));
  await goTo(page, 'Salón');
  await expect(page.locator('.sala section')).toHaveCount(1);
  await expect(page.locator('.sala')).toContainText('Discoteca');
});

test('Resumen avisa de lo más urgente, explica por qué y lleva al panel', async ({
  page,
}) => {
  await openAs(page, 'ok');
  await ready(page);
  const alerts = page.locator('.avisos li');
  await expect(alerts).toHaveCount(1);
  expect(await text(page, '.avisos li')).toBe(
    'Cordón: no llega a pagar lo que vence el 5 de diciembre Tiene $ 25.000 y debe $ 40.000: le faltan $ 15.000. Ver Caja y gastos de Cordón',
  );
  await expect(page.getByText(/Elige un local para ver/)).toBeVisible();
  await page
    .getByRole('group', { name: 'Local' })
    .getByRole('button', { name: 'Cordón' })
    .click();
  await expect(alerts).toHaveCount(3);
  await expectUsable(page);
  await page
    .getByRole('group', { name: 'Local' })
    .getByRole('button', { name: 'Centro' })
    .click();
  await expect(alerts).toHaveCount(0);
  await expect(page.getByText('Nada que avisar en noviembre.')).toBeVisible();
  await page
    .getByRole('group', { name: 'Local' })
    .getByRole('button', { name: 'Todos' })
    .click();
  await alerts.getByRole('link').click();
  await expect(title(page, 'Caja y gastos')).toBeVisible();
  expect(new URL(page.url()).searchParams.get('local')).toBe('cordon');
});

test('Resumen compara cada local con sus objetivos', async ({ page }) => {
  await openAs(page, 'ok');
  await ready(page);
  const share = (part: number, total: number) =>
    Math.round((100 * part) / total);
  const row = (name: string, venue: Venue) => {
    const missed = (bad: boolean) => (bad ? ' (no cumple)' : '');
    const sales = share(venue.sales, 150_000);
    const bought = share(venue.purchases, venue.sales);
    const staff = share(cost(venue, 'personal'), venue.sales);
    return `Cambiar los objetivos de ${name} ${sales} %${missed(venue.sales < 150_000)} $ ${bought} de $ 40${missed(bought > 40)} $ ${staff} de $ 30${missed(staff > 30)}`;
  };
  await page.getByRole('button', { name: /objetivos/ }).click();
  const table = await text(page, '.ventana table');
  expect(table).toContain('Ventas Compras Personal');
  expect(table).toContain(row('Centro', centro));
  expect(table).toContain(row('Cordón', cordon));
  expect(table.match(/no cumple/g)).toHaveLength(2);
  expect(await text(page, '.ventana .sub >> nth=0')).toContain(
    `${money(centro.sales + cordon.sales)} de ${money(300_000)}`,
  );
});

test('ventas solo recibe avisos y objetivos de ventas', async ({ page }) => {
  await openAs(page, 'ventas');
  await ready(page);
  expect(await text(page, '.avisos li')).toContain(
    'Cordón: vendió menos de lo que se propuso',
  );
  await page.getByRole('button', { name: 'Ver objetivos' }).click();
  const table = await text(page, '.ventana table');
  expect(table).not.toMatch(/Compras|Personal/);
});
