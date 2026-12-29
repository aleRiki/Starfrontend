'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  count,
  longDate,
  roleOf,
  ROLES,
  send,
  type Access,
  type Administration,
  type AdminInvitation,
  type AdminPerson,
  type AdminVenue,
  type RoleId,
} from '@/lib/administration';
import type { AdministrationState } from '@/lib/load-administration';
import {
  AdminForm,
  ChoiceGroup,
  RolePanels,
  Sheet,
  TextField,
  type Errors,
} from './hoja';
import { AdminPage, DoneNotice, type Done } from './marco';

export function PeopleAdmin({ state }: { state: AdministrationState }) {
  return (
    <AdminPage state={state}>{(data) => <People data={data} />}</AdminPage>
  );
}

type Row =
  | { kind: 'persona'; key: string; person: AdminPerson }
  | { kind: 'invitacion'; key: string; invitation: AdminInvitation };
type Secret = { token: string; expiresAt: string };
type Open =
  | { kind: 'invitar' }
  | { kind: 'enlace'; email: string; link: string; expiresAt: string }
  | { kind: 'acceso' | 'quitar'; person: AdminPerson }
  | { kind: 'invitacion' | 'cancelar'; invitation: AdminInvitation };

const contentOf = (row: Row) =>
  row.kind === 'persona' ? row.person : row.invitation;

