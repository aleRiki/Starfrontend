'use client';

import { useEffect, useRef, useState } from 'react';
import { formatUYU } from '@/lib/dashboard';

export function ButtonGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<readonly [T, string]>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="grupo" role="group" aria-label={label}>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Importe que cuenta hasta su nuevo valor cuando cambia el local. */
export function Money({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : 500;
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(time) {
      start ??= time;
      const progress = duration ? Math.min(1, (time - start) / duration) : 1;
      current.current = from + (value - from) * (1 - (1 - progress) ** 3);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{formatUYU(shown)}</>;
}

export function Bars({
  rows,
  empty = 'Sin ventas',
}: {
  rows: Array<{ name: string; value: number }>;
  empty?: string;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <dl>
      {rows.map(({ name, value }) => (
        <div key={name} className="fila">
          <dt>{name}</dt>
          <dd className="riel">
            <i style={{ '--v': value / max } as React.CSSProperties} />
            {value ? formatUYU(value) : empty}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * De un importe inicial al final, restando cada paso. Cada barra empieza donde
 * terminó la anterior; si se pasa de cero, sigue hacia la izquierda.
 */
export function Cascade({
  label,
  start,
  steps,
  end,
}: {
  label: string;
  start: readonly [name: string, value: number];
  steps: ReadonlyArray<readonly [name: string, value: number]>;
  end: string;
}) {
  let current = start[1];
  const rows = [
    { name: start[0], value: start[1], from: 0, to: start[1], kind: 'total' },
  ];
  for (const [name, value] of steps) {
    rows.push({
      name,
      value: -value,
      from: current,
      to: current - value,
      kind: 'resta',
    });
    current -= value;
  }
  rows.push({ name: end, value: current, from: 0, to: current, kind: 'final' });
  const low = Math.min(0, ...rows.map((row) => row.to));
  const span = Math.max(1, ...rows.map((row) => row.from), start[1]) - low;
  const at = (value: number) => (value - low) / span;
  return (
    <dl className="cascada" aria-label={label}>
      {rows.map(({ name, value, from, to, kind }, index) => (
        <div key={`${index}-${name}`} data-tipo={kind}>
          <dt>{name}</dt>
          <dd>
            <span className="riel-c" aria-hidden="true">
              <i
                style={
                  {
                    '--ini': at(Math.min(from, to)),
                    '--v': Math.abs(from - to) / span,
                    '--n': index,
                  } as React.CSSProperties
                }
              />
            </span>
            <span className="importe">{formatUYU(value)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Cifras importantes en grande, cada una con su explicación debajo. */
export function Figures({
  items,
}: {
  items: ReadonlyArray<readonly [label: string, value: React.ReactNode]>;
}) {
  return (
    <dl className="cifras">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Marcas de un gráfico que se recorren con ratón, dedo o teclado; solo una entra en el orden de tabulación. */
export function useMarks(count: number, { horizontal = 1, vertical = 1 } = {}) {
  const [selected, setSelected] = useState<number | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const move = (event: React.KeyboardEvent) => {
    const index = selected ?? 0;
    const target = {
      ArrowRight: index + horizontal,
      ArrowLeft: index - horizontal,
      ArrowDown: index + vertical,
      ArrowUp: index - vertical,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    if (target < 0 || target >= count) return;
    container.current?.querySelectorAll('button')[target]?.focus();
  };
  const mark = (index: number) => ({
    type: 'button' as const,
    'data-mark': index,
    tabIndex: index === (selected ?? 0) ? 0 : -1,
    className: selected === index ? 'si' : undefined,
    onClick: () => setSelected(index),
    onFocus: () => setSelected(index),
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === 'mouse') setSelected(index);
    },
  });
  return {
    selected,
    mark,
    group: { ref: container, role: 'group', onKeyDown: move },
  };
}
