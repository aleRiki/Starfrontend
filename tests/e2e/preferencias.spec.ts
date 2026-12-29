import { expect, test } from '@playwright/test';
import { goTo, openAs, ready } from './helpers';

test('lo elegido en un panel sigue igual al volver a él', async ({ page }) => {
  await openAs(page, 'ok');
  await ready(page);
  await page.getByRole('button', { name: 'Pausar' }).click();
  await goTo(page, 'Ventas');
  await page.getByRole('button', { name: 'Día de la semana' }).click();
  await goTo(page, 'Resumen');
  await expect(page.getByRole('button', { name: 'Seguir' })).toBeVisible();
  await goTo(page, 'Ventas');
  await expect(
    page.getByRole('button', { name: 'Día de la semana' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('cada visita empieza con las opciones de siempre', async ({ browser }) => {
  // El almacén de Redux se crea por visita: si fuera único en el servidor, una vería lo de otra.
  const [first, second] = [await browser.newPage(), await browser.newPage()];
  await openAs(first, 'ok');
  await ready(first);
  await first.getByRole('button', { name: 'Pausar' }).click();
  await expect(first.getByRole('button', { name: 'Seguir' })).toBeVisible();
  await openAs(second, 'ok');
  await expect(second.getByRole('button', { name: 'Pausar' })).toBeVisible();
  await first.close();
  await second.close();
});
