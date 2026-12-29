import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { apiUrl } from '@/lib/api-url';
import { fromAnotherSite } from '@/lib/same-origin';

const MESSAGES: Record<number, string> = {
  400: 'Revisa los valores: la API no los aceptó.',
  401: 'Tu sesión ya no es válida. Vuelve a entrar.',
  403: 'Tu cuenta no puede cambiar los objetivos.',
};
const fail = (status: number, message = MESSAGES[status]) =>
  NextResponse.json(
    { message: message ?? 'No se pudo guardar. Inténtalo de nuevo.' },
    { status },
  );

/** Pasa los objetivos a la API con la sesión, que el navegador no puede leer. */
export async function PUT(request: Request) {
  if (fromAnotherSite(request))
    return fail(403, 'Cambia los objetivos desde la propia web.');
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return fail(415, 'Formato no admitido.');
  const token = (await cookies()).get('apiword_access_token')?.value;
  if (!token) return fail(401);
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const venueId = body?.venueId;
  if (!body || !Number.isSafeInteger(venueId)) return fail(400);
  const { sales, purchasesPer100, staffPer100 } = body;
  const response = await fetch(
    apiUrl(`/demo-dashboard/venues/${venueId as number}/goals`),
    {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ sales, purchasesPer100, staffPer100 }),
      cache: 'no-store',
    },
  ).catch(() => null);
  if (!response) return fail(503);
  return response.ok ? NextResponse.json({ ok: true }) : fail(response.status);
}
