import { expect, test, type Page } from '@playwright/test';
import { goTo, openAs, PANELS, ready } from './helpers';

/** axe no mide texto sobre degradados: aquí se comparan los píxeles que quedan detrás de cada letra. */
async function unreadableTexts(page: Page, fullPage = true) {
  await page.evaluate(() =>
    Promise.allSettled(
      document.getAnimations().map((animation) => animation.finished),
    ),
  );
  const texts = await page.evaluate((whole) => {
    const walker = document.createTreeWalker(
      document.querySelector('dialog[open]') ?? document.body,
      NodeFilter.SHOW_TEXT,
    );
    const found: Array<{
      text: string;
      color: string;
      large: boolean;
      x: number;
      y: number;
      w: number;
      h: number;
    }> = [];
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement!;
      if (
        !walker.currentNode.textContent?.trim() ||
        !parent.checkVisibility() ||
        parent.closest('script,style,.saltar,.solo')
      )
        continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const style = getComputedStyle(parent);
      const size = parseFloat(style.fontSize);
      for (const box of range.getClientRects()) {
        if (box.width > 1)
          found.push({
            text: walker.currentNode.textContent.trim().slice(0, 30),
            color: style.color,
            large:
              size >= 24 || (size >= 18.7 && Number(style.fontWeight) >= 700),
            x: box.x,
            y: box.y + (whole ? scrollY : 0),
            w: box.width,
            h: box.height,
          });
      }
    }
    return found;
  }, fullPage);
  expect(texts.length).toBeGreaterThan(4);
  const hide = await page.addStyleTag({
    content: '*{color:transparent!important;text-shadow:none!important}',
  });
  const image = (await page.screenshot({ fullPage })).toString('base64');
  await hide.evaluate((node) => (node as Element).remove());
  return page.evaluate(
    async ({ source, items }) => {
      const bitmap = await createImageBitmap(
        await (await fetch(`data:image/png;base64,${source}`)).blob(),
      );
      const canvas = new OffscreenCanvas(
        bitmap.width,
        bitmap.height,
      ).getContext('2d', { willReadFrequently: true })!;
      canvas.drawImage(bitmap, 0, 0);
      const light = (rgb: ArrayLike<number>) =>
        [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
          const value = rgb[index] / 255;
          return (
            sum +
            weight *
              (value <= 0.03928
                ? value / 12.92
                : ((value + 0.055) / 1.055) ** 2.4)
          );
        }, 0);
      return items.flatMap(({ text, color, large, x, y, w, h }) => {
        const ink = light(color.match(/[\d.]+/g)!.map(Number));
        const { data } = canvas.getImageData(
          x,
          y,
          Math.max(1, w),
          Math.max(1, h),
        );
        let worst = 21;
        for (let index = 0; index < data.length; index += 12) {
          const back = light([data[index], data[index + 1], data[index + 2]]);
          worst = Math.min(
            worst,
            (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05),
          );
        }
        return worst < (large ? 3 : 4.5)
          ? [`${text}: ${worst.toFixed(2)}`]
          : [];
      });
    },
    { source: image, items: texts },
  );
}

