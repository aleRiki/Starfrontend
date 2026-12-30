import { expect, test } from '@playwright/test';
import { expectUsable, openAs, ready } from './helpers';

test('una sesión rechazada muestra la entrada una sola vez y permite volver a entrar', async ({
  page,
}) => {
  let loads = 0;
  page.on('request', (request) => {
    if (request.isNavigationRequest()) loads += 1;
  });
  await openAs(page, '401', '/compras');
  await expect(page.getByRole('status')).toContainText(
    'Tu sesión ya no es válida',
  );
  await ready(page);
  // Si la página se recargara sin fin, nunca quedaría en reposo.
  await page.waitForLoadState('networkidle');
  expect(loads).toBe(1);
  await expectUsable(page);

  await page.getByLabel('Correo').fill('prueba@apiword.local');
  await page.getByLabel('Contraseña').fill('valor-de-prueba');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Compras' }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/compras');
});

for (const scenario of ['403', 'vacio']) {
  test(`sin locales asignados (${scenario}) se explica y no se trata como error`, async ({
    page,
  }) => {
    await openAs(page, scenario);
    await expect(
      page.getByRole('heading', { name: 'No hay locales disponibles' }),
    ).toBeVisible();
    await expect(
      page.getByText('No se pudieron cargar las métricas'),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Volver a cargar' }),
    ).toHaveCount(0);
    await expectUsable(page);
  });
}

for (const scenario of ['500', 'caida']) {
  test(`un fallo de la API (${scenario}) muestra el error y cómo reintentar`, async ({
    page,
  }) => {
    await openAs(page, scenario);
    await expect(
      page.getByRole('heading', { name: 'No se pudieron cargar las métricas' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Volver a cargar' }),
    ).toBeVisible();
    await expectUsable(page);
  });
}

test('volver a cargar recupera los paneles', async ({ page }, info) => {
  await openAs(
    page,
    `recupera-${info.project.name}-${info.repeatEachIndex}-${info.retry}`,
  );
  await ready(page);
  await page.getByRole('button', { name: 'Volver a cargar' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Resumen' }),
  ).toBeVisible();
});

test('mientras carga lo dice', async ({ page }) => {
  await openAs(page, 'lento');
  await expect(page.getByText('Cargando tus paneles…')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Resumen' }),
  ).toBeVisible();
});

test('si falla la salida, se puede intentar otra vez; si funciona, vuelve a la entrada', async ({
  page,
}) => {
  await openAs(page, 'ok');
  await ready(page);
  const menu = page.getByRole('button', { name: 'Paneles', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.route('**/api/logout', (route) => route.abort(), { times: 1 });
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(
    page.getByRole('button', { name: 'Cerrar sesión' }),
  ).toBeEnabled();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
});

test('sin sesión se pide entrar, y la sesión queda fuera del alcance de la página', async ({
  page,
}) => {
  await page.goto('/ventas');
  await ready(page);
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.getByLabel('Correo').fill('prueba@apiword.local');
  await page.getByLabel('Contraseña').fill('valor-de-prueba');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Ventas' }),
  ).toBeVisible();
  const [cookie] = await page.context().cookies();
  expect(cookie).toMatchObject({
    name: 'apiword_access_token',
    httpOnly: true,
    sameSite: 'Lax',
  });
});

test.describe('antes de que cargue el JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('enviar la entrada no deja la contraseña en la dirección', async ({
    page,
  }) => {
    await page.goto('/ventas');
    await page.getByLabel('Correo').fill('prueba@apiword.local');
    await page.getByLabel('Contraseña').fill('valor-de-prueba');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForLoadState();
    expect(new URL(page.url()).search).toBe('');
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  });
});

test('salir está a mano sin bajar por la página', async ({ page }) => {
  const exit = page.getByRole('button', { name: 'Cerrar sesión' });
  for (const [scenario, path] of [
    ['ok', '/'],
    ['ok', '/ventas'],
    ['500', '/'],
    ['vacio', '/'],
  ]) {
    await openAs(page, scenario, path);
    await ready(page);
    const menu = page.getByRole('button', { name: 'Paneles', exact: true });
    if (await menu.isVisible()) await menu.click();
    await expect(exit).toHaveCount(1);
    await expect(exit).toBeInViewport({ ratio: 1 });
    await expectUsable(page);
  }
  // En computadora sigue ahí aunque se baje por la página o la ventana sea baja.
  if (page.viewportSize()!.width < 1000) return;
  await page.setViewportSize({ width: 1366, height: 620 });
  await openAs(page, 'ok');
  await ready(page);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(exit).toBeInViewport({ ratio: 1 });
});

test('tras demasiados intentos dice que hay que esperar', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Correo').fill('bloqueada@apiword.local');
  await page.getByLabel('Contraseña').fill('valor-de-prueba');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(
    page.getByRole('alert').filter({ hasText: 'intentos' }),
  ).toHaveText('Demasiados intentos. Espera 15 minutos y vuelve a probar.');
});

test('otra web no puede abrir ni cerrar la sesión', async ({ request }) => {
  const headers = { 'sec-fetch-site': 'cross-site' };
  const data = { email: 'a@apiword.local', password: 'valor-de-prueba' };
  expect((await request.post('/api/login', { headers, data })).status()).toBe(
    403,
  );
  expect((await request.post('/api/logout', { headers })).status()).toBe(403);
  expect(
    (
      await request.post('/api/login', {
        headers: { 'content-type': 'text/plain' },
        data: JSON.stringify(data),
      })
    ).status(),
  ).toBe(415);
});

// Al cambiar la clave, la API responde 401 a las sesiones que ya estaban abiertas.
for (const action of ['abrir otra página', 'guardar un cambio'] as const) {
  test(`si la sesión se cierra, ${action} lleva a la entrada`, async ({
    page,
    request,
  }, info) => {
    const token = `admin-super-cierre-${info.testId}-${info.repeatEachIndex}`;
    await openAs(
      page,
      token,
      action === 'guardar un cambio' ? '/clientes' : '/',
    );
    await ready(page);
    let loads = 0;
    page.on('request', (sent) => {
      if (sent.isNavigationRequest()) loads += 1;
    });
    await request.get(`http://127.0.0.1:3199/__close/${token}`);

    if (action === 'abrir otra página') {
      const menu = page.getByRole('button', { name: 'Menú', exact: true });
      if (await menu.isVisible()) await menu.click();
      await page.getByRole('link', { name: 'Clientes' }).click();
    } else {
      await page
        .getByRole('button', { name: 'Borrar datos de Bar del Muelle' })
        .click();
      await page.getByLabel('Nombre del cliente').fill('Bar del Muelle');
      await page.getByRole('button', { name: 'Borrar para siempre' }).click();
    }

    await expect(page.getByRole('status')).toContainText(
      'Tu sesión ya no es válida. Vuelve a entrar.',
    );
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(loads).toBeLessThanOrEqual(1);
  });
}

test('si la sesión se cierra, guardar objetivos lleva a la entrada', async ({
  page,
  request,
}, info) => {
  const token = `ok-cierre-${info.testId}-${info.repeatEachIndex}`;
  await openAs(page, token);
  await ready(page);
  await page.getByRole('button', { name: 'Ver y cambiar objetivos' }).click();
  await page
    .getByRole('button', { name: /Cambiar los objetivos de Centro/ })
    .click();
  await request.get(`http://127.0.0.1:3199/__close/${token}`);
  await page.getByRole('button', { name: 'Guardar objetivos' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Tu sesión ya no es válida. Vuelve a entrar.',
  );
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
});
