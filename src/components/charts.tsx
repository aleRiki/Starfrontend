'use client';

import { useState } from 'react';
import { formatUYU } from '@/lib/dashboard';
import { candlesOf, sharesOf, type Candle } from '@/lib/indicators';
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
}: {
  rows: ReadonlyArray<readonly [name: string, value: number]>;
  empty: string;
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
  return (
    <div className="pastel">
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
