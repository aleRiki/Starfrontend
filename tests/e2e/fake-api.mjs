// API falsa para las pruebas de pantalla. El token recibido elige el escenario.
import http from 'node:http';
import { administration } from './fake-administration.mjs';
import { asRole, full, incomplete, overview, six } from './fake-data.mjs';

const failedOnce = new Set();
const closed = new Set();
const calls = new Map();
/** Objetivos guardados por cada token, para que las pruebas no se mezclen. */
const savedGoals = new Map();
const withSaved = (overview, token) => ({
  ...overview,
  venues: overview.venues.map((venue) => ({
    ...venue,
    goals: savedGoals.get(`${token} ${venue.id}`) ?? venue.goals,
  })),
});

http
  .createServer((request, response) => {
    const send = (status, body = {}) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (request.url === '/health') return send(200);
    if (request.url.startsWith('/__calls/'))
      return send(200, { calls: calls.get(request.url.slice(9)) ?? 0 });
    // Como la API al cambiar la clave: las sesiones abiertas dejan de valer.
    if (request.url.startsWith('/__close/')) {
      closed.add(request.url.slice(9));
      return send(200);
    }
    if (closed.has(request.headers.authorization?.replace('Bearer ', '')))
      return send(401);
    if (request.url === '/auth/login') {
      let body = '';
      request.on('data', (chunk) => (body += chunk));
      request.on('end', () =>
        body.includes('bloqueada@')
          ? send(429)
          : send(200, { access_token: 'ok' }),
      );
      return;
    }
    const goalsOf = /^\/demo-dashboard\/venues\/(\d+)\/goals$/.exec(
      request.url,
    );
    if (goalsOf && request.method === 'PUT') {
      const token = request.headers.authorization.replace('Bearer ', '');
      let body = '';
      request.on('data', (chunk) => (body += chunk));
      request.on('end', () => {
        if (token.includes('falla')) return send(500);
        if (!token.startsWith('ok')) return send(403);
        const goals = JSON.parse(body);
        savedGoals.set(`${token} ${goalsOf[1]}`, goals);
        send(200, goals);
      });
      return;
    }
    if (administration(request, send)) return;
    // Como la API real: cualquier otra dirección no existe.
    if (request.url !== '/demo-dashboard/overview') return send(404);

    const token = (request.headers.authorization ?? '').replace('Bearer ', '');
    calls.set(token, (calls.get(token) ?? 0) + 1);
    if (token.startsWith('admin-vacio')) return send(403);
    if (token.startsWith('admin-super-sin-paneles')) return send(403);
    // Los paneles fallan, pero la administración responde.
    if (token.startsWith('admin-super-503')) return send(503);
    if (token.startsWith('admin-super-404')) return send(404);
    if (token.startsWith('admin-cerrado'))
      return send(200, { ...overview([]), canAdminister: true });
    if (token === 'incompleto') return send(200, incomplete);
    if (token === 'incompleto-dos') {
      const [, bare] = incomplete.venues;
      return send(200, {
        ...incomplete,
        venues: incomplete.venues.map(({ id, name, slug }) => ({
          ...bare,
          id,
          name,
          slug,
        })),
      });
    }
    // Cordón tiene saldo, pero sus costos no han llegado.
    if (token === 'solo-saldo') {
      const [centro, cordon] = full.venues;
      return send(200, {
        ...full,
        venues: [
          centro,
          {
            ...cordon,
            purchases: undefined,
            finance: { ...cordon.finance, expenses: [], upcoming: [] },
            missing: ['costos'],
          },
        ],
      });
    }
    if (token === 'sin-ventas')
      return send(200, { ...overview([]), withoutSales: ['Bar Nuevo'] });
    if (token.startsWith('admin-super'))
      return send(200, {
        ...full,
        canAdminister: true,
        canDeleteClients: true,
      });
    if (token.startsWith('admin'))
      return send(200, { ...full, canAdminister: true });
    if (token.startsWith('ok')) return send(200, withSaved(full, token));
    if (token === 'seis') return send(200, { ...six, canEditGoals: true });
    if (token === 'ventas')
      return send(200, asRole(['resumen', 'ventas', 'salon']));
    if (token === 'finanzas')
      return send(200, asRole(['resumen', 'compras', 'ganancia', 'caja']));
    if (token === 'pierde') return send(200, overview([full.venues[1]]));
    if (token === 'cero') {
      const [closed] = full.venues;
      return send(
        200,
        overview([
          {
            ...closed,
            sales: 0,
            purchases: 0,
            tickets: 0,
            averageTicket: 0,
            shifts: closed.shifts.map((shift) => ({ ...shift, sales: 0 })),
            daily: [],
            finance: { ...closed.finance, expenses: [] },
          },
        ]),
      );
    }
    if (token === 'uno') return send(200, overview([full.venues[0]]));
    if (token === 'huecos')
      return send(
        200,
        overview([
          {
            ...full.venues[0],
            daily: full.venues[0].daily.filter(
              (day) => day.date !== '2026-11-10',
            ),
          },
        ]),
      );
    if (token === 'vacio') return send(200, overview([]));
    if (token === 'lento') return setTimeout(() => send(200, full), 2_500);
    if (token === 'caida') return request.socket.destroy();
    if (token.startsWith('recupera') && failedOnce.has(token))
      return send(200, full);
    if (token.startsWith('recupera')) {
      failedOnce.add(token);
      return send(500);
    }
    return send(Number(token) || 401);
  })
  .listen(Number(process.env.FAKE_API_PORT ?? 3199), '127.0.0.1');
