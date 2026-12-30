'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { count, send, type PersonSystems } from '@/lib/administration';
import type { Loaded } from '@/lib/load-administration';
import { AdminForm, Sheet } from './hoja';
import { AdminPage, DoneNotice, type Done } from './marco';

export function SystemsAdmin({ state }: { state: Loaded<PersonSystems[]> }) {
  return (
    <AdminPage
      state={state}
      forbidden={{
        title: 'Esta página es del super admin',
        detail:
          'A qué sistemas pertenece cada persona solo lo ve el super admin.',
      }}
    >
      {(people) => <Systems people={people} />}
    </AdminPage>
  );
}

const SYSTEMS = {
  'los-dos': 'Los dos',
  starboardsilver: 'StarboardSilver',
  economic: 'economic',
} as const;

const systemOf = ({ starboardsilver, economic }: PersonSystems) =>
  starboardsilver === null
    ? 'economic'
    : economic
      ? 'los-dos'
      : 'starboardsilver';

function Systems({ people }: { people: PersonSystems[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState('');
  const [open, setOpen] = useState<PersonSystems | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const close = () => setOpen(null);
  const wanted = query.trim().toLocaleLowerCase('es');
  const shown = people.filter(
    (person) =>
      (!system || systemOf(person) === system) &&
      `${person.name} ${person.email}`.toLocaleLowerCase('es').includes(wanted),
  );
  const active = open?.economic?.active;

  return (
    <>
      <div className="cabeza">
        <div>
          <h1>Personas y sistemas</h1>
          <p className="frase">
            Quién entra en StarboardSilver, quién en economic y quién en los
            dos.
          </p>
        </div>
      </div>
      <DoneNotice done={done} />
      <div className="filtros">
        <div className="buscar">
          <label htmlFor="buscar">Buscar por nombre o correo</label>
          <input
            id="buscar"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="filtro-sistema">Sistema</label>
          <select
            id="filtro-sistema"
            value={system}
            onChange={(event) => setSystem(event.target.value)}
          >
            <option value="">Todos</option>
            {Object.entries(SYSTEMS).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <p className="cuenta" role="status">
          {shown.length} de {count(people.length, 'persona', 'personas')}
        </p>
      </div>
      <div className="tarjeta">
        {shown.length === 0 ? (
          <div className="vacio">
            <h2>Nadie coincide con la búsqueda</h2>
            <p>
              Quien solo es de economic aparece aquí después de entrar allí por
              primera vez con la cuenta común.
            </p>
            <button
              type="button"
              className="boton"
              onClick={() => {
                setQuery('');
                setSystem('');
              }}
            >
              Quitar filtros
            </button>
          </div>
        ) : (
          <table className="lista">
            <thead>
              <tr>
                <th scope="col">Persona</th>
                <th scope="col">Sistema</th>
                <th scope="col">Estado</th>
                <th scope="col">
                  <span className="solo">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((person) => {
                const { name, email, starboardsilver, economic } = person;
                return (
                  <tr key={`${email}-${economic?.user ?? ''}`}>
                    <th scope="row">
                      <b>{name}</b>
                      <small>{email}</small>
                    </th>
                    <td>{SYSTEMS[systemOf(person)]}</td>
                    <td>
                      {economic?.active === false && (
                        <span className="sello gris">
                          Acceso cortado en economic
                        </span>
                      )}{' '}
                      {starboardsilver === false && (
                        <span className="sello gris">
                          Inactiva en StarboardSilver
                        </span>
                      )}
                      {economic?.active !== false &&
                        starboardsilver !== false &&
                        'Activa'}
                    </td>
                    <td className="fin">
                      {economic && (
                        <button
                          type="button"
                          className={
                            economic.active ? 'enlace peligro' : 'enlace'
                          }
                          onClick={() => {
                            setDone(null);
                            setOpen(person);
                          }}
                        >
                          {economic.active ? 'Cortar' : 'Devolver'} economic
                          <span className="solo"> a {name}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {open?.economic && (
        <Sheet
          title={
            active
              ? `¿Cortar economic a ${open.name}?`
              : `¿Devolver economic a ${open.name}?`
          }
          onClose={close}
        >
          <p className="sub">
            {active
              ? 'Saldrá de economic en 5 minutos como máximo y no podrá volver a entrar. Sus cuentas y movimientos se conservan, y su acceso a StarboardSilver no cambia.'
              : 'Podrá volver a entrar en economic con su contraseña de siempre.'}
          </p>
          <AdminForm
            submit={active ? 'Cortar acceso' : 'Devolver acceso'}
            danger={active}
            validate={() => ({})}
            save={async () => {
              const { name, economic } = open;
              const sent = await send(
                'PATCH',
                `administration/systems/${economic!.user}`,
                { active: !active },
              );
              if (!sent.ok) return sent.message;
              close();
              setDone({
                title: active
                  ? `${name} ya no puede entrar en economic.`
                  : `${name} puede volver a entrar en economic.`,
              });
              router.refresh();
            }}
            extra={
              <button type="button" className="boton" onClick={close}>
                Cancelar
              </button>
            }
          >
            {null}
          </AdminForm>
        </Sheet>
      )}
    </>
  );
}
