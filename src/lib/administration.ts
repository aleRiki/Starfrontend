import type { VenueType } from './dashboard';
import { PANELS, type PanelId } from './panels';

export interface AdminVenue {
  id: number;
  companyId: number;
  name: string;
  type: VenueType;
  address: string | null;
  isActive: boolean;
  hasSales: boolean;
}

export interface Access {
  role: RoleId;
  /** null son todos los locales: solo para quien administra. */
  venueIds: number[] | null;
}

export interface AdminPerson {
  id: number;
  name: string;
  email: string;
  role: RoleId | null;
  venueIds: number[] | null;
  isActive: boolean;
  you: boolean;
}

export interface AdminInvitation extends Access {
  id: number;
  email: string;
  expiresAt: string;
}

export interface Administration {
  organization: { id: number; name: string };
  companies: Array<{ id: number; name: string }>;
  venues: AdminVenue[];
  people: AdminPerson[];
  invitations: AdminInvitation[];
  canDeleteClients?: boolean;
}

/** Un cliente con datos guardados, tenga o no organización todavía. */
export interface StoredClient {
  id: number;
  name: string;
  venues: number;
  from: string | null;
  to: string | null;
}

/** A qué sistemas pertenece una persona. */
export interface PersonSystems {
  name: string;
  email: string;
  /** Si su usuario está activo aquí; null si no tiene. */
  starboardsilver: boolean | null;
  economic: { user: number; active: boolean } | null;
}

const ALL = PANELS.map(({ id }) => id);

/** Los roles que reparte una organización. La API aplica los mismos paneles. */
export const ROLES = [
  {
    id: 'admin',
    name: 'Administrador',
    what: 'Ve todo, crea locales e invita a personas.',
    panels: ALL,
    venues: 'todos',
  },
  {
    id: 'ceo',
    name: 'Dirección',
    what: 'Ve todos los paneles de sus locales y cambia los objetivos.',
    panels: ALL,
    venues: 'asignados',
  },
  {
    id: 'ventas',
    name: 'Ventas',
    what: 'Ve lo que se vende en sus locales, sin costos ni ganancia.',
    panels: ['resumen', 'ventas', 'salon'],
    venues: 'asignados',
  },
  {
    id: 'finanzas',
    name: 'Finanzas',
    what: 'Ve compras, ganancia y caja de sus locales.',
    panels: ['resumen', 'compras', 'ganancia', 'caja'],
    venues: 'asignados',
  },
  {
    id: 'user',
    name: 'Encargado de local',
    what: 'Ve el día a día de sus locales, sin ganancia ni caja.',
    panels: ['resumen', 'ventas', 'compras', 'salon'],
    venues: 'asignados',
  },
] as const satisfies ReadonlyArray<{
  id: string;
  name: string;
  what: string;
  panels: readonly PanelId[];
  venues: 'todos' | 'asignados';
}>;
export type RoleId = (typeof ROLES)[number]['id'];

export const roleOf = (id: string | null) =>
  ROLES.find((role) => role.id === id);

/** Ve este local: por su rol o porque lo tiene asignado. */
export const seesVenue = (
  { role, venueIds }: Pick<AdminPerson, 'role' | 'venueIds'>,
  venueId: number,
) => role !== null && (venueIds === null || venueIds.includes(venueId));

export const count = (total: number, one: string, many: string) =>
  `${total} ${total === 1 ? one : many}`;

export const longDate = (iso: string) =>
  new Intl.DateTimeFormat('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Montevideo',
  }).format(new Date(iso));

export type Sent<T> =
  { ok: true; data: T } | { ok: false; message: string; status: number };

/** Envía un cambio a esta web, que lo pasa a la API con la sesión. */
export async function send<T = unknown>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: object,
): Promise<Sent<T>> {
  const offline =
    'No se pudo guardar. Tus datos siguen aquí: revisa la conexión y vuelve a intentarlo.';
  try {
    const response = await fetch(`/api/${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
    // Sesión cerrada: al recargar, la web muestra la entrada con su aviso. En
    // la invitación no hay sesión y un 401 es una contraseña equivocada.
    if (response.status === 401 && !path.startsWith('invitation'))
      window.location.reload();
    const data = (await response.json().catch(() => null)) as
      (T & { message?: string }) | null;
    return response.ok
      ? { ok: true, data: data as T }
      : {
          ok: false,
          status: response.status,
          message: data?.message ?? offline,
        };
  } catch {
    return { ok: false, status: 0, message: offline };
  }
}
