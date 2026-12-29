'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  count,
  seesVenue,
  send,
  type Administration,
  type AdminVenue,
} from '@/lib/administration';
import { VENUE_TYPES } from '@/lib/dashboard';
import type { AdministrationState } from '@/lib/load-administration';
import { usePanelHref } from '../panel-shell';
import { AdminForm, SelectField, Sheet, TextField, type Errors } from './hoja';
import { AdminPage, DoneNotice, type Done } from './marco';

type Open =
  | { kind: 'empresa' }
  | { kind: 'crear'; companyId?: number }
  | { kind: 'editar' | 'cerrar'; venue: AdminVenue };

export function VenuesAdmin({ state }: { state: AdministrationState }) {
  return (
    <AdminPage state={state}>{(data) => <Venues data={data} />}</AdminPage>
  );
}

const text = (form: FormData, name: string) =>
  String(form.get(name) ?? '').trim();

function Venues({ data }: { data: Administration }) {
  const router = useRouter();
  const hrefFor = usePanelHref();
  const [open, setOpen] = useState<Open | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const { organization, companies, venues, people } = data;
  const finish = (result: Done) => {
    setOpen(null);
    setDone(result);
    router.refresh();
  };
  const show = (next: Open) => {
    setDone(null);
    setOpen(next);
  };
  const invite = {
    label: 'Ir a Personas',
    run: () => router.push(hrefFor('/personas')),
  };

  const reopen = async (venue: AdminVenue) => {
    const sent = await send('PATCH', `administration/venues/${venue.id}`, {
      isActive: true,
    });
    finish({
      title: sent.ok ? `Se reabrió ${venue.name}.` : sent.message,
    });
  };

  return (
    <>
      <div className="cabeza">
        <div>
          <h1>{venues.length ? 'Locales' : 'Prepara tu negocio'}</h1>
          <p className="frase">
            {venues.length
              ? `${organization.name}: ${count(companies.length, 'empresa', 'empresas')} y ${count(venues.length, 'local', 'locales')}.`
              : 'Tres pasos y tu equipo podrá entrar a sus paneles.'}
          </p>
        </div>
        {venues.length > 0 && (
          <button
            type="button"
            className="boton"
            onClick={() => show({ kind: 'empresa' })}
          >
            Crear empresa
          </button>
        )}
      </div>
      <DoneNotice done={done} />
      {venues.length === 0 ? (
        <FirstSteps
          company={companies[0]?.name}
          onCompany={() => show({ kind: 'empresa' })}
          onVenue={() => show({ kind: 'crear', companyId: companies[0]?.id })}
        />
      ) : (
        companies.map((company) => {
          const own = venues.filter(
            ({ companyId }) => companyId === company.id,
          );
          return (
            <section
              key={company.id}
              className="empresa"
              aria-labelledby={`empresa-${company.id}`}
            >
              <header>
                <h2 id={`empresa-${company.id}`}>{company.name}</h2>
                <p>{count(own.length, 'local', 'locales')}</p>
                <button
                  type="button"
                  className="boton"
                  onClick={() => show({ kind: 'crear', companyId: company.id })}
                >
                  Crear local
                  <span className="solo"> en {company.name}</span>
                </button>
              </header>
              <div className="tarjeta">
                {own.length === 0 ? (
                  <div className="vacio">
                    <h3>Esta empresa no tiene locales</h3>
                    <p>Crea el primero para poder asignarlo a tu equipo.</p>
                  </div>
                ) : (
                  <table className="lista">
                    <thead>
                      <tr>
                        <th scope="col">Local</th>
                        <th scope="col">Tipo</th>
                        <th scope="col">Estado</th>
                        <th scope="col">Quién lo ve</th>
                        <th scope="col">
                          <span className="solo">Acciones</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {own.map((venue) => (
                        <tr key={venue.id}>
                          <th scope="row">
                            <b>{venue.name}</b>
                            <small>{venue.address || 'Sin dirección'}</small>
                          </th>
                          <td>{VENUE_TYPES[venue.type]}</td>
                          <td>
                            <VenueState venue={venue} />
                          </td>
                          <td>
                            {count(
                              people.filter((person) =>
                                seesVenue(person, venue.id),
                              ).length,
                              'persona',
                              'personas',
                            )}
                          </td>
                          <td className="fin">
                            <button
                              type="button"
                              className="enlace"
                              onClick={() =>
                                venue.isActive
                                  ? show({ kind: 'editar', venue })
                                  : void reopen(venue)
                              }
                            >
                              {venue.isActive ? 'Editar' : 'Reabrir'}
                              <span className="solo"> {venue.name}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          );
        })
      )}

      {open?.kind === 'empresa' && (
        <Sheet title="Crear empresa" onClose={() => setOpen(null)}>
          <AdminForm
            submit="Crear empresa"
            validate={(form): Errors =>
              text(form, 'nombre') ? {} : { nombre: 'Escribe el nombre' }
            }
            save={async (form) => {
              const name = text(form, 'nombre');
              const sent = await send('POST', 'administration/companies', {
                name,
                taxId: text(form, 'rut') || undefined,
                organizationId: organization.id,
              });
              if (!sent.ok) return sent.message;
              finish({
                title: `Se creó la empresa ${name}.`,
                detail: 'Ahora puedes crear sus locales.',
              });
            }}
          >
            <TextField
              name="nombre"
              label="Nombre de la empresa"
              hint="Por ejemplo, la razón social con la que facturas."
            />
            <TextField name="rut" label="RUT" optional inputMode="numeric" />
          </AdminForm>
        </Sheet>
      )}

      {(open?.kind === 'crear' || open?.kind === 'editar') && (
        <VenueForm
          key={open.kind}
          data={data}
          venue={open.kind === 'editar' ? open.venue : undefined}
          companyId={
            open.kind === 'crear' ? open.companyId : open.venue.companyId
          }
          onClose={() => setOpen(null)}
          onRetire={(venue) => setOpen({ kind: 'cerrar', venue })}
          onSaved={(name, created) =>
            finish(
              created
                ? {
                    title: `Se creó el local ${name}.`,
                    detail:
                      'Aparecerá en los paneles cuando reciba sus primeras ventas.',
                    action: invite,
                  }
                : { title: `Se guardaron los cambios de ${name}.` },
            )
          }
        />
      )}

      {open?.kind === 'cerrar' && (
        <Sheet
          title={`¿Cerrar ${open.venue.name}?`}
          onClose={() => setOpen(null)}
        >
          <p className="sub">
            Dejará de aparecer en los paneles y no se podrá elegir para nadie.
            Sus ventas anteriores se conservan y podrás reabrirlo.
          </p>
          <AdminForm
            submit="Cerrar local"
            danger
            save={async () => {
              const { id, name } = open.venue;
              const sent = await send('PATCH', `administration/venues/${id}`, {
                isActive: false,
              });
              if (!sent.ok) return sent.message;
              finish({
                title: `Se cerró ${name}.`,
                detail: 'Sus datos se conservan.',
              });
            }}
            extra={
              <button
                type="button"
                className="boton"
                onClick={() => setOpen(null)}
              >
                Conservar local
              </button>
            }
          />
        </Sheet>
      )}
    </>
  );
}

function VenueState({ venue }: { venue: AdminVenue }) {
  if (!venue.isActive) return <span className="sello gris">Cerrado</span>;
  return venue.hasSales ? (
    <span className="sello">Recibiendo ventas</span>
  ) : (
    <span className="sello" data-mal="">
      Sin ventas todavía
    </span>
  );
}

function VenueForm({
  data: { organization, companies },
  venue,
  companyId,
  onClose,
  onRetire,
  onSaved,
}: {
  data: Administration;
  venue?: AdminVenue;
  companyId?: number;
  onClose: () => void;
  onRetire: (venue: AdminVenue) => void;
  onSaved: (name: string, created: boolean) => void;
}) {
  return (
    <Sheet
      title={venue ? `Editar ${venue.name}` : 'Crear local'}
      onClose={onClose}
    >
      <AdminForm
        submit={venue ? 'Guardar cambios' : 'Crear local'}
        validate={(form) => {
          const errors: Errors = {};
          if (!text(form, 'nombre')) errors.nombre = 'Escribe el nombre';
          if (!text(form, 'tipo')) errors.tipo = 'Elige el tipo de local';
          if (!text(form, 'empresa')) errors.empresa = 'Elige la empresa';
          return errors;
        }}
        save={async (form) => {
          const name = text(form, 'nombre');
          const company = Number(form.get('empresa'));
          const values = {
            name,
            type: text(form, 'tipo'),
            address: text(form, 'direccion'),
          };
          const sent = venue
            ? await send('PATCH', `administration/venues/${venue.id}`, {
                ...values,
                ...(company !== venue.companyId && { companyId: company }),
              })
            : await send('POST', 'administration/venues', {
                ...values,
                companyId: company,
                organizationId: organization.id,
              });
          if (!sent.ok) return sent.message;
          onSaved(name, !venue);
        }}
        extra={
          venue && (
            <button
              type="button"
              className="enlace peligro"
              onClick={() => onRetire(venue)}
            >
              Cerrar este local
            </button>
          )
        }
      >
        <TextField
          name="nombre"
          label="Nombre del local"
          defaultValue={venue?.name}
        />
        <SelectField
          name="tipo"
          label="Tipo de local"
          options={Object.entries(VENUE_TYPES)}
          value={venue?.type}
        />
        <SelectField
          name="empresa"
          label="Empresa"
          options={companies.map(({ id, name }) => [id, name] as const)}
          value={companyId}
        />
        <TextField
          name="direccion"
          label="Dirección"
          optional
          defaultValue={venue?.address ?? ''}
        />
      </AdminForm>
    </Sheet>
  );
}

function FirstSteps({
  company,
  onCompany,
  onVenue,
}: {
  company?: string;
  onCompany: () => void;
  onVenue: () => void;
}) {
  return (
    <ol className="pasos">
      <li
        className={company ? 'listo' : undefined}
        aria-current={company ? undefined : 'step'}
      >
        <div>
          <h2>Crea tu empresa</h2>
          <p>
            {company
              ? `Listo: ${company}`
              : 'La razón social con la que facturas. Puedes tener varias.'}
          </p>
          {!company && (
            <button type="button" className="boton lleno" onClick={onCompany}>
              Crear empresa
            </button>
          )}
        </div>
      </li>
      <li aria-current={company ? 'step' : undefined}>
        <div>
          <h2>Crea tu primer local</h2>
          <p>El restaurante, bar o café que quieres seguir.</p>
          {company && (
            <button type="button" className="boton lleno" onClick={onVenue}>
              Crear local
            </button>
          )}
        </div>
      </li>
      <li>
        <div>
          <h2>Invita a tu equipo</h2>
          <p>Cada persona verá solo los paneles de su trabajo.</p>
        </div>
      </li>
    </ol>
  );
}
