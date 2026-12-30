// Administración de mentira. Cada token que empieza por «admin» tiene la suya,
// así las pruebas no se mezclan.
const organizations = new Map();
const invitations = new Map();
let nextId = 500;

const venue = (id, name, type, extra) => ({
  id,
  companyId: 10,
  name,
  type,
  address: 'Rambla República del Perú 1000',
  isActive: true,
  hasSales: true,
  ...extra,
});
const person = (id, name, role, venueIds = null) => ({
  id,
  name,
  email: `persona${id}@ejemplo.uy`,
  role,
  venueIds,
  isActive: true,
  you: id === 1,
});

function create(token) {
  const empty = token.startsWith('admin-vacio');
  return {
    organization: { id: 1, name: 'Grupo Rambla' },
    companies: empty
      ? []
      : [
          { id: 10, name: 'Rambla Gastronomía S.A.' },
          { id: 11, name: 'Noche del Puerto S.R.L.' },
        ],
    venues: empty
      ? []
      : [
          venue(1, 'Parrilla del Puerto', 'restaurante'),
          venue(2, 'Café de la Rambla', 'cafeteria', { hasSales: false }),
          venue(3, 'Bar de la Ciudad Vieja', 'bar', { isActive: false }),
        ],
    people: empty
      ? [person(1, 'Ana Prueba', 'admin')]
      : [
          person(1, 'Ana Prueba', 'admin'),
          person(2, 'Bruno Prueba', 'ventas', [2]),
          person(3, 'Carla Prueba', 'user', [1]),
        ],
    invitations: [],
    canDeleteClients: token.startsWith('admin-super'),
    systems: [
      {
        name: 'Ana Prueba',
        email: 'persona1@ejemplo.uy',
        starboardsilver: true,
        economic: { user: 1, active: true },
      },
      {
        name: 'Bruno Prueba',
        email: 'persona2@ejemplo.uy',
        starboardsilver: true,
        economic: null,
      },
      {
        name: 'Familia Prueba',
        email: 'familia@ejemplo.uy',
        starboardsilver: null,
        economic: { user: 9, active: true },
      },
    ],
    clients: token.startsWith('admin-super-sin-clientes')
      ? []
      : [
          ...(token.startsWith('admin-super-espacios')
            ? [
                {
                  id: 73,
                  name: ' Bar Con Espacios ',
                  venues: 1,
                  from: null,
                  to: null,
                },
              ]
            : []),
          {
            id: 71,
            name: 'Bar del Muelle',
            venues: 1,
            from: '2026-03-02',
            to: '2026-10-18',
          },
          { id: 72, name: 'Grupo Rambla', venues: 3, from: null, to: null },
        ],
  };
}

export function administration(request, send) {
  const path = request.url;
  const isPublic = path.startsWith('/invitations/');
  if (!isPublic && !/^\/(administration|companies|venue)(\/|$)/.test(path))
    return false;
  const token = (request.headers.authorization ?? '').replace('Bearer ', '');
  let text = '';
  request.on('data', (chunk) => (text += chunk));
  request.on('end', () => {
    const body = text ? JSON.parse(text) : {};
    if (isPublic) return invitation(path, body, send);
    if (!token.startsWith('admin')) return send(403);
    if (!organizations.has(token)) organizations.set(token, create(token));
    const own = organizations.get(token);
    if (
      /^\/administration\/(clients|systems)/.test(path) &&
      !own.canDeleteClients
    )
      return send(403);
    if (request.method === 'GET' && path === '/administration/clients')
      return send(200, own.clients);
    if (request.method === 'GET' && path === '/administration/systems')
      return send(200, own.systems);
    if (request.method === 'GET')
      return token.includes('falla-lectura') ? send(500) : send(200, own);
    if (token.includes('falla')) return send(500);
    change(own, request.method, path, body, send);
  });
  return true;
}

function change(own, method, path, body, send) {
  // Como la API: solo quien administra ve todos los locales.
  if (
    'venueIds' in body &&
    (body.role === 'admin') !== (body.venueIds === null)
  )
    return send(400, { message: 'Elige al menos un local' });
  const id = Number(/\/(\d+)/.exec(path)?.[1]);
  const secret = () => {
    const code = `codigo-${nextId++}`;
    return {
      token: code,
      expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    };
  };
  if (path === '/companies') {
    own.companies.push({ id: nextId++, name: body.name });
  } else if (path === '/venue') {
    own.venues.push(
      venue(nextId++, body.name, body.type, { ...body, hasSales: false }),
    );
  } else if (path.startsWith('/venue/')) {
    Object.assign(
      own.venues.find((item) => item.id === id),
      body,
    );
  } else if (path.startsWith('/administration/people/')) {
    if (method === 'DELETE')
      own.people = own.people.filter((item) => item.id !== id);
    else
      Object.assign(
        own.people.find((item) => item.id === id),
        body,
      );
  } else if (path.startsWith('/administration/systems/')) {
    own.systems.find((item) => item.economic?.user === id).economic.active =
      body.active;
  } else if (path.startsWith('/administration/clients/')) {
    if (own.clients.find((item) => item.id === id)?.name !== body.name)
      return send(400, { message: 'El nombre no coincide' });
    own.clients = own.clients.filter((item) => item.id !== id);
  } else if (path === '/administration/invitations') {
    if (own.people.some(({ email }) => email === body.email))
      return send(409, { message: 'Esa persona ya está en la lista' });
    const { token, expiresAt } = secret();
    const created = { id: nextId++, ...body, expiresAt };
    own.invitations.push(created);
    invitations.set(token, { own, created });
    return send(201, { id: created.id, token, expiresAt });
  } else if (path.endsWith('/renew')) {
    const { token, expiresAt } = secret();
    return send(201, { id, token, expiresAt });
  } else {
    own.invitations = own.invitations.filter((item) => item.id !== id);
  }
  send(200, { ok: true });
}

function invitation(path, body, send) {
  if (body.token === 'fijo-cuenta' || body.token === 'fijo-nueva') {
    if (path.endsWith('look'))
      return send(200, {
        organization: 'Grupo Rambla',
        email: 'invitada@ejemplo.uy',
        role: 'user',
        venues: ['Café de la Rambla'],
        hasAccount: body.token === 'fijo-cuenta',
      });
    if (body.password === 'clave-equivocada')
      return send(401, {
        message: 'Esa no es la contraseña de tu cuenta de StarboardSilver',
      });
    if (body.password === 'clave-bloqueada') return send(429);
    return send(200, { email: 'invitada@ejemplo.uy' });
  }
  const found = invitations.get(body.token);
  if (!found)
    return send(404, { message: 'Este enlace venció o ya se usó. Pide otro.' });
  send(200, {
    organization: found.own.organization.name,
    email: found.created.email,
    role: found.created.role,
    venues: null,
    hasAccount: false,
  });
}
