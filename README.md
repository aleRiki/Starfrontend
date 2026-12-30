# Starfrontend

Web de **StarboardSilver**: ventas, compras, salón, ganancia y caja de pizzerías, restaurantes, bares y discotecas. Hoy funciona como demostración, con cifras inventadas.

Este repositorio contiene solo la web. El backend vive aparte, en el repositorio `api`.

## Tecnologías

- Next.js 16 (App Router) y React 19
- Redux Toolkit y React Redux
- TypeScript y Tailwind CSS 4
- Playwright y axe para las pruebas de pantalla

Las versiones exactas están en `package.json`.

## Empezar

Hace falta Node.js 22.18 o posterior y el backend en marcha.

```bash
npm ci
cp .env.example .env.local
npm run dev -- --port 3005
```

La web queda en `http://localhost:3005`.

### Con Docker

```bash
docker compose up --build
```

## Conexión con el backend

Solo hay que indicar su dirección:

| Cómo se ejecuta | Variable | Valor por defecto |
|---|---|---|
| `npm run dev` o `npm start` | `API_BASE_URL` | `http://localhost:3100` |
| Docker Compose | `WEB_API_BASE_URL` | `http://host.docker.internal:3100` |

El navegador nunca habla directamente con el backend. Llama a las rutas `/api` de esta web, y el servidor las pasa con la sesión, que se guarda en una cookie que la página no puede leer.

| Web | Backend |
|---|---|
| Paneles | `GET /demo-dashboard/overview` |
| `POST /api/login` | `POST /auth/login` |
| `PUT /api/goals` | `PUT /demo-dashboard/venues/:venueId/goals` |
| `POST /api/logout` | Ninguna: borra la cookie |
| Páginas Locales y Personas (`/locales`, `/personas`) | `GET /administration` |
| Página Clientes (`/clientes`, solo super admin) | `GET /administration/clients` |
| Página Personas y sistemas (`/sistemas`, solo super admin) | `GET /administration/systems` |
| `PATCH /api/administration/systems/:id` | `PATCH /administration/systems/:id` |
| `POST /api/administration/companies` | `POST /companies` |
| `POST /api/administration/venues` | `POST /venue` |
| `PATCH /api/administration/venues/:id` | `PATCH /venue/:id` |
| `PUT` y `DELETE /api/administration/people/:id` | `PUT` y `DELETE /administration/people/:id` |
| `POST /api/administration/invitations` | `POST /administration/invitations` |
| `POST /api/administration/invitations/:id/renew` | `POST /administration/invitations/:id/renew` |
| `DELETE /api/administration/invitations/:id` | `DELETE /administration/invitations/:id` |
| `DELETE /api/administration/clients/:id` | `DELETE /administration/clients/:id` |

## Dónde está cada cosa

| Carpeta | Contenido |
|---|---|
| `src/app` | Páginas y rutas `/api` |
| `src/components` | Paneles, gráficos y piezas comunes |
| `src/lib` | Cálculos, sin React |
| `src/store` | Redux: preferencias compartidas y peticiones del navegador |
| `marca` | Logotipo |

Qué va en Redux: lo que comparten varios paneles y las peticiones para guardar objetivos y cerrar sesión. Las cifras llegan del servidor, el local y la vista elegidos están en la dirección de la página, y la contraseña no pasa por Redux.

## Comprobar

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

Las pruebas de pantalla usan una API falsa: no necesitan el backend.
