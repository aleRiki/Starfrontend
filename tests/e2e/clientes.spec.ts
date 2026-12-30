import { expect, test, type Page } from '@playwright/test';
import { expectUsable, openAs, ready } from './helpers';

const own = (kind: string) =>
  `${kind}-${test.info().project.name}-${test.info().testId}-${test.info().repeatEachIndex}`;
const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ hasText: name });

test('el super admin borra los datos de un cliente escribiendo su nombre', async ({
  page,
}) => {
  await openAs(page, own('admin-super'));
  await ready(page);
  const menu = page.getByRole('button', { name: 'Menú', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole('navigation', { name: 'Administración' })
    .getByRole('link', { name: 'Clientes' })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Clientes' }),
  ).toBeVisible();
  await ready(page);
  await expectUsable(page);

  const open = page.getByRole('button', {
    name: 'Borrar datos de Bar del Muelle',
  });
  await open.click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText('no se pueden recuperar');
  await expectUsable(page);

  await sheet.getByLabel('Nombre del cliente').fill('Bar');
  await sheet.getByRole('button', { name: 'Borrar para siempre' }).click();
  await expect(sheet.getByRole('alert')).toContainText('Falta corregir');
  await expectUsable(page);

  await sheet.getByLabel('Nombre del cliente').fill('Bar del Muelle');
  await sheet.getByRole('button', { name: 'Borrar para siempre' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Se borraron los datos de Bar del Muelle',
  );
  await expect(row(page, 'Bar del Muelle')).toHaveCount(0);
  await expect(row(page, 'Grupo Rambla')).toBeVisible();
});

test('conservar los datos no borra nada', async ({ page }) => {
  await openAs(page, own('admin-super'), '/clientes');
  await ready(page);
  await page
    .getByRole('button', { name: 'Borrar datos de Bar del Muelle' })
    .click();
  await page.getByRole('button', { name: 'Conservar datos' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(row(page, 'Bar del Muelle')).toBeVisible();
});

test('si falla, lo dice y conserva lo escrito', async ({ page }) => {
  await openAs(page, own('admin-super-falla'), '/clientes');
  await ready(page);
  await page
    .getByRole('button', { name: 'Borrar datos de Bar del Muelle' })
    .click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Nombre del cliente').fill('Bar del Muelle');
  await sheet.getByRole('button', { name: 'Borrar para siempre' }).click();
  await expect(sheet.getByRole('alert')).toBeVisible();
  await expect(sheet.getByLabel('Nombre del cliente')).toHaveValue(
    'Bar del Muelle',
  );
});

test('un administrador no ve Clientes ni entra por la dirección', async ({
  page,
}) => {
  await openAs(page, own('admin'), '/clientes');
  await ready(page);
  await expect(
    page.getByRole('heading', { name: 'Esta página es del super admin' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Clientes' })).toHaveCount(0);
  await expectUsable(page);
});
