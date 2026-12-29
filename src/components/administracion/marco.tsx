'use client';

import { useEffect, useRef } from 'react';
import type { Administration } from '@/lib/administration';
import type { AdministrationState } from '@/lib/load-administration';
import { Landscape } from '../landscape';
import { Stage } from '../panel-shell';

/** Página de administración, o el motivo por el que no se muestra. */
export function AdminPage({
  state,
  children,
}: {
  state: AdministrationState;
  children: (data: Administration) => React.ReactNode;
}) {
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
            <h1>Esta página es para administradores</h1>
            <p className="frase">
              Si necesitas crear un local o invitar a alguien, pídeselo a quien
              administra tu organización.
            </p>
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
