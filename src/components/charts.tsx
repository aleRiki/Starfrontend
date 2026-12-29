'use client';

import { useState } from 'react';
import { formatUYU } from '@/lib/dashboard';
import { axisOf, candlesOf, sharesOf, type Candle } from '@/lib/indicators';
import type { DaySummary } from '@/lib/metrics';
import { WEEKDAYS } from '@/lib/weekday';
import { useMarks } from './controls';

type Vars = React.CSSProperties;

/** Aro de un indicador: cuánto se ha cubierto de un total. El dato va al lado, en texto. */
export function Ring({ value }: { value: number }) {
  const filled = Math.max(0, Math.min(1, value)) * 100;
  return (
    <svg className="aro" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="16" />
      <circle
        cx="20"
        cy="20"
        r="16"
        pathLength="100"
        style={{ strokeDasharray: `${filled} 100` }}
      />
    </svg>
  );
}

const point = (percent: number) => {
  const angle = (percent / 100) * 2 * Math.PI;
  return `${50 + 49 * Math.sin(angle)} ${50 - 49 * Math.cos(angle)}`;
};

/** Pastel con sus partes escritas al lado: el color nunca es la única pista. */
export function Pie({
  rows,
  empty,
  centre,
}: {
  rows: ReadonlyArray<readonly [name: string, value: number]>;
  empty: string;
  /** Con un total en el centro, el pastel pasa a ser una dona. */
  centre?: readonly [value: string, label: string];
}) {
  const [active, setActive] = useState<string | null>(null);
  const parts = sharesOf(rows);
  if (!parts.length) return <p>{empty}</p>;
  // «Queda» es lo importante: lleva siempre el dorado del sol.
  const colour = (name: string, index: number) =>
    name === 'Queda' ? 'var(--sol)' : `var(--p${index + 1})`;
  const slices = parts.map((part, index) => ({
    ...part,
    from: parts.slice(0, index).reduce((sum, { exact }) => sum + exact, 0),
    fill: colour(part.name, index),
  }));
  const hover = (name: string) => ({
    'data-apagado': active !== null && active !== name ? '' : undefined,
    onPointerEnter: () => setActive(name),
    onPointerLeave: () => setActive(null),
  });
  const drawing = (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      // Al cambiar los datos se vuelve a dibujar desde cero.
      key={parts.map(({ exact }) => exact.toFixed(1)).join()}
    >
      {slices.map(({ name, from, exact, fill }) =>
        exact > 99.9 ? (
          <circle key={name} cx="50" cy="50" r="49" fill={fill} />
        ) : (
          <path
            key={name}
            fill={fill}
            d={`M50 50L${point(from)}A49 49 0 ${exact > 50 ? 1 : 0} 1 ${point(from + exact)}Z`}
            {...hover(name)}
          />
        ),
      )}
    </svg>
  );
  return (
    <div className="pastel">
      {centre ? (
        <div className="dona">
          {drawing}
          <p>
            <b>{centre[0]}</b> {centre[1]}
          </p>
        </div>
      ) : (
        drawing
      )}
      <dl>
        {slices.map(({ name, value, share, fill }) => (
          <div key={name} {...hover(name)}>
            <dt>
              <i style={{ background: fill }} />
              {name}
            </dt>
            <dd>
              <b>{share} %</b> {formatUYU(value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const describe = ({ weekday, open, close, high, low, change }: Candle) =>
  `${WEEKDAYS[weekday].label}: ${
    change === 0
      ? 'se mantiene'
      : `${change > 0 ? 'sube' : 'baja'} un ${Math.abs(change)} %`
  }, de ${formatUYU(open)} a ${formatUYU(close)}. Mejor día ${formatUYU(high)}, peor ${formatUYU(low)}.`;

/** Velas: cómo evoluciona cada día de la semana a lo largo del período. */
export function Candles({ days }: { days: DaySummary[] }) {
  const candles = candlesOf(days);
  const { selected, mark, group } = useMarks(candles.length);
  const known = candles.filter((candle) => candle !== null);
  if (!known.length)
    return <p>Hacen falta dos días abiertos iguales para comparar.</p>;
  const top = Math.max(...known.map(({ high }) => high));
  const bottom = Math.min(...known.map(({ low }) => low));
  const span = top - bottom || 1;
  const at = (value: number) => (top - value) / span;
  const chosen = selected === null ? null : candles[selected];
  return (
    <>
      <div className="velas">
        <small>{formatUYU(top)}</small>
        <small>{formatUYU(bottom)}</small>
        <div
          {...group}
          aria-label="Evolución de cada día de la semana. Usa las flechas para recorrerla."
        >
          {candles.map((candle, index) => (
            <button key={WEEKDAYS[index].key} {...mark(index)}>
              <span aria-hidden="true">
                {candle && (
                  <>
                    <i
                      className="mecha"
                      style={
                        {
                          '--a': at(candle.high),
                          '--b': at(candle.low),
                          '--n': index,
                        } as Vars
                      }
                    />
                    <i
                      className="cuerpo"
                      data-baja={candle.change < 0 ? '' : undefined}
                      style={
                        {
                          '--a': at(Math.max(candle.open, candle.close)),
                          '--b': at(Math.min(candle.open, candle.close)),
                          '--n': index,
                        } as Vars
                      }
                    />
                  </>
                )}
              </span>
              <b aria-hidden="true">{WEEKDAYS[index].label.slice(0, 3)}</b>
              <em className="solo">
                {candle
                  ? describe(candle)
                  : `${WEEKDAYS[index].label}: sin días para comparar`}
              </em>
            </button>
          ))}
        </div>
      </div>
      <p className="lee" data-testid="vela">
        {selected === null
          ? 'Vela llena: sube. Vela hueca: baja. La línea llega al mejor y al peor día.'
          : chosen
            ? describe(chosen)
            : `${WEEKDAYS[selected].label}: sin días para comparar.`}
      </p>
    </>
  );
}

/** «20 mil», «2,5 mil»: cabe junto a la gráfica. */
const short = (value: number) =>
  Math.abs(value) >= 1000
    ? `${(value / 1000).toLocaleString('es-UY', { maximumFractionDigits: 1 })} mil`
    : value.toLocaleString('es-UY', { maximumFractionDigits: 1 });

interface DaySeries {
  name: string;
  kind: 'area' | 'punteada' | 'barras';
  values: ReadonlyArray<number | null>;
}

/**
 * Evolución día por día. Es un solo control: con 30 días no cabría un botón
 * por día en el teléfono. Se recorre con flechas, ratón o dedo.
 */
export function DayChart({
  label,
  days,
  series,
  describe: tell,
  hint,
}: {
  label: string;
  days: DaySummary[];
  series: readonly DaySeries[];
  describe: (index: number) => string;
  hint: string;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const known = series.flatMap(({ values }) =>
    values.filter((value) => value !== null),
  );
  if (!known.some(Boolean)) return <p>Sin ventas</p>;
  const ticks = axisOf(known);
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const last = days.length - 1;
  const selected = chosen === null ? null : Math.min(chosen, last);
  const x = (index: number) => ((index + 0.5) / days.length) * 100;
  const y = (value: number) => ((high - value) / (high - low)) * 100;
  const path = (values: DaySeries['values']) =>
    values
      .flatMap((value, index) =>
        value === null ? [] : `${x(index).toFixed(2)} ${y(value).toFixed(2)}`,
      )
      .map((place, index) => `${index ? 'L' : 'M'}${place}`)
      .join('');
  const point = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(
      ((event.clientX - box.left) / box.width) * days.length,
    );
    setChosen(Math.max(0, Math.min(last, index)));
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const index = selected ?? 0;
    const target = {
      ArrowRight: index + 1,
      ArrowUp: index + 1,
      ArrowLeft: index - 1,
      ArrowDown: index - 1,
      PageUp: index + 7,
      PageDown: index - 7,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setChosen(Math.max(0, Math.min(last, target)));
  };
  return (
    <>
      {series.length > 1 && (
        <ul className="leyenda">
          {series.map(({ name, kind }) => (
            <li key={name} data-tipo={kind}>
              {name}
            </li>
          ))}
        </ul>
      )}
      <div className="grafica">
        <div className="eje" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} style={{ top: `${y(tick)}%` }}>
              {short(tick)}
            </span>
          ))}
        </div>
        <div
          className="lienzo"
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={1}
          aria-valuemax={days.length}
          aria-valuenow={(selected ?? 0) + 1}
          aria-valuetext={tell(selected ?? 0)}
          onKeyDown={onKeyDown}
          onPointerDown={point}
          onPointerMove={(event) => {
            if (event.pointerType === 'mouse' || event.buttons) point(event);
          }}
          onFocus={() => setChosen((index) => index ?? 0)}
        >
          {ticks.map((tick) => (
            <i
              key={tick}
              className="guia"
              data-cero={tick === 0 ? '' : undefined}
              style={{ top: `${y(tick)}%` }}
            />
          ))}
          {selected !== null && (
            <i
              className="cursor"
              style={{
                left: `${(selected / days.length) * 100}%`,
                width: `${100 / days.length}%`,
              }}
            />
          )}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            // Al cambiar los datos se vuelve a dibujar.
            key={known.reduce((total, value) => total + value, 0)}
          >
            {series.map(({ name, kind, values }) =>
              kind === 'barras' ? (
                values.map((value, index) =>
                  value ? (
                    <rect
                      key={days[index].date}
                      className={value < 0 ? 'barra baja' : 'barra'}
                      x={x(index) - 32 / days.length}
                      width={64 / days.length}
                      y={y(Math.max(0, value))}
                      height={Math.abs(y(value) - y(0))}
                    />
                  ) : null,
                )
              ) : (
                <g key={name}>
                  {kind === 'area' && (
                    <path
                      className="area"
                      d={`${path(values)}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`}
                    />
                  )}
                  <path
                    className={kind === 'area' ? 'linea-dia' : 'linea-antes'}
                    d={path(values)}
                  />
                </g>
              ),
            )}
          </svg>
          {selected !== null &&
            series.map(({ name, kind, values }) => {
              const value = values[selected];
              return kind === 'barras' || value === null ? null : (
                <i
                  key={name}
                  className="punto"
                  data-tipo={kind}
                  style={{ left: `${x(selected)}%`, top: `${y(value)}%` }}
                />
              );
            })}
        </div>
        <div className="fechas" aria-hidden="true">
          {days.map(({ date, day }, index) =>
            index % 7 === 0 ? (
              <span key={date} style={{ left: `${x(index)}%` }}>
                {day}
              </span>
            ) : null,
          )}
        </div>
      </div>
      <p className="lee">{selected === null ? hint : tell(selected)}</p>
    </>
  );
}
