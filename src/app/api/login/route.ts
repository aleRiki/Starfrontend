import { NextResponse } from 'next/server';
import { apiUrl } from '@/lib/api-url';
import { fromAnotherSite } from '@/lib/same-origin';

export async function POST(request: Request) {
  if (fromAnotherSite(request))
    return NextResponse.json(
      { message: 'Entra desde la propia web.' },
      { status: 403 },
    );
  // Un formulario de otra web no puede enviar JSON.
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return NextResponse.json(
      { message: 'Formato no admitido.' },
      { status: 415 },
    );
  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== 'object' ||
    !('email' in body) ||
    !('password' in body)
  ) {
    return NextResponse.json(
      { message: 'Completa el correo y la contraseña.' },
      { status: 400 },
    );
  }

  const { email, password } = body as { email: unknown; password: unknown };
  if (typeof email !== 'string' || typeof password !== 'string') {
    return NextResponse.json(
      { message: 'Credenciales inválidas.' },
      { status: 400 },
    );
  }

  const apiResponse = await fetch(apiUrl('/auth/login'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
  }).catch(() => null);

  if (!apiResponse?.ok) {
    return NextResponse.json(
      {
        message:
          apiResponse?.status === 429
            ? 'Demasiados intentos. Espera 15 minutos y vuelve a probar.'
            : 'No se pudo iniciar sesión. Revisa las credenciales o el estado de la API.',
      },
      { status: apiResponse?.status ?? 503 },
    );
  }

  const result: unknown = await apiResponse.json();
  if (
    !result ||
    typeof result !== 'object' ||
    !('access_token' in result) ||
    typeof result.access_token !== 'string'
  ) {
    return NextResponse.json(
      { message: 'La API devolvió una respuesta de autenticación inválida.' },
      { status: 502 },
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set('apiword_access_token', result.access_token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
  return response;
}
