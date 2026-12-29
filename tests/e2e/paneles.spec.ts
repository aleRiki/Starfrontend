import { expect, test, type Page } from '@playwright/test';
import { expectUsable, goTo, openAs, PANELS, ready } from './helpers';

const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });
const cover = (page: Page) => page.locator('.portada');

test('cada panel es una página accesible, sin desbordes y marcada como demo', async ({
  page,
}) => {
  const colors = new Set<string>();
  for (const [path, name] of PANELS) {
    await openAs(page, 'ok', path);
    await expect(title(page, name)).toBeVisible();
    await expect(page).toHaveTitle(`${name} | StarboardSilver`);
    await expect(
      page.getByRole('banner').getByText('Datos demo', { exact: true }),
    ).toBeVisible();
    colors.add(
      await cover(page).evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      ),
    );
    await expectUsable(page);
  }
  expect(colors.size).toBe(PANELS.length);
});

test('navegar no vuelve a pedir los datos; atrás y adelante llegan a su página', async ({
  page,
  request,
}, info) => {
  const token = `ok-${info.project.name}-${info.repeatEachIndex}-${info.retry}`;
  const calls = async () =>
    (
      (await (
        await request.get(`http://127.0.0.1:3199/__calls/${token}`)
      ).json()) as { calls: number }
    ).calls;
  await openAs(page, token);
  await expect(title(page, 'Resumen')).toBeVisible();
  await ready(page);
  for (const name of ['Ventas', 'Compras', 'Salón']) {
    await goTo(page, name);
    await expect(title(page, name)).toBeVisible();
  }
  await page.goBack();
  await expect(title(page, 'Compras')).toBeVisible();
  await page.goForward();
  await expect(title(page, 'Salón')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(await calls()).toBe(1);
  await page.reload();
  await expect(title(page, 'Salón')).toBeVisible();
  expect(await calls()).toBe(2);
});

test('una dirección desconocida da 404 y ofrece volver a Resumen', async ({
  page,
}) => {
  const response = await openAs(page, 'ok', '/no-existe');
  expect(response?.status()).toBe(404);
  await page.getByRole('link', { name: 'Ir a Resumen' }).click();
  await expect(title(page, 'Resumen')).toBeVisible();
});

async function recordTransitions(page: Page) {
  await page.addInitScript(() => {
    const log: Array<{ groups: string[]; end: number; overlap: number }> = [];
    Object.assign(window, { transitions: log });
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((options: ViewTransitionUpdateCallback) => {
      const transition = start(options);
      transition.ready.then(
        () => {
          const animations = document
            .getAnimations()
            .filter((item) =>
              (item.effect as KeyframeEffect).pseudoElement?.startsWith(
                '::view-transition',
              ),
            );
          const timing = (name: string) =>
            animations
              .find((item) =>
                (item.effect as KeyframeEffect).pseudoElement!.startsWith(
                  `::view-transition-${name}(portada`,
                ),
              )
              ?.effect!.getComputedTiming();
          log.push({
            // Tiempo en que se leerían a la vez la portada que se va y la que llega.
            overlap:
              Number(timing('old')?.endTime ?? 0) -
              Number(timing('new')?.delay ?? 0),
            groups: animations.map(
              (item) => (item.effect as KeyframeEffect).pseudoElement!,
            ),
            end: Math.max(
              0,
              ...animations.map((item) =>
                Number(item.effect!.getComputedTiming().endTime),
              ),
            ),
          });
        },
        () => undefined,
      );
      return transition;
    }) as typeof document.startViewTransition;
  });
}
const transitions = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          transitions: Array<{
            groups: string[];
            end: number;
            overlap: number;
          }>;
        }
      ).transitions,
  );

test('la portada, o la tarjeta pulsada, se transforma en la portada siguiente', async ({
  page,
}) => {
  await recordTransitions(page);
  await openAs(page, 'ok');
  await expect(title(page, 'Resumen')).toBeVisible();
  await ready(page);
  const morphs = async () =>
    (await transitions(page)).filter(({ groups }) =>
      groups.includes('::view-transition-group(portada)'),
    );

  await goTo(page, 'Ventas');
  await expect(title(page, 'Ventas')).toBeVisible();
  await expect.poll(async () => (await morphs()).length).toBe(1);
  await goTo(page, 'Resumen');
  await expect.poll(async () => (await morphs()).length).toBe(2);

  const card = page.locator('.fichas').getByRole('link', { name: /Compras/ });
  await card.scrollIntoViewIfNeeded();
  const before = (await card.boundingBox())!;
  await card.click();
  await expect(title(page, 'Compras')).toBeVisible();
  await expect.poll(async () => (await morphs()).length).toBe(3);
  expect(before.width).toBeLessThan((await cover(page).boundingBox())!.width);
  for (const { end, overlap } of await morphs()) {
    expect(overlap).toBeLessThanOrEqual(0);
    expect(end).toBeGreaterThan(0);
    expect(end).toBeLessThanOrEqual(600);
  }
});

test('con movimiento reducido el cambio es inmediato', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await recordTransitions(page);
  await openAs(page, 'ok');
  await expect(title(page, 'Resumen')).toBeVisible();
  await ready(page);
  await goTo(page, 'Ventas');
  await expect(title(page, 'Ventas')).toBeVisible();
  await expect
    .poll(async () => (await transitions(page)).length)
    .toBeGreaterThan(0);
  for (const { end } of await transitions(page)) expect(end).toBe(0);
  expect(
    await page.evaluate(
      () =>
        document.getAnimations().filter((item) => item.playState === 'running')
          .length,
    ),
  ).toBe(0);
});

