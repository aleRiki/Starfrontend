import { cookies } from 'next/headers';
import type { Administration } from './administration';
import { apiUrl } from './api-url';
import { SESSION_COOKIE } from './session';

export type AdministrationState = Administration | 'sin-permiso' | 'error';

export async function loadAdministration(): Promise<AdministrationState> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // Sin sesión, el marco ya muestra la entrada en lugar de la página.
  if (!token) return 'sin-permiso';
  const response = await fetch(apiUrl('/administration'), {
    headers: { authorization: `Bearer ${token}` },
    cache: 'no-store',
  }).catch(() => null);
  if (response?.status === 403 || response?.status === 401)
    return 'sin-permiso';
  return response?.ok ? ((await response.json()) as Administration) : 'error';
}
