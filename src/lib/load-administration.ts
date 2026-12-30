import { cookies } from 'next/headers';
import type {
  Administration,
  PersonSystems,
  StoredClient,
} from './administration';
import { apiUrl } from './api-url';
import { SESSION_COOKIE } from './session';

export type Loaded<T> = T | 'sin-permiso' | 'sesion-caducada' | 'error';
export type AdministrationState = Loaded<Administration>;

async function load<T>(path: `/${string}`): Promise<Loaded<T>> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // Sin sesión, el marco ya muestra la entrada en lugar de la página.
  if (!token) return 'sin-permiso';
  const response = await fetch(apiUrl(path), {
    headers: { authorization: `Bearer ${token}` },
    cache: 'no-store',
  }).catch(() => null);
  if (response?.status === 401) return 'sesion-caducada';
  if (response?.status === 403) return 'sin-permiso';
  return response?.ok ? ((await response.json()) as T) : 'error';
}

export const loadAdministration = () => load<Administration>('/administration');
export const loadSystems = () =>
  load<PersonSystems[]>('/administration/systems');
export const loadClients = () =>
  load<StoredClient[]>('/administration/clients');
