'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { Loaded } from '@/lib/load-administration';
import { Landscape } from '../landscape';
import { Stage } from '../panel-shell';

/** Página de administración, o el motivo por el que no se muestra. */
export function AdminPage<T extends object>({
  state,
  forbidden = {
    title: 'Esta página es para administradores',
    detail:
      'Si necesitas crear un local o invitar a alguien, pídeselo a quien administra tu organización.',
  },
  children,
}: {
  state: Loaded<T>;
  /** Qué se explica a quien no puede entrar. */
  forbidden?: { title: string; detail: string };
  children: (data: T) => React.ReactNode;
}) {
  const router = useRouter();
  // El marco no vuelve a pedir la sesión al cambiar de página: se le pide
  // aquí, y muestra la entrada con su aviso.
  useEffect(() => {
    if (state === 'sesion-caducada') router.refresh();
  }, [state, router]);
  if (state === 'sesion-caducada') return null;
  if (typeof state === 'object')
    return (
      <Stage panel="resumen" className="portada tablero gestion">
        {children(state)}
      </Stage>
    );
  return (
    <section
      className="portada estado"
      data-p="resumen"
      role={state === 'error' ? 'alert' : undefined}
    >
      <div>
        {state === 'error' ? (
          <>
            <h1>No se pudo cargar la administración</h1>
            <p className="frase">
              No se cambió nada. Vuelve a intentarlo en un momento.
            </p>
            <button
              type="button"
              className="accion"
              onClick={() => window.location.reload()}
            >
              Volver a cargar
            </button>
          </>
        ) : (
          <>
            <h1>{forbidden.title}</h1>
            <p className="frase">{forbidden.detail}</p>
          </>
        )}
      </div>
      <Landscape panel="resumen" />
    </section>
  );
}

export interface Done {
  title: string;
  detail?: string;
  action?: { label: string; run: () => void };
}

/** Resultado de la última acción; recibe el foco para que se anuncie. */
export function DoneNotice({ done }: { done: Done | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Después de que la ventana cerrada devuelva el foco a su botón.
    if (done) requestAnimationFrame(() => box.current?.focus());
  }, [done]);
  if (!done) return null;
  return (
    <div ref={box} className="hecho" role="status" tabIndex={-1}>
      <b>{done.title}</b> {done.detail}{' '}
      {done.action && (
        <button type="button" className="enlace" onClick={done.action.run}>
          {done.action.label}
        </button>
      )}
    </div>
  );
}
