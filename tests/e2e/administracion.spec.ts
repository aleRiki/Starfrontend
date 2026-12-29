import { expect, test, type Page } from '@playwright/test';
import { expectUsable, openAs, ORIGIN, ready } from './helpers';

/** Cada prueba tiene su propia organización de mentira. */
const own = (kind = 'admin') =>
  `${kind}-${test.info().project.name}-${test.info().testId}-${test.info().repeatEachIndex}`;

async function openPage(page: Page, path: string, kind?: string) {
  await openAs(page, own(kind), path);
  await ready(page);
}

/** Entra por el menú, como lo haría una persona. */
async function goToAdmin(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menú', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole('navigation', { name: 'Administración' })
    .getByRole('link', { name })
    .click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}
const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ hasText: name });

test('quien administra llega a Locales y Personas desde el menú', async ({
  page,
}) => {
  await openPage(page, '/');
  const menu = page.getByRole('button', { name: 'Menú', exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await expectUsable(page);
    for (const name of ['Locales', 'Personas'])
      await expect(
        page.getByRole('dialog').getByRole('link', { name }),
      ).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
  }
  await goToAdmin(page, 'Locales');
  await expectUsable(page);
  await goToAdmin(page, 'Personas');
  await expectUsable(page);
});

test('los demás no ven la administración ni entran por la dirección', async ({
  page,
}) => {
  await openAs(page, 'ventas');
  await ready(page);
  await expect(page.getByText('Administración')).toHaveCount(0);
  for (const path of ['/locales', '/personas']) {
    await page.goto(path);
    await expect(
      page.getByRole('heading', {
        name: 'Esta página es para administradores',
      }),
    ).toBeVisible();
    await expectUsable(page);
  }
});

test('crea, edita, cierra y reabre un local', async ({ page }) => {
  await openPage(page, '/locales');
  await page
    .getByRole('button', { name: 'Crear local en Noche del Puerto S.R.L.' })
    .click();
  const sheet = page.getByRole('dialog');

  await sheet.getByRole('button', { name: 'Crear local' }).click();
  await expect(sheet.getByRole('alert')).toContainText(
    'Faltan 2 datos por corregir',
  );
  await expectUsable(page);
  await sheet.getByRole('link', { name: 'Escribe el nombre' }).click();
  await expect(sheet.getByLabel('Nombre del local')).toBeFocused();

  await page.keyboard.type('Pizzería del Faro');
  await sheet.getByLabel('Tipo de local').selectOption('Pizzería');
  await sheet.getByRole('button', { name: 'Crear local' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(
    page.getByText('Se creó el local Pizzería del Faro.'),
  ).toBeVisible();
  await expect(row(page, 'Pizzería del Faro')).toContainText(
    'Sin ventas todavía',
  );

  await page.getByRole('button', { name: 'Editar Pizzería del Faro' }).click();
  await sheet.getByLabel('Nombre del local').fill('Pizzería del Este');
  await sheet.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(row(page, 'Pizzería del Este')).toBeVisible();

  await page.getByRole('button', { name: 'Editar Pizzería del Este' }).click();
  await sheet.getByRole('button', { name: 'Cerrar este local' }).click();
  await expect(sheet).toContainText('¿Cerrar Pizzería del Este?');
  await sheet.getByRole('button', { name: 'Cerrar local' }).click();
  await expect(row(page, 'Pizzería del Este')).toContainText('Cerrado');

  await page.getByRole('button', { name: 'Reabrir Pizzería del Este' }).click();
  await expect(row(page, 'Pizzería del Este')).not.toContainText('Cerrado');
});

test('invita a una persona y muestra un enlace que funciona', async ({
  page,
}) => {
  await openPage(page, '/personas');
  await page.getByRole('button', { name: 'Invitar persona' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Correo').fill('nueva@ejemplo.uy');
  await sheet.getByRole('radio', { name: /Encargado de local/ }).check();
  await sheet.getByRole('button', { name: 'Crear invitación' }).click();
  await expect(sheet.getByRole('alert')).toContainText(
    'Elige al menos un local',
  );
  // Un local cerrado no se puede elegir.
  await expect(sheet.getByLabel('Bar de la Ciudad Vieja')).toHaveCount(0);
  await expectUsable(page);
  await sheet.getByLabel('Café de la Rambla').check();
  await sheet.getByRole('button', { name: 'Crear invitación' }).click();

  const link = await sheet.getByLabel('Enlace de la invitación').inputValue();
  expect(link).toMatch(new RegExp(`^${ORIGIN}/invitacion#codigo-\\d+$`));
  await expectUsable(page);
  await sheet.getByRole('button', { name: 'Listo' }).click();
  await expect(row(page, 'nueva@ejemplo.uy')).toContainText(
    'Invitación pendiente',
  );

  await page.goto(link);
  await expect(
    page.getByRole('heading', { name: 'Te invitaron a Grupo Rambla' }),
  ).toBeVisible();
});

test('solo quien administra ve todos los locales; a los demás se les eligen', async ({
  page,
}) => {
  await openPage(page, '/personas');
  await expect(row(page, 'Ana Prueba')).toContainText('Todos los locales');
  await page.getByRole('button', { name: 'Invitar persona' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Correo').fill('nueva@ejemplo.uy');
  for (const name of [/Dirección/, /Ventas/, /Finanzas/]) {
    await sheet.getByRole('radio', { name }).check();
    await sheet.getByRole('button', { name: 'Crear invitación' }).click();
    await expect(sheet.getByRole('alert')).toContainText(
      'Elige al menos un local',
    );
  }
  await sheet.getByRole('radio', { name: /Administrador/ }).check();
  await expect(sheet.getByLabel('Parrilla del Puerto')).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Crear invitación' }).click();
  await expect(sheet.getByLabel('Enlace de la invitación')).toBeVisible();
});

test('renueva y cancela una invitación', async ({ page }) => {
  await openPage(page, '/personas');
  await page.getByRole('button', { name: 'Invitar persona' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Correo').fill('nueva@ejemplo.uy');
  await sheet.getByRole('radio', { name: /Dirección/ }).check();
  await sheet.getByLabel('Parrilla del Puerto').check();
  await sheet.getByRole('button', { name: 'Crear invitación' }).click();
  const link = sheet.getByLabel('Enlace de la invitación');
  const first = await link.inputValue();
  await sheet.getByRole('button', { name: 'Listo' }).click();

  await page
    .getByRole('button', { name: 'Ver invitación de nueva@ejemplo.uy' })
    .click();
  await sheet.getByRole('button', { name: 'Crear enlace nuevo' }).click();
  await expect(link).not.toHaveValue(first);
  await sheet.getByRole('button', { name: 'Listo' }).click();

  await page
    .getByRole('button', { name: 'Ver invitación de nueva@ejemplo.uy' })
    .click();
  await sheet.getByRole('button', { name: 'Cancelar invitación' }).click();
  await expect(sheet).toContainText('¿Cancelar la invitación');
  await sheet.getByRole('button', { name: 'Cancelar invitación' }).click();
  await expect(row(page, 'nueva@ejemplo.uy')).toHaveCount(0);
});

test('cambia y quita el acceso de otra persona, no el propio', async ({
  page,
}) => {
  await openPage(page, '/personas');
  await expect(row(page, 'Ana Prueba').getByRole('button')).toHaveCount(0);

  await page
    .getByRole('button', { name: 'Cambiar acceso de Bruno Prueba' })
    .click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByLabel('Café de la Rambla')).toBeChecked();
  await sheet.getByLabel('Parrilla del Puerto').check();
  await sheet.getByRole('button', { name: 'Guardar acceso' }).click();
  await expect(row(page, 'Bruno Prueba')).toContainText('Parrilla del Puerto');

  await page
    .getByRole('button', { name: 'Cambiar acceso de Bruno Prueba' })
    .click();
  await sheet.getByRole('button', { name: 'Quitar acceso' }).click();
  await expect(sheet).toContainText('¿Quitar el acceso a Bruno Prueba?');
  await sheet.getByRole('button', { name: 'Quitar acceso' }).click();
  await expect(row(page, 'Bruno Prueba')).toHaveCount(0);
  await expect(
    page.getByText('Bruno Prueba ya no tiene acceso.'),
  ).toBeVisible();
});

test('busca por nombre, filtra por rol y permite quitar los filtros', async ({
  page,
}) => {
  await openPage(page, '/personas');
  await page.getByLabel('Buscar por nombre o correo').fill('carla');
  await expect(page.getByText('1 de 3 personas')).toBeVisible();
  await page
    .getByLabel('Rol', { exact: true })
    .selectOption({ label: 'Ventas' });
  await expect(page.getByText('Nadie coincide con la búsqueda')).toBeVisible();
  await page.getByRole('button', { name: 'Quitar filtros' }).click();
  await expect(page.getByText('3 de 3 personas')).toBeVisible();
});

test('si el servidor falla, lo escrito sigue ahí; al salir, pregunta', async ({
  page,
}) => {
  await openPage(page, '/locales', 'admin-falla');
  await page.getByRole('button', { name: 'Crear empresa' }).click();
  const sheet = page.getByRole('dialog');
  const name = sheet.getByLabel('Nombre de la empresa');
  await name.fill('Empresa nueva');
  await sheet.getByRole('button', { name: 'Crear empresa' }).click();
  await expect(sheet.getByRole('alert')).toContainText('No se pudo guardar');
  await expect(name).toHaveValue('Empresa nueva');

  page.once('dialog', (question) => question.dismiss());
  await sheet.getByRole('button', { name: 'Cerrar' }).click();
  await expect(name).toHaveValue('Empresa nueva');
  page.once('dialog', (question) => question.accept());
  await sheet.getByRole('button', { name: 'Cerrar' }).click();
  await expect(sheet).toHaveCount(0);
});

test('el motivo del servidor se muestra tal cual', async ({ page }) => {
  await openPage(page, '/personas');
  await page.getByRole('button', { name: 'Invitar persona' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Correo').fill('persona2@ejemplo.uy');
  await sheet.getByRole('radio', { name: /Dirección/ }).check();
  await sheet.getByLabel('Parrilla del Puerto').check();
  await sheet.getByRole('button', { name: 'Crear invitación' }).click();
  await expect(sheet.getByRole('alert')).toContainText(
    'Esa persona ya está en la lista',
  );
});

test('una organización nueva empieza por los tres pasos', async ({ page }) => {
  await openPage(page, '/', 'admin-vacio');
  await goToAdmin(page, 'Personas');
  await openPage(page, '/locales', 'admin-vacio');
  await expect(
    page.getByRole('heading', { name: 'Prepara tu negocio' }),
  ).toBeVisible();
  await expectUsable(page);
  const sheet = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Crear empresa' }).click();
  await sheet.getByLabel('Nombre de la empresa').fill('Mi empresa');
  await sheet.getByRole('button', { name: 'Crear empresa' }).click();
  await expect(page.getByText('Listo: Mi empresa')).toBeVisible();
  await page.getByRole('button', { name: 'Crear local' }).click();
  await sheet.getByLabel('Nombre del local').fill('Mi local');
  await sheet.getByLabel('Tipo de local').selectOption('Bar');
  await sheet.getByRole('button', { name: 'Crear local' }).click();
  await expect(row(page, 'Mi local')).toBeVisible();
});

test('con todos los locales cerrados, se puede ir a reabrirlos', async ({
  page,
}) => {
  await openPage(page, '/', 'admin-cerrado');
  await expect(page.getByText('No hay ningún local abierto')).toBeVisible();
  await goToAdmin(page, 'Locales');
  await expectUsable(page);
});

test('un fallo al cargar la administración se explica', async ({ page }) => {
  await openAs(page, own('admin-falla-lectura'), '/locales');
  await expect(
    page.getByRole('heading', { name: 'No se pudo cargar la administración' }),
  ).toBeVisible();
  await expectUsable(page);
});

test('la persona invitada crea su cuenta y queda dentro', async ({ page }) => {
  await page.goto('/invitacion#fijo-nueva');
  await expect(
    page.getByRole('heading', { name: 'Te invitaron a Grupo Rambla' }),
  ).toBeVisible();
  await expect(page.getByText('Encargado de local')).toBeVisible();
  await expectUsable(page);

  const submit = page.getByRole('button', { name: 'Crear cuenta y entrar' });
  // axe no ve un botón blanco sobre blanco si el paisaje pasa por detrás.
  await expect(submit).toHaveCSS('background-color', 'rgb(34, 88, 107)');
  await page.getByLabel('Crea tu contraseña').fill('corta');
  await submit.click();
  await expect(page.getByRole('alert').first()).toContainText(
    'Faltan 3 datos por corregir',
  );
  await expectUsable(page);

  await page.getByLabel('Nombre', { exact: true }).fill('Dani');
  await page.getByLabel('Apellido').fill('Prueba');
  await page.getByLabel('Crea tu contraseña').fill('valor-de-prueba-largo');
  await submit.click();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Resumen' }),
  ).toBeVisible();
});

test('quien ya tiene cuenta usa su contraseña', async ({ page }) => {
  await page.goto('/invitacion#fijo-cuenta');
  const password = page.getByLabel('Tu contraseña');
  const submit = page.getByRole('button', { name: 'Aceptar y entrar' });
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveCount(0);
  for (const [value, message] of [
    ['clave-equivocada', 'Esa no es la contraseña'],
    ['clave-bloqueada', 'Demasiados intentos'],
  ]) {
    await password.fill(value);
    await submit.click();
    await expect(page.getByRole('alert').first()).toContainText(message);
  }
});

test('un enlace vencido o incompleto dice qué hacer', async ({ page }) => {
  await page.goto('/invitacion#inventado');
  await expect(page.getByText('Este enlace venció o ya se usó')).toBeVisible();
  await expectUsable(page);
  await page.goto('/invitacion');
  await page.reload();
  await expect(page.getByText('Al enlace le falta una parte')).toBeVisible();
});

test('la dirección de la administración no acepta otros sitios ni otras rutas', async ({
  request,
}) => {
  const headers = {
    cookie: `apiword_access_token=${own()}`,
    'content-type': 'application/json',
  };
  const other = await request.post('/api/administration/invitations', {
    headers: { ...headers, 'sec-fetch-site': 'cross-site' },
    data: {},
  });
  expect(other.status()).toBe(403);
  for (const path of ['users', 'venues/1/../../users', 'people/abc']) {
    const response = await request.post(`/api/administration/${path}`, {
      headers: { ...headers, origin: ORIGIN },
      data: {},
    });
    expect(response.status()).toBe(404);
  }
  const anonymous = await request.post('/api/administration/invitations', {
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    data: {},
  });
  expect(anonymous.status()).toBe(401);
});
