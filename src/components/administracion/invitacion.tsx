'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { roleOf, send } from '@/lib/administration';
import { LogoIcon } from '../icons';
import { Landscape } from '../landscape';
import { AdminForm, RolePanels, TextField, type Errors } from './hoja';

interface Invitation {
  organization: string;
  email: string;
  role: string;
  venues: string[] | null;
  hasAccount: boolean;
}
type State =
  | { kind: 'cargando' }
  | { kind: 'no-sirve'; message: string }
  | { kind: 'lista'; token: string; invitation: Invitation };

const MIN_PASSWORD = 12;

/** Lo que abre la persona invitada: a qué entra y su contraseña. */
export function AcceptInvitation() {
  const [state, setState] = useState<State>({ kind: 'cargando' });
  useEffect(() => {
    const look = async () => {
      const token = window.location.hash.slice(1);
      const sent = token
        ? await send<Invitation>('POST', 'invitation/look', { token })
        : null;
      setState(
        sent?.ok
          ? { kind: 'lista', token, invitation: sent.data }
          : {
              kind: 'no-sirve',
              message:
                sent?.message ??
                'Al enlace le falta una parte. Ábrelo completo, tal como lo recibiste.',
            },
      );
    };
    void look();
    // Pegar otro enlace en la misma pestaña solo cambia lo que va tras #.
    window.addEventListener('hashchange', look);
    return () => window.removeEventListener('hashchange', look);
  }, []);

  return (
    <main className="paneles entrada invitacion" data-p="resumen">
      <Landscape panel="resumen" />
      <div className="lema">
        <LogoIcon />
        <p className="nombre">
          Starboard
          <wbr />
          Silver
        </p>
      </div>
      <section>
        {state.kind === 'cargando' && (
          <p role="status">Buscando tu invitación…</p>
        )}
        {state.kind === 'no-sirve' && (
          <div role="alert">
            <h1>No podemos abrir esta invitación</h1>
            <p className="sub">{state.message}</p>
          </div>
        )}
        {state.kind === 'lista' && <AcceptForm key={state.token} {...state} />}
      </section>
    </main>
  );
}

function AcceptForm({
  token,
  invitation: { organization, email, role, venues, hasAccount },
}: {
  token: string;
  invitation: Invitation;
}) {
  const router = useRouter();
  return (
    <>
      <h1>Te invitaron a {organization}</h1>
      <div className="rol">
        <b>{roleOf(role)?.name}</b>{' '}
        {venues ? `en ${venues.join(', ')}` : 'en todos los locales'}
        <RolePanels role={role} />
      </div>
      <p className="sub">
        Entrarás con <b>{email}</b>
        {hasAccount && '. Ese correo ya tiene cuenta: usa su contraseña'}.
      </p>
      <AdminForm
        submit={hasAccount ? 'Aceptar y entrar' : 'Crear cuenta y entrar'}
        validate={(form) => {
          const errors: Errors = {};
          const value = (name: string) => String(form.get(name) ?? '');
          if (!hasAccount && !value('nombre').trim())
            errors.nombre = 'Escribe tu nombre';
          if (!hasAccount && !value('apellido').trim())
            errors.apellido = 'Escribe tu apellido';
          if (hasAccount && !value('clave'))
            errors.clave = 'Escribe tu contraseña';
          if (!hasAccount && value('clave').length < MIN_PASSWORD)
            errors.clave = `Usa ${MIN_PASSWORD} caracteres o más`;
          return errors;
        }}
        save={async (form) => {
          const sent = await send('POST', 'invitation/accept', {
            token,
            password: form.get('clave'),
            ...(!hasAccount && {
              firstName: form.get('nombre'),
              lastName: form.get('apellido'),
            }),
          });
          if (!sent.ok) return sent.message;
          router.replace('/');
          router.refresh();
        }}
      >
        {!hasAccount && (
          <div className="dos">
            <TextField
              name="nombre"
              label="Nombre"
              autoComplete="given-name"
              maxLength={80}
            />
            <TextField
              name="apellido"
              label="Apellido"
              autoComplete="family-name"
              maxLength={80}
            />
          </div>
        )}
        <TextField
          name="clave"
          label={hasAccount ? 'Tu contraseña' : 'Crea tu contraseña'}
          type="password"
          autoComplete={hasAccount ? 'current-password' : 'new-password'}
          maxLength={72}
          hint={
            hasAccount
              ? undefined
              : `${MIN_PASSWORD} caracteres o más. Una frase es más fácil de recordar.`
          }
        />
      </AdminForm>
    </>
  );
}
