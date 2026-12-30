'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { formatUYU, type DashboardVenue } from '@/lib/dashboard';
import { goalsOf } from '@/lib/goals';
import { messageOf, useSaveGoalsMutation } from '@/store/web-api';
import { shortName, usePanel } from './panel-shell';

/** Botón que abre la tabla de objetivos; quien puede, los cambia ahí mismo. */
export function GoalsDialog() {
  const { venues, allVenues, canEditGoals } = usePanel();
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [saved, setSaved] = useState('');
  const venue = allVenues.find(({ id }) => id === editing);
  if (!canEditGoals && !venues.some(({ goals }) => goals)) return null;
  return (
    <>
      <button
        type="button"
        className="boton"
        aria-haspopup="dialog"
        onClick={() => {
          setEditing(null);
          setSaved('');
          dialog.current?.showModal();
        }}
      >
        {canEditGoals ? 'Ver y cambiar objetivos' : 'Ver objetivos'}
      </button>
      <dialog ref={dialog} className="ventana" aria-label="Objetivos">
        <div className="titulo">
          <h2>{venue ? `Objetivos de ${shortName(venue)}` : 'Objetivos'}</h2>
          <button
            type="button"
            className="boton"
            onClick={() => dialog.current?.close()}
          >
            Cerrar
          </button>
        </div>
        {venue ? (
          <GoalsForm
            key={venue.id}
            venue={venue}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setSaved(`Objetivos de ${shortName(venue)} guardados.`);
              setEditing(null);
            }}
          />
        ) : (
          <>
            <p role="status" className={saved ? 'guardado' : undefined}>
              {saved}
            </p>
            <GoalsTable
              onEdit={
                canEditGoals
                  ? (id) => {
                      setSaved('');
                      setEditing(id);
                    }
                  : undefined
              }
            />
          </>
        )}
      </dialog>
    </>
  );
}

/** Lo conseguido frente a lo que se propuso cada local. */
function GoalsTable({ onEdit }: { onEdit?: (venueId: number) => void }) {
  const { venues, panels } = usePanel();
  const { rows, sales } = goalsOf(
    venues,
    panels.map(({ id }) => id),
  );
  const first = rows.find(({ goals }) => goals)?.goals;
  const cell = (label: string, met: boolean) => (
    <td className={met ? undefined : 'pierde'}>
      {label}
      {!met && <span className="solo"> (no cumple)</span>}
    </td>
  );
  const limit = (
    venue: DashboardVenue,
    item?: { value: number | null; limit: number; met: boolean },
  ) =>
    item &&
    cell(
      item.value === null
        ? venue.missing?.includes('costos')
          ? 'Sin datos'
          : 'Sin ventas'
        : `${formatUYU(item.value)} de ${formatUYU(item.limit)}`,
      item.met,
    );
  return (
    <>
      <p className="sub">
        {sales &&
          `Ventas: ${formatUYU(sales.value)} de ${formatUYU(sales.goal)}. `}
        {(first?.purchases ?? first?.staff) &&
          'El resto es gasto por cada $ 100 vendidos y su tope.'}
      </p>
      <table className="tabla">
        <thead>
          <tr>
            <th scope="col">
              <span className="solo">Local</span>
            </th>
            <th scope="col">Ventas</th>
            {first?.purchases && <th scope="col">Compras</th>}
            {first?.staff && <th scope="col">Personal</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ venue, goals }) => (
            <tr key={venue.id}>
              <th scope="row">
                {onEdit ? (
                  <button type="button" onClick={() => onEdit(venue.id)}>
                    <span className="solo">Cambiar los objetivos de </span>
                    {shortName(venue)}
                  </button>
                ) : (
                  shortName(venue)
                )}
              </th>
              {goals ? (
                <>
                  {cell(`${goals.sales.value} %`, goals.sales.met)}
                  {limit(venue, goals.purchases)}
                  {limit(venue, goals.staff)}
                </>
              ) : (
                <td colSpan={3}>Sin objetivos</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {onEdit && (
        <p className="sub">
          Toca el nombre de un local para cambiar los suyos.
        </p>
      )}
    </>
  );
}

const FIELDS = [
  ['sales', 'Ventas del mes, en pesos', 1_000_000_000],
  ['purchasesPer100', 'Tope de compras por cada $ 100 vendidos', 100],
  ['staffPer100', 'Tope de personal por cada $ 100 vendidos', 100],
] as const;

function GoalsForm({
  venue,
  onCancel,
  onSaved,
}: {
  venue: DashboardVenue;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [saveGoals, { isLoading: saving, error }] = useSaveGoalsMutation();
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await saveGoals({
      venueId: venue.id,
      sales: Number(form.get('sales')),
      purchasesPer100: Number(form.get('purchasesPer100')),
      staffPer100: Number(form.get('staffPer100')),
    });
    if (result.error) {
      // Sesión cerrada: el marco vuelve a pedirla y muestra la entrada.
      if ('status' in result.error && result.error.status === 401)
        router.refresh();
      return;
    }
    router.refresh();
    onSaved();
  }
  return (
    <form onSubmit={save}>
      {FIELDS.map(([name, label, max], index) => (
        <label key={name}>
          {label}
          <input
            name={name}
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            step={1}
            required
            autoFocus={index === 0}
            defaultValue={venue.goals?.[name]}
          />
        </label>
      ))}
      {error && (
        <p role="alert" className="aviso fallo">
          {messageOf(error, 'No se pudo guardar. Comprueba la conexión.')}
        </p>
      )}
      <div className="acciones">
        <button type="submit" className="boton lleno" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar objetivos'}
        </button>
        <button type="button" className="boton" onClick={onCancel}>
          Volver sin guardar
        </button>
      </div>
    </form>
  );
}
