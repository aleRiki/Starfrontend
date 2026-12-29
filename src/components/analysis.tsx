'use client';

import { useEffect, useMemo, useState } from 'react';
import { readingsOf, unbroken } from '@/lib/indicators';
import type { PanelId } from '@/lib/panels';
import { useAppDispatch, useAppSelector } from '@/store';
import { analysisToggled } from '@/store/preferences';
import { usePanel } from './panel-shell';

const SECONDS = 6;

const clock = (time: number) =>
  new Intl.DateTimeFormat('es-UY', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Montevideo',
  }).format(time);

/**
 * Recorre lo que dicen los datos, una lectura cada pocos segundos, y avisa de
 * qué panel sale. Se puede parar, y no arranca si se pidió menos movimiento.
 */
export function useAnalysis() {
  const { venues, days, panels } = usePanel();
  const readings = useMemo(
    () =>
      readingsOf(
        venues,
        days,
        panels.map(({ id }) => id),
      ),
    [venues, days, panels],
  );
  const [step, setStep] = useState(0);
  const dispatch = useAppDispatch();
  const paused = useAppSelector((state) => state.preferences.analysisPaused);
  const count = readings.length;
  useEffect(() => {
    if (paused || count < 2) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (!document.hidden) setStep((value) => value + 1);
    }, SECONDS * 1000);
    return () => clearInterval(timer);
    // `step`: al pasar a mano, la siguiente vuelve a esperar el tiempo entero.
  }, [paused, count, step]);
  const index = count ? step % count : 0;
  return {
    index,
    count,
    paused,
    reading: readings[index] as { panel: PanelId; text: string } | undefined,
    next: () => setStep(index + 1),
    toggle: () => dispatch(analysisToggled()),
  };
}

export function Analysis({
  index,
  count,
  paused,
  reading,
  next,
  toggle,
}: ReturnType<typeof useAnalysis>) {
  const { loadedAt } = usePanel();
  if (!reading) return null;
  return (
    <section className="analisis" aria-label="Análisis de tus datos">
      <div>
        <p key={index}>{unbroken(reading.text)}</p>
        <small>
          Lectura {index + 1} de {count}, con datos de las {clock(loadedAt)}
        </small>
        <i
          aria-hidden="true"
          style={{ '--v': (index + 1) / count } as React.CSSProperties}
        />
      </div>
      <button type="button" className="parar" onClick={toggle}>
        {paused ? 'Seguir' : 'Pausar'}
      </button>
      <button type="button" onClick={next}>
        Siguiente
      </button>
    </section>
  );
}
