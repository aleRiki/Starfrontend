export const PANELS = [
  { id: 'resumen', name: 'Resumen', href: '/' },
  { id: 'ventas', name: 'Ventas', href: '/ventas' },
  { id: 'compras', name: 'Compras', href: '/compras' },
  { id: 'salon', name: 'Salón', href: '/salon' },
  { id: 'ganancia', name: 'Ganancia', href: '/ganancia' },
  { id: 'caja', name: 'Caja y gastos', href: '/caja' },
] as const;

export type PanelId = (typeof PANELS)[number]['id'];

/** Sin estos datos, el panel no puede dar la cifra de un local. */
export const NEEDS: Partial<
  Record<PanelId, ReadonlyArray<'costos' | 'saldos'>>
> = {
  compras: ['costos'],
  ganancia: ['costos'],
  caja: ['costos', 'saldos'],
};

/** Lo que ve cada rol. La API aplica los mismos paneles a las cuentas de ese rol. */
export const VIEWS = [
  { id: 'ceo', name: 'CEO', panels: PANELS.map(({ id }) => id) },
  { id: 'ventas', name: 'Ventas', panels: ['resumen', 'ventas', 'salon'] },
  {
    id: 'finanzas',
    name: 'Finanzas',
    panels: ['resumen', 'compras', 'ganancia', 'caja'],
  },
] as const satisfies ReadonlyArray<{
  id: string;
  name: string;
  panels: readonly PanelId[];
}>;
export type ViewId = (typeof VIEWS)[number]['id'];

/** Solo quien tiene todos los paneles puede mirar como otro rol. */
export const viewsFor = (allowed: readonly PanelId[]) =>
  PANELS.every(({ id }) => allowed.includes(id)) ? VIEWS : [];
