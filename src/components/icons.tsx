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
