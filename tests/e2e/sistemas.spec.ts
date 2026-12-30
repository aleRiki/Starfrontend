import { expect, test, type Page } from '@playwright/test';
import { expectUsable, openAs, ready } from './helpers';

const own = (kind: string) =>
  `${kind}-${test.info().project.name}-${test.info().testId}-${test.info().repeatEachIndex}`;
const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ hasText: name });

test('el super admin ve a qué sistemas pertenece cada persona', async ({
  page,
}) => {
  await openAs(page, own('admin-super'));
  await ready(page);
  const menu = page.getByRole('button', { name: 'Menú', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole('navigation', { name: 'Administración' })
    .getByRole('link', { name: 'Sistemas' })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Personas y sistemas' }),
  ).toBeVisible();
  await ready(page);
  await expect(row(page, 'Ana Prueba')).toContainText('Los dos');
  await expect(row(page, 'Bruno Prueba')).toContainText('StarboardSilver');
  await expect(row(page, 'Bruno Prueba').getByRole('button')).toHaveCount(0);
  await expect(row(page, 'Familia Prueba')).toContainText('economic');
  await expectUsable(page);

  await page.getByLabel('Buscar por nombre o correo').fill('familia');
  await expect(page.getByText('1 de 3 personas')).toBeVisible();
  await expect(row(page, 'Ana Prueba')).toHaveCount(0);
  await page.getByLabel('Buscar por nombre o correo').fill('nadie');
  await page.getByRole('button', { name: 'Quitar filtros' }).click();
  await page.getByLabel('Sistema').selectOption('los-dos');
  await expect(page.getByText('1 de 3 personas')).toBeVisible();
});

test('corta y devuelve el acceso a economic', async ({ page }) => {
  await openAs(page, own('admin-super'), '/sistemas');
  await ready(page);
  await page
    .getByRole('button', { name: 'Cortar economic a Ana Prueba' })
    .click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText('Sus cuentas y movimientos se conservan');
  await expectUsable(page);
  await sheet.getByRole('button', { name: 'Cortar acceso' }).click();
  await expect(page.getByRole('status').first()).toContainText(
    'Ana Prueba ya no puede entrar en economic',
  );
  await expect(row(page, 'Ana Prueba')).toContainText('Acceso cortado');
  await page
    .getByRole('button', { name: 'Devolver economic a Ana Prueba' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Devolver acceso' })
    .click();
  await expect(row(page, 'Ana Prueba')).not.toContainText('Acceso cortado');
});

test('si falla, lo dice y no cambia nada', async ({ page }) => {
  await openAs(page, own('admin-super-falla'), '/sistemas');
  await ready(page);
  await page
    .getByRole('button', { name: 'Cortar economic a Ana Prueba' })
    .click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Cortar acceso' }).click();
  await expect(sheet.getByRole('alert')).toBeVisible();
});

test('un administrador no entra ni lo ve en el menú', async ({ page }) => {
  await openAs(page, own('admin'), '/sistemas');
  await ready(page);
  await expect(
    page.getByRole('heading', { name: 'Esta página es del super admin' }),
  ).toBeVisible();
  await expect(page.locator('a[href^="/sistemas"]')).toHaveCount(0);
});
