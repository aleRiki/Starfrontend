import { expect, test, type Page } from '@playwright/test';
import { expectUsable, openAs, ready } from './helpers';

const notice = (page: Page) =>
  page.getByRole('note', { name: 'Datos que faltan' });

test('con todo cargado no hay avisos de datos que faltan', async ({ page }) => {
  await openAs(page, 'ok');
  await ready(page);
  await expect(notice(page)).toHaveCount(0);
});

test('lo que falta se dice y no se cuenta como cero', async ({ page }) => {
  await openAs(page, 'incompleto');
  await ready(page);
  await expect(notice(page)).toContainText('Bar Nuevo no tiene ventas');
  await expect(notice(page)).toContainText('Faltan los costos de Cordón');
  await expect(notice(page)).toContainText('Hay importes en USD');
  await expectUsable(page);

  for (const path of ['/compras', '/ganancia', '/caja']) {
    await openAs(page, 'incompleto', path);
    await ready(page);
    await expect(notice(page)).toContainText('Cordón');
    // Las tablas por local no lo muestran con un 0.
    await expect(page.getByRole('rowheader', { name: 'Cordón' })).toHaveCount(
      0,
    );
    await expectUsable(page);
  }
});

test('el panel de un local sin costos lo explica y deja elegir otro', async ({
  page,
}) => {
  await openAs(page, 'incompleto', '/ganancia?local=cordon');
  await ready(page);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sin datos todavía' }),
  ).toBeVisible();
  await expect(page.getByTestId('cifra')).toHaveCount(0);
  await expectUsable(page);
  await page.getByRole('link', { name: 'Ver todos los locales' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Ganancia' }),
  ).toBeVisible();
});

test('sin ninguna venta cargada no culpa a los permisos', async ({ page }) => {
  await openAs(page, 'sin-ventas');
  await expect(
    page.getByRole('heading', { name: 'Todavía no hay ventas cargadas' }),
  ).toBeVisible();
  await expect(page.getByText('Bar Nuevo')).toBeVisible();
  await expectUsable(page);
});

test('el aviso concuerda con uno o con varios locales', async ({ page }) => {
  await openAs(page, 'incompleto');
  await expect(notice(page)).toContainText(
    'Faltan los costos de Cordón: ese local queda fuera de las cifras que los necesitan.',
  );
  await openAs(page, 'incompleto-dos');
  await expect(notice(page)).toContainText(
    'Faltan los costos de Centro y Cordón: esos locales quedan fuera de las cifras que los necesitan.',
  );
});

test('en los objetivos, sin costos dice «Sin datos» y no 0', async ({
  page,
}) => {
  await openAs(page, 'incompleto');
  await ready(page);
  await page.getByRole('button', { name: /objetivos/ }).click();
  const row = page
    .getByRole('dialog')
    .getByRole('row')
    .filter({ hasText: 'Cordón' });
  // Compras y personal.
  await expect(row.getByRole('cell', { name: 'Sin datos' })).toHaveCount(2);
});
