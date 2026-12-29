import type { PanelId } from '@/lib/panels';

/* El lienzo mide 2400 × 150 y se recorta por los lados: lo importante va cerca del centro (x = 0). */
const LEFT = -1200;
const RIGHT = 1200;

/** Terreno suave que pasa entre los puntos y baja hasta el borde inferior. */
function ground(points: ReadonlyArray<readonly [number, number]>) {
  const curves = points.slice(1, -1).map(([x, y], index) => {
    const [nextX, nextY] = points[index + 2];
    return `Q${x} ${y} ${(x + nextX) / 2} ${(y + nextY) / 2}`;
  });
  const [, lastY] = points[points.length - 1];
  return `M${LEFT} ${points[0][1]}${curves.join('')}L${RIGHT} ${lastY}V150H${LEFT}z`;
}

function waves(y: number, height: number, width: number) {
  const count = Math.ceil((RIGHT - LEFT) / width);
  const wave = `q${width / 4} ${-height} ${width / 2} 0t${width / 2} 0`;
  return `M${LEFT} ${y}${wave.repeat(count)}V150H${LEFT}z`;
}

/** Río de la Plata desde la rambla. */
function River() {
  return (
    <>
      <circle cx="170" cy="72" r="34" fill="#f0c75e" />
      <path fill="#4d8496" d={waves(72, 5, 300)} />
      <path fill="#76a5b0" d={waves(95, 7, 240)} />
      <path fill="#a9c8cb" d={waves(119, 7, 200)} />
      <path fill="#dccf9f" d={waves(140, 5, 150)} />
    </>
  );
}

/** Cerro de Montevideo, con su fortaleza, al atardecer. */
function Hill() {
  return (
    <>
      <circle cx="170" cy="72" r="38" fill="#f0b25a" />
      <path
        fill="#7a3020"
        d="M-1200 104Q-900 122-560 112T-220 94Q-60 24-16 22H16Q60 24 220 94Q420 116 700 108T1200 112V150H-1200zM-14 10h28v14h-28z"
      />
      <path
        fill="#52211a"
        d={ground([
          [-1200, 130],
          [-760, 116],
          [-300, 134],
          [180, 122],
          [700, 132],
          [1200, 118],
        ])}
      />
    </>
  );
}

const TREES = [
  [-1010, 74],
  [-980, 72],
  [-560, 88],
  [-190, 86],
  [-162, 84],
  [-134, 83],
  [150, 78],
  [560, 85],
  [590, 83],
  [960, 82],
] as const;

/** Sierras con montes de árboles. */
function Range() {
  return (
    <>
      <path
        fill="#6b8a4d"
        d={ground([
          [-1200, 70],
          [-900, 34],
          [-560, 88],
          [-160, 58],
          [210, 26],
          [560, 84],
          [900, 40],
          [1200, 72],
        ])}
      />
      {TREES.map(([x, y]) => (
        <g key={x} fill="#2f4522">
          <path d={`M${x - 2} ${y}h4v20h-4z`} />
          <ellipse cx={x} cy={y - 4} rx="13" ry="15" />
        </g>
      ))}
      <path
        fill="#8fa968"
        d={ground([
          [-1200, 112],
          [-820, 78],
          [-420, 116],
          [0, 88],
          [420, 112],
          [820, 86],
          [1200, 114],
        ])}
      />
      <path
        fill="#c0cc93"
        d={ground([
          [-1200, 128],
          [-640, 142],
          [-100, 118],
          [520, 142],
          [1200, 124],
        ])}
      />
    </>
  );
}

const GRASS = Array.from({ length: 92 }, (_, index) => ({
  x: LEFT + 14 + index * 26 + ((index * 7) % 11),
  height: 16 + ((index * 13) % 17),
}));

