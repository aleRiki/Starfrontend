import { expect, test, type Page } from '@playwright/test';
import { expectUsable, openAs, ORIGIN, PANELS } from './helpers';

/** Un tono natural no llega a la intensidad de un color puro: su canal más alto y el más bajo quedan cerca. */
async function expectNatural(page: Page, selector: string) {
  const color = await page
    .locator(selector)
    .first()
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  const channels = color
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map(Number);
  expect(
    Math.max(...channels) - Math.min(...channels),
    `${selector} ${color}`,
  ).toBeLessThanOrEqual(130);
}

/** El dibujo ocupa todo el ancho, llega hasta abajo y no pasa por detrás de ningún texto. */
async function expectLandscape(page: Page, container: string) {
  const drawing = page.locator(`${container} > .paisaje`);
  await expect(drawing).toHaveCount(1);
  await expect(drawing).toHaveAttribute('aria-hidden', 'true');
  const gap = await page.locator(container).evaluate((node) => {
    const box = node.getBoundingClientRect();
    const art = node
      .querySelector(':scope > .paisaje')!
      .getBoundingClientRect();
    const rest = [...node.children].filter(
      (child) => !child.matches('.paisaje'),
    );
    return {
      left: Math.round(art.left - box.left),
      right: Math.round(art.right - box.right),
      bottom: Math.round(art.bottom - box.bottom),
      covered: rest.some(
        (child) => child.getBoundingClientRect().bottom > art.top,
      ),
    };
  });
  expect(gap).toEqual({ left: 0, right: 0, bottom: 0, covered: false });
}

test('cada panel usa tonos naturales y termina en su propio paisaje', async ({
  page,
}) => {
  const drawings = new Set<string>();
  for (const [path, name] of PANELS) {
    await openAs(page, 'ok', path);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expectNatural(page, '.portada');
    await expectLandscape(page, '.portada');
    drawings.add(await page.locator('.portada > .paisaje').innerHTML());
  }
  expect(drawings.size).toBe(PANELS.length);
});

test('el error también lleva paisaje sin tapar el mensaje', async ({
  page,
}) => {
  await openAs(page, '500');
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expectLandscape(page, '.portada');
});

test('la entrada comparte el tema, se lee y se puede usar', async ({
  page,
}) => {
  await page.goto(ORIGIN);
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  await expectNatural(page, 'main');
  await expectNatural(page, 'button');
  await expect(
    page.getByRole('heading', { level: 1, name: 'StarboardSilver' }),
  ).toBeVisible();
  // Nada del formulario ni del nombre queda sobre el dibujo en el teléfono.
  const { width, height } = page.viewportSize()!;
  const art = (await page.locator('main > .paisaje').boundingBox())!;
  const form = (await page.locator('main > section').boundingBox())!;
  if (width < 900) expect(form.y + form.height).toBeLessThanOrEqual(art.y);
  else expect(art.height).toBeGreaterThan(height * 0.35);
  await expect(page.locator('main > .paisaje')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  await expectUsable(page);
});

test('en pantallas grandes todo comparte los mismos bordes', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'escritorio', 'solo pantallas grandes');
  for (const width of [1366, 1920, 2560])
    for (const [path, name] of PANELS) {
      await page.setViewportSize({ width, height: 1080 });
      await openAs(page, 'ok', path);
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      const edges = await page.evaluate(() =>
        [...document.querySelectorAll('.portada, .resto, .seguir, .pie')].map(
          (node) => {
            const box = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            return [
              Math.round(box.left + parseFloat(style.paddingLeft)),
              Math.round(box.right - parseFloat(style.paddingRight)),
            ].join('-');
          },
        ),
      );
      expect(new Set(edges).size, `${name} a ${width}: ${edges}`).toBe(1);
      const [left, right] = edges[0].split('-').map(Number);
      const chart = (await page
        .locator(
          '.mes, .kpis, .cajones, .sala, .portada:not(.tablero) .cascada',
        )
        .first()
        .boundingBox())!;
      expect(Math.abs(chart.x - left)).toBeLessThanOrEqual(1);
      expect(Math.abs(chart.x + chart.width - right)).toBeLessThanOrEqual(1);
      expect(right - left).toBeLessThanOrEqual(1440);
    }
});
