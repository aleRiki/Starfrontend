import { expect, test } from '@playwright/test';
import { openAs, ready } from './helpers';

test('la tarjeta Caja no suma un local con saldo y sin costos', async ({
  page,
}) => {
  await openAs(page, 'solo-saldo');
  await ready(page);
  const card = page.getByRole('link', { name: /Caja y gastos.*disponibles/ });
  // Solo Centro: 90.000. Con el saldo de Cordón serían 115.000.
  await expect(card).toContainText(/\$\s90\.000/);
  await expect(card).toContainText('se debe el 56 %');
  await openAs(page, 'solo-saldo', '/caja');
  await expect(page.getByTestId('cifra')).toContainText(/90\.000/);
});
