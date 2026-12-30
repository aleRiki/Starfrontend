import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { apiUrl } from '@/lib/api-url';
import { fromAnotherSite } from '@/lib/same-origin';
import { SESSION_COOKIE } from '@/lib/session';

/** Solo pasan estas rutas de la API, con estos datos. */
const ROUTES: ReadonlyArray<{
  match: RegExp;
  to: `/${string}`;
  fields?: readonly string[];
}> = [
  {
    match: /^POST companies$/,
    to: '/companies',
    fields: ['name', 'taxId', 'organizationId'],
  },
  {
    match: /^POST venues$/,
    to: '/venue',
    fields: ['name', 'type', 'address', 'companyId', 'organizationId'],
  },
  {
    match: /^PATCH venues\/(\d+)$/,
    to: '/venue/$1',
    fields: ['name', 'type', 'address', 'companyId', 'isActive'],
  },
  {
    match: /^PUT people\/(\d+)$/,
    to: '/administration/people/$1',
    fields: ['role', 'venueIds'],
  },
  { match: /^DELETE people\/(\d+)$/, to: '/administration/people/$1' },
  {
    match: /^POST invitations$/,
    to: '/administration/invitations',
    fields: ['email', 'role', 'venueIds'],
  },
  {
    match: /^POST invitations\/(\d+)\/renew$/,
    to: '/administration/invitations/$1/renew',
  },
  {
    match: /^PATCH systems\/(\d+)$/,
    to: '/administration/systems/$1',
    fields: ['active'],
  },
  {
    match: /^DELETE clients\/(\d+)$/,
    to: '/administration/clients/$1',
    fields: ['name'],
  },
  {
    match: /^DELETE invitations\/(\d+)$/,
    to: '/administration/invitations/$1',
  },
];

const MESSAGES: Record<number, string> = {
  400: 'Revisa los datos: hay alguno que no se aceptó.',
  401: 'Tu sesión ya no es válida. Vuelve a entrar.',
  403: 'Tu cuenta no puede hacer este cambio.',
  404: 'Eso ya no existe. Recarga la página.',
};
const fail = (status: number, message = MESSAGES[status]) =>
  NextResponse.json(
    {
      message:
        message ??
        'No se pudo guardar. Tus datos siguen aquí: vuelve a intentarlo.',
    },
    { status },
  );

async function forward(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  if (fromAnotherSite(request))
    return fail(403, 'Haz los cambios desde la propia web.');
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return fail(415, 'Formato no admitido.');
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return fail(401);

  const asked = `${request.method} ${(await params).path.join('/')}`;
  const route = ROUTES.find(({ match }) => match.test(asked));
  if (!route) return fail(404);
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body || typeof body !== 'object') return fail(400);

  const response = await fetch(
    apiUrl(asked.replace(route.match, route.to) as `/${string}`),
    {
      method: request.method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(route.fields && { 'content-type': 'application/json' }),
      },
      body: route.fields
        ? JSON.stringify(
            Object.fromEntries(
              route.fields
                .filter((field) => body[field] !== undefined)
                .map((field) => [field, body[field]]),
            ),
          )
        : undefined,
      cache: 'no-store',
    },
  ).catch(() => null);
  if (!response) return fail(503);
  const answer = (await response.json().catch(() => null)) as {
    message?: unknown;
    token?: string;
    expiresAt?: string;
  } | null;
  if (response.ok)
    return NextResponse.json({
      ok: true,
      token: answer?.token,
      expiresAt: answer?.expiresAt,
    });
  // Los motivos de la administración están escritos para leerse; el resto, no.
  return fail(
    response.status,
    route.to.startsWith('/administration') &&
      typeof answer?.message === 'string' &&
      response.status !== 401 &&
      response.status < 500
      ? answer.message
      : undefined,
  );
}

export { forward as DELETE, forward as PATCH, forward as POST, forward as PUT };
