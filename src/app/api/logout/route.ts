import { NextResponse } from 'next/server';
import { fromAnotherSite } from '@/lib/same-origin';

export async function POST(request: Request) {
  if (fromAnotherSite(request))
    return NextResponse.json({ ok: false }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set('apiword_access_token', '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
