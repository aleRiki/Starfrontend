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

const clientsLink = (page: Page) =>
  page.getByRole('navigation', { name: 'Administración' }).getByRole('link', {
    name: 'Clientes',
  });
const openMenu = async (page: Page) => {
  const menu = page.getByRole('button', { name: 'Menú', exact: true });
  if (await menu.isVisible()) await menu.click();
};

test('un nombre guardado con espacios también se puede borrar', async ({
  page,
}) => {
  await openAs(page, own('admin-super-espacios'), '/clientes');
  await ready(page);
  await page
    .getByRole('button', { name: 'Borrar datos de Bar Con Espacios' })
    .click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Nombre del cliente').fill('Bar Con Espacios');
  await sheet.getByRole('button', { name: 'Borrar para siempre' }).click();
  await expect(page.getByRole('status')).toContainText('Se borraron los datos');
  await expect(row(page, 'Bar Con Espacios')).toHaveCount(0);
});

test('el aviso de borrado dice qué se borra y qué se conserva', async ({
  page,
}) => {
  await openAs(page, own('admin-super'), '/clientes');
  await ready(page);
  await page
    .getByRole('button', { name: 'Borrar datos de Bar del Muelle' })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    'Se borran para siempre sus ventas, costos y saldos guardados: no se pueden recuperar. Las cuentas y los locales se conservan.',
  );
});

test('sin clientes no promete que aparecerán con las ventas', async ({
  page,
}) => {
  await openAs(page, own('admin-super-sin-clientes'), '/clientes');
  await ready(page);
  await expect(
    page.getByRole('heading', { name: 'No hay clientes en el almacén' }),
  ).toBeVisible();
  await expect(
    page.getByText('Aquí aparecen los clientes dados de alta en el almacén.'),
  ).toBeVisible();
  await expect(page.getByText('primera carga')).toHaveCount(0);
  await expectUsable(page);
});

test('en la vista de otro rol no se ofrece Clientes', async ({ page }) => {
  await openAs(page, own('admin-super'), '/?vista=ventas');
  await ready(page);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Resumen' }),
  ).toBeVisible();
  await expect(page.locator('a[href^="/locales"]')).toHaveCount(0);
  await expect(page.locator('a[href^="/clientes"]')).toHaveCount(0);
});

test('sin paneles, el super admin ve Clientes', async ({ page }) => {
  await openAs(page, own('admin-super-sin-paneles'));
  await ready(page);
  await openMenu(page);
  await clientsLink(page).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Clientes' }),
  ).toBeVisible();
});

for (const status of ['503', '404']) {
  test(`si los paneles fallan (${status}), se llega a la administración`, async ({
    page,
  }) => {
    await openAs(page, own(`admin-super-${status}`));
    await ready(page);
    await expect(
      page.getByRole('heading', { name: 'No se pudieron cargar las métricas' }),
    ).toBeVisible();
    await expectUsable(page);
    await openMenu(page);
    await clientsLink(page).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Clientes' }),
    ).toBeVisible();
    await expect(row(page, 'Bar del Muelle')).toBeVisible();
    await openMenu(page);
    await page
      .getByRole('navigation', { name: 'Administración' })
      .getByRole('link', { name: 'Locales' })
      .click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Locales' }),
    ).toBeVisible();
  });
}
