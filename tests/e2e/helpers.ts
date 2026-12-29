import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const ORIGIN = 'http://127.0.0.1:3105';
export const PANELS = [
  ['/', 'Resumen'],
  ['/ventas', 'Ventas'],
  ['/compras', 'Compras'],
  ['/salon', 'Salón'],
  ['/ganancia', 'Ganancia'],
  ['/caja', 'Caja y gastos'],
] as const;

export async function openAs(page: Page, scenario: string, path = '/') {
  await page
    .context()
    .addCookies([
      { name: 'apiword_access_token', value: scenario, url: ORIGIN },
    ]);
  return page.goto(path, { waitUntil: 'commit' });
}

/** Espera a que React controle los botones: antes, un clic se pierde o recarga la página. */
export async function ready(page: Page) {
  // Los enlaces precargan su página; sin eso, Next recarga entera al pulsarlos.
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => {
    const controls = [...document.querySelectorAll('button, a[href^="/"]')];
    return (
      controls.length > 0 &&
      controls.every((node) =>
        Object.keys(node).some((key) => key.startsWith('__reactProps')),
      )
    );
  });
}

/** Cambia de panel como lo haría una persona: por la barra lateral o por el menú «Paneles». */
export async function goTo(page: Page, panel: string) {
  const menu = page.getByRole('button', { name: 'Paneles', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole('navigation', { name: 'Paneles' })
    .getByRole('link', { name: panel, exact: true })
    .click();
}

export async function expectUsable(page: Page) {
  // Los colores se miden al terminar las animaciones, no a mitad de camino.
  await page.evaluate(() =>
    Promise.allSettled(
      document.getAnimations().map((animation) => animation.finished),
    ),
  );
  const layout = await page.evaluate(() => {
    const visible = (node: Element) =>
      node.checkVisibility() && node.getBoundingClientRect().width > 1;
    const name = (node: Element) =>
      `${node.tagName}.${node.className}: ${node.textContent?.trim().slice(0, 30)}`;
    const withText = [...document.body.querySelectorAll('*')].filter(
      (node) =>
        visible(node) &&
        [...node.childNodes].some(
          (child) => child.nodeType === 3 && child.textContent?.trim(),
        ),
    );
    return {
      overflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      smallText: withText
        .filter((node) => parseFloat(getComputedStyle(node).fontSize) < 13)
        .map(name),
      cutText: withText
        .filter((node) => {
          const box = node.getBoundingClientRect();
          return box.right > innerWidth + 1 || box.left < -1;
        })
        .map(name),
      lowControls: [
        ...document.querySelectorAll(
          'main button:not([data-mark]), main a, header button, header a',
        ),
      ]
        .filter(
          (node) => visible(node) && node.getBoundingClientRect().height < 44,
        )
        .map(name),
      smallMarks: [...document.querySelectorAll<HTMLElement>('[data-mark]')]
        .filter((node) => node.offsetWidth < 24 || node.offsetHeight < 24)
        .map(
          (node) =>
            `${node.ariaLabel}: ${node.offsetWidth} × ${node.offsetHeight}`,
        ),
    };
  });
  expect(layout).toEqual({
    overflow: 0,
    smallText: [],
    cutText: [],
    lowControls: [],
    smallMarks: [],
  });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(
      ({ id, nodes }) =>
        `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}
