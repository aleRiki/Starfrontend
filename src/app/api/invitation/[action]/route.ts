import { NextResponse } from 'next/server';
import { apiUrl } from '@/lib/api-url';
import { fromAnotherSite } from '@/lib/same-origin';
import { setSession } from '@/lib/session';

const FIELDS: Record<string, readonly string[]> = {
  look: ['token'],
  accept: ['token', 'firstName', 'lastName', 'password'],
};
const MESSAGES: Record<number, string> = {
  429: 'Demasiados intentos. Espera 15 minutos y vuelve a probar.',
};
const fail = (status: number, message?: string) =>
  NextResponse.json(
    {
      message:
        message ??
        MESSAGES[status] ??
        'No se pudo continuar. Vuelve a intentarlo en un momento.',
    },
    { status },
  );
const post = (path: `/${string}`, body: object) =>
  fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  }).catch(() => null);

/** Ver una invitación o aceptarla. Al aceptarla, la persona ya queda dentro. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  if (fromAnotherSite(request))
    return fail(403, 'Acepta la invitación desde la propia web.');
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return fail(415, 'Formato no admitido.');
  const { action } = await params;
  if (!Object.hasOwn(FIELDS, action)) return fail(404);
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body || typeof body !== 'object') return fail(400);

  const response = await post(
    `/invitations/${action}`,
    Object.fromEntries(
      FIELDS[action]
        .filter((field) => body[field] !== undefined)
        .map((field) => [field, body[field]]),
    ),
  );
  if (!response) return fail(503);
  const answer = (await response.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!response.ok)
    return fail(
      response.status,
      response.status < 429 && typeof answer?.message === 'string'
        ? answer.message
        : undefined,
    );
  if (action === 'look') return NextResponse.json(answer);

  const login = await post('/auth/login', {
    email: answer?.email,
    password: body.password,
  });
  const session = login?.ok
    ? ((await login.json()) as { access_token?: unknown })
    : null;
  const result = NextResponse.json({ ok: true });
  if (typeof session?.access_token === 'string')
    setSession(result, session.access_token);
  return result;
}