function People({ data }: { data: Administration }) {
  const router = useRouter();
  const [open, setOpen] = useState<Open | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const { venues, people, invitations, organization } = data;
  const close = () => setOpen(null);
  const show = (next: Open) => {
    setDone(null);
    setOpen(next);
  };
  const finish = (result: Done) => {
    setOpen(null);
    setDone(result);
    router.refresh();
  };
  /** El código viaja tras #: así no llega a ningún servidor al abrir el enlace. */
  const showLink = (email: string, { token, expiresAt }: Secret) => {
    setOpen({
      kind: 'enlace',
      email,
      expiresAt,
      link: `${window.location.origin}/invitacion#${token}`,
    });
    router.refresh();
  };

  const rows: Row[] = [
    ...people.map((person): Row => ({
      kind: 'persona',
      key: `p${person.id}`,
      person,
    })),
    ...invitations.map((invitation): Row => ({
      kind: 'invitacion',
      key: `i${invitation.id}`,
      invitation,
    })),
  ];
  const wanted = query.trim().toLocaleLowerCase('es');
  const shown = rows.filter((row) => {
    const item = contentOf(row);
    const name = row.kind === 'persona' ? row.person.name : '';
    return (
      (!role || item.role === role) &&
      `${name} ${item.email}`.toLocaleLowerCase('es').includes(wanted)
    );
  });

  return (
    <>
      <div className="cabeza">
        <div>
          <h1>Personas</h1>
          <p className="frase">
            Quién entra a {organization.name} y qué puede ver cada uno.
          </p>
        </div>
        <button
          type="button"
          className="boton lleno"
          onClick={() => show({ kind: 'invitar' })}
        >
          Invitar persona
        </button>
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
          <label htmlFor="filtro-rol">Rol</label>
          <select
            id="filtro-rol"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="">Todos los roles</option>
            {ROLES.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <p className="cuenta" role="status">
          {shown.length} de {count(rows.length, 'persona', 'personas')}
        </p>
      </div>
      <div className="tarjeta">
        {shown.length === 0 ? (
          <div className="vacio">
            <h2>Nadie coincide con la búsqueda</h2>
            <p>Prueba con otro nombre o quita los filtros.</p>
            <button
              type="button"
              className="boton"
              onClick={() => {
                setQuery('');
                setRole('');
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
                <th scope="col">Rol y paneles</th>
                <th scope="col">Locales</th>
                <th scope="col">Estado</th>
                <th scope="col">
                  <span className="solo">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <PersonRow
                  key={row.key}
                  row={row}
                  venues={venues}
                  onOpen={show}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      {open?.kind === 'invitar' && (
        <Sheet title="Invitar persona" onClose={close}>
          <AccessForm
            venues={venues}
            submit="Crear invitación"
            askEmail
            save={async (access, email) => {
              const sent = await send<Secret>(
                'POST',
                'administration/invitations',
                { email, ...access },
              );
              if (!sent.ok) return sent.message;
              showLink(email, sent.data);
            }}
          />
        </Sheet>
      )}

      {open?.kind === 'enlace' && (
        <Sheet title="Envía este enlace" onClose={close}>
          <InvitationLink {...open} onDone={close} />
        </Sheet>
      )}

      {open?.kind === 'acceso' && (
        <Sheet title={`Acceso de ${open.person.name}`} onClose={close}>
          <AccessForm
            venues={venues}
            submit="Guardar acceso"
            current={open.person}
            save={async (access) => {
              const { id, name } = open.person;
              const sent = await send(
                'PUT',
                `administration/people/${id}`,
                access,
              );
              if (!sent.ok) return sent.message;
              finish({
                title: `Se guardó el acceso de ${name}.`,
                detail: 'El cambio vale desde ahora.',
              });
            }}
            extra={
              <button
                type="button"
                className="enlace peligro"
                onClick={() => setOpen({ kind: 'quitar', person: open.person })}
              >
                Quitar acceso
              </button>
            }
          />
        </Sheet>
      )}

      {open?.kind === 'quitar' && (
        <Confirm
          title={`¿Quitar el acceso a ${open.person.name}?`}
          text={`No podrá volver a entrar a ${organization.name}. Puedes invitar de nuevo a esta persona cuando quieras.`}
          yes="Quitar acceso"
          no="Mantener acceso"
          onClose={close}
          run={async () => {
            const { id, name } = open.person;
            const sent = await send('DELETE', `administration/people/${id}`);
            if (!sent.ok) return sent.message;
            finish({ title: `${name} ya no tiene acceso.` });
          }}
        />
      )}

      {open?.kind === 'invitacion' && (
        <Sheet title={`Invitación de ${open.invitation.email}`} onClose={close}>
          <p className="sub">
            Todavía no creó su cuenta. Si perdió el enlace, crea uno nuevo: el
            anterior dejará de funcionar.
          </p>
          <AdminForm
            submit="Crear enlace nuevo"
            save={async () => {
              const { id, email } = open.invitation;
              const sent = await send<Secret>(
                'POST',
                `administration/invitations/${id}/renew`,
              );
              if (!sent.ok) return sent.message;
              showLink(email, sent.data);
            }}
            extra={
              <button
                type="button"
                className="enlace peligro"
                onClick={() =>
                  setOpen({ kind: 'cancelar', invitation: open.invitation })
                }
              >
                Cancelar invitación
              </button>
            }
          />
        </Sheet>
      )}

      {open?.kind === 'cancelar' && (
        <Confirm
          title={`¿Cancelar la invitación a ${open.invitation.email}?`}
          text="El enlace que recibió dejará de funcionar."
          yes="Cancelar invitación"
          no="Mantener invitación"
          onClose={close}
          run={async () => {
            const { id, email } = open.invitation;
            const sent = await send(
              'DELETE',
              `administration/invitations/${id}`,
            );
            if (!sent.ok) return sent.message;
            finish({ title: `Se canceló la invitación a ${email}.` });
          }}
        />
      )}
    </>
  );
}

function PersonRow({
  row,
  venues,
  onOpen,
}: {
  row: Row;
  venues: AdminVenue[];
  onOpen: (open: Open) => void;
}) {
  const item = contentOf(row);
  const person = row.kind === 'persona' ? row.person : null;
  const where =
    item.venueIds === null
      ? 'Todos los locales'
      : venues
          .filter(({ id }) => item.venueIds!.includes(id))
          .map(({ name }) => name)
          .join(', ') || 'Ningún local';
  return (
    <tr>
      <th scope="row">
        <b>
          {person ? person.name : item.email}
          {person?.you && ' (tú)'}
        </b>
        <small>{person ? item.email : 'Aún no creó su cuenta'}</small>
      </th>
      <td>
        {roleOf(item.role)?.name ?? 'Sin rol'}
        <RolePanels role={item.role} />
      </td>
      <td>{where}</td>
      <td>
        {row.kind === 'invitacion' ? (
          <InvitationState invitation={row.invitation} />
        ) : row.person.isActive ? (
          <span className="sello">Activa</span>
        ) : (
          <span className="sello gris">Sin activar</span>
        )}
      </td>
      <td className="fin">
        {person?.you ? (
          <small>Otro administrador puede cambiar tu acceso</small>
        ) : (
          <button
            type="button"
            className="enlace"
            onClick={() =>
              onOpen(
                row.kind === 'persona'
                  ? { kind: 'acceso', person: row.person }
                  : { kind: 'invitacion', invitation: row.invitation },
              )
            }
          >
            {person ? 'Cambiar acceso' : 'Ver invitación'}
            <span className="solo"> de {person?.name ?? item.email}</span>
          </button>
        )}
      </td>
    </tr>
  );
}

function InvitationState({ invitation }: { invitation: AdminInvitation }) {
  // La fecha la compara el servidor al aceptar; aquí solo se informa.
  const [now] = useState(() => Date.now());
  const expired = Date.parse(invitation.expiresAt) <= now;
  return (
    <>
      <span className="sello" data-mal="">
        {expired ? 'Invitación vencida' : 'Invitación pendiente'}
      </span>
      <small>
        {expired ? 'Venció' : 'Vence'} el {longDate(invitation.expiresAt)}
      </small>
    </>
  );
}

function Confirm({
  title,
  text,
  yes,
  no,
  run,
  onClose,
}: {
  title: string;
  text: string;
  yes: string;
  no: string;
  run: () => Promise<string | void>;
  onClose: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="sub">{text}</p>
      <AdminForm
        submit={yes}
        danger
        save={run}
        extra={
          <button type="button" className="boton" onClick={onClose}>
            {no}
          </button>
        }
      />
    </Sheet>
  );
}

function InvitationLink({
  email,
  link,
  expiresAt,
  onDone,
}: {
  email: string;
  link: string;
  expiresAt: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState('');
  return (
    <div className="enlace-nuevo">
      <p>
        Mándaselo a <b>{email}</b> por correo o por mensaje. Con él creará su
        contraseña. Sirve una sola vez y vence el {longDate(expiresAt)}.
      </p>
      <label htmlFor="enlace-invitacion">Enlace de la invitación</label>
      <input
        id="enlace-invitacion"
        readOnly
        value={link}
        onFocus={(event) => event.target.select()}
      />
      <p className="sub">
        Cópialo ahora: por seguridad no se vuelve a mostrar. Si lo pierdes,
        podrás crear otro.
      </p>
      <div className="acciones">
        <button
          type="button"
          className="boton lleno"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied('Enlace copiado.');
            } catch {
              setCopied('No se pudo copiar solo. Selecciónalo y cópialo.');
            }
          }}
        >
          Copiar enlace
        </button>
        <button type="button" className="boton" onClick={onDone}>
          Listo
        </button>
        <span role="status">{copied}</span>
      </div>
    </div>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Rol y locales; al invitar, también el correo. */
function AccessForm({
  venues,
  current,
  askEmail = false,
  submit,
  save,
  extra,
}: {
  venues: AdminVenue[];
  current?: Pick<AdminPerson, 'role' | 'venueIds'>;
  askEmail?: boolean;
  submit: string;
  save: (access: Access, email: string) => Promise<string | void>;
  extra?: React.ReactNode;
}) {
  const [role, setRole] = useState<string>(current?.role ?? '');
  const [some, setSome] = useState(Boolean(current?.venueIds));
  const scope = roleOf(role)?.venues;
  const choosing = scope === 'asignados' || (scope === 'elegir' && some);
  const options = venues.filter(({ isActive }) => isActive);
  return (
    <AdminForm
      submit={submit}
      extra={extra}
      validate={(form) => {
        const errors: Errors = {};
        if (askEmail && !EMAIL.test(String(form.get('correo')).trim()))
          errors.correo = 'Escribe un correo completo, como nombre@empresa.com';
        if (!role) errors.rol = 'Elige un rol';
        if (choosing && form.getAll('local').length === 0)
          errors.donde = 'Elige al menos un local';
        return errors;
      }}
      save={(form) =>
        save(
          {
            role: role as RoleId,
            venueIds: choosing ? form.getAll('local').map(Number) : null,
          },
          String(form.get('correo') ?? '')
            .trim()
            .toLowerCase(),
        )
      }
    >
      {askEmail && (
        <TextField
          name="correo"
          label="Correo"
          type="email"
          hint="Será su usuario para entrar."
        />
      )}
      <ChoiceGroup name="rol" legend="Rol">
        <div className="opciones">
          {ROLES.map(({ id, name, what }) => (
            <label key={id} className="opcion">
              <input
                type="radio"
                name="rol"
                value={id}
                checked={role === id}
                aria-labelledby={`rol-${id}`}
                aria-describedby={`que-${id}`}
                onChange={() => setRole(id)}
              />
              <span>
                <b id={`rol-${id}`}>{name}</b>
                <span id={`que-${id}`}>
                  <small>{what}</small>
                  <RolePanels role={id} all />
                </span>
              </span>
            </label>
          ))}
        </div>
      </ChoiceGroup>
      {scope && scope !== 'todos' && (
        <ChoiceGroup name="donde" legend="Qué locales verá">
          {scope === 'elegir' && (
            <div className="opciones">
              <label className="opcion">
                <input
                  type="radio"
                  name="alcance"
                  checked={!some}
                  onChange={() => setSome(false)}
                />
                <span>
                  <b>Todos</b>
                  <small>También los que crees más adelante.</small>
                </span>
              </label>
              <label className="opcion">
                <input
                  type="radio"
                  name="alcance"
                  checked={some}
                  onChange={() => setSome(true)}
                />
                <span>
                  <b>Solo algunos</b>
                </span>
              </label>
            </div>
          )}
          {choosing && (
            <div className="casillas">
              {options.map(({ id, name }) => (
                <label key={id}>
                  <input
                    type="checkbox"
                    name="local"
                    value={id}
                    defaultChecked={current?.venueIds?.includes(id)}
                  />
                  {name}
                </label>
              ))}
            </div>
          )}
        </ChoiceGroup>
      )}
    </AdminForm>
  );
}
