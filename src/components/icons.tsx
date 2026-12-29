/**
 * Logotipo: el sol (también una moneda) con la estrella que guía recortada, y
 * debajo dos olas de plata, el río y el mar. La estrella toma el color del
 * fondo con `--hueco`.
 */
export function LogoIcon({
  turn = 0,
  ...props
}: React.SVGProps<SVGSVGElement> & { turn?: number }) {
  return (
    <svg
      viewBox="0 0 64 64"
      style={{ clipPath: 'circle(48.4%)' }}
      aria-hidden="true"
      {...props}
    >
      <path
        fill="#f0c75e"
        d="M-16 -10q8 -5 16 0q8 5 16 0q8 -5 16 0q8 5 16 0q8 -5 16 0q8 5 16 0V42q-8 5 -16 0q-8 -5 -16 0q-8 5 -16 0q-8 -5 -16 0q-8 5 -16 0q-8 -5 -16 0Z"
      />
      <path
        fill="#d5e0e3"
        d="M-16 46q8 -5 16 0q8 5 16 0q8 -5 16 0q8 5 16 0q8 -5 16 0q8 5 16 0V52q-8 5 -16 0q-8 -5 -16 0q-8 5 -16 0q-8 -5 -16 0q-8 5 -16 0q-8 -5 -16 0ZM-16 56q8 -5 16 0q8 5 16 0q8 -5 16 0q8 5 16 0q8 -5 16 0q8 5 16 0V70q-8 5 -16 0q-8 -5 -16 0q-8 5 -16 0q-8 -5 -16 0q-8 5 -16 0q-8 -5 -16 0Z"
      />
      <path
        className="estrella"
        style={{ rotate: `${turn}deg` }}
        d="M32 4L35.9 18.1L50 22L35.9 25.9L32 40L28.1 25.9L14 22L28.1 18.1Z"
      />
    </svg>
  );
}

const LINES = {
  ventas: 'M4 19h16M5 15l5-5 3 3 6-7M15 6h4v4',
  compras: 'M3 5h3l2 10h10l2-7H7M10 19h.01M17 19h.01',
  monedas:
    'M12 9c4 0 7-1 7-2.500S16 4 12 4 5 5 5 6.500 8 9 12 9zM5 6.500v5C5 13 8 14 12 14s7-1 7-2.500v-5M5 11.500v5C5 18 8 19 12 19s7-1 7-2.500v-5',
  billetera: 'M4 7v11h16V8H5.500a1.500 1.500 0 0 1 0-3H18v3M16 13h.01',
  parte: 'M12 3a9 9 0 1 0 9 9h-9zM16 3.500A9 9 0 0 1 20.500 8H16z',
  sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5',
  calendario: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  ticket: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  aviso: 'M12 4l9 16H3zM12 10v4M12 17h.01',
} as const;
export type LineIconName = keyof typeof LINES;

/** Iconos de trazo de los tableros; siempre acompañan a un nombre escrito. */
export function LineIcon({ name }: { name: LineIconName }) {
  return (
    <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">
      <path d={LINES[name]} />
    </svg>
  );
}

/** Mesa vista desde arriba con sus sillas: cuadrada en el interior y redonda en la terraza. */
export function TableIcon({
  terrace = false,
  ...props
}: React.SVGProps<SVGSVGElement> & { terrace?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" {...props}>
      <rect x="10" y="10" width="20" height="20" rx={terrace ? 10 : 3} />
      <path d="M14 2h12v4H14zM14 34h12v4H14zM2 14h4v12H2zM34 14h4v12h-4z" />
    </svg>
  );
}