test('tras seis cambios seguidos solo queda la última página, arriba del todo', async ({
  page,
}) => {
  await openAs(page, 'ok');
  await expect(title(page, 'Resumen')).toBeVisible();
  // Antes de que la página esté lista, un enlace recarga entera la página, como en cualquier web.
  await ready(page);
  await page.evaluate(() => scrollTo(0, 400));
  // Más rápido que la animación: cada clic llega con la anterior a medias.
  // A veces Next resuelve un clic así recargando la página; el resultado debe ser el mismo.
  for (const path of [
    '/ventas',
    '/compras',
    '/salon',
    '/ventas',
    '/',
    '/compras',
  ]) {
    await page.locator(`.lateral a[href="${path}"]`).dispatchEvent('click');
    await page.waitForTimeout(80);
  }
  await expect(title(page, 'Compras')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(cover(page)).toHaveCSS('opacity', '1');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('Resumen da el detalle de cada día con el teclado y rellena los días que faltan', async ({
  page,
}) => {
  await openAs(page, 'huecos');
  const days = page
    .getByRole('group', { name: /Ingresos de cada día/ })
    .getByRole('button');
  await expect(days).toHaveCount(30);
  await days.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(days.nth(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(days.last()).toBeFocused();
  await expect(page.getByTestId('detalle')).toContainText('Lunes 30');
  await page.keyboard.press('Home');
  await expect(page.getByTestId('detalle')).toContainText('Domingo 1');
  await days.nth(9).focus();
  await expect(page.getByTestId('detalle')).toContainText(
    'Martes 10 de noviembre: sin ventas',
  );
});

test('Ventas reordena los mismos días por día de la semana', async ({
  page,
}) => {
  await openAs(page, 'ok', '/ventas');
  const days = page
    .getByRole('group', { name: /Ventas de cada día/ })
    .getByRole('button');
  await expect(days).toHaveCount(30);
  await days.first().evaluate((node) => {
    (node as HTMLElement).dataset.same = 'si';
  });
  const before = (await days.first().boundingBox())!;
  await page.getByRole('button', { name: 'Día de la semana' }).click();
  await expect(page.locator('.parrilla').getByText(/ticket \$/)).toHaveCount(7);
  await expect
    .poll(async () =>
      Math.abs((await days.first().boundingBox())!.y - before.y),
    )
    .toBeGreaterThan(50);
  await expect(days.first()).toHaveAttribute('data-same', 'si');
  for (const box of await days.evaluateAll((nodes) =>
    nodes.map((node) => (node as HTMLElement).offsetWidth),
  ))
    expect(box).toBeGreaterThanOrEqual(24);
  await expect(page.getByText(/No son ganancia/)).toBeVisible();
  await page.getByRole('button', { name: 'Cordón', exact: true }).click();
  await expect(page.locator('.parrilla .linea').first()).toContainText(
    'Sin ventas',
  );
  await expectUsable(page);
});

test('el local elegido cambia las cifras y se conserva al navegar y recargar', async ({
  page,
}) => {
  await openAs(page, 'ok', '/compras');
  const total = page.getByTestId('cifra');
  await expect(total).toBeVisible();
  const both = await total.textContent();
  await page.getByRole('button', { name: 'Cordón', exact: true }).click();
  await expect(total).not.toHaveText(both!);
  await goTo(page, 'Salón');
  await expect(title(page, 'Salón')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Cordón', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('cifra')).toHaveText('10 mesas');
  await page.reload();
  await expect(page.getByTestId('cifra')).toHaveText('10 mesas');
  await expect(page.getByText(/ocupad/i)).toHaveCount(0);
});

test('con un solo local no aparece el filtro', async ({ page }) => {
  await openAs(page, 'uno');
  await expect(title(page, 'Resumen')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Local' })).toHaveCount(0);
});

test('el logotipo y las franjas acompañan todos los paneles y la estrella gira', async ({
  page,
}) => {
  await openAs(page, 'ok');
  await ready(page);
  const angles = new Set<string>();
  for (const [, name] of PANELS) {
    await goTo(page, name);
    await expect(title(page, name)).toBeVisible();
    await expect(page.locator('.menu .logo')).toBeVisible();
    await expect(page.locator('.menu .marca')).toHaveText('StarboardSilver');
    await expect(page.locator('.franjas')).toBeVisible();
    angles.add(
      await page
        .locator('.menu .estrella')
        .evaluate((node) => (node as SVGElement).style.rotate),
    );
  }
  expect(angles.size).toBe(PANELS.length);
});

test('la pestaña y el teléfono tienen su icono, y el nombre viejo no aparece', async ({
  page,
}) => {
  await openAs(page, 'ok');
  await ready(page);
  for (const rel of ['icon', 'apple-touch-icon']) {
    const href = await page
      .locator(`link[rel="${rel}"]`)
      .first()
      .getAttribute('href');
    const icon = await page.request.get(href!);
    expect(icon.status()).toBe(200);
    expect(icon.headers()['content-type']).toContain('image/');
  }
  for (const [path] of PANELS) {
    await openAs(page, 'seis', path);
    await ready(page);
    await expect(page.locator('body')).not.toContainText(/apiwor[dk]/i);
  }
});
