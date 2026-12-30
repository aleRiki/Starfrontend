'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { count, send, type StoredClient } from '@/lib/administration';
import type { Loaded } from '@/lib/load-administration';
import { AdminForm, Sheet, TextField, type Errors } from './hoja';
import { AdminPage, DoneNotice, type Done } from './marco';

export function ClientsAdmin({ state }: { state: Loaded<StoredClient[]> }) {
  return (
    <AdminPage
      state={state}
      forbidden={{
        title: 'Esta página es del super admin',
        detail:
          'Los datos guardados de un cliente solo los puede borrar el super admin.',
      }}
    >
      {(clients) => <Clients clients={clients} />}
    </AdminPage>
  );
}

const day = (date: string) =>
  new Intl.DateTimeFormat('es-UY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

function Clients({ clients }: { clients: StoredClient[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<StoredClient | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <div className="cabeza">
        <div>
          <h1>Clientes</h1>
          <p className="frase">
            Sus datos se guardan hasta que decidas borrarlos. Nada se borra
            solo.
          </p>
        </div>
      </div>
      <DoneNotice done={done} />
      <div className="tarjeta">
        {clients.length === 0 ? (
          <div className="vacio">
            <h2>No hay clientes en el almacén</h2>
            <p>
              Aquí aparecen los clientes dados de alta en el almacén. Si uno no
              tiene nada guardado, dice «Sin datos».
            </p>
          </div>
        ) : (
          <table className="lista">
            <thead>
              <tr>
                <th scope="col">Cliente</th>
                <th scope="col">Locales</th>
                <th scope="col">Datos guardados</th>
                <th scope="col">
                  <span className="solo">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.id}>
                  <th scope="row">
                    <b>{client.name}</b>
                  </th>
                  <td>{count(client.venues, 'local', 'locales')}</td>
                  <td>
                    {client.from && client.to
                      ? `Del ${day(client.from)} al ${day(client.to)}`
                      : 'Sin datos'}
                  </td>
                  <td className="fin">
                    <button
                      type="button"
                      className="enlace peligro"
                      onClick={() => {
                        setDone(null);
                        setOpen(client);
                      }}
                    >
                      Borrar datos
                      <span className="solo"> de {client.name}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <Sheet title={`¿Borrar los datos de ${open.name}?`} onClose={close}>
          <p className="sub">
            Se borran para siempre sus ventas, costos y saldos guardados: no se
            pueden recuperar. Las cuentas y los locales se conservan. Los datos
            de ejemplo de la demo vuelven a cargarse cuando se reinicia el
            sistema.
          </p>
          <AdminForm
            submit="Borrar para siempre"
            danger
            validate={(form): Errors =>
              String(form.get('nombre') ?? '').trim() === open.name.trim()
                ? {}
                : { nombre: `Escribe exactamente: ${open.name}` }
            }
            save={async () => {
              const { id, name } = open;
              const sent = await send(
                'DELETE',
                `administration/clients/${id}`,
                { name },
              );
              if (!sent.ok) return sent.message;
              close();
              setDone({ title: `Se borraron los datos de ${name}.` });
              router.refresh();
            }}
            extra={
              <button type="button" className="boton" onClick={close}>
                Conservar datos
              </button>
            }
          >
            <TextField
              name="nombre"
              label="Nombre del cliente"
              hint={`Para confirmar, escribe: ${open.name}`}
            />
          </AdminForm>
        </Sheet>
      )}
    </>
  );
}
