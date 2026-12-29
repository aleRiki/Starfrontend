'use client';

import { VENUE_TYPES } from '@/lib/dashboard';
import { Figures } from '../controls';
import { TableIcon } from '../icons';
import { Cover, shortName, usePanel } from '../panel-shell';

function Tables({
  title,
  tables,
  chairs,
  terrace = false,
}: {
  title: string;
  tables: number;
  chairs: number;
  terrace?: boolean;
}) {
  if (!tables) return null;
  return (
    <div className={terrace ? 'zona terraza' : 'zona'}>
      <h3>{title}</h3>
      <p>
        {tables} mesas y {chairs} sillas
      </p>
      <div className="mesas" aria-hidden="true">
        {Array.from({ length: tables }, (_, index) => (
          <TableIcon
            key={index}
            terrace={terrace}
            className="mesa"
            style={{ '--n': index } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

export function FloorPanel() {
  const { venues } = usePanel();
  const sum = (
    key:
      'interiorTables' | 'interiorChairs' | 'terraceTables' | 'terraceChairs',
  ) => venues.reduce((total, { capacity }) => total + capacity[key], 0);
  const withTerrace = venues
    .filter(({ capacity }) => capacity.hasTerrace)
    .map(shortName);
  const terraceText =
    withTerrace.length === 0
      ? 'Sin terraza.'
      : venues.length === 1
        ? 'Tiene terraza.'
        : `Con terraza: ${withTerrace.join(', ')}.`;

  return (
    <>
      <Cover
        panel="salon"
        title="Salón"
        figure={`${sum('interiorTables') + sum('terraceTables')} mesas`}
        caption="registradas"
        lead={`Hay lugar para ${sum('interiorChairs') + sum('terraceChairs')} personas sentadas. ${terraceText}`}
      >
        <div
          className={
            venues.length > 2
              ? 'sala varias'
              : venues.length > 1
                ? 'sala dos'
                : 'sala'
          }
        >
          {venues.map((venue) => (
            <section key={venue.id}>
              <h2>{shortName(venue)}</h2>
              <p>{VENUE_TYPES[venue.type]}</p>
              <Tables
                title="Interior"
                tables={venue.capacity.interiorTables}
                chairs={venue.capacity.interiorChairs}
              />
              {venue.capacity.hasTerrace ? (
                <Tables
                  title="Terraza"
                  terrace
                  tables={venue.capacity.terraceTables}
                  chairs={venue.capacity.terraceChairs}
                />
              ) : (
                <p className="zona">Sin terraza</p>
              )}
            </section>
          ))}
        </div>
      </Cover>
      <div className="resto">
        <section className="ancha">
          <h2>Capacidad registrada</h2>
          <p className="sub">Suma de los locales que estás viendo</p>
          <Figures
            items={[
              ['mesas de interior', sum('interiorTables')],
              ['sillas de interior', sum('interiorChairs')],
              ['mesas de terraza', sum('terraceTables')],
              ['sillas de terraza', sum('terraceChairs')],
            ]}
          />
        </section>
      </div>
    </>
  );
}