/** Mayor salto de color entre dos píxeles vecinos a lo largo de una línea. */
async function sharpestStep(
  page: Page,
  line: { x: number; y: number; width: number; height: number },
) {
  const image = (
    await page.screenshot({ clip: line, fullPage: true })
  ).toString('base64');
  return page.evaluate(async (source) => {
    const bitmap = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${source}`)).blob(),
    );
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
      '2d',
    )!;
    canvas.drawImage(bitmap, 0, 0);
    const { data } = canvas.getImageData(0, 0, bitmap.width, bitmap.height);
    let worst = 0;
    for (let index = 4; index < data.length; index += 4)
      for (let channel = 0; channel < 3; channel += 1)
        worst = Math.max(
          worst,
          Math.abs(data[index + channel] - data[index + channel - 4]),
        );
    return worst;
  }, image);
}

for (const [path, name] of PANELS) {
  test(`en ${name} los colores tienen límites nítidos y todo se lee`, async ({
    page,
  }) => {
    await openAs(page, 'ok', path);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    expect(await unreadableTexts(page)).toEqual([]);
    const width = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    // La portada termina en un borde nítido, no en un degradado.
    const cover = await page.locator('.portada').evaluate((node) => {
      const rect = node.getBoundingClientRect();
      return { left: rect.x, bottom: rect.bottom + scrollY };
    });
    expect(
      await sharpestStep(page, {
        x: width - 2,
        y: Math.round(cover.bottom) - 4,
        width: 1,
        height: 8,
      }),
    ).toBeGreaterThanOrEqual(50);
    // El menú lateral también.
    if (width >= 1000)
      expect(
        await sharpestStep(page, {
          x: Math.round(cover.left) - 4,
          y: 420,
          width: 8,
          height: 1,
        }),
      ).toBeGreaterThanOrEqual(50);
    // Portada, tarjetas y barras son de un solo color; nada se desvanece.
    const blurred = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.portada, .ficha, .mes i, .cajones i, .cajones button, .riel i, .sala, .parrilla, .fichas, .franjas',
        ),
      ]
        .filter((node) => {
          const style = getComputedStyle(node);
          const plain = !node.matches('.parrilla, .franjas');
          return (
            style.maskImage !== 'none' ||
            (plain && style.backgroundImage !== 'none')
          );
        })
        .map((node) => node.className || node.parentElement?.className),
    );
    expect(blurred).toEqual([]);
  });
}

/** Píxeles del contorno de foco que contrastan al menos 3:1 con lo que había detrás. */
async function focusPixels(page: Page) {
  const clip = await page.evaluate(() => {
    const box = document.activeElement!.getBoundingClientRect();
    const x = Math.max(0, box.x - 6);
    const y = Math.max(0, box.y - 6);
    return {
      x,
      y,
      width: Math.min(innerWidth - x, box.width + 12),
      height: Math.min(innerHeight - y, box.height + 12),
    };
  });
  const shot = async () =>
    (await page.screenshot({ clip, animations: 'disabled' })).toString(
      'base64',
    );
  const withFocus = await shot();
  const hide = await page.addStyleTag({
    content: '*{outline-color:transparent!important}',
  });
  const without = await shot();
  await hide.evaluate((node) => (node as Element).remove());
  return page.evaluate(
    async (sources) => {
      const [one, two] = await Promise.all(
        sources.map(async (source) => {
          const bitmap = await createImageBitmap(
            await (await fetch(`data:image/png;base64,${source}`)).blob(),
          );
          const canvas = new OffscreenCanvas(
            bitmap.width,
            bitmap.height,
          ).getContext('2d')!;
          canvas.drawImage(bitmap, 0, 0);
          return canvas.getImageData(0, 0, bitmap.width, bitmap.height).data;
        }),
      );
      const light = (data: Uint8ClampedArray, index: number) =>
        [0.2126, 0.7152, 0.0722].reduce((sum, weight, channel) => {
          const value = data[index + channel] / 255;
          return (
            sum +
            weight *
              (value <= 0.03928
                ? value / 12.92
                : ((value + 0.055) / 1.055) ** 2.4)
          );
        }, 0);
      let seen = 0;
      for (let index = 0; index < one.length; index += 4) {
        const a = light(one, index);
        const b = light(two, index);
        if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 3) seen += 1;
      }
      return seen;
    },
    [withFocus, without],
  );
}

test('el foco del teclado se ve en filtros, tarjetas, gráficos, menú y error', async ({
  page,
}) => {
  await openAs(page, 'ok');
  await ready(page);
  // Una pulsación de teclado hace que el navegador muestre el foco.
  await page.keyboard.press('Tab');
  const check = async (selector: string) => {
    await page.locator(selector).first().focus();
    expect(await focusPixels(page), selector).toBeGreaterThan(150);
  };
  await check('.grupo button[aria-pressed="true"]');
  await check('.grupo button[aria-pressed="false"]');
  await check('.fichas li:nth-child(1) a');
  await check('.fichas li:nth-child(2) a');
  await check('.fichas li:nth-child(3) a');
  await check('.fichas li:nth-child(4) a');
  await check('.fichas li:nth-child(5) a');
  await check('.vista button[aria-pressed="true"]');
  await check('.vista button[aria-pressed="false"]');
  await check('.mes button');
  const menu = page.getByRole('button', { name: 'Paneles', exact: true });
  if (await menu.isVisible()) {
    await page.evaluate(() => scrollTo(0, 0));
    await menu.focus();
    await page.keyboard.press('Enter');
    await check('dialog .cab button');
    for (let item = 1; item <= PANELS.length; item += 1)
      await check(`dialog li:nth-child(${item}) a`);
    await page.keyboard.press('Escape');
  }
  await goTo(page, 'Salón');
  await expect(page.locator('.sala')).toBeVisible();
  await page.keyboard.press('Tab');
  await check('.grupo button[aria-pressed="true"]');
  await openAs(page, '500');
  await ready(page);
  await page.keyboard.press('Tab');
  await check('.accion');
});

test('en Ventas por semana y en el menú del móvil también se lee todo', async ({
  page,
}) => {
  await openAs(page, 'ok', '/ventas');
  await ready(page);
  await page.getByRole('button', { name: 'Día de la semana' }).click();
  await expect(page.locator('.parrilla .linea')).toHaveCount(7);
  // Arriba del todo: si no, la cabecera fija sale en la foto encima de los textos.
  await page.evaluate(() => scrollTo(0, 0));
  expect(await unreadableTexts(page)).toEqual([]);
  const menu = page.getByRole('button', { name: 'Paneles', exact: true });
  if (!(await menu.isVisible())) return;
  await menu.click();
  expect(await unreadableTexts(page, false)).toEqual([]);
});