/** Dunas y pastos de la costa de Rocha. */
function Dunes() {
  return (
    <>
      <path fill="#5f98a6" d="M-1200 74H1200V150H-1200z" />
      <path
        fill="#c99a4e"
        d={ground([
          [-1200, 60],
          [-860, 100],
          [-420, 52],
          [-60, 104],
          [240, 42],
          [640, 98],
          [940, 50],
          [1200, 88],
        ])}
      />
      <path
        fill="#b5823a"
        d={ground([
          [-1200, 122],
          [-700, 96],
          [-180, 126],
          [340, 100],
          [820, 124],
          [1200, 104],
        ])}
      />
      {GRASS.map(({ x, height }) => (
        <path
          key={x}
          fill="#5c5a2a"
          d={`M${x} 142q3 ${-height} 9 ${-height - 8}q-3 ${height / 2} -3 ${height + 8}zM${x + 5} 142q-3 ${-height / 2} -11 ${-height + 4}q6 ${height / 4} 6 ${height - 4}z`}
        />
      ))}
      <path
        fill="#8f6427"
        d={ground([
          [-1200, 142],
          [-400, 130],
          [300, 142],
          [1200, 134],
        ])}
      />
    </>
  );
}

const POSTS = Array.from({ length: 41 }, (_, index) => LEFT + index * 60);

/** Viñedos de Canelones, en hileras. */
function Vineyard() {
  return (
    <>
      <circle cx="170" cy="66" r="32" fill="#e8b06f" />
      <path
        fill="#93505a"
        d={ground([
          [-1200, 74],
          [-820, 46],
          [-380, 82],
          [60, 58],
          [480, 84],
          [860, 50],
          [1200, 76],
        ])}
      />
      <path fill="#a58a55" d="M-1200 84H1200V150H-1200z" />
      {[
        { y: 88, scale: 0.55, leaf: '#73854a' },
        { y: 104, scale: 0.8, leaf: '#5c713b' },
        { y: 128, scale: 1.15, leaf: '#43572b' },
      ].map(({ y, scale, leaf }) => (
        <g key={y}>
          {POSTS.map((x) => (
            <path
              key={x}
              fill="#4b3126"
              d={`M${x} ${y - 4 * scale}h${4 * scale}v${20 * scale}h${-4 * scale}z`}
            />
          ))}
          {POSTS.map((x, index) => (
            <ellipse
              key={x}
              cx={x + 30}
              cy={y}
              rx="42"
              ry={(10 + ((index * 5) % 4)) * scale}
              fill={leaf}
            />
          ))}
        </g>
      ))}
      <path fill="#33421f" d="M-1200 143H1200V150H-1200z" />
    </>
  );
}

const JACARANDAS = [
  -1130, -960, -770, -590, -400, -215, 0, 190, 385, 560, 760, 930, 1120,
] as const;

/** Jacarandás en flor de las calles de Montevideo. */
function Jacarandas() {
  return (
    <>
      <path
        fill="#40355f"
        d="M-1200 70h150V52h120v26h170V60h140v20h180V56h110v22h210V64h150v18h190V54h130v24h170V62h140v18h190V58h120v20h230V150H-1200z"
      />
      {JACARANDAS.map((x, index) => (
        <g key={x}>
          <path
            fill="#2c2440"
            d={`M${x - 4} 138l2-50-16-16 4-3 14 12 12-14 4 3-9 18 2 50z`}
          />
          <g fill={index % 2 ? '#a797d6' : '#b9acdf'}>
            <ellipse cx={x} cy={48 + (index % 3) * 4} rx="54" ry="24" />
            <ellipse cx={x - 34} cy={62 + (index % 3) * 4} rx="34" ry="17" />
            <ellipse cx={x + 36} cy={60 + (index % 3) * 4} rx="36" ry="18" />
          </g>
        </g>
      ))}
      <path fill="#c9bfae" d="M-1200 126H1200V150H-1200z" />
      {JACARANDAS.map((x) => (
        <ellipse key={x} cx={x} cy="133" rx="62" ry="5" fill="#a797d6" />
      ))}
      <path fill="#40355f" d="M-1200 142H1200V150H-1200z" />
    </>
  );
}

const SCENES: Record<PanelId, () => React.ReactNode> = {
  resumen: River,
  ventas: Hill,
  compras: Range,
  salon: Dunes,
  ganancia: Vineyard,
  caja: Jacarandas,
};

/** Dibujo decorativo con el que termina cada portada: un lugar de Uruguay por panel. */
export function Landscape({ panel }: { panel: PanelId }) {
  const Scene = SCENES[panel];
  return (
    <svg
      className="paisaje"
      viewBox="-1200 0 2400 150"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <Scene />
    </svg>
  );
}
